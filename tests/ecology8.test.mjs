import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../app/model.mjs'
test('Время и засуха',()=>{
 const s=M.reserve()
 s.clock=54;assert.equal(M.phase(s),'День')
 s.clock=108;assert.equal(M.phase(s),'Ночь')
 s.clock=74;const forecast=M.forecast(s);M.advance(s,1);assert.equal(s.weather,forecast)
 s.map[12]=3;M.syncGarden(s);s.age[12]=7;s.weather='dry'
 const dry=M.objective(s.map,s)
 M.advance(s,1);assert.ok(s.age[12]<7)
 s.wet[12]=16;assert.ok(M.objective(s.map,s)>dry)
 M.advance(s,1);assert.ok(s.age[12]>7)
 s.wet[12]=0;s.map[6]=1;s.map[18]=3;assert.ok(M.sheltered(s.map,s,12))
})
test('След поиска и воспроизводимость',()=>{
 const s=M.reserve();s.cleared=[...M.SNAGS];s.map[12]=3;s.locks=[12]
 const baseline=s.nfe;const a=M.anneal(structuredClone(s)),b=M.anneal(s)
 assert.deepEqual(a,b);assert.ok(b);assert.equal(s.nfe-baseline,b.trace.length+1)
 let last=b.initial,best=M.objective(last,s),temp=1
 for(const step of b.trace){
  assert.ok(step.temperature<temp);temp=step.temperature
  assert.ok(M.valid(step.proposal,s));assert.equal(step.proposal[12],3)
  assert.deepEqual(step.map,step.accepted?step.proposal:last)
  last=step.map;best=Math.max(best,M.objective(last,s))
  assert.equal(M.objective(step.best,s),best)
 }
 assert.deepEqual(b.best,b.trace.at(-1).best)
})
test('Граница влияет на дом лягушки и риск при одинаковой мутации',()=>{
 const s=M.reserve(41)
 Object.assign(s,{cleared:[...M.SNAGS],source:true,stream:true,clock:76,weather:'dry'})
 s.map[12]=s.crop[12]=3;s.age[12]=20
 const a={},b={}
 const high=M.cross(structuredClone(s),0,1,2,a),mid=M.cross(structuredClone(s),0,1,3,b)
 assert.equal(a.i,b.i);assert.equal(a.to,b.to)
 assert.equal(M.risk(high,s).length,4);assert.equal(M.risk(mid,s).length,2)
 assert.equal(M.habitats(high,true).frog,-1);assert.equal(M.habitats(mid,true).frog,13)
})
test('Чередование и подтопление у воды',()=>{
 const s=M.reserve();s.source=true;s.stream=true;s.map[13]=3;M.syncGarden(s)
 s.clock=74;M.advance(s,1);assert.equal(s.weather,'dry')
 s.clock=149;s.age[13]=10;M.advance(s,1);assert.equal(s.weather,'rain');assert.equal(s.age[13],9)
 s.drained={13:174};M.advance(s,1);assert.ok(s.age[13]>9)
 s.drained={};s.map[12]=1;assert.ok(!M.floodRisk(s.map,s).includes(13))
 s.clock=224;M.advance(s,1);assert.equal(s.weather,'dry')
})
