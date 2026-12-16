import breeding from './breeding.mjs';

export function createBreedingSession(B) {
 function deriveSeed(...parts) {
  let hash = 2166136261;
  for (const part of parts) {
   for (const ch of part + ':') hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
 }

 function migrate(eco) {
  const crosses = eco.crosses ?? 0;
  if (!Number.isSafeInteger(crosses) || crosses < 0) throw Error('InvalidCrossCounter');
  return {...eco, crosses, lines: eco.lines.map(B.migrateLine)};
 }

 function previewCross(eco, worldSeed, parentIds) {
  const ids = [...parentIds].sort((a,b) => a-b);
  if (ids.length !== 2 || ids[0] === ids[1]) throw Error('InvalidParents');
  const parents = ids.map(id => eco.lines.find(line => line.id === id));
  if (parents.some(line => !line || line.count < 1)) throw Error('NoParentSeeds');
  const seed = deriveSeed('cross', worldSeed, ...ids, eco.crosses);
  const context = JSON.stringify([worldSeed, eco.day, eco.crosses, parents]);
  return {ids, seed, context, options: B.cross(...parents, seed)};
 }

 function commitCross(eco, worldSeed, preview, option, name) {
  const current = previewCross(eco, worldSeed, preview.ids);
  if (current.context !== preview.context || current.seed !== preview.seed) throw Error('StaleCross');
  const next = B.commitCross(eco, current.ids, option, current.seed, name);
  return {...next, crosses: eco.crosses + 1};
 }

 function freshPlant(eco, cell) {
  const plant = eco.plants.find(plant => plant.cell === cell);
  return plant?.batch > 0 && plant.batchDay === eco.day ? plant : null;
 }

 function harvestSeed(eco, worldSeed, plant) {
  return deriveSeed('harvest', worldSeed, eco.day, plant.cell, plant.line);
 }

 function harvest(eco, worldSeed, cell) {
  const plant = freshPlant(eco, cell);
  if (!plant) return null;
  const {state, traces} = B.harvest(eco, cell, harvestSeed(eco, worldSeed, plant));
  return {state, traces, total: plant.batch};
 }

 return {migrate, previewCross, commitCross, freshPlant, harvest};
}

export default createBreedingSession(breeding);
