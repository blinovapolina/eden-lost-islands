import M from '../../app/core/next/adapter.mjs';
import SEARCH from '../../app/core/next/search.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const LIMIT={days:30,actions:40,nfe:192,searches:3,perSearch:64};
const MODES=['starter','ga-only','sa-only','hybrid','random-research'];
const SETS=[{name:'pilot',seeds:Array.from({length:40},(_,i)=>41+i)},{name:'holdout',seeds:Array.from({length:40},(_,i)=>101+i)}];
const traces=[];
// Shared nursery and fixed final layout. No manual watering, light, gifts or seed rescue.
// This compares five specified policies, not all strategies possible in the game.
function simulate(mode,seed,set){
 let e=M.ecoNew(),actions=0,nfe=0,searches=0,ga=0,sa=0,commits=0,source=1;
 const rng=SEARCH.searchRng(seed^0x7351ab2c), log=[];
 const pick=a=>a[Math.floor(rng()*a.length)];
 const line=id=>e.lines.find(l=>l.id===id);
 const at=()=>e.plants.find(p=>p.cell===13);
 const act=(name,fn)=>{if(actions>=LIMIT.actions)return false;actions++;const x=fn();log.push({day:e.day,action:name,ok:!!x});return x;};
 const step=()=>{assert(e.day<LIMIT.days);e=M.ecoStep(e);log.push({day:e.day,action:"day",food:e.food,animals:e.animals,water:e.water,stable:e.stable,restored:e.restored});};
 const plant=(id,cell)=>act(`plant:${id}:${cell}`,()=>M.ecoPlant(e,id,cell));
 const harvest=()=>at()?.batch?act('harvest:13',()=>M.ecoHarvest(e,13)):false;
 const remove=()=>act('uproot:13',()=>{e.plants=e.plants.filter(p=>p.cell!==13);delete e.manual[13];e.clearedToday=true;e.stable=0;e.window=[];return true;});
 const quality=id=>{const g=line(id).g;const full=M.ecoFood(g),dry=M.ecoDry(g).food;return [dry[1],full[1],-M.ecoDemand(g),dry[0],full[0]];};
 const better=(a,b)=>{const x=quality(a),y=quality(b);for(let i=0;i<x.length;i++){if(x[i]!==y[i])return x[i]>y[i];}return true;};
 function run(request){
  if(searches>=LIMIT.searches||nfe+LIMIT.perSearch>LIMIT.nfe||actions+2>LIMIT.actions)return null;
  const r=act('search:'+request.method,()=>M.ecoSearch(e,{...request,seed,budget:LIMIT.perSearch}));
  if(!r)return null;searches++;nfe+=r.nfe;request.method==='ga'?ga++:sa++;
  if(!r.offspring)return null;
  const l=act('commit:'+request.method,()=>M.ecoCommit(e,r,`line-${searches}`));
  if(l)commits++;log.push({day:e.day,action:'result',method:request.method,request,nfe:r.nfe,genome:l?.g??null,status:r.status});return l;
 }
 function gaRequest(random=false){
  if(at()&&line(source).count===0)harvest();
  const donors=e.lines.filter(l=>l.id!==source&&l.count>0);
  if(!donors.length||line(source).count===0)return null;
  const donor=random?pick(donors):donors.find(l=>l.id===2)??donors.find(l=>l.id===1)??donors[0];
  return {method:'ga',parents:[source,donor.id],goal:random?pick(SEARCH.GA_GOALS):searches===0?'water':'nectar'};
 }
 function research(method,random=false){
  const req=method==='ga'?gaRequest(random):at()?.batch?{method:'sa',plant:13,goal:random?pick(['fruit','nectar']):'nectar',strength:'strong'}:null;
  if(!req)return;
  const result=run(req);
  if(!result||!better(result.id,source))return;
  if(at())remove();source=result.id;
 }
 // GA-only/hybrid/random use one GA before the first planting. SA-only starts from Medocvet.
 if(['ga-only','hybrid','random-research'].includes(mode))research('ga',mode==='random-research');
 assert(plant(source,13));
 // Research takes place on days 1–3, a maximum of three searches overall.
 for(let t=0;t<3;t++){
  step();
  if(mode!=='starter'&&searches<LIMIT.searches){
   const method=mode==='ga-only'?'ga':mode==='random-research'?pick(['ga','sa']):'sa';
   research(method,mode==='random-research');
  }
  if(!at())assert(plant(source,13));
  else if(line(source).count<3)harvest();
 }
 // Same gardening rule: four nectar-source plants, two original fruit plants.
 while(e.day<LIMIT.days&&!e.restored&&line(source).count<3&&actions<LIMIT.actions){step();harvest();}
 if(!e.restored){for(const cell of [1,3,5]){if(!plant(source,cell))break;}for(const cell of [15,25]){if(!plant(0,cell))break;}}
 while(e.day<LIMIT.days&&!e.restored)step();
 assert(actions<=LIMIT.actions&&nfe<=LIMIT.nfe&&searches<=LIMIT.searches&&e.day<=LIMIT.days);
 assert(e.lines.every(l=>M.ecoValid(l.g)&&l.count>=0));
 if(seed===41||seed===101)traces.push({set,mode,seed,log});
 return {set,mode,seed,win:Number(e.restored),day:e.day,nfe,searches,ga,sa,commits,actions,fruit:e.food[0],nectar:e.food[1],rabbits:e.animals[0],butterflies:e.animals[1],water:e.water,sourceGenome:line(source).g.join('-')};
}
const rows=SETS.flatMap(({name,seeds})=>MODES.flatMap(mode=>seeds.map(seed=>simulate(mode,seed,name))));
const avg=(r,key)=>r.length?r.reduce((s,x)=>s+x[key],0)/r.length:null;
const summary=SETS.flatMap(({name})=>MODES.map(mode=>{const r=rows.filter(x=>x.set===name&&x.mode===mode),wins=r.filter(x=>x.win);return {set:name,mode,runs:r.length,wins:wins.length,meanDaysAmongWins:avg(wins,'day'),meanNfe:avg(r,'nfe'),meanActions:avg(r,'actions'),meanSearches:avg(r,'searches')};}));
const csv=r=>[Object.keys(r[0]).join(','),...r.map(x=>Object.values(x).map(v=>v??'').join(','))].join('\n')+'\n';
writeFileSync(new URL('./runs.csv',import.meta.url),csv(rows));writeFileSync(new URL('./summary.csv',import.meta.url),csv(summary));
writeFileSync(new URL('./sample-traces.json',import.meta.url),JSON.stringify(traces,null,2)+'\n');
console.log(`Prototype: ${rows.length} policy runs`);console.table(summary);
