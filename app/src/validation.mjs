import { CELLS, GENES, validGenome, validate } from '../core/eco.mjs';

// The CLI accepts a mathematical snapshot, not an entire saved campaign.
export class InputError extends Error {
  constructor(path, message) { super(`${path}: ${message}`); this.name = 'InputError'; }
}
const bad = (path, message) => { throw new InputError(path, message); };
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o,k) => Object.hasOwn(o,k);
const idOk = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x) && !['__proto__','constructor','prototype'].includes(x);
const int = (x,lo,hi) => Number.isSafeInteger(x) && x >= lo && x <= hi;
const MAX_COUNTER = Number.MAX_SAFE_INTEGER-100;
function keys(x, allowed, required, path) {
  if (!obj(x)) bad(path, 'ожидается объект JSON');
  for (const k of Object.keys(x)) if (!allowed.includes(k)) bad(`${path}.${k}`, 'неизвестное поле');
  for (const k of required) if (!own(x,k)) bad(`${path}.${k}`, 'обязательное поле отсутствует');
}
function number(x,lo,hi,path) { if (!int(x,lo,hi)) bad(path, `ожидается целое число от ${lo} до ${hi}`); }
function id(x,path) { if (!idOk(x)) bad(path, 'некорректный идентификатор (1–80 латинских букв, цифр, _ или -)'); }
function bool(x,path) { if (typeof x !== 'boolean') bad(path,'ожидается true или false'); }
function enumeration(x,values,path) { if (!values.includes(x)) bad(path, `допустимые значения: ${values.join(', ')}`); }
function arr(x,path,limit=undefined) { if (!Array.isArray(x)||(limit!==undefined&&x.length>limit)) bad(path, `ожидается массив${limit===undefined?'':` длиной не более ${limit}`}`); }
function unique(xs,path) { if (new Set(xs).size!==xs.length) bad(path,'повторяющиеся значения'); }
function cell(x,path) { if (!CELLS.includes(x)) bad(path,'недопустимая клетка посадки'); }
function genome(g,path) {
  keys(g,GENES,GENES,path);
  for(const k of GENES) number(g[k],k==='drought'?0:1,['nutrition','drought'].includes(k)?3:4,`${path}.${k}`);
  if (!validGenome(g)) bad(path,'нарушен генетический бюджет y+n+a+q+d+z ≤ 10+w');
}
function pair(x,path,max) { arr(x,path,2); if(x.length!==2) bad(path,'нужно ровно два значения'); x.forEach((v,i)=>number(v,0,max,`${path}[${i}]`)); }
export function validateContext(context) {
  keys(context,['island','lines'],['island','lines'],'context');
  const {island:s,lines} = context;
  if(!obj(lines)) bad('context.lines','ожидается словарь линий');
  if(Object.keys(lines).length>1000) bad('context.lines','не более 1000 линий во входном снимке CLI');
  for(const [k,l] of Object.entries(lines)) {
    const p=`context.lines.${k}`;
    id(k,p);
    // Metadata does not affect the ecological model, but participates in hashing.
    if(!obj(l)) bad(p,'ожидается объект линии');
    if(!own(l,'genome')) bad(`${p}.genome`,'обязательное поле отсутствует');
    genome(l.genome,`${p}.genome`);
    if(own(l,'id')&&l.id!==k) bad(`${p}.id`,'должен совпадать с ключом линии');
    if(own(l,'name')&&(typeof l.name!=='string'||!l.name.trim())) bad(`${p}.name`,'ожидается непустая строка');
    if(own(l,'generation')&&l.generation!==null) number(l.generation,0,MAX_COUNTER,`${p}.generation`);
    if(own(l,'morph')&&l.morph!==null) {
      if(!obj(l.morph)) bad(`${p}.morph`,'ожидается объект или null');
      for(const [m,v] of Object.entries(l.morph)) if(!idOk(m)||!['string','number','boolean'].includes(typeof v)|| (typeof v==='number'&&!Number.isFinite(v))) bad(`${p}.morph.${m}`,'некорректное значение визуального признака');
    }
  }
  const fields=['id','day','stage','plants','ledger','water','food','animals','stressDays','blight','stable','restored','clues','letter','chapterComplete','rng','weather','cursor','window','manual'];
  keys(s,fields,fields,'context.island');
  const p='context.island';
  id(s.id,`${p}.id`);
  for(const k of ['day','cursor','stressDays','stable']) number(s[k],0,MAX_COUNTER,`${p}.${k}`);
  number(s.stage,2,2,`${p}.stage`); number(s.water,0,24,`${p}.water`); number(s.blight,0,6,`${p}.blight`); number(s.rng,0,4294967295,`${p}.rng`);
  pair(s.food,`${p}.food`,MAX_COUNTER); pair(s.animals,`${p}.animals`,3);
  for(const k of ['restored','letter','chapterComplete']) bool(s[k],`${p}.${k}`);
  arr(s.clues,`${p}.clues`); s.clues.forEach((v,i)=>{if(typeof v!=='string'||!v) bad(`${p}.clues[${i}]`,'ожидается непустая строка');}); unique(s.clues,`${p}.clues`);
  keys(s.weather,['dry','nextDry'],['dry','nextDry'],`${p}.weather`); if(s.weather.dry!==null) bool(s.weather.dry,`${p}.weather.dry`); bool(s.weather.nextDry,`${p}.weather.nextDry`);
  arr(s.window,`${p}.window`,5); s.window.forEach((r,i)=>{const q=`${p}.window[${i}]`;keys(r,['start','end','overflow'],['start','end','overflow'],q); for(const k of ['start','end','overflow']) number(r[k],0,24,`${q}.${k}`);});
  arr(s.plants,`${p}.plants`,6);
  s.plants.forEach((plant,i)=>{
    const q=`${p}.plants[${i}]`; const f=['id','lineId','cell','progress60','stress']; keys(plant,f,f,q);
    id(plant.id,`${q}.id`); id(plant.lineId,`${q}.lineId`); if(!own(lines,plant.lineId)) bad(`${q}.lineId`,'линия отсутствует в context.lines');
    cell(plant.cell,`${q}.cell`); number(plant.progress60,0,360,`${q}.progress60`); number(plant.stress,0,2,`${q}.stress`);
  });
  unique(s.plants.map(x=>x.id),`${p}.plants.id`); unique(s.plants.map(x=>x.cell),`${p}.plants.cell`);
  arr(s.ledger,`${p}.ledger`,6);
  s.ledger.forEach((b,i)=>{
    const q=`${p}.ledger[${i}]`;const f=['plantId','day','remaining'];keys(b,f,f,q);id(b.plantId,`${q}.plantId`);
    const plant=s.plants.find(x=>x.id===b.plantId); if(!plant||plant.progress60!==360) bad(`${q}.plantId`,'партия должна принадлежать зрелой посадке');
    number(b.day,s.day,s.day,`${q}.day`);number(b.remaining,0,4,`${q}.remaining`);
    if(b.remaining!==0&&b.remaining!==lines[plant.lineId].genome.seeds) bad(`${q}.remaining`,'партия должна быть полной или полностью израсходованной');
  });
  unique(s.ledger.map(b=>b.plantId),`${p}.ledger.plantId`);
  keys(s.manual,['water','cleared'],['water','cleared'],`${p}.manual`);bool(s.manual.cleared,`${p}.manual.cleared`);arr(s.manual.water,`${p}.manual.water`,6);unique(s.manual.water,`${p}.manual.water`);
  s.manual.water.forEach((v,i)=>{if(!s.plants.some(x=>x.id===v))bad(`${p}.manual.water[${i}]`,'посадка отсутствует');});
  if(!validate(s,lines)) bad('context','снимок не прошёл проверку экологической модели');
  return context;
}
function prefs(preferred,parents,path) {
  arr(preferred,path,2);
  preferred.forEach((v,i)=>{const p=`${path}[${i}]`;keys(v,['gene','parentId'],['gene','parentId'],p); enumeration(v.gene,GENES,`${p}.gene`);enumeration(v.parentId,parents,`${p}.parentId`);});
  unique(preferred.map(x=>x.gene),path);
}
function parentsOk(parents,lines,path) {
  arr(parents,path,2); if(parents.length!==2) bad(path,'нужны две разные родительские линии'); unique(parents,path);
  parents.forEach((v,i)=>{id(v,`${path}[${i}]`);if(!own(lines,v))bad(`${path}[${i}]`,'родительская линия отсутствует');});
}
function destination(c,s,path) { cell(c,path);if(s.plants.length===6&&!s.plants.some(p=>p.cell===c)) bad(path,'достигнут предел шести посадок'); }
export function validateRequest(x) {
  if(!obj(x)) bad('input','ожидается объект JSON');
  enumeration(x.method,['ga','sa','chain'],'method');
  const common=['method','context','seed','revision'];
  if(x.method==='chain') {
    const f=[...common,'ga','sa','second'];keys(x,f,f,'input');
  } else {
    const extra=x.method==='ga'?['parents','preferred']:['plantId','strength'];
    keys(x,[...common,'cell','goal','budget',...extra],[...common,'cell','goal','budget',...extra],'input');
  }
  const {island:s,lines}=validateContext(x.context); number(x.seed,0,4294967295,'seed');number(x.revision,0,MAX_COUNTER,'revision');
  function goal(v,p){enumeration(v,['balanced','fruit','nectar'],p);}
  function strength(v,p){enumeration(v,['soft','strong'],p);}
  if(x.method==='chain') {
    const ga=['parents','preferred','cell','goal','budget'];const sa=['cell','goal','budget','strength','maxDays'];const second=['cell','goal','budget','parentId'];
    keys(x.ga,ga,ga,'ga');keys(x.sa,sa,sa,'sa');keys(x.second,second,second,'second');
    parentsOk(x.ga.parents,lines,'ga.parents');prefs(x.ga.preferred,x.ga.parents,'ga.preferred');
    for(const [p,v,min] of [['ga',x.ga,8],['sa',x.sa,2],['second',x.second,8]]) {cell(v.cell,`${p}.cell`);goal(v.goal,`${p}.goal`);number(v.budget,min,64,`${p}.budget`);}
    if(s.plants.length>=6||s.plants.some(p=>p.cell===x.ga.cell)) bad('ga.cell','для посадки потомка нужна свободная клетка и менее шести растений');
    for(const [p,v] of [['sa',x.sa],['second',x.second]]) if(s.plants.length===5&&v.cell!==x.ga.cell&&!s.plants.some(a=>a.cell===v.cell)) bad(`${p}.cell`,'после посадки потомка не останется свободного места для прогнозного кандидата');
    strength(x.sa.strength,'sa.strength');number(x.sa.maxDays,1,30,'sa.maxDays');
    id(x.second.parentId,'second.parentId');if(!own(lines,x.second.parentId))bad('second.parentId','линия отсутствует');
  } else {
    destination(x.cell,s,'cell');goal(x.goal,'goal');number(x.budget,x.method==='ga'?8:2,64,'budget');
    if(x.method==='ga') {parentsOk(x.parents,lines,'parents');prefs(x.preferred,x.parents,'preferred');}
    else {id(x.plantId,'plantId');strength(x.strength,'strength');if(!s.ledger.some(b=>b.plantId===x.plantId&&b.day===s.day&&b.remaining>0))bad('plantId','у зрелой посадки должна быть свежая неизрасходованная партия семян');}
  }
  return x;
}
