import ECO from '../core/next/eco.mjs';
import M from '../core/next/adapter.mjs';
import SEARCH from '../core/next/search.mjs';
const fail=(p,m)=>{throw Error(`${p}: ${m}`)};
function keys(x,fields,p){if(!x||typeof x!=='object'||Array.isArray(x))fail(p,'ожидается объект');for(const k of Object.keys(x))if(!fields.includes(k))fail(`${p}.${k}`,'неизвестное поле');for(const k of fields)if(!Object.hasOwn(x,k))fail(`${p}.${k}`,'обязательное поле отсутствует');}
function integer(x,a,b,p){if(!Number.isSafeInteger(x)||x<a||x>b)fail(p,`ожидается целое число от ${a} до ${b}`);}
function choice(x,options,p){if(!options.includes(x))fail(p,`допустимые значения: ${options.join(', ')}`);}
function array(x,min,max,p){if(!Array.isArray(x)||x.length<min||x.length>max)fail(p,`ожидается массив длиной ${min}–${max}`);}
function unique(xs,p){if(new Set(xs).size!==xs.length)fail(p,'повторяющиеся значения');}
function cell(x,p){choice(x,ECO.CELLS,p);}
function lineId(x,e,p){integer(x,0,1000000,p);if(!e.lines.some(l=>l.id===x))fail(p,'линия отсутствует');}
function stock(id,e,p){if(e.lines.find(l=>l.id===id).count<1)fail(p,'нет семян родительской линии');}
function ga(x,e,p){keys(x,['parents','goal','budget'],p);array(x.parents,2,2,`${p}.parents`);unique(x.parents,`${p}.parents`);x.parents.forEach((v,i)=>{lineId(v,e,`${p}.parents[${i}]`);stock(v,e,`${p}.parents[${i}]`);});choice(x.goal,SEARCH.GA_GOALS,`${p}.goal`);integer(x.budget,8,64,`${p}.budget`);}
function sa(x,p){choice(x.goal,['fruit','nectar'],`${p}.goal`);choice(x.strength,['soft','strong'],`${p}.strength`);integer(x.budget,2,64,`${p}.budget`);}
// Controlled mathematical scenario, not an arbitrary browser save. All fields are explicit.
export function scenario(s){
 keys(s,['day','cursor','water','animals','lines','plants'],'state');
 integer(s.day,0,1000000,'state.day');integer(s.cursor,0,1000000,'state.cursor');integer(s.water,0,24,'state.water');array(s.animals,2,2,'state.animals');s.animals.forEach((v,i)=>integer(v,0,3,`state.animals[${i}]`));
 array(s.lines,1,1000,'state.lines');
 for(const [i,l] of s.lines.entries()){
  const p=`state.lines[${i}]`;keys(l,['id','name','g','count'],p);integer(l.id,0,1000000,`${p}.id`);if(typeof l.name!=='string'||!l.name.trim()||l.name.length>32)fail(`${p}.name`,'непустая строка до 32 символов');array(l.g,7,7,`${p}.g`);
  l.g.forEach((v,j)=>integer(v,j===5?0:1,[2,5].includes(j)?3:4,`${p}.g[${j}]`));if(!ECO.validGenome(ECO.genomeOf(l.g)))fail(`${p}.g`,'нарушен генетический бюджет y+n+a+q+d+z ≤ 10+w');integer(l.count,0,1000000,`${p}.count`);
 }
 unique(s.lines.map(l=>l.id),'state.lines.id');array(s.plants,0,6,'state.plants');
 for(const [i,a] of s.plants.entries()){
  const p=`state.plants[${i}]`;keys(a,['cell','line','progress','stress','batch'],p);cell(a.cell,`${p}.cell`);lineId(a.line,s,`${p}.line`);integer(a.progress,0,360,`${p}.progress`);integer(a.stress,0,2,`${p}.stress`);integer(a.batch,0,4,`${p}.batch`);
  if(a.batch&&(a.progress!==360||a.stress!==0||a.batch!==s.lines.find(l=>l.id===a.line).g[4]||s.day===0))fail(`${p}.batch`,'свежая партия текущих суток должна быть полной, от зрелого растения без тяжёлого стресса, day > 0');
 }
 unique(s.plants.map(a=>a.cell),'state.plants.cell');
 return {...M.ecoNew(),day:s.day,cursor:s.cursor,water:s.water,animals:structuredClone(s.animals),lines:s.lines.map(l=>({...structuredClone(l),parents:[]})),plants:s.plants.map(a=>({...a,batchDay:s.day}))};
}
export function validateRequest(x){
 if(!x||typeof x!=='object'||Array.isArray(x))fail('input','ожидается объект');choice(x.method,['ga','sa','chain'],'method');
 keys(x,['method','seed','state',...(x.method==='ga'?['parents','goal','budget']:x.method==='sa'?['plant','goal','strength','budget']:['ga','sa','second','plantCell','maxDays'])],'input');integer(x.seed,0,0xffffffff,'seed');const e=scenario(x.state);
 if(x.method==='ga')ga({parents:x.parents,goal:x.goal,budget:x.budget},e,'ga');
 if(x.method==='sa'){sa(x,'sa');cell(x.plant,'plant');if(!e.plants.some(p=>p.cell===x.plant&&p.batch>0))fail('plant','нужна зрелая посадка со свежей партией');}
 if(x.method==='chain'){
  ga(x.ga,e,'ga');keys(x.sa,['goal','strength','budget'],'sa');sa(x.sa,'sa');keys(x.second,['parent','goal','budget'],'second');lineId(x.second.parent,e,'second.parent');stock(x.second.parent,e,'second.parent');choice(x.second.goal,SEARCH.GA_GOALS,'second.goal');integer(x.second.budget,8,64,'second.budget');integer(x.maxDays,1,30,'maxDays');cell(x.plantCell,'plantCell');
  if(e.plants.length>=6||e.plants.some(p=>p.cell===x.plantCell||p.progress>=240&&M.neighbors(p.cell).includes(x.plantCell)))fail('plantCell','посадка запрещена: занятая клетка, предел шести растений или сосед зрелой посадки');
  if(e.lines.find(l=>l.id===x.second.parent).count<=Number(x.ga.parents.includes(x.second.parent)))fail('second.parent','после первого GA не останется семени второго родителя');
 }
 return e;
}
