
import React, { lazy, Suspense, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import Navbar from './components/Navbar/Navbar'
import Footer from './components/Footer/Footer'
import LoginPopup from './components/LoginPopup/LoginPopup'
import CookieBanner from './components/CookieBanner/CookieBanner'

import Home from './pages/Home/Home'
import MobileCart from './components/ShoppingJourney/MobileCart'
import ClosureNotice from './components/ClosureNotice/ClosureNotice'

// ======================================================
// LAZY LOADED PAGES
// ======================================================

const AccountDeletion = lazy(() => import('./pages/Information/AccountDeletion'))
const Cart = lazy(() => import('./pages/Cart/Cart'))
const PlaceOrder = lazy(() => import('./pages/PlaceOrder/PlaceOrder'))
const Verify = lazy(() => import('./pages/Verify/Verify'))
const MobileCheckout = lazy(() => import('./pages/PlaceOrder/MobileCheckout'))
const TrackOrder = lazy(() => import('./pages/TrackOrder/TrackOrder'))
const MyOrders = lazy(() => import('./pages/MyOrders/MyOrders'))
const Rewards = lazy(() => import('./pages/Rewards/Rewards'))
const CustomerPlans = lazy(() => import('./pages/CustomerPlans/CustomerPlans'))
const ProductPage = lazy(() => import('./pages/Product/ProductPage'))

// ======================================================
// MANILA CAFÉ LIVECHAT
// ======================================================

const ManilaChat = lazy(() =>
  import('./components/ManilaChat/ManilaChat')
)

// ======================================================
// INFORMATION PAGES
// ======================================================

import {
  TermsPage,
  CancellationPage,
  DeliveryPage,
  PrivacyPage,
  ContactPage
} from './pages/Information/InformationPages'


const App = ({ initialTrackingCode = "", initialMobileCheckoutKey = "" }) => {

  const [showLogin, setShowLogin] = useState(false)
  const location=useLocation()
  if(location.pathname==="/mobilkassa") return <>{showLogin&&<LoginPopup setShowLogin={setShowLogin}/>}<Suspense fallback={<main className="page-loading">Hämtar kassan…</main>}><MobileCheckout initialKey={initialMobileCheckoutKey} onLogin={()=>setShowLogin(true)}/></Suspense></>
  // Private order view: no optional analytics, livechat, or third-party widgets.
  if(location.pathname==="/sparning") return <Suspense fallback={<main className="page-loading">Hämtar beställningen…</main>}><TrackOrder initialCode={initialTrackingCode}/></Suspense>


  return (
    <>

      {/* LOGIN POPUP */}

      {showLogin && (
        <LoginPopup
          setShowLogin={setShowLogin}
        />
      )}


      <div className="app">

        <Navbar
          setShowLogin={setShowLogin}
        />


        <ClosureNotice />

        <Suspense
          fallback={
            <main
              className="page-loading"
              role="status"
              aria-live="polite"
            >
              Laddar sidan…
            </main>
          }
        >

          <Routes>

            {/* HOME */}

            <Route
              path="/"
              element={<Home />}
            />


            {/* PRODUCTS */}

            <Route
              path="/dessert/:slug"
              element={<ProductPage />}
            />

            <Route path="/big-size/:slug" element={<ProductPage />} />

            <Route
              path="/matratt/:slug"
              element={<ProductPage />}
            />


            {/* ORDER */}

            <Route
              path="/cart"
              element={<Cart />}
            />

            <Route
              path="/order"
              element={<PlaceOrder />}
            />

            <Route
              path="/verify"
              element={<Verify />}
            />

            <Route
              path="/myorders"
              element={<MyOrders />}
            />


            <Route path="/radera-konto" element={<AccountDeletion />} />
            <Route path="/lojalitetsprogram" element={<Rewards onLogin={() => setShowLogin(true)} />} />
            <Route path="/rewards" element={<Navigate to="/lojalitetsprogram" replace />} />
            <Route path="/prenumeration" element={<Navigate to="/" replace />} />
            <Route path="/foretag" element={<CustomerPlans key="business" kind="business" />} />

            {/* INFORMATION */}

            <Route
              path="/kopvillkor"
              element={<TermsPage />}
            />

            <Route
              path="/avbokning"
              element={<CancellationPage />}
            />

            <Route
              path="/leverans"
              element={<DeliveryPage />}
            />

            <Route
              path="/integritet"
              element={<PrivacyPage />}
            />

            <Route
              path="/kontakt"
              element={<ContactPage />}
            />


            {/* 404 */}

            <Route
              path="*"
              element={
                <main
                  style={{
                    minHeight: "60vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    padding: "40px 20px"
                  }}
                >
                  <div>

                    <h1>
                      Sidan hittades inte
                    </h1>

                    <p>
                      Sidan du letar efter verkar inte finnas.
                    </p>

                    <a href="/">
                      Tillbaka till Manila Café
                    </a>

                  </div>
                </main>
              }
            />

          </Routes>

        </Suspense>

      </div>


      {/* FOOTER */}

      <Footer />
      <MobileCart showLogin={showLogin} />


      {/* COOKIE CONSENT */}

      <CookieBanner />


      {/* MANILA CAFÉ LIVECHAT */}

      <Suspense fallback={null}>
        <ManilaChat />
      </Suspense>

    </>
  )
}

export default App
