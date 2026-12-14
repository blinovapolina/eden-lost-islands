import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as ECO from '../core/eco.mjs';
import { evaluateGenome } from '../core/search.mjs';
import { solve } from '../src/runner.mjs';
import { validateRequest } from '../src/validation.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/example-'+name+'.json',import.meta.url)));
const cli=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
const data=name=>fileURLToPath(new URL('../data/example-'+name+'.json',import.meta.url));
const close=(a,b)=>assert(Math.abs(a-b)<1e-12,`${a} != ${b}`);
const execute=path=>spawnSync(process.execPath,[cli,path],{encoding:'utf8'});

test('Known numerical answer: single nectar plant, F=0.44, water=10',()=>{
  const context={island:ECO.createIsland({stage:2}),lines:{}};
  const g=ECO.genomeOf([1,1,1,4,4,0,1]);
  const r=evaluateGenome(context,13,g);
  // Independent calculation: day 1 = .35, days 2–10 = .45.
  close(r.score,(.35+9*.45)/10);assert.equal(r.water,10);
  assert.deepEqual(r.rows.map(x=>x.end),Array(10).fill(23));
  assert.deepEqual(r.rows.map(x=>x.food),[[0,0],...Array.from({length:9},()=>[1,3])]);
});
test('GA and SA: verified outputs, all evaluated genotypes feasible, no mutation',()=>{
  for(const [method,expected] of [['ga',.44],['sa',.585]]) {
    const input=read(method), before=structuredClone(input), r=solve(input), b=solve(input);
    close(r.criterion,expected); assert.equal(r.nfe,64); assert.equal(r.iterations,method==='ga'?9:63);
    assert.deepEqual(r.trace,b.trace);assert.deepEqual(r.variables,b.variables);assert.deepEqual(input,before);
    assert(r.trace.evaluations.every(e=>ECO.validGenome(e.genome)));assert(r.allConstraintsPassed);
    assert(Object.values(r.constraints).every(Boolean));assert(Number.isFinite(r.elapsedMs)&&r.elapsedMs>=0);
    assert.equal(r.contextUnchanged,true);assert.equal(r.forecasts[0].rows.length,10);
  }
});
test('Chain: GA offspring grows, SA uses its batch, second GA inherits SA line',()=>{
  const input=read('chain'),before=structuredClone(input),r=solve(input);
  assert.equal(r.status,'completed');assert.deepEqual(r.stages.map(x=>x.method),['ga','sa','ga']);
  assert.deepEqual(r.stages.map(x=>x.nfe),[32,32,8]);assert.equal(r.nfe,72);assert.equal(r.totalBudget,72);
  const [ga,sa,second]=r.stages;
  assert.deepEqual(sa.trace.evaluations[0].genome,ga.offspring.genome);
  assert.deepEqual(second.trace.evaluations[0].genome,sa.offspring.genome);
  assert(r.growth.length>0&&r.growth.length<=input.sa.maxDays);assert.deepEqual(input,before);assert(r.allConstraintsPassed);
});
test('Input validation: invalid genes, range, budget, seed, parents, preference, context and fresh batch',()=>{
  const cases=[
    ['ga',x=>{x.context.lines.lungwort.genome.water=0;},/genome.water/],
    ['ga',x=>{x.context.lines.lungwort.genome=ECO.genomeOf([1,4,3,4,4,3,4]);},/генетический бюджет/],
    ['ga',x=>{x.budget=65;},/budget/],['ga',x=>{x.seed=-1;},/seed/],
    ['ga',x=>{x.parents=['lungwort','lungwort'];},/parents/],
    ['ga',x=>{x.parents=['lungwort','absent'];},/parents/],
    ['ga',x=>{x.preferred=[{gene:'water',parentId:'apple'}];},/preferred/],
    ['ga',x=>{x.cell=14;},/cell/],['ga',x=>{x.context.island.water=25;},/water/],
    ['ga',x=>{x.context.island.plants.push({...x.context.island.plants[0],id:'duplicate'});},/plants.cell/],
    ['ga',x=>{x.context.island.plants[0].progress60=1.5;},/progress60/],
    ['ga',x=>{x.context.island.stage=1;},/stage/],
    ['sa',x=>{x.context.island.ledger[0].remaining=0;},/plantId/],
    ['sa',x=>{x.context.island.ledger[0].day=-1;},/ledger/],
    ['sa',x=>{x.strength='invalid';},/strength/],
    ['chain',x=>{x.sa.maxDays=31;},/maxDays/],
    ['ga',x=>{x.context.island.manual=null;},/manual/],
    ['ga',x=>{x.extra=true;},/неизвестное поле/],
  ];
  for(const [name,mutate,re] of cases){const x=read(name);mutate(x);assert.throws(()=>validateRequest(x),re);}
});
test('CLI: real process exit 0, JSON result with criterion and five required indicators',()=>{
  for(const method of ['ga','sa','chain']) {
    const p=execute(data(method));assert.equal(p.status,0,p.stderr);assert.equal(p.stderr,'');
    const r=JSON.parse(p.stdout);for(const field of ['variables','criterion','constraints','elapsedMs','iterations'])assert(Object.hasOwn(r,field));
    assert(r.allConstraintsPassed);assert(Number.isFinite(r.criterion));
  }
});
test('CLI: invalid input and malformed JSON return exit 2 with readable error',()=>{
  const r=execute(data('invalid'));assert.equal(r.status,2);assert.match(r.stderr,/Ошибка: context.lines.lungwort.genome.water/);assert.equal(r.stdout,'');
  const d=mkdtempSync(join(tmpdir(),'eden-invalid-'));
  try {const p=join(d,'bad.json');writeFileSync(p,'{');const r=execute(p);assert.equal(r.status,2);assert.match(r.stderr,/JSON/);}finally{rmSync(d,{recursive:true,force:true});}
});
