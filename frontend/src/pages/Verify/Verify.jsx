import { trackCheckoutEvent } from '../../analytics/analytics.js';
import React, {
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'

import './Verify.css'

import {
  useNavigate,
  useSearchParams
} from 'react-router-dom'

import { StoreContext } from '../../context/StoreContext'

import axios from 'axios'


const Verify = () => {

  const {
    url,
    clearPurchasedCart,
    fetchFoodList
  } = useContext(StoreContext)


  const [searchParams] =
    useSearchParams()


  const navigate =
    useNavigate()


  const [status, setStatus] =
    useState("loading")
  const [tracking,setTracking]=useState(null)
  const [trackingLink,setTrackingLink]=useState(null)
  const [mobileOrder,setMobileOrder]=useState(false)


  const [message, setMessage] =
    useState(
      "Verifierar din betalning..."
    )


  // Prevent duplicate verification
  // React StrictMode can run useEffect twice in development
  const verificationStarted =
    useRef(false)


  // ======================================================
  // VERIFY PAYMENT
  // ======================================================

  useEffect(() => {

    const verifyPayment = async () => {


      // Prevent duplicate API request
      if (verificationStarted.current) {
        return
      }


      verificationStarted.current = true


      // ==================================================
      // GET STRIPE PARAMETERS FROM URL
      // ==================================================

      const success =
        searchParams.get("success")


      const orderId =
        searchParams.get("orderId")


      const sessionId =
        searchParams.get("session_id")


      // ==================================================
      // CHECK ORDER ID
      // ==================================================

      if (!orderId) {

        setStatus("error")


        setMessage(
          "Order-ID saknas. Betalningen kunde inte verifieras."
        )


        return

      }


      // ==================================================
      // CHECK SUCCESS PARAMETER
      // ==================================================

      if (
        success !== "true" &&
        success !== "false"
      ) {

        setStatus("error")


        setMessage(
          "Betalningsstatus saknas eller är ogiltig."
        )


        return

      }


      // ==================================================
      // SUCCESS REQUIRES STRIPE SESSION ID
      // ==================================================

      if (
        success === "true" &&
        !sessionId
      ) {

        setStatus("error")


        setMessage(
          "Stripe-session saknas. Betalningen kunde inte verifieras."
        )


        return

      }


      // ==================================================
      // SEND VERIFICATION TO BACKEND
      // ==================================================

      try {

        const response =
          await axios.post(

            `${url}/api/order/verify`,

            {

              success,

              orderId,

              sessionId

            }

          )


        // ==================================================
        // PAYMENT SUCCESSFUL
        // ==================================================

        if (response.data.success) {


          // Clear ALL cart types only after the backend confirms payment.
          if(!response.data.data?.mobileCheckoutId)clearPurchasedCart()
          setMobileOrder(Boolean(response.data.data?.mobileCheckoutId))
          // Reload stock levels after the order's stock deduction.
          void fetchFoodList()


          trackCheckoutEvent("checkout_verified", {
            payment_result: "paid"
          });
          setTracking(response.data.tracking || null)
          setTrackingLink(response.data.trackingLink || null)
          setStatus("success")


          setMessage(
            response.data.warning
              ? "Betalningen lyckades, men din beställning behöver lagerkontrolleras. Vi kontaktar dig vid behov."
              : "Tack för din beställning! Din betalning har genomförts."
          )


          return

        }


        // ==================================================
        // PAYMENT CANCELLED
        // ==================================================

        trackCheckoutEvent("checkout_cancelled");
        setStatus("cancelled")


        setMessage(

          response.data.message ||

          "Betalningen avbröts."

        )


      } catch (error) {





        setStatus("error")


        setMessage(

          error.response?.data?.message ||

          "Något gick fel när betalningen skulle verifieras."

        )

      }

    }


    verifyPayment()


  }, [
    searchParams,
    url,
    clearPurchasedCart,
    fetchFoodList
  ])


  // ======================================================
  // JSX
  // ======================================================

  return (

    <div className="verify">


      <div
        className={`verify-card ${status}`}
      >


        {/* ============================================== */}
        {/* LOADING */}
        {/* ============================================== */}

        {status === "loading" && (

          <>

            <div className="verify-loader">
            </div>


            <h2>
              Verifierar betalning
            </h2>


            <p>
              Vänta medan vi kontrollerar
              din betalning med Stripe.
            </p>

          </>

        )}


        {/* ============================================== */}
        {/* SUCCESS */}
        {/* ============================================== */}

        {status === "success" && (

          <>

            <div className="verify-icon success-icon">
              ✓
            </div>


            <h2>
              Salamat! Din beställning är bekräftad.
            </h2>


            <p>
              {message}
            </p>


            <p className="verify-info">

              Tack för att du väljer Manila Café. Vi har tagit emot din beställning.

            </p>


            {tracking && <div style={{background:'#f5eefb',borderRadius:14,padding:16,margin:'18px 0',textAlign:'left',display:'grid',gap:8}}>
              <strong>{tracking.method==='pickup'?'Bokad avhämtning':'Bokad leverans'}</strong>
              <strong style={{fontSize:20,color:'#7040a0'}}>{tracking.date} · {tracking.time}</strong>
              {tracking.pickupAddress&&<><p>{tracking.pickupAddress}</p><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(tracking.pickupAddress)} target="_blank" rel="noopener noreferrer">Öppna vägbeskrivning</a><p>Hämta på din bokade tid. Vi meddelar när beställningen är klar.</p></>}
              {tracking.method==='delivery'&&<p>Vi meddelar dig när beställningen är på väg.</p>}
              {mobileOrder&&<a href={(import.meta.env.VITE_MANILA_APP_PREVIEW==="true"?"manilacafe-preview":"manilacafe")+"://track"} style={{background:"#7040a0",color:"white",padding:12,borderRadius:10,textAlign:"center",fontWeight:700}}>Öppna Manila Café-appen</a>}
              {trackingLink&&<a href={trackingLink} rel="noreferrer" style={{background:'#7040a0',color:'white',padding:12,borderRadius:10,textAlign:'center',fontWeight:700}}>Följ beställningen</a>}
            </div>}
            <div className="verify-actions">


              <button
                type="button"
                onClick={() =>
                  navigate("/myorders")
                }
              >
                Mina beställningar
              </button>


              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  navigate("/")
                }
              >
                Till startsidan
              </button>


            </div>

          </>

        )}


        {/* ============================================== */}
        {/* CANCELLED */}
        {/* ============================================== */}

        {status === "cancelled" && (

          <>

            <div className="verify-icon cancelled-icon">
              ×
            </div>


            <h2>
              Betalningen avbröts
            </h2>


            <p>
              {message}
            </p>


            <p className="verify-info">

              Ingen slutförd betalning
              registrerades.

              Du kan gå tillbaka till
              varukorgen och försöka igen.

            </p>


            <div className="verify-actions">


              <button
                type="button"
                onClick={() =>
                  navigate("/cart")
                }
              >
                Till varukorgen
              </button>


              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  navigate("/")
                }
              >
                Till startsidan
              </button>


            </div>

          </>

        )}


        {/* ============================================== */}
        {/* ERROR */}
        {/* ============================================== */}

        {status === "error" && (

          <>

            <div className="verify-icon error-icon">
              !
            </div>


            <h2>
              Något gick fel
            </h2>


            <p>
              {message}
            </p>


            <p className="verify-info">

              Om betalningen har dragits från
              ditt konto, försök inte betala
              igen direkt.

              Kontrollera först dina
              beställningar.

            </p>


            <div className="verify-actions">


              <button
                type="button"
                onClick={() =>
                  navigate("/myorders")
                }
              >
                Mina beställningar
              </button>


              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  navigate("/")
                }
              >
                Till startsidan
              </button>


            </div>

          </>

        )}


      </div>


    </div>

  )

}


export default Verify
