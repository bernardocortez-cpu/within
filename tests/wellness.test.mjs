import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newActivity, transition, withIndoorDistance, appendFix, elapsedMs } from '../src/features/activity/model.ts';
import { validRemoteActivity } from '../src/features/activity/validation.ts';
import { emptySet, validateSet } from '../src/features/strength/model.ts';
import { REPDB_EXERCISES } from '../src/features/strength/repdb.ts';
import { unknownNutrients, entryNutrients, totalNutrients, recipeFood, validateFood, validDateKey, validateNutritionSettings } from '../src/features/nutrition/model.ts';
import { toFood as foodFromOpenFoodFacts } from '../src/features/nutrition/openfoodfacts.ts';
import { validWellnessDocument } from '../src/features/wellness/validation.ts';
const start=Date.UTC(2026,9,21,10),owner='owner';
const food={id:'test-food',name:'Aveia',brand:'',basis:'g',basisAmount:100,nutrients:{...unknownNutrients(),kcal:380,protein:13,carbs:60,fat:7},servingAmount:40,servingLabel:'porção',source:'manual',favorite:false};
const exercise={id:'squat',name:'Agachamento',muscle:'Quadríceps',equipment:'Barra',mode:'load-reps'};
const set={...emptySet('set'),loadKg:50,reps:10,completed:true};
const item={id:'exercise',exercise,sets:[set],restSec:90,superset:'',notes:''};
const doc=(kind,data)=>({id:'id',owner,kind,data,updatedAt:start,deletedAt:null,version:1});
test('indoor timer rejects GPS and retains unknown distance through pause, restart, finish and sync',()=>{
 let a={...newActivity('id',owner,'run',start),environment:'indoor',source:'timer',distanceKnown:false};
 assert.equal(appendFix(a,{latitude:38,longitude:-9,timestamp:start+10000,accuracy:3,altitude:1,altitudeAccuracy:1,speed:2},start+10000),null);
 a=transition(a,'pause',start+60000);a=transition(JSON.parse(JSON.stringify(a)),'resume',start+120000);a=transition(a,'finish',start+180000);
 assert.equal(elapsedMs(a),120000);a=withIndoorDistance(a,null);assert.equal(a.distanceKnown,false);assert.equal(a.pointCount,0);assert.equal(validRemoteActivity(a,'id',owner),true);
 const entered=withIndoorDistance(a,0.4);assert.equal(entered.distanceM,400);assert.equal(entered.distanceKnown,true);
 for(const value of [NaN,Infinity,-1,501,100])assert.throws(()=>withIndoorDistance(a,value));
 assert.throws(()=>withIndoorDistance({...a,environment:'outdoor'},1));
});
test('exercise catalogue has stable unique identities and modes',()=>{
 assert.ok(REPDB_EXERCISES.length>=700);assert.equal(new Set(REPDB_EXERCISES.map(e=>e.id)).size,REPDB_EXERCISES.length);
 for(const e of REPDB_EXERCISES)assert.equal(validWellnessDocument(doc('exercise',e),owner,'id'),true,e.name);
});
test('strength validates each tracking mode',()=>{
 validateSet('load-reps',set);for(const change of [{reps:0},{reps:1.5},{loadKg:-1},{loadKg:1501},{rpe:11},{reps:NaN}])assert.throws(()=>validateSet('load-reps',{...set,...change}));
 validateSet('reps',{...emptySet('x'),reps:10});validateSet('time',{...emptySet('x'),seconds:30});assert.throws(()=>validateSet('distance-time',{...emptySet('x'),seconds:30}));validateSet('distance-time',{...emptySet('x'),seconds:30,distanceM:100});
});
test('food quantities scale grams, millilitres and portions while preserving missing information',()=>{
 const result=entryNutrients({food,amount:40});assert.equal(result.kcal,152);assert.equal(result.protein,5.2);assert.equal(result.salt,null);
 assert.equal(entryNutrients({food:{...food,basis:'ml'},amount:250}).kcal,950);
 assert.equal(totalNutrients([{food,amount:40},{food:{...food,nutrients:{...food.nutrients,protein:null}},amount:100}]).protein,null);
 assert.equal(totalNutrients([]).kcal,0);for(const amount of [0,-1,NaN,Infinity,100001])assert.throws(()=>entryNutrients({food,amount}));
});
test('recipes calculate per portion with immutable historical food snapshots',()=>{
 const r=recipeFood('recipe','Pequeno-almoço',[{food,amount:100},{food,amount:100}],4);assert.equal(r.nutrients.kcal,190);assert.equal(entryNutrients({food:r,amount:2}).kcal,380);
 assert.equal(r.nutrients.salt,null);assert.equal(validWellnessDocument(doc('food',r),owner,'id'),true);assert.throws(()=>recipeFood('r','x',[],2));assert.throws(()=>recipeFood('r','x',[{food,amount:50}],0));
 const entry=JSON.parse(JSON.stringify({food,amount:40}));const changed={...food,nutrients:{...food.nutrients,kcal:100}};assert.equal(entryNutrients(entry).kcal,152);assert.equal(changed.nutrients.kcal,100);
});
test('Open Food Facts parses normalized 100 ml data, kJ fallback and rejects malformed products',()=>{
 const f=foodFromOpenFoodFacts({code:'5601234567890',product_name_pt:'Leite',product_quantity_unit:'ml',serving_quantity_unit:'ml',serving_quantity:250,nutriments:{'energy-kj_100g':209.2,proteins_100g:3.5}});
 assert.equal(f.basis,'ml');assert.equal(f.servingAmount,250);assert.ok(Math.abs(f.nutrients.kcal-50)<0.001);assert.equal(f.nutrients.carbs,null);
 assert.equal(foodFromOpenFoodFacts({code:'ABC',product_name:'X'}),null);assert.equal(foodFromOpenFoodFacts({code:'5601234567890'}),null);
});
test('wellness boundary rejects foreign owner, invalid dates, non-finite values and invalid nested sets',()=>{
 const meal=doc('meal',{food,amount:40,date:'2026-10-21',meal:'breakfast'});assert.equal(validWellnessDocument(meal,owner,'id'),true);assert.equal(validWellnessDocument(meal,'other','id'),false);
 for(const data of [{...meal.data,date:'2026-02-30'},{...meal.data,amount:NaN},{...meal.data,meal:'xyz'},{...meal.data,food:{...food,nutrients:{}}}])assert.equal(validWellnessDocument({...meal,data},owner,'id'),false);
 assert.equal(validDateKey('2024-02-29'),true);assert.equal(validDateKey('2025-02-29'),false);
 const s={name:'Teste',exercises:[{...item,sets:[{...set,reps:null}]}]};assert.equal(validWellnessDocument(doc('routine',s),owner,'id'),false);
 assert.throws(()=>validateFood({...food,ingredients:[{food,amount:1}]}));assert.throws(()=>validateFood({...food,sourceUrl:'javascript:alert(1)'}));
 assert.throws(()=>validateNutritionSettings({kcal:-1,protein:null,carbs:null,fat:null,waterMl:null}));validateNutritionSettings({kcal:null,protein:null,carbs:null,fat:null,waterMl:null});
});
test('exercises are found without accents, by muscle, equipment or name in another language',async()=>{
 const {searchExercises}=await import('../src/features/strength/repdb.ts');
 assert.equal(searchExercises(' ').length,REPDB_EXERCISES.length);
 assert.ok(searchExercises('triceps').some(e=>e.muscle==='Tríceps'));assert.ok(searchExercises('DUMBBELL').length);assert.equal(searchExercises('zzzz').length,0);
});
