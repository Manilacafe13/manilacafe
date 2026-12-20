import React, {useContext} from 'react'
import {StoreContext} from '../../context/StoreContext'
import {estimate,eligibleSlots,stockholmParts,preparationMinutes} from '../../context/availability.js'
import './Header.css'

const Header = ({hasPackages=false}) => {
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
          En smak av Filippinerna.
        </h1>

        <p className="header-intro">
          Filippinska maträtter, tropiska desserter och vår lila ube – direkt till dig i Göteborg.
          {' '}{pickup || delivery ? "Tillgängliga tider visas i kassan." : "Förbeställ till en tillgänglig dag."}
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

        <div className="header-journey-actions">
          <a href="#manila-menu-navigation" className="header-order-btn">Upptäck menyn ↓</a>
          {hasPackages && <a href="#manila-packages" className="header-package-btn">Våra paket →</a>}
        </div>
      </div>
    </header>
  )
}

export default Header