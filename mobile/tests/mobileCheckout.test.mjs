import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePending,parseStatus} from '../src/mobileCheckout.ts';
const key='a'.repeat(43),id='1234567890abcdef12345678',origin='https://www.manilacafe.se';
const good={readKey:key,handoffUrl:origin+'/mobilkassa#'+key,expiresAt:'2026-12-30T12:00:00Z'};
test('mobile handoff permits only configured HTTPS origin',()=>{
 assert.equal(parsePending(good,origin,[]).readKey,key);
 assert.throws(()=>parsePending({...good,handoffUrl:'https://evil.example/mobilkassa#'+key},origin,[]));
 assert.throws(()=>parsePending({...good,handoffUrl:origin+'/mobilkassa?secret=1#'+key},origin,[]));
});
test('paid status requires a valid private tracking link and matching reference',()=>{
 const tracking={reference:'12345678',method:'pickup',date:'2026-12-26',time:'16:00',status:'Förbereds',contactPhone:'076-222 63 93'};
 const trackingLink=origin+'/sparning#v1.'+id+'.1800000000.'+key;
 assert.equal(parseStatus({state:'paid',tracking,trackingLink}).saved.order.status,'Förbereds');
 assert.throws(()=>parseStatus({state:'paid',tracking}));
 assert.throws(()=>parseStatus({state:'paid',tracking:{...tracking,reference:'AAAAAAAA'},trackingLink}));
 assert.deepEqual(parseStatus({state:'pending'}),{state:'pending'});
});
