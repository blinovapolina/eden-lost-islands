import assert from 'node:assert/strict';
import test from 'node:test';
import * as M from '../app/model.mjs';

const trail = s => {
 const {nfe,...state}=structuredClone(s);
 return state;
};

function playFirstIsland(){
 const s=M.initial(41);
 assert(M.awaken(s));
 assert(M.place(s,13,1));
 assert(M.place(s,12,3));
 assert(M.place(s,18,4));
 M.commit(s);
 s.locks.push(13);

 const child=M.cross(s,0,1,3);
 assert(M.valid(child,s));
 assert.equal(child[13],1);
 assert.equal(s.nfe,5);
 assert(M.applyCross(s,child));
 assert.equal(s.nfe,10);
 assert.deepEqual(s.map,child);
 assert(s.crossed);

 const result=M.anneal(s,{strong:true,center:13});
 assert.deepEqual(result.initial,child);
 assert.equal(result.trace.length,24);
 assert.equal(result.trace[0].temperature,0.05);
 assert.equal(result.trace[1].temperature,0.05*0.92);
 assert.equal(s.nfe,35);
 assert(M.valid(result.best,s));
 assert.equal(result.best[13],1);
 assert(result.after>result.before);
 assert.equal(result.after,Math.max(result.before,...result.trace.map(step=>M.objective(step.map,s))));
 for(const {map} of result.trace){
  assert(M.valid(map,s));
  for (const [i,value] of map.entries()){
   const distance=Math.abs(i%M.N-13%M.N)+Math.abs(Math.floor(i/M.N)-Math.floor(13/M.N));
   if(i===13 || distance>2) assert.equal(value,child[i]);
  }
 }
 assert(M.applyWind(s,result));
 assert.deepEqual(s.map,result.best);
 assert(s.population.some(p=>p.join()===s.map.join()));
 assert(s.population.every(p=>M.valid(p,s)&&p[13]===1));
 assert.equal(s.nfe,40);
 assert.equal(s.magic,3);
 assert(!M.won(s));
 return {s,result};
}

test('initial population, terrain, planting budget, habitats and Undo',()=>{
 const s=M.initial();
 assert.deepEqual(s,M.initial());
 assert.equal(s.nfe,4);
 assert.equal(s.population.length,4);
 assert(s.population.every(p=>M.valid(p,s)));
 assert(M.awaken(s));
 assert.equal(M.budget(s),29);
 assert(!M.place(s,M.SOURCE,1));
 assert(!M.place(s,0,1));
 assert(M.place(s,13,1));
 assert.equal(M.habitats(s.map,s.source).frog,13);
 assert(M.place(s,12,3));
 const old=s.map.slice();
 assert(M.place(s,18,4));
 assert(M.habitats(s.map,s.source).rabbit>=0);
 assert(M.undo(s));
 assert.deepEqual(s.map,old);
 assert.equal(s.nfe,4);
});

test('first island: reproducible GA → SA → collection → victory; Undo preserves spent NFE',()=>{
 const {s,result}=playFirstIsland();
 assert.deepEqual({s,result},playFirstIsland());
 const {rabbit,frog}=M.habitats(s.map,s.source);
 assert.deepEqual([rabbit,frog],[7,13]);
 s.lessonCross=s.lessonWind=true;
 assert(M.won(s));
 assert(M.undo(s));
 assert.deepEqual(s.map,result.initial);
 assert.equal(s.magic,4);
 assert.equal(s.nfe,40);
 assert.equal(s.windUsed,false);
});

test('GA/SA preflight preserves the complete session at NFE 598, 599 and 600',()=>{
 for(const startingNfe of [598,599,600]){
  const s=M.initial();
  s.nfe=startingNfe;
  const before=structuredClone(s);
  assert.equal(M.cross(s,0,1),null);
  assert.equal(M.anneal(s),null);
  assert(!M.applyCross(s,s.population[0]));
  assert(!M.applyWind(s,{best:s.map,initial:s.map,trace:[]}));
  assert.deepEqual(s,before);
 }
});

test('GA: one preview and up to five collection scores are reserved',()=>{
 for(const startingNfe of [593,594,595]){
  const s=M.initial();
  s.nfe=startingNfe;
  const before=trail(s);
  const x=M.cross(s,0,1);
  assert.deepEqual(trail(s),before);
  if(startingNfe===595){
   assert.equal(x,null);
   assert.equal(s.nfe,595);
  }else{
   assert(M.valid(x,s));
   assert.equal(s.nfe,startingNfe+1);
   assert(M.applyCross(s,x));
   assert.deepEqual(s.map,x);
   assert.notDeepEqual(s.population,before.population);
   assert.equal(s.nfe,startingNfe+6);
   assert.equal(s.magic,4);
   assert(s.crossed);
  }
 }
});

test('SA: one initial evaluation, one or more neighbors and reserved collection scores',()=>{
 for(const startingNfe of [592,593,594]){
  const s=M.initial();
  s.nfe=startingNfe;
  const before=trail(s);
  const elite=s.population.reduce((best,p)=>M.objective(p,s)>M.objective(best,s)?p:best);
  const result=M.anneal(s,{strong:false});
  assert.deepEqual(trail(s),before);
  if(startingNfe===594){
   assert.equal(result,null);
   assert.equal(s.nfe,594);
  }else{
   assert.equal(result.trace.length,594-startingNfe);
   assert.equal(result.trace[0].temperature,0.01);
   assert.equal(s.nfe,595);
   assert(M.applyWind(s,result));
   assert.deepEqual(s.map,result.best);
   assert(s.population.some(p=>p.join()===result.best.join()));
   assert(s.population.some(p=>p.join()===elite.join()));
   assert.equal(s.nfe,600);
   assert.equal(s.magic,4);
   assert(s.windUsed);
  }
 }
});

test('limits count actual scores after duplicate candidates are removed',()=>{
 const s=M.initial();
 s.population=Array.from({length:4},()=>s.population[0].slice());
 s.nfe=594;
 const child=M.cross(s,0,1);
 assert.equal(s.nfe,595);
 assert(M.applyCross(s,child));
 assert.equal(s.population.length,2);
 assert.equal(s.nfe,597);
});

test('if the budget changes after preview or search, apply fails without side effects',()=>{
 for(const [prepare,apply,startingNfe] of [
  [s=>M.cross(s,0,1),M.applyCross,594],
  [s=>M.anneal(s),M.applyWind,593],
 ]){
  const s=M.initial();
  s.nfe=startingNfe;
  const result=prepare(s);
  assert(result);
  assert.equal(s.nfe,595);
  M.evaluate(s.map,s);
  const before=structuredClone(s);
  assert(!apply(s,result));
  assert.deepEqual(s,before);
  assert.equal(s.nfe,596);
 }
});

test('SA with no feasible neighbor retains the spent initial evaluation only',()=>{
 const s=M.initial();
 for(const i of M.CELLS.slice(0,8)){
  assert(M.place(s,i,3));
  s.locks.push(i);
 }
 assert.equal(M.cost(s.map),M.BUDGET);
 const before=trail(s);
 assert.equal(M.anneal(s),null);
 assert.equal(s.nfe,5);
 assert(!M.applyWind(s,{best:s.map,initial:s.map,trace:[]}));
 assert.deepEqual(trail(s),before);
});

test('apply rejects changes to protected cells, invalid maps and a stale wind start',()=>{
 const s=M.initial();
 assert(M.place(s,13,1));
 s.locks.push(13);
 const result=M.anneal(s,{center:13});
 assert(result?.trace.length);
 const badLock=s.map.slice();
 badLock[13]=0;
 const badTerrain=s.map.slice();
 badTerrain[M.SOURCE]=1;
 const before=structuredClone(s);
 for(const map of [badLock,badTerrain]){
  assert(!M.applyCross(s,map));
  assert(!M.applyWind(s,{...result,best:map}));
 }
 assert.deepEqual(s,before);
 assert(M.place(s,12,3));
 const afterPlace=structuredClone(s);
 assert(!M.applyWind(s,result));
 assert.deepEqual(s,afterPlace);
});
