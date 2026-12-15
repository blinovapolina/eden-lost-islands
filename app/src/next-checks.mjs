// Independent arithmetic checks; these do not participate in the search or its NFE.
import {isDeepStrictEqual as same} from 'node:util';
const vector=g=>['water','yield','nutrition','growth','seeds','drought','size'].map(k=>g[k]);
const range=g=>g&&Object.keys(g).length===7&&vector(g).every((v,i)=>Number.isInteger(v)&&v>=(i===5?0:1)&&v<=([2,5].includes(i)?3:4));
const budget=g=>vector(g).slice(1).reduce((a,b)=>a+b,0)<=10+g.water;
const R=g=>g.water+Math.floor(g.size/2);
const H=g=>Math.min(R(g),1+Math.min(g.drought,R(g)-1));
const food=(g,h)=>[Math.floor(g.yield*g.nutrition*h/R(g)),Math.floor((g.seeds+g.growth-1)*h/(2*g.yield*g.nutrition*R(g)))];
const full=g=>food(g,R(g)),dry=g=>food(g,H(g));
const target=(g,k)=>({fruit:full(g)[0],nectar:full(g)[1],water:6-R(g),growth:g.growth,drought:g.drought,seeds:g.seeds})[k];
const maxima={fruit:12,nectar:3,water:5,growth:4,drought:3,seeds:4};
const near=(x,y)=>Math.abs(x-y)<1e-12;
export function checkRun(run,req,parents){
 const a=parents[0],b=parents[1],rows=run.trace; const isGA=req.method==='ga', k=req.goal;
 const base=target(a,k), ceiling=isGA?Math.max(base,target(b,k)):null, T=isGA?base+Math.ceil((ceiling-base)/2):null;
 const score=g=>{if(isGA)return 1-Math.abs(target(g,k)-T)/maxima[k];const i=k==='fruit'?0:1;return .60*dry(g)[i]/maxima[k]+.15*H(g)/R(g)+.15*full(g)[i]/maxima[k]+.10*(6-R(g))/5;};
 const losses=(g)=>[g.water-a.water,...['yield','nutrition','growth','seeds','drought'].map(k=>a[k]-g[k])];
 const gaAllowed=g=>{const L=losses(g),D=losses(b);return target(g,k)<=ceiling&&L.filter(v=>v>0).length<=3&&L.every((v,i)=>v<=Math.min(1,Math.max(0,D[i])))&&R(g)-R(a)<=Math.min(1,Math.max(0,R(b)-R(a)))&&[full,dry].every(f=>f(g).every((v,i)=>f(a)[i]-v<=Math.min(2,Math.max(0,f(a)[i]-f(b)[i]))));};
 const saAllowed=g=>vector(g).reduce((n,v,i)=>n+Math.abs(v-vector(a)[i]),0)<=(req.strength==='strong'?3:2)&&[full,dry].every(f=>f(g)[0]-f(a)[0]<=(req.strength==='strong'?4:2)&&f(g)[1]-f(a)[1]<=2);
 const checks={geneRanges:rows.every(r=>range(r.genome)),geneBudget:rows.every(r=>budget(r.genome)),evaluationBudget:run.nfe===rows.length&&run.nfe<=req.budget&&rows.every((r,i)=>r.nfe===i+1),criterion:rows.every(r=>near(r.f,score(r.genome))&&r.used===R(r.genome)&&same(r.g,vector(r.genome))),candidateConstraints:rows.slice(isGA?2:0).every(r=>(isGA?gaAllowed:saAllowed)(r.genome)),parentTrace:same(rows[0]?.genome,a)&&(!isGA||same(rows[1]?.genome,b)),offspringTrace:!run.offspring||rows.some(r=>r.nfe===run.offspring.nfe&&same(r.genome,run.offspring.genome)&&near(r.f,run.offspring.f)&&(isGA?r.nfe>2:r.accepted)),newGenotype:!run.offspring||parents.every(p=>!same(p,run.offspring.genome)),bestTrace:!!run.best&&rows.some(r=>r.nfe===run.best.nfe&&same(r.genome,run.best.genome)&&near(r.f,run.best.f)),statusConsistent:run.status===(run.offspring?'ok':'no_new_variant')};
 if(!isGA){let current=rows[0],t=req.strength==='strong'?.1:.025;checks.annealingTrace=rows.slice(1).every(r=>{const d=r.f-current.f;const ok=r.from===current.nfe&&near(r.temperature,t)&&near(r.delta,d)&&r.accepted===(d>=0||(r.u>=0&&r.u<1&&r.u<Math.exp(d/t)))&&(d<0?r.u!==null:r.u===null);if(r.accepted)current=r;t*=.94;return ok;});}
 const failed=Object.keys(checks).filter(k=>!checks[k]);if(failed.length)throw Error(`VerificationError: ${failed.join(', ')}`);return {checks,verificationEvaluations:rows.length};
}
