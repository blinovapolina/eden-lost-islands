import ECO from '../next/eco.mjs';
import SEARCH from '../next/search.mjs';
// Browser build can embed this factory verbatim after ECO and SEARCH.
export function createBreeding(ECO, SEARCH) {
 const RULESET='eden-breeding-v3-r1', MAX_T=.2;
 const START=[{temperature:.16,cooling:.90},{temperature:.12,cooling:.85},{temperature:.04,cooling:.65}];
 const copy=x=>structuredClone(x);
 const valid=l=>!!l&&Array.isArray(l.g)&&l.g.length===7&&ECO.validGenome(ECO.genomeOf(l.g))&&Number.isFinite(l.temperature)&&l.temperature>=0&&l.temperature<=MAX_T&&Number.isFinite(l.cooling)&&l.cooling>=.6&&l.cooling<=.95&&Number.isSafeInteger(l.generation)&&l.generation>=0;
 const assert=l=>{if(!valid(l))throw Error('InvalidBreedingLine')};
 const seeded=seed=>{if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('InvalidSeed');return SEARCH.searchRng(seed)};
 const genome=l=>ECO.genomeOf(l.g);
 const traits=l=>{assert(l);const g=genome(l);return {water:SEARCH.demand(g),food:SEARCH.production(g),dry:SEARCH.dryProduction(g).food,goal:SEARCH.adaptationGoal(g),temperature:l.temperature,cooling:l.cooling,mutationProbability:l.temperature/MAX_T}};
 // All distinct one-point combinations, including parental copies, no fitness ranking.
 function cross(a,b,seed){assert(a);assert(b);const rng=seeded(seed), pool=new Map();
  for(const [x,y] of [[a,b],[b,a]])for(let cut=1;cut<7;cut++){
   const g=x.g.slice(0,cut).concat(y.g.slice(cut));if(!ECO.validGenome(ECO.genomeOf(g)))continue;
   if(!pool.has(g.join(',')))pool.set(g.join(','),{g,temperature:(a.temperature+b.temperature)/2,cooling:(a.cooling+b.cooling)/2,generation:1+Math.max(a.generation,b.generation),cut});
  }
  const options=[...pool.values()];for(let i=options.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[options[i],options[j]]=[options[j],options[i]]}
  return options.slice(0,3).map((l,i)=>({...l,option:i,traits:traits(l)}));
 }
 function seedStep(parent,seed){assert(parent);const rng=seeded(seed),goal=SEARCH.adaptationGoal(genome(parent)),before=SEARCH.adaptationScore(genome(parent),goal),t=parent.temperature;
  let candidate=null,after=null,delta=null,probability=null,u=null,accepted=false,nfe=1;
  const offered=rng()<t/MAX_T;
  if(offered){const neighbors=[];for(let i=0;i<7;i++)for(const d of [-1,1]){const g=parent.g.slice();g[i]+=d;const v=ECO.genomeOf(g);if(SEARCH.adaptationAllowed(genome(parent),v,'soft'))neighbors.push(g)}
   if(neighbors.length){candidate=neighbors[Math.floor(rng()*neighbors.length)];after=SEARCH.adaptationScore(ECO.genomeOf(candidate),goal);nfe++;delta=after-before;probability=delta>=0?1:t===0?0:Math.exp(delta/t);u=rng();accepted=u<probability;}
  }
  const child={g:accepted?candidate.slice():parent.g.slice(),temperature:t*parent.cooling,cooling:parent.cooling,generation:parent.generation+1};assert(child);
  return {child,trace:{ruleset:RULESET,seed,goal,before,after,delta,probability,u,accepted,offered,candidate,temperature:t,nextTemperature:child.temperature,nfe}};
 }
 // Migrate only missing legacy parameters; reject malformed present values.
 function migrateLine(line){const defaults=START[line.id]??{temperature:.10,cooling:.85};const l={...copy(line),temperature:line.temperature??defaults.temperature,cooling:line.cooling??defaults.cooling,generation:line.generation??0};assert(l);return l}
 function batch(parent,count,seed){assert(parent);if(!Number.isInteger(count)||count<1||count>parent.g[4])throw Error('InvalidBatch');const rng=seeded(seed);return Array.from({length:count},()=>seedStep(parent,Math.floor(rng()*4294967296)))}
 // Pure transaction: regenerate offers from seed, never trust UI-provided genome.
 function commitCross(state,ids,option,seed,name){if(!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1]||typeof name!=='string'||!name.trim())throw Error('InvalidCross');const z=copy(state),a=z.lines.find(l=>l.id===ids[0]),b=z.lines.find(l=>l.id===ids[1]);if(!a||!b||a.count<1||b.count<1)throw Error('NoParentSeeds');const chosen=cross(a,b,seed)[option];if(!chosen)throw Error('InvalidOption');a.count--;b.count--;const {g,temperature,cooling,generation}=chosen;const id=Math.max(...z.lines.map(l=>l.id))+1;z.lines.push({id,name:name.trim().slice(0,32),g,temperature,cooling,generation,count:1,parents:ids.slice()});return z}
 // Seed is supplied by integration from immutable world seed + cell/day/line.
 function harvest(state,cell,seed){const z=copy(state),p=z.plants.find(p=>p.cell===cell);if(!p||!p.batch||p.batchDay!==z.day)throw Error('NoFreshBatch');const parent=z.lines.find(l=>l.id===p.line);assert(parent);const results=batch(parent,p.batch,seed);let id=Math.max(...z.lines.map(l=>l.id));for(const {child} of results){const same=z.lines.find(l=>l.g.join(',')===child.g.join(',')&&l.temperature===child.temperature&&l.cooling===child.cooling&&l.generation===child.generation&&l.parents?.length===1&&l.parents[0]===parent.id);if(same)same.count++;else z.lines.push({id:++id,name:parent.name.slice(0,24)+' G'+child.generation,...child,count:1,parents:[parent.id]})}p.batch=0;return {state:z,traces:results.map(r=>r.trace)} }
 return {RULESET,MAX_T,START,valid,traits,cross,seedStep,migrateLine,batch,commitCross,harvest};
}
export default createBreeding(ECO,SEARCH);
