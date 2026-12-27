import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAppStats,demoAppStats} from '../src/appStats.ts';
import {createDemoClient} from '../src/demo.ts';
test('stats distinguishes unavailable from zero, refuses inconsistent data',()=>{
 assert.deepEqual(parseAppStats({enabled:false}),{enabled:false});assert.throws(()=>parseAppStats({}));const r=demoAppStats(new Date('2026-12-27T12:00:00Z'));
 assert.deepEqual(parseAppStats(r),r);
 assert.throws(()=>parseAppStats({...r,byPlatform:{...r.byPlatform,ios:{...r.byPlatform.ios,active30:9999}}}));
});
test('demo stats do not use server',async()=>{
 const stats=await createDemoClient(new Date('2026-12-27T12:00:00Z')).appStats();assert.equal(stats.enabled,true);assert.equal(stats.daily.length,14);
});
