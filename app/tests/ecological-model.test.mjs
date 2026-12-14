import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../core/eco.mjs';
import * as S from '../core/store.mjs';

const fixture = name => JSON.parse(readFileSync(new URL('../data/fixtures/'+name+'.json',import.meta.url)));
const mixed = () => {
  const x=fixture('two-cultures'), island=E.createIsland({stage:x.stage},x.seed);
  island.water=x.startWater;island.blight=x.startBlight;
  const lines=Object.fromEntries(x.lines.map(l=>[l.id,{id:l.id,genome:E.genomeOf(l.genome)}]));
  for(const l of x.lines)for(const cell of l.cells)
    island.plants.push({id:'p'+cell,lineId:l.id,cell,progress60:0,stress:0});
  return {x,island,lines};
};
const day = (island,lines) => E.advance({island,lines});
test('T1: exhaustive bounds and no uniform 8+8',()=>{
  let total=0,legal=0;
  const go=x=>{
    if(x.length===7) {
      total++;if(!E.validGenome(E.genomeOf(x)))return;legal++;
      const [,y,n,g,q]=x;
      assert(!(6*y*n>=8&&6*Math.floor((q+g-1)/(2*y*n))>=8));
      return;
    }
    const i=x.length;
    for(let n=i===5?0:1;n<=([2,5].includes(i)?3:4);n++)go([...x,n]);
  };
  go([]);assert.equal(total,12288);assert.equal(legal,5308);
  assert(E.START.every(([, ,g])=>E.validGenome(E.genomeOf(g))));
  assert(!E.validGenome({...E.genomeOf(E.START[0][2]),extra:1}));
});
test('T4: deterministic recovery, drought windows, water accounting and zero tools',()=>{
  const {x,island,lines}=mixed();
  const original=structuredClone(island);
  const rows=E.forecast({island,lines},null,null,15);
  assert.deepEqual(E.forecast({island,lines},null,null,15),rows);
  assert.deepEqual(island,original);
  for(const r of rows)assert.equal(r.start+r.replenishment,r.overflow+r.end+r.allocations.reduce((n,a)=>n+a.received,0));
  assert.deepEqual(rows.slice(0,5).map(r=>r.dry),[false,false,true,true,false]);
  assert.equal(rows.find(r=>r.events.some(e=>e.type==='Arrival'&&e.species==='rabbit')).day,x.expected.firstRabbit);
  assert.equal(rows.find(r=>r.events.some(e=>e.type==='Arrival'&&e.species==='butterfly')).day,x.expected.firstButterfly);
  assert.equal(rows.find(r=>r.events.some(e=>e.type==='Restored')).day,x.expected.firstRestored);
  assert.deepEqual(rows.at(-1).food,x.expected.matureFood);
  assert.deepEqual(rows.at(-1).animalsAfter,x.expected.finalAnimals);
  assert.equal(rows.at(-1).end,x.expected.finalWater);
  assert(rows.slice(-5).every(r=>r.qualified));
});
test('T4: cap overflow delays restoration until next window and achievement sticks',()=>{
  let {island,lines}=mixed();
  island.plants.forEach(p=>p.progress60=360);
  Object.assign(island,{water:24,animals:[3,2],blight:0});
  for(let i=0;i<5;i++)island=day(island,lines).state;
  assert.equal(island.stable,5);assert(!island.restored);
  assert.equal(island.window[0].start,24);assert.equal(island.water,19);
  island=day(island,lines).state;assert(island.restored);
  island.plants=[];island.ledger=[];
  island=day(island,lines).state;assert(island.restored);assert.equal(island.stable,0);
  assert.deepEqual(island.animals,[2,1]);assert.equal(island.blight,0);
});
test('T4: scarce water, priority, death, distinct birth and migration',()=>{
  const {island}=mixed();
  const lines={a:{genome:E.genomeOf([4,1,1,1,1,0,4])}};
  island.plants.forEach(p=>Object.assign(p,{lineId:'a',stress:2}));
  Object.assign(island,{animals:[2,2],day:2,water:1});
  island.manual.water=['p21'];
  const r=day(island,lines);
  assert.equal(r.balances.allocations.find(a=>a.cell===21).received,2);
  assert.equal(r.balances.allocations.reduce((n,a)=>n+a.received,0),6);
  assert(r.events.some(e=>e.type==='Death'));
  assert(r.events.some(e=>e.type==='Migration'));
  assert(r.balances.hungry.every(Boolean));assert.equal(r.state.stable,0);
});
test('T3: forecast replacement never edits source plant, ledger or RNG',()=>{
  const {island,lines}=mixed();
  const a=day(island,lines).state,b=structuredClone(a);
  E.forecast({island:a,lines},13,lines.nectar,10);
  assert.deepEqual(a,b);assert.equal(a.rng,41);
  assert.throws(()=>E.forecast({island:a,lines},14,lines.nectar),/ForecastCandidate/);
});
function disk() {
  const raw=new Map();
  return {raw,fail:false,getItem:k=>raw.get(k)??null,setItem(k,v){if(this.fail)throw Error('quota');raw.set(k,v);}};
}
test('T3/T6: idempotency, stale revisions, one batch and atomic failure',async()=>{
  const storage=disk(), initial=S.createCampaign();
  initial.islands.awakening.stage=2;
  const store=S.createStore({storage,allowSingleWriter:true,initial});
  const send=(id,type,payload)=>store.dispatch({id,type,payload,revision:store.read().state.revision});
  const command={id:'plant1',type:'Plant',payload:{cell:13,lotId:'starter-silver'},revision:0};
  assert((await store.dispatch(command)).ok);
  assert.equal((await store.dispatch(command)).state.revision,1);
  assert.equal((await store.dispatch({...command,id:'other'})).error,'StaleRevision');
  for(let d=0;d<3;d++)assert((await send('d'+d,'Tick')).ok);
  const good=store.read().state, payload={plantId:'p-plant1',day:3};
  storage.fail=true;assert.equal((await send('gift','Harvest',payload)).error,'WriteFailed');storage.fail=false;
  assert.deepEqual(store.read().state,good);
  const harvest=await send('gift','Harvest',payload);
  assert.equal(harvest.state.lots.at(-1).count,2);
  assert.equal((await send('another','Harvest',payload)).error,'BatchUnavailable');
});
test('T6: legacy preview, exclusive write, Unicode, cloak, clues and protected old key',async()=>{
  const storage=disk(), old=fixture('selection-legacy');
  storage.setItem('eden-selection-01',JSON.stringify(old));
  const store=S.createStore({storage,allowSingleWriter:true,today:()=> '2026-12-13'});
  const preview=S.previewSelection(old);
  assert.equal(preview.state.lines.lungwort.name,'Ива 🌿');
  assert.equal(preview.state.cloak,2);assert.equal(preview.state.islands.awakening.clues.length,2);
  assert.equal(preview.state.islands.awakening.ledger[0].remaining,0);
  assert(!preview.state.islands.awakening.restored);assert(preview.state.journal.story.legacyCompletion.letterRead);
  assert((await store.importSelection(old)).ok);assert.equal((await store.importSelection(old)).error,'SaveExists');
  assert.equal(storage.getItem('eden-selection-01'),JSON.stringify(old));
  const cmd={id:'today',revision:0,type:'ClaimGift',payload:{date:'2026-12-13'}};
  assert.equal((await store.dispatch(cmd)).state.light,2);
  assert.equal((await store.dispatch({...cmd,id:'again',revision:1})).error,'GiftUnavailable');
  storage.setItem(S.KEY,'{');assert.equal(store.read().error,'InvalidSave');
});
test('T1: each gene has a measurable effect in a controlled pair',()=>{
  const base=[2,1,1,2,2,0,1];
  function run(locus=-1,dry=false,mature=true) {
    const g=base.map((v,i)=>i===locus?v+1:v);
    const island=E.createIsland({stage:2});
    island.day=dry?2:0;
    island.plants=[{id:'p',lineId:'a',cell:1,progress60:mature?360:0,stress:0}];
    return day(island,{a:{genome:E.genomeOf(g)}});
  }
  assert.equal(run(0).balances.allocations[0].received,3);
  assert.equal(run(1).balances.food[0],2);
  assert.equal(run(2).balances.food[0],2);
  assert.equal(run(3,false,false).state.plants[0].progress60,180);
  assert.equal(run(4).state.ledger[0].remaining,3);
  assert.equal(run(5,true,false).state.plants[0].progress60,120);
  assert.equal(run(-1,true,false).state.plants[0].progress60,60);
  assert.equal(run(6).balances.allocations[0].demand,3);
});
