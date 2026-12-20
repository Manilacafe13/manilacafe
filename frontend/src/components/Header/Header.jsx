import React, {useContext} from 'react'
import {StoreContext} from '../../context/StoreContext'
import {estimate,eligibleSlots,stockholmParts,preparationMinutes} from '../../context/availability.js'
import './Header.css'

const Header = () => {
  const {capacity,food_list=[]} = useContext(StoreContext) || {};
  const now=new Date(); const day=stockholmParts(now).date;
  const fast=food_list.find(p=>Number(p.sameDayStock)>0 && preparationMinutes(p)===15);
  const eta=estimate([{product:fast,quantity:1}],capacity || {},'frolunda');
  const pickup=fast && capacity && eligibleSlots(day,eta.pickup,now,0,capacity.closures || [])[0];
  const delivery=fast && capacity && eligibleSlots(day,eta.delivery,now,0,capacity.closures || [])[0];
  return (
    <header className="header header--delivery">
      <div className="header-contents">
        <span className="header-eyebrow">
          🇵🇭 MANILA CAFÉ · GÖTEBORG
        </span>

        <h1>
          Filippinsk mat & desserter, direkt till dig.
        </h1>

        <p className="header-intro">
          {pickup || delivery ? "Beställ idag – njut idag! Avhämtning och hemleverans när lager och tillagningstid tillåter." : "Välj dina favoriter och en tillgänglig dag i kassan."}
        </p>

        <div className="header-delivery-options">
          <div className="header-delivery-card">
            <span className="header-delivery-icon" aria-hidden="true">🚗</span>
            <strong>Hemleverans</strong>
            <span>Göteborg, Partille &amp; Kungsbacka</span>
            {delivery && <span>Från ca {delivery.split("-")[0]} · Tid efter adress</span>}
          </div>

          <div className="header-delivery-card">
            <span className="header-delivery-icon" aria-hidden="true">📍</span>
            <strong>Avhämtning</strong>
            <span>Mandolingatan 13, Västra Frölunda</span>
            {pickup && <span>Från ca {pickup.split("-")[0]}</span>}
          </div>
        </div>

        <a href="#manila-menu-navigation" className="header-order-btn">
          Se vår meny ↓
        </a>

        <p className="header-order-steps">
          Välj produkter → Lägg i varukorgen → Välj leveranssätt i kassan
        </p>
      </div>
    </header>
  )
}

export default Header