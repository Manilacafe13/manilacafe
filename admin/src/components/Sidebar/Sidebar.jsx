import OrdersActiveCount from './OrdersActiveCount'
import ChatActiveCount from './ChatActiveCount'
import CustomerPlansCount from './CustomerPlansCount'

import React from 'react'
import './Sidebar.css'
import { assets } from '../../assets/assets'
import { NavLink } from 'react-router-dom'

const Sidebar = () => {
  return (
    <nav className='sidebar' aria-label='Administration'>
      <div className="sidebar-options">

        <NavLink to='/add' className="sidebar-option">
          <img src={assets.add_icon} alt="" />
          <p>Lägg till produkt</p>
        </NavLink>

        <NavLink to='/list' className="sidebar-option">
          <img src={assets.order_icon} alt="" />
          <p>Produkter</p>
        </NavLink>

        <NavLink to='/stickers' className="sidebar-option">
          <span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:'center',fontSize:20}}>🏷️</span>
          <p>Produktstickers</p>
        </NavLink>

        <NavLink to='/orders' className="sidebar-option">
          <img src={assets.order_icon} alt="" />
          <p>Beställningar</p>
          <OrdersActiveCount />
        </NavLink>

        <NavLink to='/delivery-lab' className="sidebar-option">
          <span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:'center',fontSize:20}}>↗</span>
          <p>Leveransanalys</p>
        </NavLink>

        <NavLink to='/future-products' className="sidebar-option">
          <img src={assets.add_icon} alt="" />
          <p>Framtida produkter</p>
        </NavLink>

        <NavLink to='/closures' className="sidebar-option">
          <span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:'center',fontSize:20}}>🗓</span>
          <p>Öppettider & stängningar</p>
        </NavLink>

        <NavLink to='/discounts' className="sidebar-option">
          <img src={assets.add_icon} alt="" />
          <p>Rabattkoder</p>
        </NavLink>

        <NavLink to="/customer-plans" className="sidebar-option" aria-label="Manila Business"><span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:"center"}}>▤</span><p>Manila Business</p><CustomerPlansCount /></NavLink>

        <NavLink to="/unlock-manila" className="sidebar-option"><span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:"center"}}>◎</span><p>Unlock Manila</p></NavLink>

        <NavLink to="/rewards" aria-label="Manila Rewards" className="sidebar-option"><span aria-hidden="true" style={{width:24,flexShrink:0,textAlign:"center"}}>🎁</span><p>Manila Rewards</p></NavLink>

        {/* ========================================
            MANILA CAFÉ LIVECHAT
        ======================================== */}

        <NavLink to='/livechat' className="sidebar-option">
          <span
            aria-hidden="true"
            style={{
              fontSize: '23px',
              width: '24px',
              textAlign: 'center',
              flexShrink: 0
            }}
          >
            💬
          </span>
          <p>Livechatt</p>
          <ChatActiveCount />
        </NavLink>

      </div>
    </nav>
  )
}

export default Sidebar
