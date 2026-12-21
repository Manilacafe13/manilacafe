import test from 'node:test'
import assert from 'node:assert/strict'
import {completeDeliveryAddress, queueDeliveryQuote, rememberDeliveryDraft, readDeliveryDraft, clearDeliveryDraft, DELIVERY_DEBOUNCE_MS} from '../src/utils/automaticDeliveryQuote.js'
import {activeDeliveryQuote, deliveryAddressKey, displayDeliveryTerms} from '../src/utils/deliveryQuoteView.js'
const address = {street:'Exempelgatan 12',zipcode:'414 80',city:'Göteborg'}

function fakeTimers() {
  let seq=0
  const jobs=new Map()
  return {jobs, schedule:(cb,ms)=>{jobs.set(++seq,{cb,ms});return seq},
    unschedule:id=>jobs.delete(id), run:async()=>{const pending=[...jobs.values()];jobs.clear();await Promise.all(pending.map(j=>j.cb()))}}
}

test('complete Swedish street address only, including spaced postal codes',()=>{
  assert.equal(completeDeliveryAddress(address),true)
  assert.equal(completeDeliveryAddress({...address,zipcode:'41480'}),true)
  for(const partial of [{street:''},{street:'Exempelgatan'},{street:'12'},{city:''},{city:'G'},{zipcode:'4148'},{zipcode:'414X0'}]) {
    assert.equal(completeDeliveryAddress({...address,...partial}),false)
  }
})
test('typing cancels the queued request; one request after pause',async()=>{
  const t=fakeTimers(), requests=[], results=[]
  const enqueue=target=>queueDeliveryQuote({address:target,schedule:t.schedule,unschedule:t.unschedule,
    request:async a=>{requests.push(a);return a.street},onResult:r=>results.push(r),onError:assert.fail})
  const cancel=enqueue(address)
  assert.equal([...t.jobs.values()][0].ms,DELIVERY_DEBOUNCE_MS)
  cancel()
  const changed={...address,street:'Exempelgatan 123'}
  enqueue(changed)
  assert.equal(requests.length,0)
  await t.run()
  assert.deepEqual(requests,[changed]);assert.deepEqual(results,[changed.street])
})
test('switching address or pickup aborts an in-flight call and ignores stale result',async()=>{
  const t=fakeTimers(), results=[]
  let resolve,signal
  const cancel=queueDeliveryQuote({address,schedule:t.schedule,unschedule:t.unschedule,
    request:(_a,s)=>{signal=s;return new Promise(r=>resolve=r)},onResult:r=>results.push(r),onError:assert.fail})
  const running=t.run()
  cancel()
  assert.equal(signal.aborted,true)
  resolve('old-address')
  await running
  assert.deepEqual(results,[])
})
test('network errors surfaced once, cancellation ignores errors',async()=>{
  const t=fakeTimers(), errors=[]
  queueDeliveryQuote({address,schedule:t.schedule,unschedule:t.unschedule,
    request:async()=>{throw new Error('test failure')},onResult:assert.fail,onError:e=>errors.push(e.message)})
  await t.run();await t.run()
  assert.deepEqual(errors,['test failure'])
  let reject
  const cancel=queueDeliveryQuote({address,schedule:t.schedule,unschedule:t.unschedule,
    request:()=>new Promise((_r,j)=>reject=j),onResult:assert.fail,onError:e=>errors.push(e.message)})
  const running=t.run();cancel();reject(new Error('stale'));await running
  assert.deepEqual(errors,['test failure'])
})
test('resume in memory only, cart thresholds recomputed without a new route request',()=>{
  const now=1000
  const quote={zoneId:'west',token:'signed',expiresAt:now+30*60*1000,
    policy:{distanceMeters:4000,maxMeters:5000,minimum:199,fee:59,freeFrom:449}}
  const record={key:deliveryAddressKey(address),quote}
  rememberDeliveryDraft({...address,email:'not-saved@example.com'},record,now)
  const saved=readDeliveryDraft(now+500)
  assert.deepEqual(saved.address,address)
  assert.equal(activeDeliveryQuote(saved.record,saved.address,now+500),quote)
  assert.equal(displayDeliveryTerms(quote,58.30).missing,140.70)
  assert.equal(displayDeliveryTerms(quote,199).fee,59)
  assert.equal(displayDeliveryTerms(quote,449).free,true)
  assert.equal(activeDeliveryQuote(record,{...address,street:'Exempelgatan 13'},now),null)
  assert.equal(readDeliveryDraft(now+15*60*1000),null)
  clearDeliveryDraft();assert.equal(readDeliveryDraft(now),null)
})
