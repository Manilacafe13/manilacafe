import React, { useContext, useState } from 'react'
import './Navbar.css'
import { openingHours, stockholmParts, isBusinessOpen } from '../../context/availability.js'
import { assets } from '../../assets/assets'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { StoreContext } from '../../context/StoreContext'
import { getCartBadgeCount } from '../../context/cartIntegrity.js'

// Visa bara betalningsmetoder som finns eller tydligt markeras som kommande.
// Billie är aktiverat. Swish-ansökan väntar fortfarande på godkännande.
const paymentOptions = [
  { id: 'visa', name: 'Visa', logo: '/payments/visa.svg' },
  { id: 'mastercard', name: 'Mastercard', logo: '/payments/mastercard.svg' },
  { id: 'klarna', name: 'Klarna', logo: '/payments/klarna.svg' },
  { id: 'billie', name: 'Billie', logo: '/payments/billie.svg', note: 'För företag' },
  { id: 'swish', name: 'Swish', note: 'Kommer snart', pending: true }
]

const Navbar = ({ setShowLogin }) => {
  const [businessNow, setBusinessNow] = useState(() => new Date())

  React.useEffect(() => {
    const timer = setInterval(() => setBusinessNow(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  const { cartItems = {}, customizedCartItems = {}, food_list = [], manilaSolo, token, signOut, capacity } = useContext(StoreContext)
  const closures = capacity?.closures || []
  const local = stockholmParts(businessNow)
  const hours = openingHours(local.date)
  const [hour, minute] = local.time.split(':').map(Number)
  const currentMinute = hour * 60 + minute

  const businessOpen = Boolean(capacity && isBusinessOpen(businessNow,closures))
  const closeMinute = Math.min(hours?.close ?? 1440, ...closures.filter(c=>c.date===local.date && c.start>currentMinute).map(c=>c.start))
  const closingLabel = `${String(Math.floor(closeMinute/60)%24).padStart(2,'0')}.${String(closeMinute%60).padStart(2,'0')}`

  const [menu, setMenu] = useState('home')
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  const hasBigSize = food_list.some(
    item => String(item.category || '')
      .trim().toLowerCase() === 'big size'
  )

  const navigate = useNavigate()
  const location = useLocation()

  const cartCount = getCartBadgeCount({
    cartItems, customizedCartItems, manilaSolo, foodList: food_list
  })

  const handleMenuClick = (menuName) => {
    setMenu(menuName)
    setShowProfileMenu(false)
  }

  const handleLogoClick = () => {
    setMenu('home')
    setShowProfileMenu(false)

    if (location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const goToSection = (sectionId, menuName) => {
    setMenu(menuName)
    setShowProfileMenu(false)

    if (location.pathname === '/') {
      const section = document.getElementById(sectionId)

      if (section) {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      return
    }

    navigate(`/#${sectionId}`)
  }

  const logout = () => {
    signOut()
    setShowProfileMenu(false)
    setMenu('home')
    navigate('/')
  }

  const goToOrders = () => {
    setShowProfileMenu(false)
    navigate('/myorders')
  }

  return (
    <>
      {/* Tydliga leveransområden */}
      <div
        className="delivery-area-banner"
        role="region"
        aria-label="Leverans och avhämtning"
      >
        <div className="delivery-area-main">
          <span aria-hidden="true">🚗</span>
          <span>
            <strong>HEMLEVERANS</strong> TILL GÖTEBORG, PARTILLE & KUNGSBACKA
          </span>
        </div>
        <div className="delivery-area-pickup">
          📍 Avhämtning i Västra Frölunda
        </div>
      </div>

      <div style={{
        textAlign: "center",
        padding: "8px 12px",
        fontSize: "13px",
        lineHeight: 1.5
      }}>
        <strong style={{
          color: businessOpen ? "#15803d" : "#b91c1c"
        }}>
          {!capacity ? "Kontrollerar öppettider…" : businessOpen ? "● Öppet nu" : "● Stängt just nu"}
        </strong>
        {" · "}
        {businessOpen
          ? `Stänger ${closingLabel}`
          : "Förbeställ gärna"}
        {" · "}
        <a href="#footer" onClick={event => {
          event.preventDefault()
          goToSection("footer", "contact-us")
        }}>
          Öppettider
        </a>
      </div>

      {/* Betalningsbanner */}
      <div
        className="payment-banner"
        role="region"
        aria-label="Betalningsalternativ hos Manila Café"
      >
        <span className="payment-banner-sr-only">
          Betala tryggt med Visa, Mastercard eller Klarna.
          Billie finns för företag. Swish kommer snart.
        </span>

        <div className="payment-banner-track" aria-hidden="true">
          {[0].map((copy) => (
            <div className="payment-banner-group" key={copy}>
              <span className="payment-banner-intro">
                <span className="payment-banner-icon">✦</span>
                Trygg betalning
              </span>

              {paymentOptions.map((option) => (
                <span
                  className={`payment-banner-option${option.pending ? ' payment-banner-option--pending' : ''}`}
                  key={`${copy}-${option.id}`}
                >
                  {option.logo ? (
                    <span className="payment-banner-logo-wrap">
                      <img
                        className={`payment-banner-logo payment-banner-logo--${option.id}`}
                        src={option.logo}
                        alt=""
                        loading="eager"
                      />
                    </span>
                  ) : (
                    <span className="payment-banner-name">
                      {option.name}
                    </span>
                  )}

                  {option.note && (
                    <span className="payment-banner-note">
                      {option.note}
                    </span>
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <nav className="navbar">
        {/* LOGO */}
        <Link
          to="/"
          onClick={handleLogoClick}
          className="navbar-logo-link"
          aria-label="Manila Café – gå till startsidan"
        >
          <img src={assets.logo} alt="Manila Café" className="logo" decoding="async" />
        </Link>

        {/* NAVIGATION */}
        <div className="navbar-menu">
          <Link
            to="/"
            onClick={handleLogoClick}
            className={menu === 'home' ? 'active' : ''}
          >
            Hem
          </Link>

          <button
            type="button"
            onClick={() => goToSection('manila-menu-navigation', 'menu')}
            className={menu === 'menu' ? 'active' : ''}
          >
            Meny
          </button>

          {hasBigSize && (
            <button
              type="button"
              onClick={() =>
                goToSection('big-size-display', 'big-size')
              }
              className={menu === 'big-size' ? 'active' : ''}
            >
              Big Size
            </button>
          )}

          <button
            type="button"
            onClick={() => goToSection('about-us', 'about-us')}
            className={menu === 'about-us' ? 'active' : ''}
          >
            Om oss
          </button>

          <button
            type="button"
            onClick={() => goToSection('footer', 'contact-us')}
            className={menu === 'contact-us' ? 'active' : ''}
          >
            Kontakta oss
          </button>
        </div>

        {/* HÖGERSIDA */}
        <div className="navbar-right">

          <div className="navbar-search-icon">
            <Link
              to="/cart"
              onClick={() => setShowProfileMenu(false)}
              aria-label={`Öppna varukorgen${cartCount > 0 ? `, ${cartCount} produkter` : ""}`}
            >
              <img src={assets.basket_icon} alt="" aria-hidden="true" />
            </Link>

            {cartCount > 0 && (
              <span className="dot">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </div>

          {!token ? (
            <button
              type="button"
              className="login-button"
              onClick={() => setShowLogin(true)}
            >
              Logga in
            </button>
          ) : (
            <div className="navbar-profile">
              <button
                type="button"
                className="profile-button"
                onClick={() => setShowProfileMenu((prev) => !prev)}
                aria-label="Öppna profilmeny"
                aria-expanded={showProfileMenu}
              >
                <img
                  src={assets.profile_icon}
                  alt=""
                  aria-hidden="true"
                  className="profile-icon"
                />
              </button>

              {showProfileMenu && (
                <div className="nav-profile-dropdown">
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    onClick={goToOrders}
                  >
                    <span className="profile-dropdown-icon" aria-hidden="true">
                      📦
                    </span>
                    <span>Mina beställningar</span>
                  </button>

                  <button type="button" className="profile-dropdown-item" onClick={() => {setShowProfileMenu(false);navigate('/lojalitetsprogram')}}>
                    <span className="profile-dropdown-icon" aria-hidden="true">🎁</span><span>Lojalitetsprogram</span>
                  </button>
                  <div className="profile-dropdown-line" />

                  <button
                    type="button"
                    className="profile-dropdown-item logout-button"
                    onClick={logout}
                  >
                    <span className="profile-dropdown-icon" aria-hidden="true">
                      ↪
                    </span>
                    <span>Logga ut</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>
      {!['/cart','/order','/verify'].includes(location.pathname) && <nav className="manila-special-nav" aria-label="Företag, nya platser och lojalitetsprogram">
        <Link to="/foretag" aria-current={location.pathname==='/foretag'?'page':undefined} onClick={()=>setShowProfileMenu(false)}>Företag &amp; samarbete</Link>
        <Link to="/unlock-manila" aria-current={location.pathname==='/unlock-manila'?'page':undefined} onClick={()=>setShowProfileMenu(false)}>Unlock Manila</Link>
        <Link to="/lojalitetsprogram" aria-current={location.pathname==='/lojalitetsprogram'?'page':undefined} onClick={()=>setShowProfileMenu(false)}>Lojalitetsprogram</Link>
      </nav>}
    </>
  )
}

export default Navbar
