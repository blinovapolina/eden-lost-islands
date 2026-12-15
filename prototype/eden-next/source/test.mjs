import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('./game.mjs',import.meta.url),'utf8');
const M=Function(s.slice(s.indexOf('const ECO'),s.indexOf('const $=id=>document'))+';return M;')();

for(let id=0;id<3;id++){
let e=M.ecoNew();if(!M.ecoPlant(e,id,13))throw Error('plant');
let next=M.ecoStep(e);console.log(id,next.plants[0].progress);
if(next.plants[0].progress!==360)throw Error('growth');
let adjacent=M.neighbors(13).find(i=>M.CELLS.includes(i));
if(!adjacent||M.ecoPlant(next,1,adjacent))throw Error('grass');
let state={eco:e,lights:3};if(!M.ecoLightGrow(state,13)||state.lights||e.plants[0].progress!==360||M.ecoLightGrow(state,13))throw Error('light')
}
