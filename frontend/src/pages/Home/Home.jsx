
import React, { useContext, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import './Home.css'
import { useLandingSeo } from '../../utils/useLandingSeo'
import axios from 'axios'
import { StoreContext } from '../../context/StoreContext'
import { getVisibleRegularCartEntries } from '../../context/cartIntegrity.js'
import { availablePackages, packageTotal } from '../../utils/manilaPackages.js'

// Components
import Header from '../../components/Header/Header'
import ManilaPackages from '../../components/ManilaPackages/ManilaPackages'
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu'
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay'
import AboutUs from '../../components/AboutUs/AboutUs'
import CultureSection from '../../components/CultureSection/CultureSection'
import FutureProducts from '../../components/FutureProducts/FutureProducts'

const Home = () => {
  useLandingSeo('home')
  const { hash } = useLocation()
  const {url, food_list=[], cartItems={}, getCustomizedCartEntries, manilaSolo, vatRate=.06} = useContext(StoreContext) || {}
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(null)
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    axios.get(`${url}/api/loyalty/public`, {signal: controller.signal, timeout: 8000})
      .then(({data}) => { if (!controller.signal.aborted && data?.success === true) setLoyaltyEnabled(data.enabled === true) })
      .catch(() => {})
    return () => controller.abort()
  }, [url])
  const entries = [...getVisibleRegularCartEntries(cartItems,food_list),
    ...(typeof getCustomizedCartEntries === 'function' ? getCustomizedCartEntries() : [])]
  const hasPackages = !manilaSolo && !entries.some(e => e.invalidCustomization) &&
    availablePackages(food_list, entries).some(b => packageTotal(b.products,vatRate) !== null)
  useEffect(() => {
    if (!hash) return
    const id = hash.slice(1)
    if (!['manila-menu-navigation','manila-packages','meal-menu','explore-menu','drink-menu','big-size-display','food-display','culture','about-us','manila-more','footer'].includes(id)) return
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [hash, hasPackages, food_list.length])

  // ======================================================
  // CATEGORY STATES
  // ======================================================

  const [mealCategory, setMealCategory] = useState("All")
  const [dessertCategory, setDessertCategory] = useState("All")
  const [drinkCategory, setDrinkCategory] = useState("All")

  return (
    <main className="home">

      {/* ============================================== */}
      {/* HEADER */}
      {/* ============================================== */}

      <Header hasPackages={hasPackages} />
      <nav className="manila-menu-navigation" id="manila-menu-navigation" aria-label="Hitta i menyn">
        {hasPackages && <a className="manila-menu-package-link" href="#manila-packages">Paket <span aria-hidden="true">↓</span></a>}
        <a href="#meal-menu">Maträtter <span aria-hidden="true">↓</span></a>
        <a href="#explore-menu">Desserter <span aria-hidden="true">↓</span></a>
        <a href="#drink-menu">Drycker <span aria-hidden="true">↓</span></a>
      </nav>


      {/* ============================================== */}
      {/* BUILD YOUR MANILA BOX */}
      {/* ============================================== */}

      {/* Ordinarie varor i paket; Manila Solo är fortsatt avstängt. */}
      <ManilaPackages />


      {/* ============================================== */}
      {/* MATRÄTTER */}
      {/* ============================================== */}

      <ExploreMenu
        category={mealCategory}
        setCategory={setMealCategory}
        type="meals"
      />

      <FoodDisplay
        category={mealCategory}
        type="meals"
      />

      <CultureSection />


      {/* ============================================== */}
      {/* DESSERTER */}
      {/* ============================================== */}

      <ExploreMenu
        category={dessertCategory}
        setCategory={setDessertCategory}
        type="desserts"
      />

      <FoodDisplay
        category={dessertCategory}
        type="desserts"
      />


      {/* ============================================== */}
      {/* DRYCKER */}
      {/* ============================================== */}

      <ExploreMenu
        category={drinkCategory}
        setCategory={setDrinkCategory}
        type="drinks"
      />

      <FoodDisplay
        category={drinkCategory}
        type="drinks"
      />

      <FoodDisplay type="big-size" />


      {/* ============================================== */}
      {/* SEO / DISCOVERY */}
      {/* ============================================== */}

      <section className="home-seo-section">

        <h2>
          Filippinska maträtter, desserter & drycker
          i Göteborg
        </h2>

        <h3>
          En smak av Filippinerna
        </h3>

        <p>
          Upptäck Manila Café och filippinska smaker
          i Göteborg. Här hittar du klassiska maträtter,
          populära desserter som Mango Float, Ube Cake
          och Fruit Cup, samt vårt utbud av kaffedrycker.
        </p>

        <p>
          Beställ online för avhämtning eller leverans
          i Göteborg och upptäck traditionella maträtter,
          tropiska desserter och goda drycker.
        </p>

      </section>


      {/* ============================================== */}
      {/* VÅR HISTORIA */}
      {/* ============================================== */}

      <AboutUs />


      {/* ============================================== */}
      {/* FILIPPINSK KULTUR */}
      {/* ============================================== */}




      {/* ============================================== */}
      {/* FRAMTIDA PRODUKTER */}
      {/* ============================================== */}

      <FutureProducts />

      <section id="manila-more" className="manila-discover" aria-label="Upptäck mer av Manila Café">
        <Link to="/foretag" className="manila-discover-card manila-discover-business">
          <div className="manila-discover-copy">
            <h2>Manila Business</h2>
            <p>Kontorsfika, event, företagsleveranser och etableringssamarbeten.</p>
            <span className="manila-discover-cta">Se upplägg &amp; be om offert <span aria-hidden="true">→</span></span>
          </div>
        </Link>
        <Link to="/unlock-manila" className="manila-discover-card manila-discover-unlock">
          <div className="manila-discover-copy">
            <h2>Unlock Manila</h2>
            <p>Var vill du att vi etablerar oss nästa gång? Rösta eller tipsa om en plats.</p>
            <span className="manila-discover-cta">Rösta på ditt område <span aria-hidden="true">→</span></span>
          </div>
        </Link>
        <Link to="/lojalitetsprogram" className="manila-discover-card manila-discover-rewards">
          <div className="manila-discover-copy">
            <h2>Lojalitetsprogram</h2>
            <p>Digitalt stämpelkort med belöningar vid 5 och 10 stämplar.</p>
            {loyaltyEnabled!==true&&<span className="manila-discover-status">{loyaltyEnabled===false?'Inte aktivt ännu':'Se aktuell status'}</span>}
            <span className="manila-discover-cta">{loyaltyEnabled===true?'Se ditt stämpelkort':'Läs hur det fungerar'} <span aria-hidden="true">→</span></span>
          </div>
        </Link>
      </section>

    </main>
  )
}

export default Home
