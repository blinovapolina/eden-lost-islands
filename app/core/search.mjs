import * as ECO from './eco.mjs';

const weights = {balanced:[.5,.5],fruit:[.75,.25],nectar:[.25,.75]};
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

export function searchRng(seed) {
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let t=Math.imul(state^(state>>>15),state|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

export function evaluateGenome(context,cell,genome,goal='balanced') {
  if(!Object.hasOwn(weights,goal)) throw Error('SearchGoal');
  const rows=ECO.forecast(context,cell,{id:'candidate',genome},10);
  const count=context.island.plants.length+Number(!context.island.plants.some(p=>p.cell===cell));
  let score=0, water=0;
  for(const row of rows) {
    const food=row.food.reduce((sum,n,i)=>sum+weights[goal][i]*Math.min(1,n/(4*Math.max(2,row.animalsBefore[i]))),0);
    const animals=row.animalsAfter.reduce((sum,n)=>sum+Math.min(1,n/2),0)/2;
    score+=.40*food+.20*animals+.15*Math.min(1,row.end/6)+.15*row.alive/count+.10*(1-row.blight/6);
    water+=row.allocations.reduce((sum,p)=>sum+p.received,0);
  }
  return {score:score/rows.length,water,rows};
}

const compare = (a,b) => b.score-a.score || a.water-b.water || key(a.genome).localeCompare(key(b.genome),'en');
const choose = (items,rng) => items[Math.floor(rng()*items.length)];
export const acceptanceProbability = (delta,temperature) => delta>=0 ? 1 : Math.exp(delta/temperature);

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

function genetic(lines,preferences,rng,budget,record) {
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
      } while(!ECO.validGenome(child.genome)&&attempts<12);
      if(!ECO.validGenome(child.genome)) child={genome:a.genome,morph:a.morph,fallback:true};
      const next=record(child.genome,{...child,generation,parents:[a.nfe,b.nfe],attempts});
      if(compare(next,best)<0) best=next;
      if(!original.includes(key(next.genome))&&(!offspring||compare(next,offspring)<0)) offspring=next;
      target.push(next);
    }
    population=target;
    if(record.count()===budget) return {best,offspring};
  }
}

function annealing(line,strength,rng,budget,record) {
  let current=record(line.genome,{lineId:line.id,morph:line.morph??null});
  let best=current, temperature=strength==='strong'?.10:.025;
  while(record.count()<budget) {
    const distance=strength==='strong'&&rng()<.5?2:1;
    const candidates=neighbors(current.genome,distance);
    const genome=choose(candidates.length ? candidates : neighbors(current.genome,1),rng);
    if(!genome) break;
    const next=record(genome,{from:current.nfe,morph:line.morph??null,temperature});
    const delta=next.score-current.score;
    const u=delta<0?rng():null;
    const accepted=delta>=0||u<acceptanceProbability(delta,temperature);
    if(accepted) current=next;
    if(compare(current,best)<0) best=current;
    Object.assign(next,{delta,u,accepted,bestNfe:best.nfe});
    temperature*=.94;
  }
  return {best,offspring:best.score>record.first().score?best:null};
}

export function search({method,parents,plantId,goal='balanced',preferred=[],strength='soft',cell,seed=41,budget=64,revision=0,context}) {
  if(!['ga','sa'].includes(method)||!Object.hasOwn(weights,goal)||!['soft','strong'].includes(strength)||
    !Number.isInteger(budget)||budget<0||budget>64||!Number.isInteger(seed)||seed<0||seed>0xffffffff||
    !Number.isSafeInteger(revision)||revision<0||!context?.lines||!ECO.validate(context.island,context.lines)||
    !ECO.CELLS.includes(cell)||context.island.stage!==2||
    (context.island.plants.length===6&&!context.island.plants.some(p=>p.cell===cell))) throw Error('SearchInput');
  const contextHash=hash(context);
  const runId='search-'+hash({ruleset:ECO.RULESET,contextHash,method,parents:parents??null,plantId:plantId??null,goal,preferred,strength,cell,seed,budget,revision});
  const trace={ruleset:ECO.RULESET,contextHash,seed,budget,revision,method,goal,cell,evaluations:[]};
  const empty=status=>({runId,status,best:null,offspring:null,nfe:0,trace});
  if(budget<(method==='ga'?8:2)) return empty('no_budget');
  const rng=searchRng(seed^parseInt(runId.slice(-8),16));
  const record=(genome,details)=>{
    const {score,water}=evaluateGenome(context,cell,genome,goal);
    const result={...details,genome:structuredClone(genome),score,water,nfe:trace.evaluations.length+1};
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
    result=genetic(lines,preferences,rng,budget,record);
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
  return {runId,status:offspring?'ok':'no_new_variant',best:result.best,offspring,nfe:record.count(),trace};
}
