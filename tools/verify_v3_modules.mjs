import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(join(root,p),'utf8').replace(/\r\n/g,'\n');
const source=read('prototype/eden-next/source/game.mjs');
const exportExtra='ecoLightGrow,ecoSnapshot};})();';
assert.equal(source.split(exportExtra).length,2,'Unexpected adapter export change');
const normalized=source.replace(exportExtra,'ecoLightGrow};})();');
const tmp=mkdtempSync(join(tmpdir(),'eden-v3-'));
try {
 const path=join(tmp,'compatibility.mjs');writeFileSync(path,normalized);
 const result=spawnSync(process.execPath,[join(root,'tools/verify_next_modules.mjs'),path],{stdio:'inherit'});
 assert.equal(result.status,0,'Legacy module parity failed');
 const html=read('prototype/eden-next/index.html');
 const marker='/* EDEN v3 factories */\n';
 const factory=(name,exp)=>read('app/core/v3/'+name+'.mjs').replace(/^import .*;\n/gm,'').replace(/^export default .*;\n?/gm,'').replace('export function '+exp,'function '+exp);
 assert(html.includes(marker+factory('breeding','createBreeding')+factory('session','createBreedingSession')),'Embedded v3 factories differ');
 assert(html.includes('const B=createBreeding(ECO,SEARCH), V3=createBreedingSession(B);'));
 assert(!/\bM\.eco(?:Search|Commit)\s*\(/.test(source),'Old automated search invoked in UI');
 console.log('PASS: v3 adapter adds only ecoSnapshot export; both v3 factories match the standalone HTML; no old M.ecoSearch/ecoCommit UI call.');
} finally {rmSync(tmp,{recursive:true,force:true});}
