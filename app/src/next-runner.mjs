import {performance} from 'node:perf_hooks';
import {isDeepStrictEqual as same} from 'node:util';
import ECO from '../core/next/eco.mjs';
import M from '../core/next/adapter.mjs';
import {validateRequest} from './next-validation.mjs';
import {checkRun} from './next-checks.mjs';
const genome=(e,id)=>ECO.genomeOf(e.lines.find(l=>l.id===id).g);
function execute(e,req){
 const before=structuredClone(e),p=req.method==='ga'?req.parents.map(id=>genome(e,id)):[genome(e,e.plants.find(p=>p.cell===req.plant).line)];
 const t=performance.now(),run=M.ecoSearch(e,req),elapsedMs=performance.now()-t;
 if(!same(e,before))throw Error('VerificationError: search modified context');
 const {checks,verificationEvaluations}=checkRun(run,req,p);
 const chosen=run.offspring??run.best;
 return {run,report:{method:req.method,goal:req.goal,seed:req.seed,budget:req.budget,status:run.status,improved:run.improved,criterionName:req.method==='ga'?'S_GA':'S_SA',criterion:chosen.f,variables:chosen.genome,resultKind:run.offspring?'offspring':'best_only',best:run.best,offspring:run.offspring,selectionPlan:run.selectionPlan,nfe:run.nfe,iterations:req.method==='ga'?Math.max(...run.trace.map(r=>r.generation))+1:run.nfe-1,iterationDefinition:req.method==='ga'?'generations visited, including generation 0':'neighbor evaluations, excluding initial evaluation',elapsedMs,verificationEvaluations,checks:{...checks,contextUnchanged:true},runId:run.runId,trace:run.trace}};
}
export function solve(input){
 const before=structuredClone(input),e=validateRequest(input),started=performance.now();
 const finish=result=>{if(!same(input,before))throw Error('VerificationError: input modified');return {model:'EDEN Next / stage 1 extracted modules',...result,contextUnchanged:true,totalElapsedMs:performance.now()-started};};
 if(input.method!=='chain'){const {report}=execute(e,{...input,state:undefined});return finish(report);}
 const stages=[],days=[],commits=[];let state=e;
 const req=(method,fields)=>({method,seed:input.seed,...fields});
 const runStage=(method,fields)=>{const a=execute(state,req(method,fields));stages.push(a.report);return a.run;};
 const confirm=(r,name)=>{
  if(!r.offspring)return null;
  const before=structuredClone(state),counts=before.lines.map(l=>[l.id,l.count]);
  const source=before.plants.find(p=>p.cell===r.plant),parents=r.method==='ga'?r.parents:[source.line];
  const l=M.ecoCommit(state,r,name);if(!l)throw Error('VerificationError: internally generated run cannot commit');
  const expected=before.lines.map(x=>[x.id,x.count+(r.method==='ga'?-Number(parents.includes(x.id)):x.id===source.line?source.batch-1:0)]);
  const plants=before.plants.map(p=>r.method==='sa'&&p.cell===r.plant?{...p,batch:0}:p);
  const checks={seedAccounting:same(state.lines.slice(0,-1).map(x=>[x.id,x.count]),expected)&&l.count===1,parentsPreserved:same(state.lines.slice(0,-1).map(x=>x.g),before.lines.map(x=>x.g)),adultUnchanged:same(state.plants,plants),newLine:same(l.g,r.offspring.g)&&same(l.parents,parents)&&!before.lines.some(x=>x.id===l.id)};
  if(!Object.values(checks).every(Boolean))throw Error('VerificationError: commit accounting');
  commits.push({method:r.method,line:structuredClone(l),countsBefore:counts,countsAfter:state.lines.map(l=>[l.id,l.count]),checks});return l;
 };
 const done=status=>finish({method:'chain',status,seed:input.seed,criterionName:stages.at(-1).criterionName,criterion:stages.at(-1).criterion,variables:stages.at(-1).variables,resultKind:stages.at(-1).resultKind,nfe:stages.reduce((s,r)=>s+r.nfe,0),budget:input.ga.budget+input.sa.budget+input.second.budget,iterationsByStage:stages.map(r=>({method:r.method,iterations:r.iterations,definition:r.iterationDefinition})),elapsedMs:stages.reduce((s,r)=>s+r.elapsedMs,0),checks:{allStageChecks:stages.every(r=>Object.values(r.checks).every(Boolean)),allCommitChecks:commits.every(r=>Object.values(r.checks).every(Boolean)),contextUnchanged:true},stages,days,commits,finalState:state});
 const ga=runStage('ga',input.ga),l=confirm(ga,'GA descendant');if(!l)return done('no_ga_variant');
 if(!M.ecoPlant(state,l.id,input.plantCell))throw Error('VerificationError: planting failed');
 for(let i=0;i<input.maxDays;i++){state=M.ecoStep(state);days.push({day:state.day,water:state.water,food:state.food,animals:state.animals,plant:structuredClone(state.plants.find(p=>p.cell===input.plantCell)??null),last:state.last});if(!state.plants.some(p=>p.cell===input.plantCell))return done('plant_died');if(state.plants.some(p=>p.cell===input.plantCell&&p.batch>0))break;}
 if(!state.plants.some(p=>p.cell===input.plantCell&&p.batch>0))return done('no_fresh_batch');
 const a=runStage('sa',{...input.sa,plant:input.plantCell}),l2=confirm(a,'SA descendant');if(!l2)return done('no_sa_variant');
 const second=runStage('ga',{parents:[l2.id,input.second.parent],goal:input.second.goal,budget:input.second.budget});if(!confirm(second,'Second GA descendant'))return done('no_second_ga_variant');return done('completed');
}
