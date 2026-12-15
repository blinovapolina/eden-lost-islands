import ECO from "./eco.mjs";
const SEARCH=(()=>{

// DEV-08: genotype selection and adaptation, independent of island recovery.
const GA_GOALS=['fruit','nectar','water','growth','drought','seeds'];
const demand=g=>g.water+Math.floor(g.size/2);
function production(g,h=demand(g)) {const r=demand(g);return [Math.floor(g.yield*g.nutrition*h/r),Math.floor((g.seeds+g.growth-1)*h/(2*g.yield*g.nutrition*r))]}
function dryProduction(g){const r=demand(g),h=Math.min(r,1+Math.min(g.drought,r-1));return {h,food:production(g,h)}}
function targetValue(g,goal){const [f,n]=production(g);return ({fruit:f,nectar:n,water:6-demand(g),growth:g.growth,drought:g.drought,seeds:g.seeds})[goal]}
const GOAL_MAX={fruit:12,nectar:3,water:5,growth:4,drought:3,seeds:4};
// GA approaches the donor gradually; SA alone can explore beyond parental capacity.
function selectionPlan(main,donor,goal){
  if(!ECO.validGenome(main)||!ECO.validGenome(donor)||!GA_GOALS.includes(goal))throw Error('SearchParents');
  const baseline=targetValue(main,goal),ceiling=Math.max(baseline,targetValue(donor,goal));
  return {baseline,ceiling,target:baseline+Math.ceil((ceiling-baseline)/2)};
}
function selectionAllowed(g,goal,plan){return ECO.validGenome(g)&&targetValue(g,goal)<=plan.ceiling}
// A loss may only be inherited from a weaker donor, never exceed that donor,
// and must satisfy the original per-cross loss caps. Size is neutral.
function selectionTradeoffAllowed(main,donor,g){
  if(![main,donor,g].every(ECO.validGenome))return false;
  const losses=(base,candidate)=>[candidate.water-base.water,...['yield','nutrition','growth','seeds','drought'].map(k=>base[k]-candidate[k])];
  const actual=losses(main,g),donorLoss=losses(main,donor);
  if(actual.filter(x=>x>0).length>3||actual.some((x,i)=>x>Math.min(1,Math.max(0,donorLoss[i]))))return false;
  const before=[production(main),dryProduction(main).food],other=[production(donor),dryProduction(donor).food],after=[production(g),dryProduction(g).food];
  return demand(g)-demand(main)<=Math.min(1,Math.max(0,demand(donor)-demand(main))) &&
    after.every((f,i)=>f.every((n,k)=>before[i][k]-n<=Math.min(2,Math.max(0,before[i][k]-other[i][k]))));
}
function selectionScore(g,goal,plan){
  if(!plan||!GOAL_MAX[goal]||!selectionAllowed(g,goal,plan))throw Error('SelectionDomain');
  return 1-Math.abs(targetValue(g,goal)-plan.target)/GOAL_MAX[goal];
}
function adaptationGoal(g){const [f,n]=production(g);return f/12>=n/3?'fruit':'nectar'}
function adaptationScore(g,goal){const i=goal==='fruit'?0:1,max=i===0?12:3;const {h,food}=dryProduction(g);return .60*food[i]/max+.15*h/demand(g)+.15*production(g)[i]/max+.10*(6-demand(g))/5}
const vector = genome => ECO.GENES.map(gene=>genome[gene]);
const key = genome => vector(genome).join(',');
const canonical = value => value===null || typeof value!=='object' ? JSON.stringify(value)
  : Array.isArray(value) ? '['+value.map(canonical).join(',')+']'
  : '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';

function hash(value) {
  let h=0xcbf29ce484222325n;
  for(const char of canonical(value)) h=BigInt.asUintN(64,(h^BigInt(char.codePointAt(0)))*0x100000001b3n);
  return h.toString(16).padStart(16,'0');
}

function searchRng(seed) {
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let t=Math.imul(state^(state>>>15),state|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

function evaluateGenome(genome,method,goal,plan){
  if(!ECO.validGenome(genome)||!(method==='ga'?GA_GOALS.includes(goal):method==='sa'&&['fruit','nectar'].includes(goal)))throw Error('SearchGoal');
  return {score:method==='ga'?selectionScore(genome,goal,plan):adaptationScore(genome,goal),water:demand(genome)};
}

const compare = (a,b) => b.score-a.score || (a.distance??0)-(b.distance??0) || a.water-b.water || key(a.genome).localeCompare(key(b.genome),'en');
const choose = (items,rng) => items[Math.floor(rng()*items.length)];
const acceptanceProbability = (delta,temperature) => delta>=0 ? 1 : Math.exp(delta/temperature);

function neighbors(genome,distance) {
  const result=[];
  const base=vector(genome);
  for(let i=0;i<base.length;i++) {
    for(const a of [-1,1]) {
      const first=base.slice();
      first[i]+=a;
      if(distance===1) result.push(ECO.genomeOf(first));
      else for(let j=i+1;j<base.length;j++) for(const b of [-1,1]) {
        const second=first.slice();
        second[j]+=b;
        result.push(ECO.genomeOf(second));
      }
    }
  }
  return result.filter(ECO.validGenome);
}

function childOf(a,b,preferred,rng,mutate) {
  const cut=1+Math.floor(rng()*6);
  const genome=ECO.genomeOf(vector(a.genome).slice(0,cut).concat(vector(b.genome).slice(cut)));
  const preferences=[];
  for(const {gene,value} of preferred) {
    const kept=rng()<.75;
    genome[gene]=kept ? value : (a.genome[gene]===value ? b.genome[gene] : a.genome[gene]);
    preferences.push({gene,kept});
  }
  let mutation=null;
  if(mutate && rng()<.25) {
    const gene=choose(ECO.GENES,rng);
    const step=choose([-1,1],rng);
    genome[gene]+=step;
    mutation={gene,step};
  }
  const morph=a.morph&&b.morph ? Object.fromEntries([...new Set([...Object.keys(a.morph),...Object.keys(b.morph)])].sort()
    .map(gene=>[gene,choose([a.morph[gene],b.morph[gene]].filter(v=>v!==undefined),rng)])) : null;
  return {genome,morph,cut,preferences,mutation};
}

function genetic(lines,preferences,rng,budget,record,allowed) {
  const original=lines.map(line=>key(line.genome));
  let population=lines.map(line=>record(line.genome,{generation:0,lineId:line.id,morph:line.morph??null}));
  let best=population.slice().sort(compare)[0], offspring=null;
  for(let generation=0;;generation++) {
    const old=population;
    const target=generation===0 ? old : [old.slice().sort(compare)[0]];
    const tournament=pool=>{
      const a=choose(pool,rng);
      const b=choose(pool.filter(p=>p!==a),rng)??a;
      return compare(a,b)<=0?a:b;
    };
    while(target.length<8 && record.count()<budget) {
      const a=generation===0 ? old[0] : tournament(old);
      const b=generation===0 ? old[1] : tournament(old.filter(p=>p!==a));
      let child, attempts=0;
      do {
        child=childOf(a,b,preferences,rng,generation>0);
        attempts++;
      } while(!allowed(child.genome)&&attempts<12);
      if(!allowed(child.genome)) child={genome:allowed(a.genome)?a.genome:lines[0].genome,morph:allowed(a.genome)?a.morph:lines[0].morph??null,fallback:true};
      const next=record(child.genome,{...child,generation,parents:[a.nfe,b.nfe],attempts});
      if(compare(next,best)<0) best=next;
      if(!original.includes(key(next.genome))&&(!offspring||compare(next,offspring)<0)) offspring=next;
      target.push(next);
    }
    population=target;
    if(record.count()===budget) return {best,offspring};
  }
}

// A single adaptation is local to the original parent, not just to the previous step.
const SA_LIMITS=Object.freeze({soft:Object.freeze({distance:2,fruit:2,nectar:2}),strong:Object.freeze({distance:3,fruit:4,nectar:2})});
function adaptationAllowed(parent,candidate,strength){
  const limits=SA_LIMITS[strength];
  if(!limits||!ECO.validGenome(parent)||!ECO.validGenome(candidate))return false;
  if(ECO.GENES.reduce((sum,g)=>sum+Math.abs(parent[g]-candidate[g]),0)>limits.distance)return false;
  const before=[production(parent),dryProduction(parent).food],after=[production(candidate),dryProduction(candidate).food];
  return after.every((food,i)=>food[0]-before[i][0]<=limits.fruit&&food[1]-before[i][1]<=limits.nectar);
}
function annealing(line,strength,rng,budget,record) {
  let current=record(line.genome,{lineId:line.id,morph:line.morph??null});
  let best=current, variant=null, temperature=strength==='strong'?.10:.025;
  while(record.count()<budget) {
    const distance=strength==='strong'&&rng()<.5?2:1;
    const candidates=neighbors(current.genome,distance).filter(g=>adaptationAllowed(line.genome,g,strength));
    const genome=choose(candidates.length ? candidates : neighbors(current.genome,1).filter(g=>adaptationAllowed(line.genome,g,strength)),rng);
    if(!genome) break;
    const next=record(genome,{from:current.nfe,morph:line.morph??null,temperature});
    const delta=next.score-current.score;
    const u=delta<0?rng():null;
    const accepted=delta>=0||u<acceptanceProbability(delta,temperature);
    if(accepted) {current=next;if(key(next.genome)!==key(line.genome)&&(!variant||compare(next,variant)<0)) variant=next;}
    if(compare(current,best)<0) best=current;
    Object.assign(next,{delta,u,accepted,bestNfe:best.nfe});
    temperature*=.94;
  }
  return {best,offspring:variant};
}

function search({method,parents,plantId,goal='fruit',preferred=[],strength='soft',cell,seed=41,budget=64,revision=0,context}) {
  if(!['ga','sa'].includes(method)||!(method==='ga'?GA_GOALS.includes(goal):['fruit','nectar'].includes(goal))||!['soft','strong'].includes(strength)||
    !Number.isInteger(budget)||budget<0||budget>64||!Number.isInteger(seed)||seed<0||seed>0xffffffff||
    !Number.isSafeInteger(revision)||revision<0||!context?.lines||!ECO.validate(context.island,context.lines)||
    context.island.stage!==2) throw Error('SearchInput');
  const contextHash=hash(context);
  const ruleset=method==='sa'?'eco-r1-dev08.4-sa':'eco-r1-dev08.6-ga';
  const runId='search-'+hash({ruleset,contextHash,method,parents:parents??null,plantId:plantId??null,goal,preferred,strength,seed,budget,revision});
  const trace={ruleset,contextHash,seed,budget,revision,method,goal,evaluations:[]};
  const empty=status=>({runId,status,best:null,offspring:null,nfe:0,trace});
  if(budget<(method==='ga'?8:2)) return empty('no_budget');
  // Bind RNG to the actual search inputs, not incidental days, food or inventory.
  // The runId still includes the complete context for transactional freshness.
  const startGenome=method==='ga'?context.lines[parents?.[0]]?.genome:context.lines[context.island.plants.find(p=>p.id===plantId)?.lineId]?.genome;
  const sourceGenomes=method==='ga'?(Array.isArray(parents)?parents.map(id=>context.lines[id]?.genome??null):[]):[startGenome??null];
  const rngHash=hash({ruleset,method,sourceGenomes,goal,preferred,strength,seed,budget});
  const rng=searchRng(seed^parseInt(rngHash.slice(-8),16));
  trace.rngHash=rngHash;
  let plan=null;
  const record=(genome,details)=>{
    const {score,water}=evaluateGenome(genome,method,goal,plan);
    const distance=method==='ga'&&startGenome?ECO.GENES.reduce((sum,gene)=>sum+Math.abs(genome[gene]-startGenome[gene]),0):0;
    const result={...details,genome:structuredClone(genome),score,water,distance,nfe:trace.evaluations.length+1};
    trace.evaluations.push(result);
    return result;
  };
  record.count=()=>trace.evaluations.length;
  record.first=()=>trace.evaluations[0];
  let result, parentIds;
  if(method==='ga') {
    if(!Array.isArray(parents)||parents.length!==2||parents[0]===parents[1]||
      !parents.every(id=>typeof id==='string'&&Object.hasOwn(context.lines,id)&&ECO.validGenome(context.lines[id].genome))) throw Error('SearchParents');
    const lines=parents.map(id=>({...context.lines[id],id}));
    if(!Array.isArray(preferred)||preferred.length>2||new Set(preferred.map(p=>p.gene)).size!==preferred.length||
      !preferred.every(p=>ECO.GENES.includes(p.gene)&&parents.includes(p.parentId))) throw Error('SearchPreference');
    const preferences=preferred.map(p=>({gene:p.gene,value:context.lines[p.parentId].genome[p.gene]}));
    plan=selectionPlan(lines[0].genome,lines[1].genome,goal);
    trace.selectionPlan=plan;
    result=genetic(lines,preferences,rng,budget,record,g=>selectionAllowed(g,goal,plan)&&selectionTradeoffAllowed(lines[0].genome,lines[1].genome,g));
    // Offer a genuinely different genotype even if it does not improve the main parent.
    // Players may plant an unsuccessful cross and observe the trade-offs.
    parentIds=parents.slice();
  } else {
    const plant=context.island.plants.find(p=>p.id===plantId);
    if(!plant||!context.island.ledger.some(b=>b.plantId===plantId&&b.day===context.island.day&&b.remaining>0)) return empty('no_batch');
    const line={...context.lines[plant.lineId],id:plant.lineId};
    result=annealing(line,strength,rng,budget,record);
    parentIds=[plant.lineId];
    trace.batchDay=context.island.day;
    trace.plantId=plantId;
  }
  const offspring=result.offspring ? {
    ...result.offspring,parentIds,
    generation:1+Math.max(...parentIds.map(id=>context.lines[id].generation??0)),
    origin:{method,runId,day:context.island.day,island:context.island.id,
      normalizedParents:parentIds.filter(id=>context.lines[id].generation==null),
      changes:ECO.GENES.filter(g=>parentIds.some(id=>context.lines[id].genome[g]!==result.offspring.genome[g]))
        .map(gene=>({gene,value:result.offspring.genome[gene]}))}
  } : null;
  return {runId,status:offspring?'ok':'no_new_variant',improved:!!offspring&&(method==='ga'?targetValue(offspring.genome,goal)>plan.baseline:offspring.score>record.first().score),best:result.best,offspring,nfe:record.count(),trace};
}

return {GA_GOALS,demand,production,dryProduction,targetValue,selectionScore,adaptationGoal,adaptationScore,searchRng,evaluateGenome,acceptanceProbability,search,selectionPlan,selectionAllowed,selectionTradeoffAllowed,SA_LIMITS,adaptationAllowed};})();
export default SEARCH;
export const {GA_GOALS,demand,production,dryProduction,targetValue,selectionScore,adaptationGoal,adaptationScore,searchRng,evaluateGenome,acceptanceProbability,search,selectionPlan,selectionAllowed,selectionTradeoffAllowed,SA_LIMITS,adaptationAllowed}=SEARCH;
