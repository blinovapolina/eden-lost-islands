// Read-only parity check against the actual delivered game.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ECO from '../app/core/next/eco.mjs';
import SEARCH from '../app/core/next/search.mjs';
import M from '../app/core/next/adapter.mjs';
const file=process.argv[2];
if(!file)throw Error('Usage: node tools/verify_next_modules.mjs /path/to/source/game.mjs');
const raw=readFileSync(file),sha=x=>createHash('sha256').update(x).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('../app/core/next/source-manifest.json',import.meta.url)));
const source=raw.toString('utf8').replace(/\r\n/g,'\n');
const markers=['const ECO=(()=>{','const SEARCH=(()=>{','const M=(()=>{','const $=id=>document'];
const starts=markers.map(m=>source.indexOf(m));
assert(starts.every((p,i)=>p>=0&&(!i||p>starts[i-1])),'Source boundaries changed');
const names=['eco','search','adapter'];
for(let i=0;i<3;i++) {
  const original=source.slice(starts[i],starts[i+1]);
  const module=readFileSync(new URL(`../app/core/next/${names[i]}.mjs`,import.meta.url),'utf8').replace(/\r\n/g,'\n');
  assert.equal(sha(original),manifest.blocks_normalized_lf_sha256[names[i]],`${names[i]} source differs from frozen baseline`);
  assert.equal(module.slice(module.indexOf(markers[i]),module.lastIndexOf('export default ')),original,`${names[i]} module body differs`);
}
const old=Function(source.slice(starts[0],starts[3])+';return {ECO,SEARCH,M};')();
const pair=(a,b)=>assert.deepEqual(a,b);
let ga=0,sa=0;
for(let seed=41;seed<51;seed++){
  for(const parents of [[0,1],[1,2],[2,0]])for(const goal of SEARCH.GA_GOALS){
    const request={method:'ga',parents,goal,seed,budget:64};
    pair(M.ecoSearch(M.ecoNew(),request),old.M.ecoSearch(old.M.ecoNew(),request));ga++;
  }
  for(let id=0;id<3;id++){
    const a=M.ecoNew(),b=old.M.ecoNew();pair(M.ecoPlant(a,id,13),old.M.ecoPlant(b,id,13));
    const next=M.ecoStep(a),prev=old.M.ecoStep(b);pair(next,prev);
    for(const goal of ['fruit','nectar']){
      const request={method:'sa',plant:13,goal,strength:seed%2?'soft':'strong',seed,budget:64};
      pair(M.ecoSearch(next,request),old.M.ecoSearch(prev,request));sa++;
    }
  }
}
console.log(`PASS: 3 exact module bodies, ${ga} GA + ${sa} SA full-response parity checks; ecology parity on 30 day transitions.`);
console.log('Full game SHA-256:',sha(raw));
console.log('Full original file identical:',sha(raw)===manifest.source_game_sha256);
