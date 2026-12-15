import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {solve} from '../src/next-runner.mjs';
import SEARCH from '../core/next/search.mjs';
import ECO from '../core/next/eco.mjs';
const data=m=>JSON.parse(readFileSync(new URL(`../data/next-${m}.json`,import.meta.url),'utf8'));
const cli=(m)=>spawnSync(process.execPath,['app/src/next-cli.mjs',`app/data/next-${m}.json`],{encoding:'utf8'});
const ok=r=>assert(Object.values(r.checks).every(Boolean));
test('Next CLI: hand-computable GA water target, exact score 1',()=>{
 const x=data('ga'),before=structuredClone(x),r=solve(x);assert.deepEqual(x,before);assert.equal(r.criterion,1);assert.equal(r.variables.water,1);assert.equal(r.variables.size,1);assert.deepEqual(r.selectionPlan,{baseline:4,ceiling:5,target:5});assert.equal(r.nfe,64);ok(r);
});
test('Next CLI: hand-computable SA optimum, score 1',()=>{
 const g=ECO.genomeOf([1,1,1,3,4,0,1]);assert.equal(SEARCH.adaptationScore(g,'nectar'),1);const r=solve(data('sa'));assert.equal(r.criterion,1);assert.deepEqual(r.variables,g);assert.equal(r.nfe,64);ok(r);
});
test('Next CLI: real GA/SA processes, criterion, variables, checks, time, iterations',()=>{
 for(const m of ['ga','sa']){const p=cli(m);assert.equal(p.status,0,p.stderr);const r=JSON.parse(p.stdout);assert.equal(r.method,m);assert.equal(typeof r.criterion,'number');assert.equal(Object.keys(r.variables).length,7);assert(r.elapsedMs>=0);assert(r.iterations>0);ok(r);}
});
test('Next CLI: chain plants actual GA offspring, consumes fresh batch, uses SA line in GA',()=>{
 const x=data('chain'),before=structuredClone(x),r=solve(x);assert.deepEqual(x,before);assert.equal(r.status,'completed');assert.equal(r.nfe,192);assert.equal(r.days.length,1);assert.equal(r.days[0].plant.progress,360);assert.equal(r.commits.length,3);assert.equal(r.stages[1].trace[0].lineId,String(r.commits[0].line.id));assert.equal(r.stages[2].trace[0].lineId,String(r.commits[1].line.id));r.stages.forEach(ok);r.commits.forEach(ok);ok(r);
 const p=cli('chain');assert.equal(p.status,0,p.stderr);assert.equal(JSON.parse(p.stdout).status,'completed');
});
test('Next CLI: invalid JSON file input fails with code 2 and field',()=>{const p=cli('invalid');assert.equal(p.status,2);assert.match(p.stderr,/state\.lines\[0\]\.g\[0\]/);assert.equal(p.stdout,'');});
test('Next CLI: rejects unknown fields, invalid seed/budget, genes, duplicate parents, missing seed stock',()=>{
 for(const [mut,pattern] of [[x=>x.foo=1,/input.foo/],[x=>x.seed=-1,/seed/],[x=>x.budget=7,/budget/],[x=>x.state.lines[0].g=[1,4,3,4,4,3,4],/генетический бюджет/],[x=>x.parents=[1,1],/parents/],[x=>x.state.lines[1].count=0,/семян/],[x=>x.state.water=25,/state.water/]]){const x=data('ga');mut(x);assert.throws(()=>solve(x),pattern);}
});
test('Next CLI: rejects bad plant references, stale or partial batch, and occupied chain cell',()=>{
 for(const [mut,pattern] of [[x=>x.state.plants[0].line=999,/line/],[x=>x.state.plants[0].batch=1,/batch/],[x=>x.state.plants[0].batch=0,/свежей/],[x=>x.state.plants[0].progress=200,/batch/],[x=>x.state.day=0,/batch/],[x=>x.goal='water',/goal/],[x=>x.strength='high',/strength/]]){const x=data('sa');mut(x);assert.throws(()=>solve(x),pattern);}
 const x=data('chain');x.state.plants=[{cell:x.plantCell,line:0,progress:0,stress:0,batch:0}];assert.throws(()=>solve(x),/plantCell/);
});
test('Next CLI: no new variant is not a fabricated offspring, valid result with best_only',()=>{
 const x=data('ga');x.state.lines[2].g=x.state.lines[1].g.slice();x.budget=8;const r=solve(x);assert.equal(r.status,'no_new_variant');assert.equal(r.offspring,null);assert.equal(r.resultKind,'best_only');assert.equal(r.criterion,1);ok(r);
});
test('Next CLI: reproducible traces and result, distinct time excluded',()=>{for(const m of ['ga','sa','chain']){const a=solve(data(m)),b=solve(data(m));const strip=r=>JSON.parse(JSON.stringify(r,(k,v)=>['elapsedMs','totalElapsedMs'].includes(k)?undefined:v));assert.deepEqual(strip(a),strip(b));}});
