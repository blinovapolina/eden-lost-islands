import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../core/next/adapter.mjs';
import B from '../core/v3/breeding.mjs';
import V3 from '../core/v3/session.mjs';

const seed = 41;

test('cross preview survives cancellation and a JSON round trip, stale stock and days are rejected', () => {
 const state = V3.migrate(M.ecoNew());
 const untouched = structuredClone(state);
 const preview = V3.previewCross(state, seed, [0,2]);
 assert.deepEqual(state, untouched);
 assert.deepEqual(V3.previewCross(JSON.parse(JSON.stringify(state)), seed, [2,0]), preview);
 const next = V3.commitCross(state, seed, preview, 0, 'Пробный росток');
 assert.equal(next.crosses, 1);
 assert.deepEqual(next.lines.slice(0,3).map(line => line.count), [1,3,1]);
 assert.throws(() => V3.commitCross(next, seed, preview, 0, 'Повтор'), /StaleCross/);
 assert.throws(() => V3.commitCross(M.ecoStep(state), seed, preview, 0, 'Новые сутки'), /StaleCross/);
 const depleted = structuredClone(state);
 depleted.lines[0].count = 0;
 assert.throws(() => V3.commitCross(depleted, seed, preview, 0, 'Нет семян'), /NoParentSeeds/);
});

test('each new day has its own reproducible batch and an already gathered batch stays empty', () => {
 const initial = V3.migrate(M.ecoNew());
 assert(M.ecoPlant(initial, 1, 13));
 const firstDay = M.ecoStep(initial);
 const first = V3.harvest(firstDay, seed, 13);
 assert.deepEqual(first, V3.harvest(JSON.parse(JSON.stringify(firstDay)), seed, 13));
 assert.equal(first.total, 3);
 assert.equal(V3.harvest(first.state, seed, 13), null);
 const second = V3.harvest(M.ecoStep(first.state), seed, 13);
 assert.equal(second.total, 3);
 assert.notEqual(first.traces[0].seed, second.traces[0].seed);
 assert.deepEqual(first.state.lines[1].g, initial.lines[1].g);
});

test('the first island is solvable from starter seeds through inheritance and crossing', () => {
 let state = V3.migrate(M.ecoNew());
 const plant = (line,cell) => {
  assert(M.ecoPlant(state,line,cell));
  state.stable = 0;
  state.window = [];
 };
 const replaceNursery = line => {
  state.plants = state.plants.filter(p => p.cell !== 13);
  state.clearedToday = true;
  plant(line,13);
 };
 const advanceAndGather = () => {
  state = M.ecoStep(state);
  const gathered = V3.harvest(state,seed,13);
  assert(gathered);
  state = gathered.state;
 };
 plant(1,13);
 advanceAndGather();
 const fourSeeds = state.lines.find(line => line.parents[0] === 1 && line.g[4] === 4);
 assert(fourSeeds);
 replaceNursery(fourSeeds.id);
 while (state.day < 5) advanceAndGather();
 const nectar = state.lines.find(line => line.count > 0 && B.traits(line).food[1] === 3);
 assert(nectar);
 replaceNursery(nectar.id);
 advanceAndGather();
 const preview = V3.previewCross(state,seed,[0,2]);
 const fruit = preview.options.find(line => B.traits(line).water === 1 && B.traits(line).food[0] === 4);
 assert(fruit);
 state = V3.commitCross(state,seed,preview,fruit.option,'Сухой Златолист');
 const fruitId = state.lines.at(-1).id;
 for (const cell of [15,16,23]) {
  const available = state.lines.find(line => line.count > 0 && B.traits(line).food[1] === 3);
  assert(available);
  plant(available.id,cell);
 }
 plant(0,1);
 plant(fruitId,3);
 while (state.day < 13) state = M.ecoStep(state);
 assert.deepEqual(state.food,[12,12]);
 assert.deepEqual(state.animals,[3,3]);
 assert.equal(state.stable,5);
 assert.equal(state.restored,true);
});
