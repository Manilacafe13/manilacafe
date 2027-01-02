import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaOptions,normalizeArea,normalizeTip,formatAreaCounts,interestGoal} from '../services/unlockManila.js';
const requestId='130d53f4-1b54-4191-9b05-a75dfef4c1ab';
test('all area IDs are unique and valid',()=>{
  assert.equal(new Set(areaOptions.map(a=>a.id)).size,areaOptions.length);
  for(const area of areaOptions)assert.equal(normalizeArea(area.id),area.id);
});
test('rejects unknown and non-string areas',()=>{
  for(const area of ['unknown',null,{},['angered']])assert.throws(()=>normalizeArea(area));
});
test('counts are based on aggregate data, empty means zero',()=>{
  const results=formatAreaCounts([{_id:'angered',count:7},{_id:'unknown',count:100}]);
  assert.equal(results.find(a=>a.id==='angered').count,7);
  assert.equal(results.find(a=>a.id==='hisingen').count,0);
  assert.equal(results.reduce((sum,a)=>sum+a.count,0),7);
  assert.ok(results.every(a=>a.goal===interestGoal));
});
test('tip trims text and discards untrusted identity and status',()=>{
  assert.deepEqual(normalizeTip({area:'angered',place:'  Offentlig entré  ',notes:' Test ',requestId,reviewed:true,email:'test@example.com'}),{area:'angered',place:'Offentlig entré',notes:'Test',requestId});
});
test('tips reject empty, too long, invalid IDs and honeypots',()=>{
  for(const fields of [{place:''},{place:'x'.repeat(141)},{notes:'x'.repeat(351)},{requestId:'bad'},{website:'spam'},{area:'bad'}])assert.throws(()=>normalizeTip({area:'angered',place:'Offentlig plats',notes:'',requestId,...fields}));
});

