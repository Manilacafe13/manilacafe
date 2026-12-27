import test from 'node:test';
import assert from 'node:assert/strict';
import {accountOrder} from '../services/mobileAccount.js';
import {catalogPatch} from '../services/mobileCatalog.js';
import {menuGross} from '../utils/menuPricing.js';
const owner='a12345678901234567890123';
const row={_id:'b12345678901234567890123',userId:owner,payment:true,requestedDate:'2026-12-27',requestedTime:'16:00',deliveryMethod:'pickup',status:'Förbereds',amount:65,items:[{name:'Ube cheesecake',quantity:1,secret:'hidden'}],address:{street:'private'},stripeSessionId:'never-disclose'};
test('account only returns owner paid orders with allowlisted fields',()=>{
 const options={key:'isolated-test-key',now:new Date('2026-12-27')};
 assert.equal(accountOrder({...row,payment:false},owner,options),null);
 assert.equal(accountOrder(row,'c12345678901234567890123',options),null);
 const view=accountOrder(row,owner,options);
 assert.equal(view.reference,'67890123');assert.ok(view.code);assert.equal(view.tracking.status,'Förbereds');
 assert.deepEqual(view.items,[{name:'Ube cheesecake',quantity:1}]);
 assert.ok(!JSON.stringify(view).includes('never-disclose')&&!JSON.stringify(view).includes('private')&&!JSON.stringify(view).includes('hidden'));
});
test('catalog editing preserves customer gross price, rejects invalid input',()=>{
 const draft={name:'Ube cheesecake',description:'Dessert',category:'Desserts',priceIncludingVat:65,preparationMinutes:10,archived:false,expectedUpdatedAt:'2026-12-27T11:00:00Z'};
 const patch=catalogPatch(draft);assert.ok(patch);assert.equal(menuGross(patch.data.price),65);
 for(const d of [{priceIncludingVat:65.3},{preparationMinutes:-1},{expectedUpdatedAt:'invalid'},{archived:'false'},{description:''}])assert.equal(catalogPatch({...draft,...d}),null);
});
