import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import * as ECO from '../../app/core/eco.mjs';
import {search,evaluateGenome} from '../../app/core/search.mjs';
const root=new URL('../../',import.meta.url), output=new URL('../results/',import.meta.url);
mkdirSync(output,{recursive:true});
const read=name=>JSON.parse(readFileSync(new URL('app/data/'+name,root),'utf8'));
const ga=read('example-ga.json'), sa=read('example-sa.json');
assert.deepEqual(ga.context,sa.context);assert.equal(ga.cell,sa.cell);assert.equal(ga.goal,sa.goal);
const {context,cell,goal}=ga, source=context.island.plants.find(p=>p.id===sa.plantId);
const original=structuredClone(context), vec=g=>ECO.GENES.map(k=>g[k]);
const near=(a,b)=>Math.abs(a-b)<1e-12;
const vectors=[];
function enumerate(v=[]){if(v.length===7){vectors.push(v);return;}for(let n=v.length===5?0:1;n<=([2,5].includes(v.length)?3:4);n++)enumerate([...v,n]);}
enumerate();const legal=vectors.filter(v=>v.slice(1).reduce((a,b)=>a+b,0)<=10+v[0]);
assert.equal(vectors.length,12288);assert.equal(legal.length,5308);assert.deepEqual(legal,vectors.filter(v=>ECO.validGenome(ECO.genomeOf(v))));
const start=performance.now();
const all=legal.map(v=>{const {score,water}=evaluateGenome(context,cell,ECO.genomeOf(v),goal);return {v,score,water};});
const exactMs=performance.now()-start;
const max=Math.max(...all.map(x=>x.score));const winners=all.filter(x=>near(x.score,max));
const selected=winners.slice().sort((a,b)=>a.water-b.water||a.v.join(',').localeCompare(b.v.join(','),'en'))[0];
const csv=(name,head,rows)=>writeFileSync(new URL(name,output),head+'\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
csv('exhaustive.csv','water,yield,nutrition,growth,seeds,drought,size,F,water_used',all.map(x=>[...x.v,x.score,x.water]));
const report={total:vectors.length,legal:legal.length,exactMs,max,winnerCount:winners.length,selected,winners,contextFile:'app/data/example-ga.json'};
writeFileSync(new URL('exhaustive.json',output),JSON.stringify(report,null,2)+'\n');
const seeds=Array.from({length:20},(_,i)=>41+i), rows=[], traces=[];
function collect(seed,budget,method,parts,elapsed){
  const evals=parts.flatMap(p=>p.trace.evaluations);
  assert.equal(evals.length,budget);
  assert(evals.every(e=>ECO.validGenome(e.genome)&&near(evaluateGenome(context,cell,e.genome,goal).score,e.score)));
  const best=parts.at(-1).best;assert(best.score<=max+1e-12);
  assert(near(best.score,Math.max(...evals.map(e=>e.score))));
  const iterations=parts.map(p=>p.trace.method==='ga'?new Set(p.trace.evaluations.filter(e=>e.parents).map(e=>e.generation)).size:p.nfe-1);
  rows.push([seed,budget,method,best.score,Math.max(0,max-best.score),Number(near(best.score,max)),elapsed,iterations.join('+'),...vec(best.genome)]);
  let incumbent=-Infinity;
  evals.forEach((e,i)=>{incumbent=Math.max(incumbent,e.score);traces.push([seed,budget,method,i+1,incumbent]);});
}
for(const seed of seeds)for(const budget of [16,32,64]){
  const common={context,cell,goal,seed,revision:0};
  let t=performance.now();let run=search({...ga,...common,budget});collect(seed,budget,'GA',[run],performance.now()-t);
  for(const strength of ['soft','strong']){t=performance.now();run=search({...sa,...common,strength,budget});collect(seed,budget,'SA-'+strength,[run],performance.now()-t);}
  t=performance.now();const half=search({...ga,...common,budget:budget/2});
  // Controlled comparison only: replace the source line in a laboratory clone, not a live plant.
  const bridge=structuredClone(context);bridge.lines.bridge={id:'bridge',genome:half.best.genome,generation:0};
  bridge.island.plants.find(p=>p.id===source.id).lineId='bridge';bridge.island.ledger.find(b=>b.plantId===source.id).remaining=half.best.genome.seeds;
  const finish=search({...sa,...common,context:bridge,strength:'strong',budget:budget/2});
  assert(near(finish.trace.evaluations[0].score,half.best.score));collect(seed,budget,'GA-SA',[half,finish],performance.now()-t);
}
assert.deepEqual(context,original);
csv('comparison.csv','seed,budget,method,F,gap,optimum,elapsed_ms,iterations,water,yield,nutrition,growth,seeds,drought,size',rows);
csv('convergence.csv','seed,budget,method,nfe,best_F',traces);
console.log(JSON.stringify({total:report.total,legal:report.legal,max,selected,winnerCount:winners.length,runs:rows.length,exactMs},null,2));
