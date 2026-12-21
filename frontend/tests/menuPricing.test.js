import test from 'node:test';
import assert from 'node:assert/strict';
import {menuGross, splitGross as serverSplit, withMenuPrice} from '../../backend/utils/menuPricing.js';
import {menuPrice, configuredPrice, cartPrice, splitGross} from '../src/utils/menuPricing.js';
import {displayMoney} from '../src/utils/manilaJourney.js';
import {packageTotal} from '../src/utils/manilaPackages.js';
import {getVisibleRegularCartEntries} from '../src/context/cartIntegrity.js';
import {buildCustomizedCartEntries, customizationKey} from '../src/context/customizedCart.js';
const livePrices = [[129,137],[139,147],[75,80],[79,84],[57,60],[65,69],[60,64],[55,58],[315,334],[49,52],[50,53],[67,71],[45,48],[63,67]];
test('actual live catalogue prices become whole final prices, not display-only rounding',()=>{
  for (const [net,gross] of livePrices) {
    const product=withMenuPrice({price:net});
    assert.equal(menuGross(net),gross);assert.equal(menuPrice(product),gross);
    assert.equal(displayMoney(gross),gross+' kr');
    assert.equal(product.price,net);
  }
  assert.equal(menuGross(null),null);assert.equal(menuGross(0),0);assert.equal(menuGross(.01),1);
});
test('multiple products, package and included VAT agree exactly in server and client',()=>{
  const mango=withMenuPrice({price:55}), latte=withMenuPrice({price:60});
  assert.equal(packageTotal([mango,latte],.06),122);
  assert.deepEqual(cartPrice([{...mango,quantity:3}]),{total:174,vat:9.85,net:164.15});
  for (let q=1;q<=99;q++) {
    const total=q*58+q*64;
    assert.deepEqual(cartPrice([{...mango,quantity:q},{...latte,quantity:q}]),serverSplit(total));
    assert.deepEqual(splitGross(total-.73),serverSplit(total-.73));
  }
});
test('rounded price is server-controlled and extras multiply individually',()=>{
  const p=withMenuPrice({_id:'a'.repeat(24),price:55,customizations:{enabled:true,
    removableIngredients:[],extras:[{_id:'b'.repeat(24),name:'Extra',price:5,maxQuantity:10}]}});
  const extra=p.customizations.extras[0];
  assert.equal(configuredPrice(p,[{...extra,quantity:3}]),73);
  const items=getVisibleRegularCartEntries({[p._id]:2},[p]);
  assert.equal(cartPrice(items).total,116);
  const choice={productId:p._id,removedIngredientIds:[],extras:[{optionId:extra._id,quantity:3}],quantity:2};
  const entries=buildCustomizedCartEntries({[customizationKey(p._id,choice)]:choice},[p]);
  assert.equal(entries.length,1);assert.equal(entries[0].priceIncludingVat,73);
  assert.equal(cartPrice(entries).total,146);
  assert.equal(cartPrice([...items,...entries]).total,262);
});
test('old API deployment retains original aggregate calculation, not fake rounding',()=>{
  assert.equal(menuPrice({price:55}),58.3);
  assert.equal(cartPrice([{price:55,quantity:3}]).total,174.9);
  assert.equal(displayMoney(58.3),'58,30 kr');
});
