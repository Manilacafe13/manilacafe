import { cartPrice, menuPrice } from '../../utils/menuPricing.js'
import '../Rewards/Rewards.css'
import { getVisibleRegularCartEntries } from '../../context/cartIntegrity.js'
import { displayMoney } from '../../utils/manilaJourney.js'
import { SOLO_PRODUCT_NAMES, matchesSoloProductName } from "../../utils/manilaSolo.js"
import { deliveryAddressKey, activeDeliveryQuote, displayDeliveryTerms } from "../../utils/deliveryQuoteView.js"
import { completeDeliveryAddress, queueDeliveryQuote, rememberDeliveryDraft, readDeliveryDraft, clearDeliveryDraft } from "../../utils/automaticDeliveryQuote.js"
import { estimate, eligibleSlots, stockholmParts, nextOpenDate, bookingLeadHours, minimumBookingDate, bookingSelectionError, timeSlots } from '../../context/availability.js'
import { trackCheckoutEvent } from '../../analytics/analytics.js';
import React, {
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import './PlaceOrder.css'
import './PlaceOrderSimplified.css'
import './PlaceOrderCustomizations.css'
import '../../components/CheckoutPresentation/CheckoutPresentation.css'
import CheckoutIcon from '../../components/CheckoutPresentation/CheckoutIcon.jsx'
import { StoreContext } from '../../context/StoreContext'
import axios from 'axios'
import { Link } from 'react-router-dom'
// Keep the currency together and use Swedish decimal/grouping separators.
const checkoutMoney = amount => displayMoney(amount).replace(/ kr$/, '\u00a0kr')
const MAX_ITEM_QUANTITY = 99
const MAX_FIRST_NAME_LENGTH = 80
const MAX_LAST_NAME_LENGTH = 80
const MAX_EMAIL_LENGTH = 254
const MAX_PHONE_LENGTH = 30
const MAX_STREET_LENGTH = 150
const MAX_CITY_LENGTH = 100
const MAX_ZIPCODE_LENGTH = 20
const FREE_DELIVERY_THRESHOLD = 600
// ======================================================
// DELIVERY ZONES
// ======================================================
const DELIVERY_ZONES = {
  frolunda: {
    id: "frolunda",
    label: "Frölunda",
    fee: 0
  },
  west: {
    id: "west",
    label: "Västra Göteborg",
    fee: 39
  },
  central: {
    id: "central",
    label: "Centrala Göteborg",
    fee: 59
  },
  hisingen: {
    id: "hisingen",
    label: "Hisingen / Norra Göteborg",
    fee: 59
  },
  south: {
    id: "south",
    label: "Södra Göteborg / Mölndal",
    fee: 49
  },
  east: {
    id: "east",
    label: "Östra Göteborg",
    fee: 69
  },
  northeast: {
    id: "northeast",
    label: "Nordöstra Göteborg / Angered",
    fee: 79
  },
  partilleLerum: {
    id: "partille-lerum",
    label: "Partille / Lerum",
    fee: 109
  },
  lindome: {
    id: "lindome",
    label: "Lindome",
    fee: 109
  },
  kungsbacka: {
    id: "kungsbacka",
    label: "Kungsbacka / Hede",
    fee: 130
  },
  grabo: {
    id: "grabo",
    label: "Gråbo",
    fee: 150
  }
}
// ======================================================
// NORMALIZE LOCATION
// ======================================================
const normalizeLocationText = (value = "") =>
  String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
const normalizeZipcode = (value = "") =>
  String(value)
    .replace(/\D/g, "")
    .slice(0, 5)
// ======================================================
// GRÅBO POSTNUMMER
// ======================================================
const GRABO_ZIPCODES = [
  "44304",
  "44311",
  "44312",
  "44313",
  "44314",
  "44315",
  "44340",
  "44341",
  "44342",
  "44343",
  "44370",
  "44371",
  "44372",
  "44373"
]
// ======================================================
// GET DELIVERY ZONE
// ======================================================
const getDeliveryZone = ({
  city = "",
  zipcode = ""
}) => {
  const normalizedCity =
    normalizeLocationText(city)
  const normalizedZip =
    normalizeZipcode(zipcode)
  // Vänta tills kunden skrivit ett komplett postnummer.
  // Exempel: 415 05 -> 41505
  if (normalizedZip.length !== 5) {
    return null
  }
  // ====================================================
  // FRÖLUNDA — GRATIS
  // ====================================================
  if (
    normalizedZip.startsWith("421")
  ) {
    return DELIVERY_ZONES.frolunda
  }
  // ====================================================
  // GRÅBO — 109 KR
  //
  // Måste kontrolleras före övriga 443-nummer.
  // ====================================================
  if (
    GRABO_ZIPCODES.includes(normalizedZip)
  ) {
    return DELIVERY_ZONES.grabo
  }
  // ====================================================
  // KUNGSBACKA / HEDE — 109 KR
  // ====================================================
  if (
    normalizedZip.startsWith("434")
  ) {
    return DELIVERY_ZONES.kungsbacka
  }
  // ====================================================
  // LINDOME — 99 KR
  // ====================================================
  if (
    normalizedZip.startsWith("437")
  ) {
    return DELIVERY_ZONES.lindome
  }
  // ====================================================
  // PARTILLE — 99 KR
  // ====================================================
  if (
    normalizedZip.startsWith("433")
  ) {
    return DELIVERY_ZONES.partilleLerum
  }
  // ====================================================
  // LERUM / STENKULLEN / JONSERED — 99 KR
  //
  // Gråbo har redan fångats ovan.
  // ====================================================
  if (
    normalizedZip.startsWith("443")
  ) {
    return DELIVERY_ZONES.partilleLerum
  }
  // ====================================================
  // HISINGEN / NORRA GÖTEBORG — 59 KR
  // ====================================================
  const hisingenPrefixes = [
    "417",
    "418",
    "422",
    "423",
    "425"
  ]
  if (
    hisingenPrefixes.some(
      (prefix) =>
        normalizedZip.startsWith(prefix)
    )
  ) {
    return DELIVERY_ZONES.hisingen
  }
  // ====================================================
  // NORDÖSTRA GÖTEBORG / ANGERED — 99 KR
  // ====================================================
  if (
    normalizedZip.startsWith("424")
  ) {
    return DELIVERY_ZONES.northeast
  }
  // ====================================================
  // SÖDRA GÖTEBORG / MÖLNDAL — 79 KR
  // ====================================================
  const southPrefixes = [
    "427",
    "428",
    "431",
    "436"
  ]
  if (
    southPrefixes.some(
      (prefix) =>
        normalizedZip.startsWith(prefix)
    )
  ) {
    return DELIVERY_ZONES.south
  }
  // ====================================================
  // ÖSTRA GÖTEBORG — 79 KR
  //
  // 415 ska alltså INTE längre bli 39 kr.
  // ====================================================
  const eastPrefixes = [
    "415",
    "416"
  ]
  if (
    eastPrefixes.some(
      (prefix) =>
        normalizedZip.startsWith(prefix)
    )
  ) {
    return DELIVERY_ZONES.east
  }
  // ====================================================
  // CENTRALA GÖTEBORG — 59 KR
  // ====================================================
  const centralPrefixes = [
    "411",
    "412",
    "413"
  ]
  if (
    centralPrefixes.some(
      (prefix) =>
        normalizedZip.startsWith(prefix)
    )
  ) {
    return DELIVERY_ZONES.central
  }
  // ====================================================
  // VÄSTRA GÖTEBORG — 39 KR
  // ====================================================
  const westPrefixes = [
    "414",
    "426"
  ]
  if (
    westPrefixes.some(
      (prefix) =>
        normalizedZip.startsWith(prefix)
    )
  ) {
    return DELIVERY_ZONES.west
  }
  // ====================================================
  // CITY FALLBACK
  //
  // Endast för tydliga ortsnamn.
  // Använd INTE "goteborg" eftersom det kan vara
  // vilken Göteborgszon som helst.
  // ====================================================
  if (
    normalizedCity.includes("grabo")
  ) {
    return DELIVERY_ZONES.grabo
  }
  if (
    normalizedCity.includes("kungsbacka") ||
    normalizedCity.includes("hede")
  ) {
    return DELIVERY_ZONES.kungsbacka
  }
  if (
    normalizedCity.includes("lindome")
  ) {
    return DELIVERY_ZONES.lindome
  }
  if (
    normalizedCity.includes("partille") ||
    normalizedCity.includes("savedalen") ||
    normalizedCity.includes("lerum") ||
    normalizedCity.includes("jonsered") ||
    normalizedCity.includes("stenkullen")
  ) {
    return DELIVERY_ZONES.partilleLerum
  }
  if (
    normalizedCity.includes("hisingen") ||
    normalizedCity.includes("hisings backa") ||
    normalizedCity.includes("backa") ||
    normalizedCity.includes("torslanda") ||
    normalizedCity.includes("hisings karra") ||
    normalizedCity.includes("karra") ||
    normalizedCity.includes("tuve") ||
    normalizedCity.includes("save")
  ) {
    return DELIVERY_ZONES.hisingen
  }
  if (
    normalizedCity.includes("angered") ||
    normalizedCity.includes("gunnilse") ||
    normalizedCity.includes("olofstorp")
  ) {
    return DELIVERY_ZONES.northeast
  }
  // ====================================================
  // OUTSIDE DELIVERY AREA
  // ====================================================
  return false
}
const PlaceOrder = ({mobileCheckoutKey,preferredMethod} = {}) => {
  const mobileFlow=Boolean(mobileCheckoutKey)
  const mobilePreference=preferredMethod==="pickup"||preferredMethod==="delivery"?preferredMethod:null
  useEffect(() => {
    if(!mobileCheckoutKey)trackCheckoutEvent("begin_checkout", { currency: "SEK" });
  }, []);

  const {
    vatRate = .06,
    token,
    cartItems,
    food_list,
    // Customized lines are kept separately from the ordinary cart.
    customizedCartItems = {},
    getCustomizedCartEntries,
    customizationCheckoutReady = false,
    capacity, url,
    manilaSolo,
    manilaSoloPrice = 249,
    getManilaSoloOrderPayload,
  } = useContext(StoreContext)


  // ======================================================
  // MANILA SOLO
  // ======================================================

  // VIKTIGT: paketbetalning spärrad tills backend bekräftar serverstyrt
  // paketpris, validerar fasta produkt-ID:n och bygger korrekt Stripe-session.
  // Frontendmiljövariabler eller DEV-läge får inte kunna kringgå detta.
  const SOLO_CHECKOUT_READY = true

  const hasManilaSolo =
    manilaSolo?.type === 'manila-solo'

  const soloProductIds = hasManilaSolo
    ? [
      manilaSolo.mealId,
      manilaSolo.dessertId,
      manilaSolo.drinkId
    ]
    : []

  const soloProducts = soloProductIds.map(id =>
    food_list.find(
      product => String(product._id) === String(id)
    )
  )

  const soloValid =
    hasManilaSolo &&
    soloProducts.length === 3 &&
    Object.keys(SOLO_PRODUCT_NAMES).every((key, index) =>
      soloProducts[index] &&
      matchesSoloProductName(key, soloProducts[index].name) &&
      soloProducts[index].available !== false &&
      soloProducts[index].isAvailable !== false &&
      String(soloProducts[index]._id).toLowerCase() ===
        String(manilaSolo[key] || '').toLowerCase()
    ) &&
    new Set(soloProductIds.map(id => String(id).toLowerCase())).size === 3 &&
    Number(manilaSoloPrice) === 249

  const soloTotal = soloValid ? 249 : 0
  const soloSubtotal = soloValid ? Number((249 / 1.06).toFixed(2)) : 0
  const soloVat = soloValid ? Number((249 - soloSubtotal).toFixed(2)) : 0

  const hasOtherCartItems =
    Object.values(cartItems || {}).some(
      quantity => Number(quantity) > 0
    ) ||
    Object.values(customizedCartItems || {}).some(
      item => Number(item?.quantity) > 0
    )

  const soloCheckoutBlocked =
    hasManilaSolo &&
    (
      !SOLO_CHECKOUT_READY ||
      !soloValid ||
      hasOtherCartItems
    )


  // The customized cart helper validates options against the current
  // product configuration. Prices are ONLY estimates here.
  // Never use frontend prices as the authoritative Stripe amount.
  const customizedEntries =
    typeof getCustomizedCartEntries === 'function'
      ? getCustomizedCartEntries()
      : []

  const savedCustomizedLineCount = Object.keys(customizedCartItems || {}).length
  const hasCustomizedEntries = savedCustomizedLineCount > 0 || customizedEntries.length > 0
  const invalidCustomizedEntries = (
    savedCustomizedLineCount !== customizedEntries.length ||
    customizedEntries.some(entry =>
      entry.invalidCustomization === true ||
      entry.price === null ||
      !Number.isFinite(Number(entry.price)) ||
      Number(entry.price) < 0
    )
  )

  // Defensive gate: old order endpoints do not understand extra options.
  // The ready flag must remain false until the SERVER validates, reprices,
  // persists and passes selections to every payment and order flow.
  const customizedCheckoutBlocked = hasCustomizedEntries && (
    customizationCheckoutReady !== true || invalidCustomizedEntries
  )

  // ======================================================
  // CUSTOMER DATA
  // ======================================================
  const [deliveryDraft] = useState(readDeliveryDraft)
  useEffect(() => { clearDeliveryDraft() }, [])
  const [data, setData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    street: "",
    city: "",
    zipcode: "",
    phone: "",
    ...deliveryDraft?.address
  })
  // ======================================================
  // DELIVERY METHOD
  // ======================================================
  /*
    pickup
    = kunden hämtar beställningen
    delivery
    = beställningen levereras
  */
  const [deliveryMethod, setDeliveryMethod] =
    useState(mobileFlow&&mobilePreference?mobilePreference:"delivery")
  // ======================================================
  // DELIVERY / FULFILLMENT
  // ======================================================
  const [fulfillmentType, setFulfillmentType] =
    useState("same-day")
  const [requestedTime, setRequestedTime] =
    useState("")
  const [largeOrderDate, setLargeOrderDate] =
    useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [loyalty, setLoyalty] = useState(null)
  const [rewardChoice, setRewardChoice] = useState('')
  useEffect(()=>{
    let live=true; setLoyalty(null); setRewardChoice('')
    if(token) axios.get(`${url}/api/loyalty/me`,{headers:{token}}).then(r=>{if(live&&r.data?.success===true&&Array.isArray(r.data.rewards))setLoyalty(r.data)}).catch(()=>{})
    return ()=>{live=false}
  },[token,url])
  const [discountCode, setDiscountCode] = useState("")
  const [appliedDiscount, setAppliedDiscount] = useState(null)
  const [discountError, setDiscountError] = useState("")
  const [discountChecking, setDiscountChecking] = useState(false)
  // Customers see only one checkout step at a time.
  const [checkoutStep, setCheckoutStep] = useState(1)
  const [confirmedBooking,setConfirmedBooking]=useState(null)
  const [showAllMobileSlots,setShowAllMobileSlots]=useState(false)
  const [stepError, setStepError] = useState("")
  const [autoAdvanceRequested, setAutoAdvanceRequested] = useState(mobileFlow?mobilePreference==="pickup":true)
  // ======================================================
  // FORM INPUT
  // ======================================================
  const onChangeHandler = (event) => {
    const {
      name,
      value
    } = event.target
    if (["street", "city", "zipcode"].includes(name)) {
      setAutoAdvanceRequested(true)
      setStepError("")
    }
    setData((prev) => ({
      ...prev,
      [name]:
        value
    }))
  }
  // ======================================================
  // TOTALS
  // ======================================================
  const regularPrice = cartPrice([
    ...getVisibleRegularCartEntries(cartItems, food_list), ...customizedEntries
  ], vatRate)
  const subtotal = Number((regularPrice.net + soloSubtotal).toFixed(2))
  const vatAmount = Number((regularPrice.vat + soloVat).toFixed(2))
  const total = Number((regularPrice.total + soloTotal).toFixed(2))

  // Rabattförhandsvisning. Backend beräknar alltid slutpriset på nytt.
  const rewardOptions = loyalty?.enabled && !hasManilaSolo && !discountCode.trim() ? loyalty.rewards.flatMap(r=>r.state==='available'?r.productIds.flatMap(id=>{
    const p=food_list.find(item=>String(item._id)===String(id))
    const value=p?Math.round(Number(menuPrice(p,vatRate))*100):0
    return p && Number(cartItems?.[id])>0 && value>0 && value<=r.capOre && Math.round(total*100)-value>=loyalty.minimumOre
      ? [{key:`${r.id}:${id}`,rewardId:r.id,productId:id,name:p.name,value:value/100}] : []
  }):[]) : []
  const selectedReward=rewardOptions.find(r=>r.key===rewardChoice)
  useEffect(()=>{if(rewardChoice && !selectedReward) setRewardChoice('')},[rewardChoice,Boolean(selectedReward)])
  const productDiscount = selectedReward ? selectedReward.value : appliedDiscount?.code === discountCode.trim().toUpperCase()
    ? Math.min(total, appliedDiscount.amount)
    : 0
  const discountedProductTotal = Math.max(0, total - productDiscount)
  const discountedVat = Math.round((discountedProductTotal * 6 / 106) * 100) / 100

  const applyDiscount = async () => {
    if (hasManilaSolo) {
      setDiscountError(
        'Rabattkoder kan inte kombineras med Manila Solo.'
      )
      setAppliedDiscount(null)
      return
    }
    const code = discountCode.trim().toUpperCase()
    if (!code) {
      setDiscountError("Ange en rabattkod.")
      setAppliedDiscount(null)
      return
    }
    setDiscountChecking(true)
    setDiscountError("")
    setAppliedDiscount(null)
    try {
      const response = await axios.post(`${url}/api/discount/validate`, {
        code,
        subtotal: total
      })
      const result = response.data
      const rawAmount = result.discountAmount ?? result.discount?.discountAmount ?? result.discount?.amount
      const amount = Number(rawAmount)
      if (result.success && rawAmount != null && Number.isFinite(amount) && amount >= 0) {
        setAppliedDiscount({ code, amount })
      } else {
        setDiscountError(result.message || "Rabatten kunde inte beräknas.")
      }
    } catch (error) {
      setDiscountError(error.response?.data?.message || "Rabattkoden kunde inte kontrolleras.")
    } finally {
      setDiscountChecking(false)
    }
  }

  useEffect(() => {
    setAppliedDiscount(null)
    setDiscountError("")
  }, [total])

  // ======================================================
  // DELIVERY PRICE
  // ======================================================
  const smartDeliveryEnabled = capacity?.smartDeliveryEnabled === true
  const [deliveryQuoteRecord,setDeliveryQuoteRecord] = useState(deliveryDraft?.record ?? null)
  const [deliveryQuoteError,setDeliveryQuoteError] = useState(null)
  const [deliveryQuoteRetry,setDeliveryQuoteRetry] = useState(0)
  const addressKey = deliveryAddressKey(data)
  const {street,city,zipcode} = data
  const deliveryAddressComplete = smartDeliveryEnabled ? completeDeliveryAddress(data) :
    Boolean(street.trim() && city.trim() && /^\d{5}$/.test(zipcode.replace(/\s/g,"")))
  const smartQuote = smartDeliveryEnabled && deliveryMethod === "delivery"
    ? activeDeliveryQuote(deliveryQuoteRecord,data) : null
  const smartTerms = displayDeliveryTerms(smartQuote,discountedProductTotal)
  const legacyZone = useMemo(() => deliveryMethod === "delivery"
    ? getDeliveryZone({city:data.city,zipcode:data.zipcode}) : null,[deliveryMethod,data.city,data.zipcode])
  const deliveryZone = smartDeliveryEnabled ? (smartQuote ? {
    id:smartQuote.zoneId,label: smartQuote.policy.areaLabel || (smartQuote.policy.distanceMeters/1000).toLocaleString('sv-SE',{maximumFractionDigits:1})+" km körsträcka",
    fee:smartQuote.policy.fee
  } : null) : legacyZone
  const qualifiesForFreeDelivery = smartDeliveryEnabled
    ? Boolean(smartTerms?.free) : discountedProductTotal >= FREE_DELIVERY_THRESHOLD
  const deliveryFee = deliveryMethod !== "delivery" || !deliveryZone ? 0
    : smartDeliveryEnabled ? (smartTerms?.eligible ? smartTerms.fee : 0) : qualifiesForFreeDelivery ? 0 : Number(deliveryZone.fee||0)
  const checkoutTotal = Math.round((discountedProductTotal + deliveryFee)*100)/100
  const amountUntilFreeDelivery = smartDeliveryEnabled ? smartTerms?.untilFree ?? 0 :
    Math.max(0,FREE_DELIVERY_THRESHOLD-discountedProductTotal)
  const deliveryReady = deliveryMethod !== "delivery" || (deliveryAddressComplete && Boolean(deliveryZone) &&
    (!smartDeliveryEnabled || smartTerms?.eligible === true))
  const currentQuoteError = deliveryQuoteError?.key===addressKey ? deliveryQuoteError : null
  const quoteError = currentQuoteError?.message || ""
  const deliveryQuoteLoading = smartDeliveryEnabled && deliveryMethod === "delivery" &&
    deliveryAddressComplete && !smartQuote && !quoteError

  // Keep the address quote independent of cart value. Totals and discount
  // eligibility are evaluated locally from the server-signed policy above.
  useEffect(() => {
    if (!smartDeliveryEnabled || deliveryMethod !== "delivery" ||
        !deliveryAddressComplete || smartQuote) return
    const address = {street,city,zipcode}
    const key = addressKey
    setDeliveryQuoteError(null)
    return queueDeliveryQuote({
      address,
      request: async (target,signal) => {
        const response = await axios.post(`${url}/api/order/delivery-quote`,{address:target},{timeout:24000,signal})
        if (response.data?.success!==true || !activeDeliveryQuote({key,quote:response.data},target))
          throw new Error(response.data?.message || "Vi kunde inte beräkna leveransen.")
        return response.data
      },
      onResult: quote => setDeliveryQuoteRecord({key,quote}),
      onError: error => setDeliveryQuoteError({key,status:error.response?.data?.status || "unavailable",message:error.response?.data?.message ||
        (error.response || !error.code ? error.message : "Leveransen kunde inte beräknas just nu. Försök igen.") ||
        "Försök igen eller välj avhämtning."})
    })
  },[smartDeliveryEnabled,deliveryMethod,deliveryAddressComplete,addressKey,street,city,zipcode,smartQuote,deliveryQuoteRetry,url])

  // An expired quote cannot continue to authorize delivery. The ordinary
  // automatic effect will obtain a fresh one if delivery is still selected.
  useEffect(() => {
    if (!deliveryQuoteRecord) return
    const expiresAt = deliveryQuoteRecord.quote?.expiresAt
    if (!Number.isFinite(expiresAt)) return
    const timer = setTimeout(() => setDeliveryQuoteRecord(current =>
      current === deliveryQuoteRecord ? null : current),Math.max(0,expiresAt-Date.now())+10)
    return () => clearTimeout(timer)
  },[deliveryQuoteRecord])

  const canContinueFromMethod = subtotal > 0 && !customizedCheckoutBlocked &&
    !soloCheckoutBlocked && Boolean(capacity) && deliveryReady
  const continueFromMethod = () => {
    setAutoAdvanceRequested(false)
    setStepError("")
    trackCheckoutEvent("checkout_step",{step_number:2,delivery_method:deliveryMethod})
    setCheckoutStep(2)
  }
  useEffect(() => {
    // Advance only once per deliberate choice/edit; "Tillbaka" lets the
    // customer review/change the address without being sent forward again.
    if (checkoutStep === 1 && autoAdvanceRequested && canContinueFromMethod &&
        (deliveryMethod === "pickup" || (!mobileFlow && smartDeliveryEnabled))) continueFromMethod()
  },[checkoutStep,autoAdvanceRequested,canContinueFromMethod,deliveryMethod,smartDeliveryEnabled])
  useEffect(() => {
    if (checkoutStep === 2) {
      const heading = document.getElementById("mc-step2")
      heading?.focus({preventScroll:true})
      heading?.scrollIntoView?.({block:"start"})
    }
  },[checkoutStep])
  const selectDeliveryMethod = method => {
    setDeliveryMethod(method)
    setAutoAdvanceRequested(!mobileFlow)
    setStepError("")
  }
  const saveDeliveryForCart = () => {
    if (deliveryMethod === "delivery" && smartDeliveryEnabled && deliveryAddressComplete)
      rememberDeliveryDraft(data,deliveryQuoteRecord)
  }
  // ======================================================
  // TOTAL PRODUCT QUANTITY
  // ======================================================
  const totalQuantity = useMemo(() => {
    const normalCount = Object.values(cartItems || {}).reduce((sum, value) => {
      const quantity = Number(value)
      return sum + (Number.isInteger(quantity) && quantity > 0 ? quantity : 0)
    }, 0)
    const customCount = Object.values(customizedCartItems || {}).reduce((sum, entry) => {
      const quantity = Number(entry?.quantity)
      return sum + (Number.isInteger(quantity) && quantity > 0 ? quantity : 0)
    }, 0)
    return normalCount + customCount + (hasManilaSolo ? 3 : 0)
  }, [cartItems, customizedCartItems,hasManilaSolo])
  // ======================================================
  // SAME-DAY STOCK CHECK
  // ======================================================
  const availability = useMemo(() => {
    // Aggregate original and customized quantities by product ID: if a
    // customer orders 2 ordinary and 3 customized, stock must cover 5.
    const quantities = new Map()
    for (const [productId, rawQuantity] of Object.entries(cartItems || {})) {
      const quantity = Number(rawQuantity)
      if (!Number.isInteger(quantity) || quantity < 1) continue
      quantities.set(productId, (quantities.get(productId) || 0) + quantity)
    }
    for (const item of Object.values(customizedCartItems || {})) {
      const quantity = Number(item?.quantity)
      const productId = item?.productId
      if (!productId || !Number.isInteger(quantity) || quantity < 1) continue
      quantities.set(productId, (quantities.get(productId) || 0) + quantity)
    }
    if (hasManilaSolo) {
  if (!soloValid || hasOtherCartItems) return { blockers: ["Manila Solo"], lines: [] }

  for (const productId of soloProductIds) {
    quantities.set(
      productId,
      (quantities.get(productId) || 0) + 1
    )
  }
}
    if (quantities.size === 0 || invalidCustomizedEntries) return { blockers: ["Varukorgen"], lines: [] }
    const blockers = []
    const lines = []

    for (const [productId, quantity] of quantities.entries()) {
      const product = food_list.find(item => item._id === productId)
      if (!product || !Number.isInteger(Number(product.sameDayStock)) ||
        Number(product.sameDayStock) < quantity) {
        blockers.push(product?.name || "Produkt")
      }
      lines.push({product,quantity})
    }
    return { blockers, lines }
  }, [cartItems, customizedCartItems, food_list, invalidCustomizedEntries,
      hasManilaSolo, soloValid, hasOtherCartItems,
      manilaSolo?.mealId, manilaSolo?.dessertId, manilaSolo?.drinkId])

  // ======================================================
  // DYNAMIC ETA AND PRODUCT-SPECIFIC LEAD TIME
  // ======================================================
  const [availabilityNow, setAvailabilityNow] = useState(() => new Date())
  useEffect(() => { const timer = setInterval(() => setAvailabilityNow(new Date()), 15000); return () => clearInterval(timer) }, [])
  const closures = capacity?.closures || []
  const eta = estimate(availability.lines,capacity || {},deliveryZone?.id)
  const bigSizeLeadHours = bookingLeadHours(availability.lines)
  const etaMinutes = deliveryMethod === "delivery" ? eta.delivery : eta.pickup
  const sameDayAvailable = availability.blockers.length === 0 && eligibleSlots(stockholmParts(availabilityNow).date, etaMinutes, availabilityNow, bigSizeLeadHours, closures).length > 0
  useEffect(() => {
    if (bigSizeLeadHours > 0) {
      setFulfillmentType("large-order")
    }
  }, [bigSizeLeadHours])
  // ======================================================
  // FALL BACK IF SAME-DAY BECOMES UNAVAILABLE
  // ======================================================
  useEffect(() => {
    if (
      bigSizeLeadHours === 0 &&
      fulfillmentType === "same-day" &&
      capacity && !sameDayAvailable && food_list.length > 0 && checkoutStep === 2
    ) {
      setFulfillmentType(
        "next-day"
      )
    }
  }, [
    sameDayAvailable, bigSizeLeadHours,
    fulfillmentType, food_list.length, checkoutStep, capacity
  ])
  // ======================================================
  // DATE HELPERS
  // ======================================================
  const dateAfter = days => {
    const today = stockholmParts(new Date()).date
    const date = new Date(`${today}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
  }
  const getTodayDate = () => dateAfter(0)
  const getTomorrowDate = () => nextOpenDate(getTodayDate(), closures)

  const nextDayLabel = getTomorrowDate() === dateAfter(1)
    ? "Imorgon"
    : new Intl.DateTimeFormat("sv-SE", {weekday:"long", day:"numeric", month:"numeric", timeZone:"UTC"}).format(new Date(`${getTomorrowDate()}T12:00:00Z`))
  const getMinimumLargeOrderDate = () => minimumBookingDate(bigSizeLeadHours, availabilityNow)
  // ======================================================
  // REQUESTED DATE
  // ======================================================
  const getRequestedDate = () => {
    if (
      fulfillmentType === "same-day"
    ) {
      return getTodayDate()
    }
    if (
      fulfillmentType === "next-day"
    ) {
      return getTomorrowDate()
    }
    return largeOrderDate
  }
  // ======================================================
  // CLOSED DAY HELPERS
  // ======================================================
  const isClosedDay = date => !date || !timeSlots(15,date,closures).length

  const isTodayClosed = isClosedDay(getTodayDate())
  const isTomorrowClosed = isClosedDay(getTomorrowDate())

  // Avoid starting on a disabled "tomorrow" choice when we're closed.
  useEffect(() => {
    if (bigSizeLeadHours > 0) return
    if (fulfillmentType === "next-day" && isTomorrowClosed) {
      setFulfillmentType(sameDayAvailable && !isTodayClosed ? "same-day" : "large-order")
    } else if (fulfillmentType === "same-day" && isTodayClosed) {
      setFulfillmentType(isTomorrowClosed ? "large-order" : "next-day")
    }
  }, [fulfillmentType, bigSizeLeadHours, isTomorrowClosed, isTodayClosed, sameDayAvailable])
  // ======================================================
  // OPENING HOURS / AVAILABLE TIME SLOTS
  // MON CLOSED | TUE-THU & SUN 10-22 | FRI-SAT 12-00
  // ======================================================

  const [asap, setAsap] = useState(true);
  const selectedBookingDate = getRequestedDate();
  const bookingDateAllowed = Boolean(selectedBookingDate) &&
    (bigSizeLeadHours === 0 || fulfillmentType === "large-order") &&
    (fulfillmentType !== "large-order" || selectedBookingDate >= getMinimumLargeOrderDate());
  const availableTimeSlots = capacity && bookingDateAllowed
    ? eligibleSlots(selectedBookingDate,etaMinutes,availabilityNow, bigSizeLeadHours, closures) : [];
  const firstSlot = availableTimeSlots[0] || '';
  useEffect(() => { setAsap(true); setRequestedTime(''); setShowAllMobileSlots(false); }, [fulfillmentType, largeOrderDate, deliveryMethod, selectedBookingDate]);
  useEffect(() => {
    if (asap && requestedTime !== firstSlot) setRequestedTime(firstSlot);
    else if (!asap && requestedTime && !availableTimeSlots.includes(requestedTime)) setRequestedTime('');
  }, [asap, firstSlot, requestedTime, availableTimeSlots]);
  const bookingStillConfirmed = !mobileFlow || (confirmedBooking?.date===selectedBookingDate&&confirmedBooking?.slot===requestedTime&&confirmedBooking?.method===deliveryMethod);
  const continueToContact = () => {
    if (!getRequestedDate()) {
      setStepError("Välj först ett datum.")
      return
    }
    if (!bookingDateAllowed) {
      setStepError("Välj ett senare datum som uppfyller förbeställningstiden.")
      return
    }
    if (isClosedDay(getRequestedDate())) {
      setStepError("Det valda datumet är inte tillgängligt.")
      return
    }
    if (!capacity || !requestedTime || !availableTimeSlots.includes(requestedTime)) {
      setStepError("Välj ett tillgängligt tidsintervall.")
      return
    }
    setAsap(false)
    setConfirmedBooking({date:getRequestedDate(),slot:requestedTime,method:deliveryMethod})
    setStepError("")
    setCheckoutStep(3)
  }
  // ======================================================
  // FULFILLMENT LABEL
  // ======================================================
  const getFulfillmentLabel = () => {
    if (
      fulfillmentType === "same-day"
    ) {
      return "Idag"
    }
    if (
      fulfillmentType === "next-day"
    ) {
      return nextDayLabel
    }
    return "Annat datum"
  }
  // ======================================================
  // DELIVERY METHOD LABEL
  // ======================================================
  const getDeliveryMethodLabel = () => {
    if (
      deliveryMethod === "pickup"
    ) {
      return "Avhämtning"
    }
    return "Hemleverans"
  }
  // ======================================================
  // PLACE ORDER
  // ======================================================
  const placeOrder = async (event) => {
    event.preventDefault()
    if (checkoutStep !== 3) return
    if (!bookingStillConfirmed) { setStepError("Tiden har ändrats. Välj tid igen.");setCheckoutStep(2);return; }

    // Manila Solo får aldrig gå vidare till Stripe
    // innan serverns paketstöd har verifierats.
    if (hasManilaSolo && !SOLO_CHECKOUT_READY) {
      alert('Manila Solo är inte öppen för betalning ännu. Vi färdigställer säker paketbetalning.')
      return
    }

    if (hasManilaSolo && (!soloValid || hasOtherCartItems)) {
      alert(
        'Din Manila Solo behöver uppdateras. ' +
        'Paketet får inte blandas med andra produkter ännu.'
      )
      return
    }

    if (hasManilaSolo && discountCode.trim()) {
      alert(
        'Rabattkoder kan inte användas med Manila Solo.'
      )
      return
    }

    if (isLoading) {
      return
    }

    // Critical: blocking only the button is insufficient. Direct form
    // submissions must never drop customized selections at checkout.
    if (customizedCheckoutBlocked) {
      alert(invalidCustomizedEntries
        ? 'Några kundval gäller inte längre. Uppdatera varukorgen innan betalning.'
        : 'Betalning med anpassade produkter är inte aktiverad ännu. Ta bort de anpassade raderna i varukorgen för att fortsätta.')
      return
    }
    if (discountCode.trim() && appliedDiscount?.code !== discountCode.trim().toUpperCase()) {
      alert("Kontrollera rabattkoden med knappen Använd kod, eller ta bort den.")
      return
    }
    // ==================================================
    // CHECK CART
    // ==================================================
    if (
      totalQuantity <= 0 ||
      subtotal <= 0
    ) {
      alert(
        "Din varukorg är tom."
      )
      return
    }
    // ==================================================
    // CHECK CUSTOMER INFORMATION
    // ==================================================
    if (
      !data.firstName.trim() ||
      !data.lastName.trim() ||
      !data.email.trim() ||
      !data.phone.trim()
    ) {
      trackCheckoutEvent("checkout_error", {
        error_reason: "missing_contact_details"
      });
      alert(
        "Fyll i namn, e-post och telefonnummer."
      )
      return
    }
    if (
      data.firstName.trim().length >
      MAX_FIRST_NAME_LENGTH ||
      data.lastName.trim().length >
      MAX_LAST_NAME_LENGTH
    ) {
      alert(
        "Förnamn eller efternamn är för långt."
      )
      return
    }
    if (
      data.email.trim().length >
      MAX_EMAIL_LENGTH
    ) {
      alert(
        "E-postadressen är för lång."
      )
      return
    }
    const phone =
      data.phone.trim()
    const phoneDigits =
      phone.replace(/\D/g, "")
    if (
      phone.length >
      MAX_PHONE_LENGTH ||
      !/^[0-9+\s()\-]+$/.test(phone) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      trackCheckoutEvent("checkout_error", {
        error_reason: "invalid_phone"
      });
      alert(
        "Ange ett giltigt telefonnummer."
      )
      return
    }
    // ==================================================
    // CHECK DELIVERY ADDRESS
    // ==================================================
    if (deliveryMethod === "delivery") {
      if (
        !data.street.trim() ||
        !data.city.trim() ||
        !data.zipcode.trim()
      ) {
        alert(
          "Fyll i fullständig leveransadress."
        )
        return
      }
      if (
        data.street.trim().length >
        MAX_STREET_LENGTH ||
        data.city.trim().length >
        MAX_CITY_LENGTH ||
        data.zipcode.trim().length >
        MAX_ZIPCODE_LENGTH
      ) {
        alert(
          "Leveransadressen innehåller för långa uppgifter."
        )
        return
      }
      if (
        normalizeZipcode(data.zipcode).length !== 5
      ) {
        alert(
          "Ange ett giltigt femsiffrigt postnummer."
        )
        return
      }
      if (!deliveryReady) {
        setCheckoutStep(1)
        setStepError(smartDeliveryEnabled
          ? "Kontrollera adressen och att varukorgen når minsta ordervärde."
          : "Vi levererar tyvärr inte till den här adressen ännu.")
        return
      }
    }
    // ==================================================
    // SAME-DAY CHECK
    // ==================================================
    if (
      fulfillmentType === "same-day" &&
      !sameDayAvailable
    ) {
      alert(
        "Alla produkter i din beställning finns inte tillgängliga idag. Välj nästa tillgängliga dag istället."
      )
      return
    }
    // ==================================================
    // LARGE ORDER DATE CHECK
    // ==================================================
    if (
      fulfillmentType === "large-order"
    ) {
      if (!largeOrderDate) {
        alert(
          "Välj ett datum för din beställning."
        )
        return
      }
      if (
        largeOrderDate <
        getMinimumLargeOrderDate()
      ) {
        alert(
          bigSizeLeadHours > 0 ? `Big Size måste beställas minst ${bigSizeLeadHours} timmar i förväg.` : "Välj ett datum minst två kalenderdagar framåt, eller välj nästa tillgängliga dag."
        )
        return
      }
      if (isClosedDay(largeOrderDate)) {
        alert("Det valda datumet är inte tillgängligt.")
        return
      }
    }
    // ==================================================
    // TIME CHECK
    // ==================================================
    const bookingError = bookingSelectionError(getRequestedDate(), requestedTime, fulfillmentType, bigSizeLeadHours, new Date())
    if (bookingError) {
      alert(bookingError)
      setCheckoutStep(2)
      return
    }
    if (!capacity || !requestedTime || !availableTimeSlots.includes(requestedTime)) {
      alert("Välj ett tillgängligt tidsintervall för din beställning.")
      setCheckoutStep(2)
      return
    }
    try {
      setIsLoading(true)
      // ==================================================
      // CREATE ORDER ITEMS FROM CART
      // ==================================================
      const normalOrderItems = Object.entries(cartItems || {})
        .filter(([itemId, quantity]) => itemId && Number(quantity) > 0)
        .map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity) }))

      // Contract for the NEXT backend stage. Each customized row is an
      // independent item with only IDs and quantities, never client prices.
      // Backend MUST validate option ownership/availability/maxQuantity,
      // reprice from MongoDB and store the choice snapshot before Stripe.
      const customizedOrderItems = customizedEntries.map(entry => ({
        itemId: entry.productId,
        quantity: Number(entry.quantity),
        customizations: {
          removedIngredientIds: entry.removedIngredientIds,
          extras: entry.extras.map(extra => ({
            optionId: extra.optionId,
            quantity: extra.quantity
          }))
        }
      }))


      const soloPayload = hasManilaSolo
        ? getManilaSoloOrderPayload?.()
        : null

      const orderItems = hasManilaSolo
        ? (soloPayload?.items || [])
        : [...normalOrderItems, ...customizedOrderItems]

      const orderBundles = hasManilaSolo
        ? [{
          type: 'manila-solo',
          mealId: soloPayload?.bundle?.mealId,
          dessertId: soloPayload?.bundle?.dessertId,
          drinkId: soloPayload?.bundle?.drinkId
        }]
        : undefined

      // ==================================================
      // CHECK ORDER ITEMS
      // ==================================================
      if (
        orderItems.length === 0
      ) {
        alert(
          "Din varukorg är tom."
        )
        return
      }
      const invalidItem =
        orderItems.find(
          (item) =>
            !Number.isInteger(
              item.quantity
            ) ||
            item.quantity <= 0 ||
            item.quantity >
            MAX_ITEM_QUANTITY
        )
      if (invalidItem) {
        alert(
          "Ett fel uppstod med antalet produkter i varukorgen."
        )
        return
      }
      // ==================================================
      // ORDER DATA
      // ==================================================
      const orderData = {
        ...(mobileCheckoutKey?{mobileCheckoutKey}:{}),
        // ================================================
        // CUSTOMER / ADDRESS
        // ================================================
        address: {
          firstName:
            data.firstName.trim(),
          lastName:
            data.lastName.trim(),
          email:
            data.email
              .trim()
              .toLowerCase(),
          phone:
            data.phone.trim(),
          // Endast relevanta vid leverans
          street:
            deliveryMethod === "delivery"
              ? data.street.trim()
              : "",
          city:
            deliveryMethod === "delivery"
              ? data.city.trim()
              : "",
          zipcode:
            deliveryMethod === "delivery"
              ? data.zipcode.trim()
              : ""
        },
        // ================================================
        // PRODUCTS
        // ================================================
       items: orderItems,
        expectedProductTotal: total,
        expectedCheckoutTotal: checkoutTotal,
...(orderBundles ? { bundles: orderBundles } : {}),
        // ================================================
        // PICKUP / DELIVERY
        // ================================================
        deliveryMethod,
        ...(smartDeliveryEnabled && deliveryMethod==="delivery" ? {smartDeliveryQuote:smartQuote?.token} : {}),
        // ================================================
        // DELIVERY PRICE / ZONE
        // ================================================
        deliveryFee:
          deliveryMethod === "delivery"
            ? deliveryFee
            : 0,
        deliveryZone:
          deliveryMethod === "delivery" && deliveryZone
            ? deliveryZone.id
            : "",
        deliveryZoneLabel:
          deliveryMethod === "delivery" && deliveryZone
            ? deliveryZone.label
            : "",
        // ================================================
        // FULFILLMENT
        // ================================================
        fulfillmentType,
        requestedDate:
          getRequestedDate(),
        requestedTime,
        ...(selectedReward ? {loyaltyRewardId:selectedReward.rewardId,loyaltyProductId:selectedReward.productId} : {}),
        discountCode: appliedDiscount?.code === discountCode.trim().toUpperCase()
          ? appliedDiscount.code
          : undefined
      }
      // ==================================================
      // SEND ORDER
      // ==================================================
      if(!mobileCheckoutKey)trackCheckoutEvent("payment_attempt", {
        delivery_method: deliveryMethod
      });

      const response =
        await axios.post(
          `${url}/api/order/place`,
          orderData,
          {
            headers:
              token
                ? { token }
                : {}
          }
        )
      // ==================================================
      // STRIPE
      // ==================================================
      if (
        response.data.success
      ) {
        const sessionUrl =
          response.data.session_url
        if (!sessionUrl) {
          alert(
            "Betalningslänken kunde inte skapas."
          )
          return
        }
        window.location.replace(
          sessionUrl
        )
        return
      }
      alert(
        response.data.message ||
        "Beställningen kunde inte skapas."
      )
    } catch (error) {
      // The server rejects stale or changed prices BEFORE creating an order.
      // Return to delivery selection and obtain a fresh quote for review.
      if (smartDeliveryEnabled && deliveryMethod === "delivery" &&
          error.response?.data?.code === "DELIVERY_QUOTE_CHANGED") {
        setDeliveryQuoteRecord(null)
        setDeliveryQuoteError(null)
        setAutoAdvanceRequested(false)
        setCheckoutStep(1)
        setStepError("Leveransvillkoren behöver kontrolleras på nytt. Granska den uppdaterade totalsumman innan du fortsätter.")
        return
      }
      if (error.response?.data?.code === "PRICE_CHANGED") {
        alert("Priset har ändrats. Ladda om sidan och kontrollera varukorgen innan du betalar.")
        return
      }
      alert(
        error.response?.data?.message ||
        "Något gick fel när beställningen skulle skapas."
      )
    } finally {
      setIsLoading(false)
    }
  }
  // ======================================================
  // SIMPLIFIED CHECKOUT: method > date/time > details/payment
  // ======================================================
  const cartPreview = [

    ...(hasManilaSolo ? [{
      id: 'manila-solo',
      quantity: 1,
      name: 'Manila Solo 🇵🇭 — 249 kr',
      isCustomized: false,
      isSolo: true,
      soloDescription: soloProducts
        .map(product => product?.name || 'Saknad produkt')
        .join(' + ')
    }] : []),

    ...Object.entries(cartItems || {})
      .filter(([, quantity]) => Number(quantity) > 0)
      .map(([itemId, quantity]) => ({
        id: itemId,
        quantity: Number(quantity),
        name: food_list.find(item => item._id === itemId)?.name || 'Produkt',
        isCustomized: false
      })),
    ...customizedEntries.map(entry => ({
      id: entry.cartKey,
      quantity: Number(entry.quantity),
      name: entry.name,
      isCustomized: true,
      invalid: entry.invalidCustomization,
      error: entry.customizationError,
      removedIngredients: entry.removedIngredients || [],
      extras: entry.extras || []
    }))
  ]

  const prettyTime = (time) => time ? time.replace("-", "–") : "Inte vald"
  const todayKey = stockholmParts(availabilityNow).date
  const showTodayEstimate = capacity && !availability.blockers.length && !isTodayClosed
  const pickupPreview = showTodayEstimate ? eligibleSlots(todayKey, eta.pickup, availabilityNow, bigSizeLeadHours, closures)[0] : null
  const deliveryPreview = showTodayEstimate && deliveryZone ? eligibleSlots(todayKey, eta.delivery, availabilityNow, bigSizeLeadHours, closures)[0] : null
  const dateLabel = fulfillmentType === "same-day" ? "Idag" : fulfillmentType === "next-day" ? nextDayLabel : getRequestedDate()
  const hasSelectedTime = checkoutStep >= 2 && capacity && availableTimeSlots.includes(requestedTime)
  const canPay = subtotal > 0 &&
  !customizedCheckoutBlocked &&
  !soloCheckoutBlocked &&
    !isLoading && Boolean(capacity) && Boolean(requestedTime) &&
    Boolean(getRequestedDate()) && availableTimeSlots.includes(requestedTime) &&
    deliveryReady && bookingStillConfirmed

  return (
    <form className={`manila-checkout${mobileFlow?" mc-app-checkout":""}`} onSubmit={placeOrder}>
      <header className="mc-head">
        {mobileFlow?<a href={(import.meta.env.VITE_MANILA_APP_PREVIEW==="true"?"manilacafe-preview":"manilacafe")+"://checkout"} className="mc-edit-cart">← Tillbaka till appen</a>:<Link to="/cart" onClick={saveDeliveryForCart} className="mc-edit-cart">← Ändra varukorg</Link>}
        <h1>{mobileFlow?"Kassa":"Gör klart din beställning"}</h1>
        {!mobileFlow&&<p className="mc-checkout-intro">Välj leveranssätt, tid och betala tryggt.</p>}
        <div className="mc-mobile-checkout-total" aria-live="polite">
          <span>{deliveryMethod === "delivery" && !deliveryReady ? "Varor inkl. moms (leverans ej inkluderad)" : "Totalt inkl. moms"}</span>
          <strong>{checkoutMoney(checkoutTotal)}</strong>
        </div>
      </header>

      <nav className="mc-progress" aria-label="Beställningssteg">
        {[
          { number: 1, label: "Leveranssätt" },
          { number: 2, label: "Datum & tid" },
          { number: 3, label: "Betalning" }
        ].map(({ number, label }) => (
          <div className={`mc-progress-item ${number === checkoutStep ? "is-current" : ""} ${number < checkoutStep ? "is-done" : ""}`} key={number} aria-current={checkoutStep === number ? "step" : undefined}>
            <span className="mc-progress-number">{number < checkoutStep ? "✓" : number}</span>
            <span>{label}</span>
          </div>
        ))}
      </nav>

      {hasManilaSolo && !SOLO_CHECKOUT_READY && (
        <div className="mc-checkout-custom-warning" role="alert">
          <strong>Manila Solo kan inte betalas ännu.</strong>
          <p>Menyn är färdig men vi behöver verifiera paketpriset i servern och Stripe innan köp kan aktiveras.</p>
          <a href="/cart">Tillbaka till varukorgen</a>
        </div>
      )}

      {customizedCheckoutBlocked && (
        <div className="mc-checkout-custom-warning" role="alert">
          <strong>{invalidCustomizedEntries
            ? 'Några kundval behöver uppdateras.'
            : 'Anpassade produkter kan ännu inte betalas.'}</strong>
          <p>{invalidCustomizedEntries
            ? 'Ett tillval har ändrats eller är inte längre tillgängligt.'
            : 'Vi slutför serverns stöd för tillval och säkra betalningar. Vanliga produkter går fortfarande att beställa.'}</p>
          <a href="/cart">Gå tillbaka till varukorgen</a>
        </div>
      )}

      <div className="mc-layout">
        <main className="mc-panel">
          {checkoutStep === 1 && (
            <section aria-labelledby="mc-step1">
              <h2 id="mc-step1">Avhämtning eller leverans?</h2>
              <div className="mc-options mc-method-options">
                <label className={`mc-option ${deliveryMethod === "pickup" ? "selected" : ""}`}>
                  <input type="radio" name="deliveryMethod" value="pickup" checked={deliveryMethod === "pickup"} onChange={() => selectDeliveryMethod("pickup")} />
                  <span className="mc-option-icon"><CheckoutIcon type="bag" /></span>
                  <span className="mc-option-text"><strong>Avhämtning</strong><small>Frölunda · Gratis</small></span>
                </label>
                <label className={`mc-option ${deliveryMethod === "delivery" ? "selected" : ""}`}>
                  <input type="radio" name="deliveryMethod" value="delivery" checked={deliveryMethod === "delivery"} onChange={() => selectDeliveryMethod("delivery")} />
                  <span className="mc-option-icon"><CheckoutIcon type="truck" /></span>
                  <span className="mc-option-text"><strong>Hemleverans</strong><small>{smartDeliveryEnabled ? (smartTerms ? (smartTerms.eligible ? (smartTerms.free ? "Gratis leverans" : `Leverans ${deliveryFee.toFixed(0)} kr`) : "Minsta ordervärde gäller") : "Pris efter område") : deliveryZone ? (deliveryFee === 0 ? "Gratis leverans" : `Leverans ${deliveryFee.toFixed(0)} kr`) : "Pris efter postnummer"}</small></span>
                </label>
              </div>
              {deliveryMethod === "delivery" && (
                <div className="mc-address">
                  <h3>Leveransadress</h3>
                  <div className="mc-fields">
                    <div className="mc-field"><label htmlFor="mc-street">Gatuadress</label><input id="mc-street" name="street" type="text" value={data.street} onChange={onChangeHandler} autoComplete="street-address" maxLength={MAX_STREET_LENGTH} placeholder="Gata och nummer" required /></div>
                    <div className="mc-two-columns">
                      <div className="mc-field"><label htmlFor="mc-zip">Postnummer</label><input id="mc-zip" name="zipcode" type="text" inputMode="numeric" value={data.zipcode} onChange={onChangeHandler} autoComplete="postal-code" maxLength={MAX_ZIPCODE_LENGTH} placeholder="421 00" required /></div>
                      <div className="mc-field"><label htmlFor="mc-city">Ort</label><input id="mc-city" name="city" type="text" value={data.city} onChange={onChangeHandler} autoComplete="address-level2" maxLength={MAX_CITY_LENGTH} placeholder="Göteborg" required /></div>
                    </div>
                  </div>
                  {smartDeliveryEnabled ? (
                    <div className="mc-delivery-quote">
                      {!deliveryAddressComplete && <p className="mc-hint">Leveranspris visas när adressen är ifylld.</p>}
                      {deliveryQuoteLoading && <p className="mc-hint" role="status">Beräknar din leverans…</p>}
                      {quoteError && <p className="mc-error" role="alert">{quoteError} {currentQuoteError?.status === "unavailable" && <><button type="button" className="mc-delivery-retry" onClick={() => {setDeliveryQuoteError(null);setDeliveryQuoteRetry(count=>count+1)}}>Försök igen</button> · </>}<Link to="/kontakt">Kontakta oss</Link></p>}
                      {smartQuote && smartTerms && <div aria-live="polite">
                        <p><strong>{deliveryZone.label}</strong>{smartQuote.policy.minimum > 0 ? ` · Minsta ordervärde ${smartQuote.policy.minimum} kr` : " · Inget minsta ordervärde"}</p>
                        {smartTerms.eligible ? <p>{smartTerms.free?"Fri leverans":`Leverans ${smartTerms.fee} kr`}</p> :
                          <><p>Leveransavgift {smartQuote.policy.fee} kr när minsta ordervärde är uppnått.</p><div className="mc-error" role="status">Lägg till produkter för {checkoutMoney(smartTerms.missing)} till för att få hemleverans. {mobileFlow?<a href={(import.meta.env.VITE_MANILA_APP_PREVIEW==="true"?"manilacafe-preview":"manilacafe")+"://checkout"}>Till appen</a>:<Link to="/cart" onClick={saveDeliveryForCart}>Komplettera beställningen →</Link>}</div></>}
                        {!smartTerms.free && Number.isFinite(smartQuote.policy.freeFrom) && smartQuote.policy.freeFrom > 0 && <p>Fri leverans vid {smartQuote.policy.freeFrom} kr i produktvärde.</p>}
                      </div>}
                    </div>
                  ) : deliveryZone === false ? (
                    <p className="mc-error" role="status">Tyvärr levererar vi inte till denna adress ännu. Välj en annan adress eller gå tillbaka och välj upphämtning.</p>
                  ) : deliveryZone ? (
                    <p className="mc-hint" role="status">{deliveryZone.label} · {deliveryFee === 0 ? "Fri leverans" : `Leverans ${deliveryFee.toFixed(0)} kr`}</p>
                  ) : (
                    <p className="mc-hint">Ange ett giltigt postnummer så visas leveransavgiften.</p>
                  )}
                </div>
              )}
              {stepError && <p className="mc-error" role="alert">{stepError}</p>}
              {!capacity && <p role="status" className="mc-hint">Hämtar tillgängliga tider…</p>}
              {(mobileFlow || !smartDeliveryEnabled || canContinueFromMethod) && <button type="button" className="mc-primary" disabled={!canContinueFromMethod} onClick={continueFromMethod}>
                Fortsätt <span aria-hidden="true">→</span>
              </button>}
            </section>
          )}

          {checkoutStep === 2 && (
            <section aria-labelledby="mc-step2">
              <h2 id="mc-step2" tabIndex={-1}>{deliveryMethod === "pickup" ? "När vill du hämta?" : "När vill du få din leverans?"}</h2>
              {!mobileFlow&&<p className="mc-muted">Välj dag och tid.</p>}
                {deliveryMethod === "delivery" && smartTerms?.eligible && <p className="mc-hint" role="status">{street}, {zipcode} {city} · {smartTerms.free ? "Fri leverans" : `Leverans ${deliveryFee.toFixed(0)} kr`}</p>}
              {bigSizeLeadHours === 0 && <div className="mc-date-options">
                <label className={`mc-date-pill ${fulfillmentType === "same-day" ? "selected" : ""} ${(!sameDayAvailable || isTodayClosed) ? "disabled" : ""}`}>
                  <input type="radio" name="fulfillmentType" value="same-day" checked={fulfillmentType === "same-day"} disabled={!sameDayAvailable || isTodayClosed} onChange={() => { setFulfillmentType("same-day"); setStepError("") }} />
                  <strong>Idag</strong>
                  <small>{isTodayClosed ? "Stängt" : !sameDayAvailable ? (availability.blockers.length ? "Lager räcker inte" : "Ej tillgängligt") : "Snabbast"}</small>
                </label>
                <label className={`mc-date-pill ${fulfillmentType === "next-day" ? "selected" : ""} ${(isTomorrowClosed) ? "disabled" : ""}`}>
                  <input type="radio" name="fulfillmentType" value="next-day" checked={fulfillmentType === "next-day"} disabled={isTomorrowClosed} onChange={() => { setFulfillmentType("next-day"); setStepError("") }} />
                  <strong>{nextDayLabel}</strong>
                  <small>{isTomorrowClosed ? "Stängt" : "Nästa dag"}</small>
                </label>
                <label className={`mc-date-pill ${fulfillmentType === "large-order" ? "selected" : ""}`}>
                  <input type="radio" name="fulfillmentType" value="large-order" checked={fulfillmentType === "large-order"} onChange={() => { setFulfillmentType("large-order"); setStepError("") }} />
                  <strong>Annat datum</strong>
                  <small>Kalender</small>
                </label>
              </div>}
              {bigSizeLeadHours > 0 && <p className="mc-hint">Big Size: beställ minst {bigSizeLeadHours} timmar i förväg. Välj ett datum och en tillgänglig tid.</p>}
              {bigSizeLeadHours === 0 && availability.blockers.length > 0 && <p className="mc-hint">För idag räcker inte lagret för: {availability.blockers.join(", ")}. Välj ett kommande datum eller ändra varukorgen.</p>}

              {fulfillmentType === "large-order" && (
                <div className="mc-field">
                  <label htmlFor="mc-order-date">{bigSizeLeadHours > 0 ? "Önskat evenemangsdatum" : "Datum"}</label>
                  <input id="mc-order-date" type="date" value={largeOrderDate} min={getMinimumLargeOrderDate()} onChange={(e) => { setLargeOrderDate(e.target.value); setStepError("") }} />
                  {largeOrderDate && largeOrderDate < getMinimumLargeOrderDate() && <p className="mc-error" role="status">För tidigt datum. Välj ett senare datum.</p>}
                  {largeOrderDate && isClosedDay(largeOrderDate) && <p className="mc-error" role="status">Stängt detta datum. Välj en annan dag.</p>}
                </div>
              )}
              <fieldset className="mc-time-options">
                <legend>Tid</legend>
                {!capacity ? <p role="status" className="mc-time-message">Hämtar tillgängliga tider…</p> : mobileFlow ? <>
                  {firstSlot ? <div className="mc-direct-time">
                    <div className="mc-time-grid">
                      {availableTimeSlots.slice(0,4).map((slot,i)=><button type="button" key={slot} className={`mc-time-chip${requestedTime===slot?" selected":""}`} aria-pressed={requestedTime===slot} onClick={()=>{setAsap(false);setRequestedTime(slot);setStepError("");}}>{prettyTime(slot)}{i===0&&<small>Tidigast</small>}</button>)}
                    </div>
                    {availableTimeSlots.length>4&&<><button type="button" className="mc-secondary mc-more-times" onClick={()=>setShowAllMobileSlots(v=>!v)}>{showAllMobileSlots?"Visa färre tider":"Fler tider"}</button>
                    {(showAllMobileSlots||requestedTime&&!availableTimeSlots.slice(0,4).includes(requestedTime))&&<><label htmlFor="mc-order-time">Alla tillgängliga tider</label>
                    <select id="mc-order-time" value={requestedTime} onChange={(e)=>{setAsap(false);setRequestedTime(e.target.value);setStepError("");}}><option value="" disabled>Välj tid</option>{availableTimeSlots.map((slot,i)=><option key={slot} value={slot}>{prettyTime(slot)}{i===0?" · Tidigast":""}</option>)}</select></>}</>}
                    {!requestedTime&&<p className="mc-error" role="status">Välj en ny tid.</p>}
                  </div>:<p role="status" className="mc-time-message">{!selectedBookingDate?"Välj datum.":"Inga tider – välj en annan dag."}</p>}
                </> : <>
                  <label className={`mc-option mc-time-option ${firstSlot ? "mc-time-has-eta" : ""} ${asap ? "selected" : ""}`}>
                    <input type="radio" name="mc-time-mode" value="asap" checked={asap} onChange={() => setAsap(true)} />
                    <span className="mc-option-icon"><CheckoutIcon type="clock" /></span>
                    <span className="mc-option-text"><strong>{fulfillmentType === "same-day" ? "Så snart som möjligt" : "Tidigaste tid"}</strong></span>
                    {firstSlot && <span className="mc-option-eta">{prettyTime(firstSlot)}</span>}
                  </label>
                  <label className={`mc-option mc-time-option ${!asap ? "selected" : ""}`}>
                    <input type="radio" name="mc-time-mode" value="scheduled" checked={!asap} onChange={() => setAsap(false)} />
                    <span className="mc-option-icon"><CheckoutIcon type="calendar" /></span>
                    <span className="mc-option-text"><strong>Välj en tid</strong><small>Planera din beställning</small></span>
                  </label>
                  {!asap && <div className="mc-field mc-slot-select">
                    <label htmlFor="mc-order-time">Tillgängliga tider</label>
                    <select id="mc-order-time" value={requestedTime} disabled={!firstSlot} onChange={(e) => { setRequestedTime(e.target.value); setStepError("") }}>
                      <option value="">Välj en tid</option>
                      {availableTimeSlots.map(slot => <option key={slot} value={slot}>{prettyTime(slot)}</option>)}
                    </select>
                  </div>}
                  {!firstSlot && <p role="status" className="mc-time-message">{!selectedBookingDate ? "Välj först ett datum." : "Inga tider för vald dag. Välj ett senare datum."}</p>}
                </>}
              </fieldset>
              {stepError && <p className="mc-error" role="alert">{stepError}</p>}
              <div className="mc-actions">
                <button type="button" className="mc-secondary" onClick={() => { setStepError(""); setCheckoutStep(1) }}>← Tillbaka</button>
                <button type="button" className="mc-primary" disabled={!bookingDateAllowed||!capacity||!availableTimeSlots.includes(requestedTime)||!deliveryReady} onClick={continueToContact}>Fortsätt <span aria-hidden="true">→</span></button>
              </div>
            </section>
          )}

          {checkoutStep === 3 && (
            <section aria-labelledby="mc-step3">
              <h2 id="mc-step3">Kontaktuppgifter</h2>
              {!mobileFlow&&<p className="mc-muted">För din orderbekräftelse. Inget konto behövs.</p>}
              {mobileFlow&&<div className="mc-compact-booking"><strong>{getDeliveryMethodLabel()} · {dateLabel}, {prettyTime(requestedTime)}</strong><button type="button" onClick={()=>setCheckoutStep(2)}>Ändra</button></div>}
              {mobileFlow&&(!bookingStillConfirmed||!availableTimeSlots.includes(requestedTime))&&<p className="mc-error" role="alert">Tiden är inte längre ledig. Välj en ny tid.</p>}
              <div className="mc-fields mc-two-columns">
                <div className="mc-field"><label htmlFor="mc-first">Förnamn</label><input id="mc-first" type="text" name="firstName" placeholder="Förnamn" value={data.firstName} onChange={onChangeHandler} autoComplete="given-name" maxLength={MAX_FIRST_NAME_LENGTH} required /></div>
                <div className="mc-field"><label htmlFor="mc-last">Efternamn</label><input id="mc-last" type="text" name="lastName" placeholder="Efternamn" value={data.lastName} onChange={onChangeHandler} autoComplete="family-name" maxLength={MAX_LAST_NAME_LENGTH} required /></div>
                <div className="mc-field"><label htmlFor="mc-email">E-postadress</label><input id="mc-email" type="email" name="email" placeholder="namn@exempel.se" value={data.email} onChange={onChangeHandler} autoComplete="email" maxLength={MAX_EMAIL_LENGTH} required /></div>
                <div className="mc-field"><label htmlFor="mc-phone">Telefonnummer</label><input id="mc-phone" type="tel" name="phone" placeholder="07X XXX XX XX" value={data.phone} onChange={onChangeHandler} autoComplete="tel" maxLength={MAX_PHONE_LENGTH} required /></div>
              </div>

              
{loyalty?.enabled && !hasManilaSolo && <section className="mr-checkout">
  <strong>🎁 Lojalitetsprogrammet</strong><p>{loyalty.count%10} av 10 stämplar. Du tjänar en stämpel när en kvalificerad order är slutförd.</p>
  {rewardOptions.length>0 ? <label>Välj din belöning<select value={selectedReward?.key||''} onChange={e=>setRewardChoice(e.target.value)} disabled={isLoading}><option value="">Ingen belöning</option>{rewardOptions.map(r=><option key={r.key} value={r.key}>{r.name} · −{checkoutMoney(r.value)}</option>)}</select></label> : loyalty.rewards.some(r=>r.state==='available') ? <p>Lägg en kvalificerad produkt i varukorgen och uppfyll minimibeloppet efter belöningen. Kan inte kombineras med rabattkod.</p> : null}
  {selectedReward && deliveryMethod==='delivery' && smartDeliveryEnabled && smartTerms && !smartTerms.eligible && <p className="mc-error" role="status">Efter belöningen behövs ytterligare {checkoutMoney(smartTerms.missing)} i produktvärde för hemleverans. Välj ingen belöning, komplettera varukorgen eller ändra till avhämtning.</p>}
  <Link to="/lojalitetsprogram">Visa mina belöningar</Link>
</section>}
{!hasManilaSolo && (
  <details className="mc-field mc-discount-field" open={!mobileFlow||undefined}>
    <summary>Rabattkod</summary>
    <label htmlFor="mc-discount">
      Ange kod
    </label>

    <div
      style={{
        display: "flex",
        gap: "8px",
        flexWrap: "wrap"
      }}
    >
      <input
        id="mc-discount"
        type="text"
        value={discountCode}
        maxLength={50}
        placeholder="Ange rabattkod"
        autoComplete="off"
        onChange={(e) => {
          setRewardChoice('')
          setDiscountCode(e.target.value.toUpperCase())
          setAppliedDiscount(null)
          setDiscountError("")
        }}
        style={{ flex: "1 1 170px" }}
      />

      <button
        type="button"
        className="mc-secondary"
        disabled={
          discountChecking ||
          isLoading ||
          !discountCode.trim()
        }
        onClick={applyDiscount}
      >
        {discountChecking ? "Kontrollerar…" : "Använd kod"}
      </button>
    </div>

    {discountError && (
      <p className="mc-error" role="alert">
        {discountError}
      </p>
    )}

    {appliedDiscount && (
      <p className="mc-hint" role="status">
        Rabattkod {appliedDiscount.code} tillagd.
        Slutpriset bekräftas vid betalningen.
      </p>
    )}
  </details>
)}

<div className="mc-reassurance">
  🔒 Säker betalning via Stripe
</div>

<div className="mc-actions">
  <button
    type="button"
    className="mc-secondary"
    onClick={() => setCheckoutStep(2)}
  >
    ← Tillbaka
  </button>

  <button
    type="submit"
    className="mc-primary"
    disabled={!canPay || discountChecking}
  >
    {isLoading
      ? "Öppnar betalningen…"
      : `Betala ${checkoutMoney(checkoutTotal)}`}

    <span aria-hidden="true">→</span>
  </button>
</div>

            </section>
          )}
        </main>

        <aside className="mc-summary" aria-label="Din orderöversikt">
          <div className="mc-summary-head">
            <h2>Din beställning</h2>
            <span>{totalQuantity} {totalQuantity === 1 ? "produkt" : "produkter"}</span>
          </div>
          <div className="mc-product-list">
            {cartPreview.map((item) => (
              <div key={item.id} className="mc-product-item mc-checkout-product-entry">
                <span>{item.quantity} × {item.name}</span>
                {item.isSolo && (
                  <small className="mc-checkout-custom-details">
                    {item.soloDescription}
                  </small>
                )}
                {item.isCustomized && (
                  <div className="mc-checkout-custom-details">
                    {item.invalid ? (
                      <small role="status" className="mc-checkout-custom-invalid">
                        {item.error || 'Anpassningen behöver uppdateras.'}
                      </small>
                    ) : (
                      <>
                        {item.removedIngredients.length > 0 && (
                          <small>Utan: {item.removedIngredients.join(', ')}</small>
                        )}
                        {item.extras.length > 0 && (
                          <small>
                            Extra: {item.extras.map(extra =>
                              `${extra.quantity} × ${extra.name}`
                            ).join(', ')}
                          </small>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
            {cartPreview.length === 0 && <p>Din varukorg är tom.</p>}
          </div>
          <div className="mc-summary-fulfillment" aria-live="polite">
            <span className="mc-option-icon"><CheckoutIcon type={deliveryMethod === "pickup" ? "bag" : "truck"} /></span>
            <div><span className="mc-summary-method">{getDeliveryMethodLabel()}</span>
              <strong>{hasSelectedTime ? `${dateLabel} · ${prettyTime(requestedTime)}` : "Tid väljs i kassan"}</strong>

            </div>
          </div>
          <div className="mc-price-lines">
            <div><span>Varor (inkl. moms)</span><strong className="mc-money">{checkoutMoney(total)}</strong></div>
            {productDiscount > 0 && <div><span>{selectedReward ? "Lojalitetsprogrammet" : `Rabatt (${appliedDiscount?.code || ""})`}</span><strong className="mc-money">−{checkoutMoney(productDiscount)}</strong></div>}
            <div><span>Varav moms (6 %)</span><span className="mc-money">{checkoutMoney(productDiscount > 0 ? discountedVat : vatAmount)}</span></div>
            {deliveryMethod === "delivery" && <div><span>Leverans</span><strong className={(!smartDeliveryEnabled || smartTerms?.eligible) && deliveryZone && deliveryFee > 0 ? "mc-money" : undefined}>{smartDeliveryEnabled && !smartTerms?.eligible ? (smartTerms ? "Minsta ordervärde gäller" : deliveryQuoteLoading ? "Beräknar…" : currentQuoteError?.status === "manual" ? "Planerad leverans" : quoteError ? (currentQuoteError?.status === "invalid" ? "Kontrollera adress" : "Tillfälligt otillgänglig") : "Beräknas vid adress") : deliveryZone ? (deliveryFee === 0 ? "Gratis" : checkoutMoney(deliveryFee)) : "Beräknas vid adress"}</strong></div>}
          </div>
          <div className="mc-summary-total"><span>{deliveryMethod === "delivery" && smartDeliveryEnabled && !smartTerms?.eligible ? "Varor (leverans ej inkluderad)" : "Totalt"}</span><strong className="mc-money">{checkoutMoney(checkoutTotal)}</strong></div>
          {deliveryMethod==="delivery" && smartDeliveryEnabled && !deliveryReady && checkoutStep>1 &&
            <p className="mc-error">Kontrollera adress och minsta ordervärde igen. <button type="button" onClick={()=>setCheckoutStep(1)}>Till leveransval</button></p>}
          {deliveryMethod === "delivery" && deliveryZone && !qualifiesForFreeDelivery && amountUntilFreeDelivery > 0 && (
            <p className="mc-free-delivery">{checkoutMoney(amountUntilFreeDelivery)} kvar till fri leverans {mobileFlow?<a href={(import.meta.env.VITE_MANILA_APP_PREVIEW==="true"?"manilacafe-preview":"manilacafe")+"://checkout"}>Till appen</a>:<Link to="/cart" onClick={saveDeliveryForCart}>Ändra varukorg</Link>}</p>
          )}
          {hasCustomizedEntries && (
            <p className="mc-checkout-estimate">
              Anpassade produktpriser är preliminära. Backend måste kontrollera
              valen och beräkna slutpriset före betalning.
            </p>
          )}
          {!mobileFlow&&<p className="mc-summary-note">Inga dolda avgifter. Du ser alltid totalen innan betalning.</p>}
        </aside>
      </div>
    </form>
  )
}
export default PlaceOrder


