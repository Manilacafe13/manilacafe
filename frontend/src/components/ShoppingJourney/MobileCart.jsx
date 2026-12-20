import React, { useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { StoreContext } from '../../context/StoreContext'
import { getCartBadgeCount } from '../../context/cartIntegrity.js'
import './ShoppingJourney.css'

export default function MobileCart({showLogin=false}) {
  const {cartItems={}, customizedCartItems={}, manilaSolo, food_list=[]} = useContext(StoreContext)
  const {pathname} = useLocation()
  const count = getCartBadgeCount({cartItems,customizedCartItems,manilaSolo,foodList:food_list})
  const browsing = pathname === '/' || /^\/(dessert|matratt|big-size)\//.test(pathname)
  if (!browsing || !count || showLogin) return null
  return <Link className="manila-mobile-cart" to="/cart">
    <span className="manila-mobile-cart-count">{count > 99 ? '99+' : count}</span>
    <strong>Visa varukorgen</strong><span aria-hidden="true">→</span>
  </Link>
}
