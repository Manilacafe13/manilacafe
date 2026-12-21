import React, { useContext } from 'react'
import { Link } from 'react-router-dom'
import { StoreContext } from '../../context/StoreContext'
import { menuPrice } from '../../utils/menuPricing.js'
import { discoverTastes, displayMoney } from '../../utils/manilaJourney.js'
import { productImage, productLink } from '../../utils/manilaMerchandising.js'
import { trackCheckoutEvent } from '../../analytics/analytics.js'
import './CultureSection.css'

export default function CultureSection() {
  const {food_list = [], url, vatRate = .06} = useContext(StoreContext) || {}
  const stories = discoverTastes(food_list)
  if (!stories.length) return null
  return (
    <section className="manila-taste-journey" id="culture" aria-labelledby="culture-title">
      <div className="manila-taste-heading">
        <h2 id="culture-title">Hitta din filippinska favorit</h2>
        <p>Från den lila uben till krispig turon och friska tropiska smaker.</p>
      </div>
      <div className="manila-taste-grid">
        {stories.map(({key,title,text,product}) => (
          <Link className="manila-taste-card" key={key} to={productLink(product)}
            onClick={() => { try { trackCheckoutEvent('manila_taste_select', {taste_key:key, product_name:product.name}) } catch {} }}>
            {productImage(product,url) && <img src={productImage(product,url)} alt="" loading="lazy" decoding="async" />}
            <div className="manila-taste-copy">
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="manila-taste-product">{product.name}</span>
              <span className="manila-taste-price">{displayMoney(menuPrice(product,vatRate))} <small>inkl. moms</small><span aria-hidden="true"> →</span></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
