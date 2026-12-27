import test from 'node:test';
import assert from 'node:assert/strict';
import {stockholmExpiry,minuteFromInput,validClosure,validateCatalog,validateDiscount,validateLoyalty} from '../src/management.ts';
test('Stockholm closure and campaign dates handle invalid dates and summer time',()=>{
 assert.equal(minuteFromInput('24:00',true),1440);
 assert.equal(minuteFromInput('24:00'),null);
 assert.equal(validClosure({date:'2027-02-31',start:600,end:700,message:''}),false);
 assert.equal(stockholmExpiry('2027-06-01'),'2027-06-01T23:59:59+02:00');
 assert.equal(stockholmExpiry('2027-01-01'),'2027-01-01T23:59:59+01:00');
 assert.equal(stockholmExpiry('2027-02-31'),'invalid');
});
test('management forms refuse invalid product, discount and loyalty settings',()=>{
 const product={name:'Sago',description:'Drink',category:'Drinks',priceIncludingVat:55,preparationMinutes:10,archived:false};
 assert.doesNotThrow(()=>validateCatalog(product));
 assert.throws(()=>validateCatalog({...product,priceIncludingVat:55.5}));
 assert.throws(()=>validateDiscount({code:'TEST',type:'percentage',value:110,minOrderAmount:0,usageLimit:null,expiresAt:null}));
 assert.throws(()=>validateLoyalty({enabled:true,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[],secondProducts:[]}));
});
