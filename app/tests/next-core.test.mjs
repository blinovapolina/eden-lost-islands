import {test} from 'node:test';
import assert from 'node:assert/strict';
import ECO from '../core/next/eco.mjs';
import SEARCH from '../core/next/search.mjs';
import M from '../core/next/adapter.mjs';
const genome=g=>ECO.genomeOf(g);
const line=(e,id)=>e.lines.find(l=>l.id===id);
const check=(r,budget=64)=>{assert(r.nfe<=budget);assert.equal(r.nfe,r.trace.length);for(const x of r.trace)assert(ECO.validGenome(x.genome));};
test('Next: exact finite genotype domain',()=>{
 let n=0,valid=0;for(let w=1;w<=4;w++)for(let y=1;y<=4;y++)for(let p=1;p<=3;p++)for(let a=1;a<=4;a++)for(let q=1;q<=4;q++)for(let d=0;d<=3;d++)for(let z=1;z<=4;z++){n++;if(ECO.validGenome(genome([w,y,p,a,q,d,z])))valid++;}assert.equal(n,12288);assert.equal(valid,5308);
});
test('Next: starting lines, no blight, full-water growth, dry inflow',()=>{
 const e=M.ecoNew();assert.deepEqual(e.lines.map(l=>[l.g,l.count]),[[[2,2,2,2,1,1,1],2],[[2,1,1,2,3,0,1],3],[[1,1,1,2,2,2,1],2]]);assert(!('blight' in e));
 for(let id=0;id<3;id++){const x=M.ecoNew();assert(M.ecoPlant(x,id,13));let y=M.ecoStep(x);assert.equal(y.plants[0].progress,360);assert.equal(y.last.inflow,15);assert(!M.ecoPlant(y,1,12));y=M.ecoStep(y);y=M.ecoStep(y);assert.equal(y.last.inflow,7);assert(y.water>=0&&y.water<=24);}
});
test('Next: GA search is reproducible and respects offspring constraints',()=>{
 for(const goal of SEARCH.GA_GOALS)for(const parents of [[0,1],[1,2],[2,0]]){
  const e=M.ecoNew(),before=structuredClone(e),request={method:'ga',parents,goal,seed:41,budget:64};const r=M.ecoSearch(e,request);check(r);assert.deepEqual(r,M.ecoSearch(e,request));assert.deepEqual(e,before);
  const a=genome(line(e,parents[0]).g),b=genome(line(e,parents[1]).g),plan=SEARCH.selectionPlan(a,b,goal);
  if(r.offspring){assert(SEARCH.selectionAllowed(r.offspring.genome,goal,plan));assert(SEARCH.selectionTradeoffAllowed(a,b,r.offspring.genome));assert.notDeepEqual(r.offspring.genome,a);assert.notDeepEqual(r.offspring.genome,b);}
 }
});
test('Next: SA radius, fresh batch, reproducibility, no mutation during search',()=>{
 for(let id=0;id<3;id++)for(const strength of ['soft','strong'])for(const goal of ['fruit','nectar']){
  let e=M.ecoNew();assert(M.ecoPlant(e,id,13));e=M.ecoStep(e);const before=structuredClone(e),request={method:'sa',plant:13,goal,strength,seed:41,budget:64};const r=M.ecoSearch(e,request);check(r);assert.deepEqual(r,M.ecoSearch(e,request));assert.deepEqual(e,before);
  assert(r.trace.every(x=>SEARCH.adaptationAllowed(genome(line(e,id).g),x.genome,strength)));
 }
});
test('Next: GA -> plant -> SA -> next GA and seed accounting',()=>{
 let e=M.ecoNew();const ga=M.ecoSearch(e,{method:'ga',parents:[1,2],goal:'water',seed:41,budget:64});check(ga);assert(ga.offspring);const a=M.ecoCommit(e,ga,'GA');assert(a);assert.deepEqual(e.lines.slice(0,3).map(l=>l.count),[2,2,1]);assert.equal(M.ecoCommit(e,ga,'repeat'),null);
 assert(M.ecoPlant(e,a.id,13));e=M.ecoStep(e);const p=e.plants[0],adult=structuredClone(p),batch=p.batch;
 assert.equal(p.progress,360);assert(batch>0);const sa=M.ecoSearch(e,{method:'sa',plant:13,goal:'nectar',strength:'strong',seed:41,budget:64});check(sa);assert(sa.offspring);const b=M.ecoCommit(e,sa,'SA');assert(b);assert.deepEqual(line(e,a.id).g,a.g);assert.equal(e.plants[0].progress,adult.progress);assert.equal(e.plants[0].line,adult.line);assert.equal(e.plants[0].batch,0);assert.equal(line(e,a.id).count,batch-1);assert.equal(b.count,1);
 const next=M.ecoSearch(e,{method:'ga',parents:[b.id,0],goal:'fruit',seed:41,budget:64});check(next);assert(next.best);assert.equal(next.trace[0].lineId,String(b.id));
});
test('Next: initial lines cannot supply both 12 fruit and 12 nectar',()=>{
 const e=M.ecoNew(),p=e.lines.map(l=>M.ecoFood(l.g));for(let a=0;a<=6;a++)for(let b=0;b<=6-a;b++)for(let c=0;c<=6-a-b;c++){const f=a*p[0][0]+b*p[1][0]+c*p[2][0],n=a*p[0][1]+b*p[1][1]+c*p[2][1];assert(f<12||n<12);}
});
