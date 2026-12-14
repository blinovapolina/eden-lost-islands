import { performance } from 'node:perf_hooks';
import { isDeepStrictEqual } from 'node:util';
import * as ECO from '../core/eco.mjs';
import { search, evaluateGenome } from '../core/search.mjs';
import { validateRequest } from './validation.mjs';

// Independent checks on the returned trace and a fresh forecast of its selected candidate.
const between = (v,a,b) => Number.isSafeInteger(v)&&v>=a&&v<=b;
const genomeRange = g => g&&Object.keys(g).length===7&&ECO.GENES.every(k=>between(g[k],k==='drought'?0:1,['nutrition','drought'].includes(k)?3:4));
const geneBudget = g => ECO.GENES.slice(1).reduce((n,k)=>n+g[k],0)<=10+g.water;
const same = isDeepStrictEqual;
function checkForecast(rows,context,cell,genome) {
  const count = context.island.plants.length+Number(!context.island.plants.some(p=>p.cell===cell));
  const genomes = new Map(context.island.plants.filter(p=>p.cell!==cell).map(p=>[p.cell,context.lines[p.lineId].genome]));genomes.set(cell,genome);
  const territory=rows.every(r=>r.allocations.length<=count&&count<=6&&new Set(r.allocations.map(a=>a.cell)).size===r.allocations.length&&r.allocations.every(a=>ECO.CELLS.includes(a.cell)));
  const water=rows.every((r,i)=>r.start===(i?rows[i-1].end:context.island.water)&&r.replenishment===Math.max(0,(r.dry?7:15)-Math.floor((i?rows[i-1].blight:context.island.blight)/3))&&r.dry===(r.day%5===3||r.day%5===4)&&between(r.start,0,24)&&between(r.end,0,24)&&r.available===Math.min(24,r.start+r.replenishment)&&r.start+r.replenishment===r.overflow+r.end+r.allocations.reduce((n,a)=>n+a.received,0)&&r.allocations.every(a=>{
    const g=genomes.get(a.cell),bank=[14,22,27].some(j=>Math.abs(a.cell%6-j%6)+Math.abs(Math.floor(a.cell/6)-Math.floor(j/6))===1);
    return g&&a.demand===g.water+Math.floor(g.size/2)&&between(a.received,0,Math.min(a.demand,(bank?4:3)-2*Number(r.dry)));
  }));
  // Reconstruct progress and stress from the original planting state and water allocations.
  const plants=new Map(context.island.plants.filter(p=>p.cell!==cell).map(p=>[p.cell,{progress:p.progress60,stress:p.stress}]));plants.set(cell,{progress:0,stress:0});
  let growth=true;
  const severeDays=[], deathDays=[];
  for(const r of rows) {
    const food=[0,0];let severe=false,dead=0;
    if(r.allocations.length!==plants.size) growth=false;
    for(const a of r.allocations) {
      const p=plants.get(a.cell),g=genomes.get(a.cell);if(!p||!g){growth=false;continue;}
      const h=a.received===0?0:Math.min(a.demand,a.received+(r.dry?Math.min(g.drought,a.demand-1):0));
      p.progress=Math.min(360,p.progress+g.growth*h*60/a.demand);p.stress=2*h<a.demand?p.stress+1:0;severe ||= 2*h<a.demand;
      if(p.stress===3) {dead++;plants.delete(a.cell);if(!r.events.some(e=>e.type==='Death'&&e.cell===a.cell))growth=false;continue;}
      if(!between(p.progress,0,360)||!between(p.stress,0,2))growth=false;
      if(p.progress===360){food[0]+=Math.floor(g.yield*g.nutrition*h/a.demand);food[1]+=Math.floor((g.seeds+g.growth-1)*h/(2*g.yield*g.nutrition*a.demand));}
    }
    if(!same(food,r.food)||plants.size!==r.alive||r.events.filter(e=>e.type==='Death').length!==dead)growth=false;
    severeDays.push(severe);deathDays.push(dead);
  }
  const animals=rows.every((r,i)=>{
    const oldBlight=i?rows[i-1].blight:context.island.blight;
    const healthy=r.animalsAfter.every(n=>n>=2)&&!r.hungry.some(Boolean)&&!severeDays[i]&&!deathDays[i]&&r.end>=2;
    const migration=r.animalsAfter.some((n,k)=>n<r.animalsBefore[k]);
    const blight=healthy?Math.max(0,oldBlight-1):r.allocations.length&&(r.hungry.some(Boolean)||migration||severeDays[i])?Math.min(6,oldBlight+1):oldBlight;
    return r.blight===blight&&r.healthy===healthy&&r.qualified===(healthy&&blight<=1)&&same(r.animalsBefore,i?rows[i-1].animalsAfter:context.island.animals)&&between(r.blight,0,6)&&r.food.every((f,k)=>between(f,0,Number.MAX_SAFE_INTEGER)&&between(r.animalsAfter[k],0,3)&&r.animalsAfter[k]===r.animalsBefore[k]+Math.sign(Math.min(3,Math.floor(f/4))-r.animalsBefore[k])&&r.consumed[k]===Math.min(f,4*r.animalsAfter[k])&&r.spoiled[k]===f-r.consumed[k]&&r.hungry[k]===(r.consumed[k]<4*r.animalsAfter[k]));
  });
  return {territory,water,growth,animals,restorationEvents:rows.filter(r=>r.events.some(e=>e.type==='Restored')).map(r=>r.day)};
}
export function runSearch(request) {
  const before=structuredClone(request.context);
  const start=performance.now();const run=search(request);const elapsedMs=performance.now()-start;
  const evaluations=run.trace.evaluations;
  if(!run.best) throw Error(`SearchUnavailable: ${run.status}`);
  const reports=[['best',run.best],...(run.offspring?[['offspring',run.offspring]]:[])].map(([kind,c])=>{
    const {score,water,rows}=evaluateGenome(request.context,request.cell,c.genome,request.goal);
    if(Math.abs(score-c.score)>1e-12||water!==c.water) throw Error('VerificationError: inconsistent candidate score');
    return {kind,genome:c.genome,criterion:score,water,rows,checks:checkForecast(rows,request.context,request.cell,c.genome)};
  });
  const constraints={
    O1:evaluations.every(e=>genomeRange(e.genome)),
    O2:evaluations.every(e=>geneBudget(e.genome)),
    O3:ECO.validate(request.context.island,request.context.lines)&&reports.every(r=>r.checks.territory),
    O4:reports.every(r=>r.checks.water),O5:reports.every(r=>r.checks.growth),O6:reports.every(r=>r.checks.animals),
    O7:run.nfe===evaluations.length&&run.nfe<=request.budget&&evaluations.every((e,i)=>e.nfe===i+1),
    O8:request.context.island.stage===2&&(request.method==='ga'?request.parents.length===2&&new Set(request.parents).size===2&&request.parents.every(id=>Object.hasOwn(request.context.lines,id)&&ECO.validGenome(request.context.lines[id].genome))&&request.preferred.length<=2:request.context.island.ledger.some(b=>b.plantId===request.plantId&&b.day===request.context.island.day&&b.remaining>0)),
    O9:same(before,request.context)&&reports.every(r=>r.rows.length===10),
  };
  if(!Object.values(constraints).every(Boolean))throw Error(`VerificationError: ${JSON.stringify(constraints)}`);
  const iterations=request.method==='ga'?new Set(evaluations.filter(e=>e.parents).map(e=>e.generation)).size:Math.max(0,run.nfe-1);
  return {method:request.method,seed:request.seed,revision:request.revision,goal:request.goal,cell:request.cell,budget:request.budget,
    runId:run.runId,status:run.status,variables:run.best.genome,criterion:run.best.score,
    constraints,allConstraintsPassed:true,elapsedMs,iterations,iterationUnit:request.method==='ga'?'generations_including_partial':'evaluated_neighbor_attempts',nfe:run.nfe,
    best:run.best,offspring:run.offspring,trace:run.trace,forecasts:reports,
    ecologicalRestoration:{condition:'O10 is an ecological outcome, not a feasibility filter',alreadyRestored:request.context.island.restored,forecasts:reports.map(r=>({kind:r.kind,restorationDays:r.checks.restorationEvents}))}};
}
function uniqueId(base, used) {let s=base;while(used(s))s+='_';return s;}
// Laboratory scenario only: no campaign save, inventory transactions, or game UI.
// A line accepted by search is materialized in a clone, planted, and grown by advance().
function chain(x) {
  const context=structuredClone(x.context),stages=[],growth=[];
  const start=performance.now();
  const common={context,seed:x.seed,revision:x.revision};
  const first=runSearch({...common,method:'ga',...x.ga});stages.push(first);
  const finish=status=>({method:'chain',status,seed:x.seed,variables:stages.at(-1).variables,criterion:stages.at(-1).criterion,
    constraints:Object.fromEntries(Object.keys(first.constraints).map(k=>[k,stages.every(s=>s.constraints[k])])),allConstraintsPassed:stages.every(s=>s.allConstraintsPassed),
    elapsedMs:performance.now()-start,searchElapsedMs:stages.reduce((n,s)=>n+s.elapsedMs,0),iterations:stages.map(s=>({method:s.method,count:s.iterations,unit:s.iterationUnit})),nfe:stages.reduce((n,s)=>n+s.nfe,0),
    totalBudget:x.ga.budget+x.sa.budget+x.second.budget,stages,growth,contextUnchanged:true,
    note:'Laboratory chain; criteria from different contexts are not directly comparable. No inventory or persistent save is modified.'});
  if(!first.offspring)return finish('no_ga_offspring');
  const child=uniqueId('chain-child',id=>Object.hasOwn(context.lines,id));context.lines[child]={id:child,...first.offspring};
  const plantId=uniqueId('chain-plant',id=>context.island.plants.some(p=>p.id===id));
  context.island.plants.push({id:plantId,lineId:child,cell:x.ga.cell,progress60:0,stress:0});
  for(let i=0;i<x.sa.maxDays;i++) {
    const step=ECO.advance(context,{water:[],cleared:false});context.island=step.state;growth.push(step.balances);
    if(!context.island.plants.some(p=>p.id===plantId))return finish('plant_died');
    if(context.island.ledger.some(b=>b.plantId===plantId&&b.remaining>0))break;
  }
  const batch=context.island.ledger.find(b=>b.plantId===plantId&&b.remaining>0);
  if(!batch)return finish('no_fresh_batch');
  const {maxDays,...sa}=x.sa;const adapted=runSearch({...common,method:'sa',plantId,...sa});stages.push(adapted);
  if(!adapted.offspring)return finish('no_sa_improvement');
  const line=uniqueId('chain-adapted',id=>Object.hasOwn(context.lines,id));context.lines[line]={id:line,...adapted.offspring};
  batch.remaining=0; // the laboratory batch is used once; not a persistent inventory transaction
  const {parentId,...second}=x.second;
  stages.push(runSearch({...common,method:'ga',parents:[line,parentId],preferred:[],...second}));
  return finish('completed');
}
export function solve(input) {
  const x=validateRequest(input), before=structuredClone(x);
  const result=x.method==='chain'?chain(x):runSearch(x);
  if(!same(x,before))throw Error('VerificationError: input modified');
  return {...result,contextUnchanged:true};
}
