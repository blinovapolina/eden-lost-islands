import ECO from "./eco.mjs";
import SEARCH from "./search.mjs";
const M=(()=>{
// Shared discrete ecosystem model. All optimization uses the same objective.
const N=6, COST=[0,2,3,4,2], NAMES=['Пустая земля','Мох','Грибница','Дерево','Цветы'];
const TERRAIN=['r.....','..#...','..s...','....w.','...w..','.....a'].join('');
const CELLS=Array.from({length:N*N},(_,i)=>i).filter(i=>TERRAIN[i]==='.');
const SOURCE=TERRAIN.indexOf('s'), BUDGET=32, SOURCE_COST=3, LIMIT=600;
const neighbors=i=>[i-N,i+N,i%N?i-1:-1,i%N<N-1?i+1:-1].filter(j=>j>=0&&j<N*N);
const pairs=CELLS.flatMap(i=>neighbors(i).filter(j=>j>i&&CELLS.includes(j)).map(j=>[i,j]));
function rng(seed){let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const cost=x=>x.reduce((s,v)=>s+COST[v],0);
const budget=s=>BUDGET+(s.reserve?s.harvest+4*s.cleared.length+12*s.records-3*s.pools.length:0)-(s.source?SOURCE_COST:0);
const valid=(x,s)=>x.length===N*N&&x.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=4&&((CELLS.includes(i)&&!blocked(s,i))||v===0))&&cost(x)<=budget(s);
function habitats(x,source,pools=[]){
 let rabbit=-1,frog=-1,butterfly=-1,deer=-1;
 for(const i of CELLS){const around=CELLS.filter(j=>Math.abs(i%N-j%N)+Math.abs(Math.floor(i/N)-Math.floor(j/N))<=2).map(j=>x[j]);if([1,3,4].every(v=>around.includes(v))&&rabbit<0)rabbit=i;if(x[i]===4&&neighbors(i).some(j=>x[j]===4)&&butterfly<0)butterfly=i; if(x[i]===3&&neighbors(i).filter(j=>x[j]===3).length>=2&&source&&deer<0)deer=i;}
 if(source)frog=[SOURCE,...pools].flatMap(neighbors).find(i=>x[i]===1)??-1;
 return {rabbit,frog,butterfly,deer};
}
const synergy=(a,b)=>!a||!b?0:a===b?-1:([a,b].includes(1)&&[a,b].includes(2))?3:([a,b].includes(2)&&[a,b].includes(3))?4:([a,b].includes(3)&&[a,b].includes(4))?3:0;
function sheltered(x,s,i){
 return (s.source&&neighbors(i).some(j=>j===14||s.pools.includes(j)||s.stream&&(j===22||j===27)))||
  neighbors(i).some(j=>x[j]===3)&&neighbors(i).some(j=>x[j]===1)
}
function risk(x,s){
 if(s.eco)return s.eco.plants.filter(p=>p.stress>0).map(p=>p.cell);
 return CELLS.filter(i=>x[i]&&!sheltered(x,s,i)&&!(x[i]===s.crop[i]&&(s.wet[i]>0||s.age[i]>=DAYS[x[i]])))
}
function flooding(s){
 if(s.eco)return false;
 return s.weather==='rain'||s.clock%75>=65&&forecast(s)==='rain'
}
function floodRisk(x,s){
 return CELLS.filter(i=>x[i]>1&&s.source&&
  neighbors(i).some(j=>j===14||s.pools.includes(j)||s.stream&&(j===22||j===27))&&
  !neighbors(i).some(j=>x[j]===1)&&
  !(x[i]===s.crop[i]&&(s.age[i]>=DAYS[x[i]]||s.drained?.[i]>s.clock)))
}
function objective(x,s){const h=habitats(x,s.source,s.pools);const base= .25*x.filter(Boolean).length/CELLS.length+.20*new Set(x.filter(Boolean)).size/4+.20*(1+pairs.reduce((v,[i,j])=>v+synergy(x[i],x[j]),0)/(4*pairs.length))/2+.35*(s.reserve?Object.values(h).filter(v=>v>=0).length/4:((h.rabbit>=0)+(h.frog>=0))/2);
 if(!s.reserve)return base;
 const dry=s.weather==='dry'||(s.clock%75>=65&&forecast(s)==='dry');
 if(flooding(s))return base-.30*floodRisk(x,s).length/CELLS.length;
 return base-(dry?.30:.025)*risk(x,s).length/CELLS.length
}
function evaluate(x,s){if(s.nfe>=LIMIT) return null;s.nfe++;return objective(x,s);}
function initial(seed=41){const s={seed,source:false,map:Array(N*N).fill(0),magic:5,nfe:0,locks:[],population:[],crossed:false,windUsed:false,lessonCross:false,lessonWind:false,errors:0,history:[],turn:0};for(let k=0;k<4;k++){const x=Array(N*N).fill(0);const center=[7,9,19,25][k];const order=CELLS.slice().sort((a,b)=>Math.abs(a%N-center%N)+Math.abs(Math.floor(a/N)-Math.floor(center/N))-Math.abs(b%N-center%N)-Math.abs(Math.floor(b/N)-Math.floor(center/N)));for(let j=0;j<7;j++) x[order[j]]=[[3,2,3,1,3,2,1],[4,4,1,4,2,1,4],[1,1,2,1,3,1,2],[3,4,2,1,4,3,1]][k][j]; s.population.push(x);evaluate(x,s);}return s;}
function snapshot(s){const {history,nfe,turn,errors,...rest}=s;return structuredClone(rest);}
function commit(s){s.history.push(snapshot(s));s.turn++;}
function undo(s){if(!s.history.length)return false;const prev=s.history.pop();Object.assign(s,prev);s.turn++;return true;}
function place(s,i,v){if(!CELLS.includes(i)||s.locks.includes(i)||s.map[i]!==0||v<1||v>4)return false;const x=s.map.slice();x[i]=v;if(!valid(x,s))return false;commit(s);s.map=x;return true;}
function awaken(s){if(s.source||cost(s.map)>budget(s)-SOURCE_COST)return false;commit(s);s.source=true;return true;}
function repair(x,s,r,locked=s.locks){const y=x.map((v,i)=>CELLS.includes(i)&&!blocked(s,i)?v:0);for(const i of locked)y[i]=s.map[i];while(cost(y)>budget(s)){const options=CELLS.filter(i=>y[i]&&!locked.includes(i));if(!options.length)return null;y[options[Math.floor(r()*options.length)]]=0;}return valid(y,s)?y:null;}
// At most one evaluation per existing sprout and one for the candidate.
const collectionReserve = s => s.population.length + 1;
const sameMap = (a,b) => a.length===b.length && a.every((value,i)=>value===b[i]);
const fitsWorld = (s,x) => Array.isArray(x) && valid(x,s) && s.locks.every(i=>x[i]===s.map[i]);

function cross(s,a,b,cut=3,info=null){
 if(!Number.isInteger(cut)||cut<1||cut>=N||a===b || !s.population[a] || !s.population[b] || s.magic<1 ||
    s.nfe+1+collectionReserve(s)>LIMIT) return null;
 const r=rng(s.seed+7919*s.turn+101*s.nfe);
 let x=s.population[a].map((v,i)=>Math.floor(i/N)<cut?v:s.population[b][i]);
 const free=CELLS.filter(i=>!blocked(s,i)&&!s.locks.includes(i));
 if(free.length){
  const i=free[Math.floor(r()*free.length)];
  if(info)Object.assign(info,{i,from:x[i]});
  x[i]=(x[i]+1+Math.floor(r()*4))%5;
  if(info)info.to=x[i];
 }
 if(info)info.raw=x.slice();
 x=repair(x,s,r);
 if(!x) return null;
 evaluate(x,s);
 return x;
}

function scoreCollection(s,x,keep){
 if(!fitsWorld(s,x) || s.nfe+collectionReserve(s)>LIMIT) return null;
 const r=rng(s.seed+s.nfe);
 const repaired=s.population.map(p=>repair(p,s,r)).filter(Boolean);
 const unique=[...repaired,x.slice()].filter((p,i,all)=>all.findIndex(q=>sameMap(p,q))===i);
 const scored=unique.map(p=>({p,f:evaluate(p,s)}));
 scored.sort((a,b)=>b.f-a.f);
 const population=scored.slice(0,4).map(({p})=>p);
 if(keep && !population.some(p=>sameMap(p,x))) population[population.length-1]=x.slice();
 return population;
}

function insert(s,x,keep=false){
 const population=scoreCollection(s,x,keep);
 if(!population) return false;
 s.population=population;
 return true;
}

function applyCross(s,x){
 if(s.magic<1) return false;
 const population=scoreCollection(s,x,false);
 if(!population) return false;
 commit(s);
 s.magic--;if(s.reserve)s.boost=15;
 s.map=x.slice();
 s.population=population;
 s.crossed=true;
 return true;
}

function anneal(s,{strong=true,center=null,steps=24}={}){
 const searchLimit=LIMIT-collectionReserve(s);
 // Leave room for the initial evaluation, one neighbor, and the collection.
 if(s.magic<1 || steps<1 || s.nfe+2>searchLimit) return null;
 const r=rng(s.seed+137*s.turn+19*s.nfe);
 const free=CELLS.filter(i=>!blocked(s,i)&&!s.locks.includes(i)&&(center===null||
  Math.abs(i%N-center%N)+Math.abs(Math.floor(i/N)-Math.floor(center/N))<=2));
 if(free.length<2) return null;

 const initial=s.map.slice();
 let current=initial,best=initial;
 const initialF=evaluate(initial,s);
 let f=initialF,bf=initialF,T=strong?.05:.01;
 const trace=[];
 for(let k=0;k<steps&&s.nfe<searchLimit;k++){
  let y=null;
  for(let attempt=0;attempt<30;attempt++){
   const a=free[Math.floor(r()*free.length)],b=free[Math.floor(r()*free.length)];
   const z=current.slice();
   if(r()<.65) [z[a],z[b]]=[z[b],z[a]];
   else z[a]=Math.floor(r()*5);
   if(!sameMap(z,current)&&valid(z,s)){y=z;break;}
  }
  if(!y) break;
  const nf=evaluate(y,s);
  const delta=nf-f,accepted=delta>=0||r()<Math.exp(delta/T);
  if(accepted){
   current=y;
   f=nf;
   if(f>bf){best=current;bf=f;}
  }
  trace.push({best:best.slice(),proposal:y.slice(),map:current.slice(),accepted,delta,temperature:T});
  T*=.92;
 }
 return trace.length ? {best:best.slice(),trace,initial,before:initialF,after:bf} : null;
}

function applyWind(s,result){
 if(!result?.trace?.length || !Array.isArray(result.initial) ||
    !sameMap(result.initial,s.map) || s.magic<1) return false;
 const population=scoreCollection(s,result.best,true);
 if(!population) return false;
 commit(s);
 s.magic--;if(s.reserve)s.boost=15;
 s.map=result.best.slice();
 s.population=population;
 s.windUsed=true;
 return true;
}
function won(s,book=s.keeper?.book){
 if(s.reserve&&!['frog','rabbit','butterfly','deer'].every(id=>book?.[id]?.clue===true))return false;
 const h=s.reserve?residents(s):habitats(s.map,s.source);return (!s.reserve||(mature(s).filter(Boolean).length===s.map.filter(Boolean).length&&s.stream&&diverse(s)&&restored(s)===CELLS.length&&h.deer>=0&&h.butterfly>=0))&&s.source&&h.rabbit>=0&&h.frog>=0&&s.crossed&&s.windUsed&&s.lessonCross&&s.lessonWind;}

// Reserve scenario. The original, fixed-budget experiment remains available via initial().
const SNAGS=[1,3,17,24];
function wild(s,i){return SNAGS.includes(i)&&!s.cleared.includes(i)}
function reserve(seed=41){
 const s=Object.assign(initial(seed),{reserve:true,lights:0,huts:{},lastGlow:-5,boost:0,clock:0,weather:"",harvest:0,irrigated:false,stump:false,crop:Array(36).fill(0),age:Array(36).fill(0),wet:Array(36).fill(0),fruit:Array(36).fill(0),cleared:[],pools:[],stream:false,records:0});
 s.population=s.population.map(x=>repair(x,s,rng(seed)));
 return s;
}
function landscape(s,i,mode){
 if(!CELLS.includes(i)||s.locks.includes(i))return false;
 if(mode==='pool'){
  if(!s.source||s.pools.length>=3||blocked(s,i)||s.map[i]||budget(s)-cost(s.map)<3)return false;
  commit(s);s.pools.push(i);return true;
 }
 if(wild(s,i)){commit(s);s.cleared.push(i);return true}
 if(s.pools.includes(i)){commit(s);s.pools=s.pools.filter(j=>j!==i);return true}
 if(!s.map[i])return false;
 commit(s);s.map[i]=0;return true;
}
function blocked(s,i){return !!s.reserve&&(wild(s,i)||s.pools.includes(i))}
function restored(s){if(s.eco)return CELLS.filter(i=>!wild(s,i)&&(s.eco.restored||s.eco.plants.some(p=>p.progress>=240&&(p.cell===i||neighbors(p.cell).includes(i))))).length;return s.map.filter(Boolean).length+s.pools.length}

function diverse(s){
 return [1,2,3,4].every(v=>{const n=s.map.filter(x=>x===v).length;return n>=2&&n<=12});
}

const DAYS=[0,12,20,48,24];
function syncGarden(s){
 for(const i of CELLS)if(s.crop[i]!==s.map[i]){
  if(s.drained)delete s.drained[i];
  s.crop[i]=s.map[i];s.age[i]=0;s.wet[i]=0;s.fruit[i]=0;
 }
}
function mature(s){return s.map.map((v,i)=>v&&s.crop[i]===v&&s.age[i]>=DAYS[v]?v:0)}
function residents(s){if(s.eco){const home=k=>s.eco.animals[k]>0?(s.eco.plants.find(p=>p.progress===360&&ecoFood(s.eco.lines.find(l=>l.id===p.line).g)[k]>0)?.cell??-1):-1;return {rabbit:home(0),frog:-1,butterfly:home(1),deer:-1}}return habitats(mature(s),s.source,s.pools)}
function advance(s,dt){
 syncGarden(s);
 const old=Math.floor(s.clock/75);
 s.clock+=dt;
 if(Math.floor(s.clock/75)>old)s.weather=Math.floor(s.clock/75)%2?'dry':'rain';
 if(s.clock%75>=13)s.weather='';
 const grown=mature(s),pulse=Math.min(dt,s.boost||0);s.boost=Math.max(0,(s.boost||0)-dt);
 const flooded=s.weather==="rain"?floodRisk(s.map,s):[];
 const occupied=Object.entries(residents(s)).filter(([id,i])=>i>=0&&s.huts[id]);
 for(const i of CELLS){
  const v=s.map[i];if(!v)continue;
  const near=neighbors(i);
  const moist=s.source&&near.some(j=>j===14||s.pools.includes(j)||s.stream&&(j===22||j===27));
  if(flooded.includes(i)){
   s.age[i]=Math.max(0,s.age[i]-dt);
   s.wet[i]=0;
   continue
  }
  const watered=s.wet[i]>0||s.weather==='rain';
  if(s.weather==='dry'&&!grown[i]&&!watered&&!sheltered(s.map,s,i)){
   s.age[i]=Math.max(0,s.age[i]-.65*dt);
   continue
  }
  const speed=(1+.15*Math.max(0,...occupied.filter(([,j])=>near.includes(j)).map(([id])=>s.huts[id])))*(watered?2:s.weather==='dry'&&!moist?.55:1)*(moist?1.25:1)*(v===3&&near.some(j=>grown[j]===2)?1.4:1)*(s.irrigated?1.15:1);
  s.wet[i]=Math.max(0,s.wet[i]-dt);
  s.age[i]=Math.min(DAYS[v],s.age[i]+(dt+pulse)*speed);
  if(grown[i]===3){
   s.fruit[i]+=dt;
   if(s.fruit[i]>=30){s.fruit[i]-=30;s.harvest=Math.min(60,s.harvest+1)}
  }
 }
}

function phase(s){
 const t=(s.clock/2)%80;
 return t<46?'День':t<54?'Закат':t<74?'Ночь':'Рассвет'
}
function forecast(s){return Math.floor(s.clock/75)%2?'rain':'dry'}
function house(s,id){
 const level=s.huts[id]||0;
 if(!['frog','rabbit','butterfly','deer'].includes(id)||residents(s)[id]<0||level>=2||s.lights<level+1)return false;
 commit(s);s.lights-=level+1;s.huts[id]=level+1;return true
}
function catchLight(s,i){
 if(s.clock-s.lastGlow<(phase(s)==='Ночь'?2:4))return false;
 s.lastGlow=s.clock;s.lights+=phase(s)==='Ночь'?2:1;
 if(s.map[i])s.age[i]=Math.min(DAYS[s.map[i]],s.age[i]+6);
 return true
}

// One-island experimental adapter. Independent reconstruction of eco-r1 from the report.
const GENES=['water','yield','nutrition','growth','seeds','drought','size'];
function ecoValid(g){return Array.isArray(g)&&g.length===7&&ECO.validGenome(ECO.genomeOf(g))}
function ecoNew(){return {day:0,cursor:0,water:12,food:[0,0],animals:[0,0],plants:[],window:[],stable:0,restored:false,lines:[{id:0,name:'Златолист',g:[2,2,2,2,1,1,1],count:2,parents:[]},{id:1,name:'Медоцвет',g:[2,1,1,2,3,0,1],count:3,parents:[]},{id:2,name:'Серебряный мох',g:[1,1,1,2,2,2,1],count:2,parents:[]}],runs:[],serial:0,manual:{},pages:[],finished:false}}
function ecoDemand(g){return g[0]+Math.floor(g[6]/2)}
function ecoFood(g,h=ecoDemand(g)){const r=ecoDemand(g);return [Math.floor(g[1]*g[2]*h/r),Math.floor((g[4]+g[3]-1)*h/(2*g[1]*g[2]*r))]}
function ecoMorph(g){const [f,n]=ecoFood(g);return g[6]>=3?3:n>=2?4:f>=3?3:g[5]>=2?1:2}
// Canonical ARCH-20 ecology; adapt the existing UI's array-shaped state.
function ecoSnapshot(e){
 const island=ECO.createIsland({stage:2});
 Object.assign(island,{day:e.day,cursor:e.cursor??e.day,water:e.water,food:e.food.slice(),animals:e.animals.slice(),stable:e.stable,restored:e.restored,window:e.window.map(x=>({...x,overflow:x.overflow??0}))});
 island.plants=e.plants.map(p=>({id:'p'+p.cell,cell:p.cell,lineId:String(p.line),progress60:p.progress,stress:p.stress}));
 island.ledger=e.plants.filter(p=>p.batch>0&&p.batchDay===e.day).map(p=>({plantId:'p'+p.cell,day:e.day,remaining:p.batch}));
 island.manual={water:Object.keys(e.manual).filter(i=>e.manual[i]>0&&e.plants.some(p=>p.cell===+i)).map(i=>'p'+i),cleared:!!e.clearedToday};
 const lines=Object.fromEntries(e.lines.map(l=>[String(l.id),{id:String(l.id),genome:ECO.genomeOf(l.g)}]));return {island,lines};
}
function ecoStep(e){
 const z=structuredClone(e),{state,balances,events}=ECO.advance(ecoSnapshot(e));
 Object.assign(z,{day:state.day,cursor:state.cursor,water:state.water,food:state.food,animals:state.animals,window:state.window,stable:Math.min(5,state.stable),restored:state.restored,manual:{},clearedToday:false});
 z.plants=state.plants.map(p=>{const a=balances.allocations.find(x=>x.cell===p.cell),g=z.lines.find(l=>l.id===+p.lineId).g,r=ecoDemand(g),v=a.received,h=v===0?0:Math.min(r,v+Number(balances.dry)*Math.min(g[5],r-1));return {cell:p.cell,line:+p.lineId,progress:p.progress60,stress:p.stress,h,v,batch:state.ledger.find(b=>b.plantId===p.id)?.remaining??0,batchDay:z.day}});
 z.last={dry:balances.dry,inflow:balances.replenishment,overflow:balances.overflow,used:balances.available-balances.end,stress:events.some(x=>x.type==='Wilt'),death:events.some(x=>x.type==='Death'),hunger:balances.hungry.some(Boolean)};return z;
}
const ecoTarget=(g,goal)=>SEARCH.targetValue(ECO.genomeOf(g),goal);
const ecoDry=g=>SEARCH.dryProduction(ECO.genomeOf(g));
const ecoAdaptGoal=g=>SEARCH.adaptationGoal(ECO.genomeOf(g));
function ecoContext(e){return JSON.stringify([e.day,e.water,e.animals,e.plants,e.lines,e.manual,e.clearedToday??false])}
function ecoSearch(e,{method,parents,plant,goal,strength='soft',seed=41,budget=64}){
 const context=ecoSnapshot(e);if(method==='sa'){const p=e.plants.find(p=>p.cell===plant);if(!p)throw Error('NoBatch');goal=goal??ecoAdaptGoal(e.lines.find(l=>l.id===p.line).g)}else goal=goal??'fruit';
 const run=SEARCH.search({method,parents:parents?.map(String),plantId:plant==null?undefined:'p'+plant,goal,strength,seed,budget,context});
 const convert=x=>x?{...x,g:GENES.map(k=>x.genome[k]),f:x.score,used:x.water}:null;
 return {method,best:convert(run.best),offspring:convert(run.offspring),nfe:run.nfe,trace:run.trace.evaluations.map(convert),parents,plant,goal,seed,context:ecoContext(e),runId:run.runId,status:run.status,improved:run.improved,selectionPlan:run.trace.selectionPlan??null};
}
function ecoPlant(e,id,cell){if(e.restored||e.plants.some(p=>p.progress>=240&&neighbors(p.cell).includes(cell)))return false;const l=e.lines.find(x=>x.id===id);if(!l||l.count<1||e.plants.length>=6||!CELLS.includes(cell)||e.plants.some(p=>p.cell===cell))return false;l.count--;e.plants.push({cell,line:id,progress:0,stress:0,batch:0});return true}
function ecoHarvest(e,cell){const p=e.plants.find(x=>x.cell===cell);if(!p?.batch||p.batchDay!==e.day)return false;e.lines.find(l=>l.id===p.line).count+=p.batch;p.batch=0;return true}
function ecoCommit(e,run,name){if(!run?.offspring||!ecoValid(run.offspring.g)||!name.trim()||run.context!==ecoContext(e)||e.runs.some(x=>x.runId===run.runId))return null;const parents=run.method==='ga'?run.parents:[e.plants.find(p=>p.cell===run.plant)?.line];if(run.method==='ga'){if(!parents.every(id=>e.lines.find(l=>l.id===id)?.count>0))return null;parents.forEach(id=>e.lines.find(l=>l.id===id).count--)}if(run.method==='sa'){const p=e.plants.find(x=>x.cell===run.plant);if(!p?.batch||p.batchDay!==e.day)return null;e.lines.find(l=>l.id===p.line).count+=p.batch-1;p.batch=0}const id=Math.max(...e.lines.map(l=>l.id))+1;const line={id,name:name.trim().slice(0,32),g:run.offspring.g.slice(),count:1,parents};e.lines.push(line);e.runs.push({...run,id});return line}

// Optional light-funded action: only maturity changes; no food, batch or water is granted.
function ecoLightGrow(s,cell){
 const p=s?.eco?.plants.find(p=>p.cell===cell);
 if(!p||!Number.isInteger(s.lights)||s.lights<3||p.progress>=360)return false;
 s.lights-=3;p.progress=360;if(p.progress===360)p.lightMatured=true;return true;
}

return {N,TERRAIN,CELLS,SOURCE,neighbors,pairs,rng,cost,budget,valid,habitats,sheltered,risk,flooding,floodRisk,objective,evaluate,initial,snapshot,commit,undo,place,awaken,repair,cross,insert,applyCross,anneal,applyWind,won,SNAGS,wild,reserve,landscape,blocked,restored,diverse,DAYS,syncGarden,mature,residents,advance,phase,forecast,house,catchLight,GENES,ecoValid,ecoNew,ecoDemand,ecoFood,ecoMorph,ecoStep,ecoSearch,ecoPlant,ecoHarvest,ecoCommit,COST,NAMES,BUDGET,SOURCE_COST,LIMIT,ecoTarget,ecoDry,ecoAdaptGoal,ecoLightGrow};})();
export default M;
export const {ecoValid,ecoNew,ecoDemand,ecoFood,ecoMorph,ecoStep,ecoSearch,ecoPlant,ecoHarvest,ecoCommit,ecoTarget,ecoDry,ecoAdaptGoal,ecoLightGrow}=M;
