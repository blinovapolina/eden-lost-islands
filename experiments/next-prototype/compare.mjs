// Preliminary EDEN Next prototype experiment, not final release.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import E from '../../app/core/next/eco.mjs';
import S from '../../app/core/next/search.mjs';
import {solve} from '../../app/src/next-runner.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const read=n=>JSON.parse(fs.readFileSync(new URL('../../app/data/next-'+n+'.json',import.meta.url),'utf8'));
const ga=read('ga'),sa=read('sa'),cases=[['ga-water',ga],['sa-nectar-soft',{...sa,strength:'soft'}],['sa-nectar-strong',sa]];
const domain=[];
for(let w=1;w<=4;w++)for(let y=1;y<=4;y++)for(let n=1;n<=3;n++)for(let a=1;a<=4;a++)for(let q=1;q<=4;q++)for(let d=0;d<=3;d++)for(let z=1;z<=4;z++){const g=E.genomeOf([w,y,n,a,q,d,z]);if(E.validGenome(g))domain.push(g);}
if(domain.length!==5308)throw Error('domain count');
const key=g=>E.GENES.map(k=>g[k]).join(',');
const rows=[],oracles=[];
for(const [name,input] of cases){
 const isGA=input.method==='ga';const ids=isGA?input.parents:[input.state.plants.find(p=>p.cell===input.plant).line];
 const parents=ids.map(id=>E.genomeOf(input.state.lines.find(l=>l.id===id).g));
 const a=parents[0],b=parents[1],plan=isGA?S.selectionPlan(a,b,input.goal):null;
 const score=g=>S.evaluateGenome(g,input.method,input.goal,plan).score;
 const pool=domain.filter(g=>parents.every(p=>key(p)!==key(g))&&(isGA?S.selectionAllowed(g,input.goal,plan)&&S.selectionTradeoffAllowed(a,b,g):S.adaptationAllowed(a,g,input.strength)));
 const ranked=pool.map(g=>({g,score:score(g)})).sort((a,b)=>b.score-a.score);const optimum=ranked[0].score;
 oracles.push({case:name,parents,goal:input.goal,strength:input.strength??null,plan,domainSize:pool.length,exactOffspringMax:optimum,optimalCount:ranked.filter(x=>Math.abs(x.score-optimum)<1e-12).length,example:ranked[0].g});
 for(const budget of [16,32,64])for(let seed=41;seed<=60;seed++){
  const r=solve({...input,budget,seed});const got=r.offspring?.f??null;
  if(got!==null&&got>optimum+1e-12)throw Error('above oracle');
  rows.push({case:name,budget,seed,method:input.method,actualNfe:r.nfe,offspringScore:got,hit:got!==null&&Math.abs(got-optimum)<1e-12?1:0,status:r.status});
  // Oracle-assisted uniform feasible sampling without replacement; reserve same number of parent evaluations.
  const rng=S.searchRng(seed),bag=pool.slice(),count=Math.min(budget-parents.length,bag.length);let best=null;
  for(let i=0;i<count;i++){const j=Math.floor(rng()*bag.length),g=bag[j];bag[j]=bag.at(-1);bag.pop();const f=score(g);best=best===null?f:Math.max(best,f);}
  rows.push({case:name,budget,seed,method:'random-feasible',actualNfe:count+parents.length,offspringScore:best,hit:best!==null&&Math.abs(best-optimum)<1e-12?1:0,status:best===null?'no_new_variant':'ok'});
 }
}
const summary=[];
for(const [name,input] of cases)for(const budget of [16,32,64])for(const method of [input.method,'random-feasible']){
 const rr=rows.filter(r=>r.case===name&&r.budget===budget&&r.method===method),found=rr.filter(r=>r.offspringScore!==null);
 summary.push({case:name,budget,method,runs:rr.length,variants:found.length,hits:rr.reduce((n,r)=>n+r.hit,0),meanScoreAmongVariants:found.length?found.reduce((n,r)=>n+r.offspringScore,0)/found.length:null,meanActualNfe:rr.reduce((n,r)=>n+r.actualNfe,0)/rr.length});
}
const csv=(data)=>[Object.keys(data[0]).join(','),...data.map(r=>Object.values(r).map(x=>x??'').join(','))].join('\n')+'\n';
fs.writeFileSync(path.join(dir,'runs.csv'),csv(rows));fs.writeFileSync(path.join(dir,'summary.csv'),csv(summary));fs.writeFileSync(path.join(dir,'oracle.json'),JSON.stringify(oracles,null,2)+'\n');
console.log(`Prototype: ${rows.length} runs; ${domain.length} valid genotypes`);console.table(summary);
