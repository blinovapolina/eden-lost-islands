import test from 'node:test';
import assert from 'node:assert/strict';
import * as ECO from '../core/eco.mjs';
import {search,acceptanceProbability} from '../core/search.mjs';

test('GA/SA budget, deterministic trace, untouched context and valid genomes',()=>{
 for(const seed of [41,73]) {
  const island=ECO.createIsland({stage:2},seed);
  const lines=Object.fromEntries(ECO.START.map(([id,,v])=>[id,{id,genome:ECO.genomeOf(v),generation:0}]));
  island.plants.push({id:'mature',lineId:'silver',cell:13,progress60:360,stress:0});
  island.ledger.push({plantId:'mature',day:0,remaining:2});
  const context={island,lines}, before=structuredClone(context);
  for(const method of ['ga','sa']) for(const budget of [0,1,2,7,8,31,32,63,64]) {
   const input={method,budget,seed,cell:15,context,parents:['silver','lungwort'],plantId:'mature',strength:'strong',
     preferred:[{gene:'water',parentId:'silver'}]};
   const run=search(input);
   assert.deepEqual(run,search(input));
   assert.equal(run.nfe,budget<(method==='ga'?8:2)?0:budget);
   assert.deepEqual(run.trace.evaluations.map(e=>e.nfe),Array.from({length:run.nfe},(_,i)=>i+1));
   assert(run.trace.evaluations.every(e=>ECO.validGenome(e.genome)&&e.score>=0&&e.score<=1));
   if(method==='sa'&&run.nfe) {
     let current=run.trace.evaluations[0],temp=.10;
     for(const e of run.trace.evaluations.slice(1)) {
       assert.equal(e.from,current.nfe);
       assert.equal(e.temperature,temp);
       assert.equal(e.delta,e.score-current.score);
       assert.equal(e.accepted,e.delta>=0||e.u<acceptanceProbability(e.delta,temp));
       if(e.accepted) current=e;
       temp*=.94;
     }
   }
   if(run.nfe) assert.equal(run.best.score,Math.max(...run.trace.evaluations.map(e=>e.score)));
  }
  assert.deepEqual(context,before);
  assert(acceptanceProbability(-.05,.1)>.5&&acceptanceProbability(-.05,.1)<.8);
 }
});
