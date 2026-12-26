import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOffers,parseChats,signalsFor,needsChat,taskCounts,newSignals,notificationTarget} from '../src/inbox.ts';
import {createDemoClient} from '../src/demo.ts';
import {connectAdmin} from '../src/api.ts';
const id=n=>n.toString(16).padStart(24,'0');
const now='2026-12-26T14:00:00Z',later='2026-12-26T14:01:00Z';
const quote=(status='new')=>({_id:id(70),name:'Test',status,createdAt:now,updatedAt:now});
const chat=(messages,status='staff')=>({_id:id(80),customerName:'Test',status,messages,createdAt:now,lastMessageAt:later});
const msg=(role,n,at=now)=>({_id:id(n),role,text:'Test',at});
test('task counts are separate from unread activity; paid orders only',async()=>{
 const client=createDemoClient(new Date(now)),orders=await client.orders(),offers=await client.offers(),chats=await client.chats();
 assert.deepEqual(taskCounts(orders,offers,chats),{order:3,offer:1,chat:1});
 assert.ok(!signalsFor(orders,offers,chats).some(s=>s.targetId===orders[4].id));
 const seen=new Set(signalsFor(orders,offers,chats).map(s=>s.key));
 assert.deepEqual(newSignals(signalsFor(orders,offers,chats),seen),[]);
 assert.deepEqual(taskCounts(orders,offers,chats),{order:3,offer:1,chat:1});
});
test('only new customer messages signal; staff or bot replies do not create new alerts',()=>{
 const first=parseChats([chat([msg('customer',81)])]),second=parseChats([chat([msg('customer',81),msg('staff',82,later)])]),third=parseChats([chat([msg('customer',81),msg('staff',82,later),msg('customer',83,later),msg('bot',84,later)],'needs_staff')]);
 const seen=new Set(signalsFor([],[],first).map(s=>s.key));assert.equal(needsChat(first[0]),true);assert.equal(needsChat(second[0]),false);assert.equal(newSignals(signalsFor([],[],second),seen).length,0);assert.equal(newSignals(signalsFor([],[],third),seen).length,1);assert.equal(needsChat(third[0]),true);
});
test('initial and changed quote statuses do not duplicate notifications',()=>{
 const seen=new Set(signalsFor([],parseOffers([quote()]),[]).map(s=>s.key));assert.equal(newSignals(signalsFor([],parseOffers([quote('contacted')]),[]),seen).length,0);assert.equal(taskCounts([],parseOffers([quote('contacted')]),[]).offer,0);
});
test('demo simulates all three signals, only local records change',async()=>{
 const c=createDemoClient(new Date(now)),seen=new Set(signalsFor(await c.orders(),await c.offers(),await c.chats()).map(s=>s.key));
 for(const k of ['order','offer','chat'])c.simulate(k);
 const added=newSignals(signalsFor(await c.orders(),await c.offers(),await c.chats()),seen);assert.deepEqual(added.map(s=>s.kind).sort(),['chat','offer','order']);
});
test('external notification route accepts only known kind and validated target ID',()=>{assert.deepEqual(notificationTarget({kind:'chat',targetId:id(80)}),{kind:'chat',targetId:id(80)});assert.equal(notificationTarget({kind:'unknown',targetId:id(80)}),null);assert.equal(notificationTarget({kind:'order',targetId:'../../login'}),null);});
test('real inbox uses protected existing endpoints and bare chat response',async()=>{
 const calls=[];const fetcher=async(url,options)=>{let {pathname,search}=new URL(url);calls.push({pathname,search,headers:options.headers});let data;let status=200;
 if(pathname==='/api/admin/login')data={success:true,token:'fixture',user:{name:'Test'}};
 else if(pathname==='/api/admin/verify')data={success:true,user:{role:'admin',isAdmin:true}};
 else if(pathname==='/api/customer-plans/admin')data={success:true,items:[quote()],total:1};
 else if(pathname==='/api/chat/staff/conversations')data=[chat([msg('customer',81)])];
 else if(pathname==='/api/admin/mobile-push'){status=404;data={success:false};}
 else throw Error('unexpected path');
 return new Response(JSON.stringify(data),{status});};
 const c=await connectAdmin('test','test',{base:'https://example.test',fetcher});
 assert.equal((await c.offers())[0].id,id(70));assert.equal((await c.chats())[0].id,id(80));assert.equal(await c.pushAvailable(),false);assert.ok(calls.slice(1).every(r=>r.headers.Authorization==='Bearer fixture'));
});
