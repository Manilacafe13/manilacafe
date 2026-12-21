
import React, { useContext, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import './Home.css'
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
  const { hash } = useLocation()
  const {food_list=[], cartItems={}, getCustomizedCartEntries, manilaSolo, vatRate=.06} = useContext(StoreContext) || {}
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
        <a href="#manila-more">Mer <span aria-hidden="true">↓</span></a>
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

      <section id="manila-more" className="manila-more" aria-label="Mer från Manila Café">
        <h2>Mer från Manila</h2>
        <div className="manila-more-links">
          <Link to="/rewards"><strong>Manila Rewards</strong><span>Ditt stämpelkort och dina belöningar</span><span aria-hidden="true">→</span></Link>
          <Link to="/prenumeration"><strong>Vecko- & månadsplaner</strong><span>Dina favoriter, återkommande</span><span aria-hidden="true">→</span></Link>
          <Link to="/foretag"><strong>För företag</strong><span>Fika, event & samarbeten</span><span aria-hidden="true">→</span></Link>
        </div>
      </section>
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

    </main>
  )
}

export default Home
