import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.wellnessRemote={owner:'owner-sync',rows:new Map(),fail:false,beforeWrite:null};
const authStub=`export const supabase={auth:{getSession:async()=>({data:{session:{user:{id:globalThis.wellnessRemote.owner}}}})},rpc:async(name,args)=>{const r=globalThis.wellnessRemote;if(r.fail)return{error:{code:'NETWORK'}};if(r.beforeWrite){const work=r.beforeWrite;r.beforeWrite=null;await work()}const old=r.rows.get(args.p_id);if(!old||old.data.updatedAt<=args.p_data.updatedAt)r.rows.set(args.p_id,{id:args.p_id,kind:args.p_kind,data:args.p_data});return{error:null}},from:()=>({select(){return this},eq(k,v){this.owner=v;return this},order(){return this},gte(){return this},or(){return this},async limit(){return{data:[...globalThis.wellnessRemote.rows.values()].filter(r=>r.data.owner===this.owner).map(r=>({...r,updated_at:new Date().toISOString()})),error:null,status:200}}})};`;
const stubs={
 'react-native':`export const Platform={OS:'ios'};`,
 expo:`export const requireNativeModule=()=>({excludeAsync:async()=>0});`,
 'expo-crypto':`export {randomUUID} from 'node:crypto';`,
 'expo-sqlite':`import {DatabaseSync} from 'node:sqlite'; const connection=new DatabaseSync(':memory:'); const tx={async execAsync(sql){connection.exec(sql)},async runAsync(sql,...params){return connection.prepare(sql).run(...params)},async getFirstAsync(sql,...params){return connection.prepare(sql).get(...params)??null},async getAllAsync(sql,...params){return connection.prepare(sql).all(...params)},async withExclusiveTransactionAsync(work){connection.exec('BEGIN IMMEDIATE');try{await work(tx);connection.exec('COMMIT')}catch(e){connection.exec('ROLLBACK');throw e}}};export async function openDatabaseAsync(){return tx;}`
};
registerHooks({resolve(specifier,context,next){if(specifier in stubs)return {url:`test-stub:${specifier}`,shortCircuit:true};return next(specifier,context);},load(url,context,next){if(url.endsWith('/src/features/auth/client.ts'))return{format:'module',source:authStub,shortCircuit:true};if(url.startsWith('test-stub:'))return{format:'module',source:stubs[url.slice(10)],shortCircuit:true};return next(url,context);}});
const {saveDocument,listDocuments,changeDocument,removeDocument}=await import('../src/features/wellness/store.ts');
const {insertActivity,getActivity}=await import('../src/features/activity/store.ts');
const {newActivity}=await import('../src/features/activity/model.ts');
const {saveMeal}=await import('../src/features/nutrition/service.ts');
const {unknownNutrients}=await import('../src/features/nutrition/model.ts');
const food={id:'oats',name:'Aveia de teste',brand:'',basis:'g',basisAmount:100,nutrients:{...unknownNutrients(),kcal:380,protein:13},servingAmount:40,servingLabel:'porção',source:'manual',favorite:false};
test('real SQLite transactions isolate owners, preserve concurrent edits and keep soft deletions',async()=>{
 const first=await saveMeal('owner-a',{date:'2026-10-21',meal:'breakfast',food,amount:40});
 assert.equal((await listDocuments('owner-b')).length,0);
 await assert.rejects(changeDocument(first.id,'owner-b','meal',e=>e));
 await assert.rejects(saveDocument('owner-b','meal',first.data,first.id));
 await Promise.all([changeDocument(first.id,'owner-a','meal',e=>({...e,amount:e.amount+10})),changeDocument(first.id,'owner-a','meal',e=>({...e,amount:e.amount+20}))]);
 assert.deepEqual((await listDocuments('owner-a','meal')).map(d=>d.id),[first.id]);assert.ok((await listDocuments('owner-a','food')).every(d=>d.kind==='food'));
 let entry=(await listDocuments('owner-a')).find(d=>d.id===first.id);assert.equal(entry.data.amount,70);
 await removeDocument(first.id,'owner-a');assert.ok((await listDocuments('owner-a')).find(d=>d.id===first.id).deletedAt);
});

test('outbox retries failure, preserves edits made during upload, and accepts a newer remote copy',async()=>{
 const {syncWellness}=await import('../src/features/wellness/sync.ts');
 const {db}=await import('../src/features/activity/store.ts');
 const c=await db(),remote=globalThis.wellnessRemote;
 const d=await saveDocument('owner-sync','water',{date:'2026-10-21',amountMl:250});
 remote.fail=true;await assert.rejects(syncWellness('owner-sync'));assert.equal((await c.getFirstAsync('SELECT dirty FROM wellness_documents WHERE id=?',d.id)).dirty,1);
 remote.fail=false;remote.beforeWrite=()=>changeDocument(d.id,'owner-sync','water',w=>({...w,amountMl:500}));
 await syncWellness('owner-sync');assert.equal((await c.getFirstAsync('SELECT dirty FROM wellness_documents WHERE id=?',d.id)).dirty,1);
 assert.equal((await listDocuments('owner-sync'))[0].data.amountMl,500);
 await syncWellness('owner-sync');assert.equal((await c.getFirstAsync('SELECT dirty FROM wellness_documents WHERE id=?',d.id)).dirty,0);assert.equal(remote.rows.get(d.id).data.data.amountMl,500);
 const local=(await listDocuments('owner-sync'))[0];await changeDocument(d.id,'owner-sync','water',w=>({...w,amountMl:600}));
 remote.rows.set(d.id,{id:d.id,kind:'water',data:{...local,updatedAt:local.updatedAt+10000,data:{...local.data,amountMl:750}}});
 await syncWellness('owner-sync');assert.equal((await listDocuments('owner-sync'))[0].data.amountMl,750);
 remote.owner='different-account';await changeDocument(d.id,'owner-sync','water',w=>({...w,amountMl:800}));await syncWellness('owner-sync');assert.equal(remote.rows.get(d.id).data.data.amountMl,750);
});
