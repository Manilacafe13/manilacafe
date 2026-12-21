import React, { useContext, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { StoreContext } from '../../context/StoreContext';
import { getVisibleRegularCartEntries } from '../../context/cartIntegrity.js';
import { availablePackages, packageTotal, addPackageItems } from '../../utils/manilaPackages.js';
import { productImage, productLink } from '../../utils/manilaMerchandising.js';
import { trackCheckoutEvent } from '../../analytics/analytics.js';
import './ManilaPackages.css';

const money = amount => amount.toLocaleString('sv-SE', {
  minimumFractionDigits:Number.isInteger(amount) ? 0 : 2, maximumFractionDigits:2
});

export default function ManilaPackages() {
  const { food_list = [], cartItems = {}, getCustomizedCartEntries, manilaSolo,
    addToCart, vatRate = 0.06, url } = useContext(StoreContext);
  const lock = useRef(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const entries = [
    ...getVisibleRegularCartEntries(cartItems, food_list),
    ...(typeof getCustomizedCartEntries === 'function' ? getCustomizedCartEntries() : [])
  ];
  const bundles = !manilaSolo && !entries.some(e => e.invalidCustomization)
    ? availablePackages(food_list, entries).filter(b => packageTotal(b.products, vatRate) !== null)
    : [];

  const add = async key => {
    if (lock.current || typeof addToCart !== 'function') return;
    const bundle = bundles.find(b => b.key === key);
    if (!bundle) return;
    lock.current = true;
    setBusy(key);
    setError(false);
    setMessage('');
    try {
      const result = await addPackageItems(bundle.products, addToCart);
      setError(!result.success);
      if (result.success) {
        try {
          trackCheckoutEvent('manila_package_add', {
            package_key: bundle.key, item_count: bundle.products.length,
            added_value: packageTotal(bundle.products, vatRate), currency: 'SEK'
          });
        } catch { /* Analytics must never affect the cart. */ }
      }
      setMessage(result.success ? bundle.title + ' har lagts i varukorgen.' :
        'Kontrollera varukorgen. Några produkter kan ha lagts till.');
    } catch {
      setError(true);
      setMessage('Kontrollera varukorgen innan du försöker igen.');
    } finally {
      lock.current = false;
      setBusy('');
    }
  };

  if (!bundles.length && !message) return null;
  return (
    <section className="manila-packages" id="manila-packages" aria-labelledby="manila-packages-heading">
      <div className="manila-packages-heading">
        <h2 id="manila-packages-heading">Manila-paket</h2>
        <p>Mat, dessert eller något att dricka – välj en färdig kombination till ordinarie pris.</p>
      </div>
      {bundles.length > 0 && <div className="manila-packages-grid">
        {bundles.map(bundle => (
          <article className="manila-package-card" key={bundle.key}>
            <div className="manila-package-detail">
              <h3>{bundle.title}</h3>
              <p>{bundle.description}</p>
              <ul className="manila-package-products">
                {bundle.products.map(product => (
                  <li key={product._id}>
                    <Link to={productLink(product)}>
                      {productImage(product,url) && <img src={productImage(product,url)} alt="" loading="lazy" />}
                      <span>{product.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="manila-package-bottom">
              <div><strong>{money(packageTotal(bundle.products,vatRate))} kr</strong><small>inkl. moms</small></div>
              <button type="button" disabled={Boolean(busy) || typeof addToCart !== 'function'}
                aria-label={`Lägg till ${bundle.title} i varukorgen`} onClick={() => add(bundle.key)}>
                {busy === bundle.key ? 'Lägger till…' : '+ Lägg till paket'}
              </button>
            </div>
          </article>
        ))}
      </div>}
      {bundles.length > 0 && <p className="manila-package-note">Varorna läggs som vanliga produkter i standardutförande och kan tas bort separat i varukorgen.</p>}
      {message && <div role="status" className={`manila-package-feedback${error ? ' is-error' : ''}`}>
        <span>{message}</span><Link to="/cart">Visa varukorg →</Link>
      </div>}
    </section>
  );
}
