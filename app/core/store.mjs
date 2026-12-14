import * as E from './eco.mjs';

export const KEY = 'eden-eco-v3';
const fail = code => {throw Error(code);};
const own = (o,k) => Object.hasOwn(o,k);
const safeId = x => typeof x==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x);
const uint = (x,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x)&&x>=0&&x<=max;
const label = x => typeof x==='string'&&[...x.trim()].length>=1&&[...x.trim()].length<=32;
const validDate = x => {
  if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const t=Date.parse(x);
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===x;
};
const dayNo = x => Date.parse(x)/86400000;
function line(id,name,genome,method='starter') {
  return {id,name,genome,morph:null,phenotype:null,parentIds:[],generation:method==='starter'?0:null,
    origin:{method,runId:null,day:0,island:'awakening',changes:[]}};
}
export function createCampaign(seed=41) {
  const island=E.createIsland({},seed);
  const lines=Object.fromEntries(E.START.map(([id,name,g])=>[id,line(id,name,E.genomeOf(g))]));
  return {schema:3,ruleset:E.RULESET,revision:0,seed,rngState:seed,activeIsland:island.id,lastIsland:island.id,
    lines,lots:E.START.map(([id])=>({id:'starter-'+id,lineId:id,count:3,day:0})),runs:{},
    islands:{[island.id]:island},journal:{entries:{},photos:{},animals:{},story:{},notes:{}},
    light:0,cloak:null,gift:{days:[],streak:0,lastGift:null},settings:{paused:false,speed:1,remainderMs:0},receipts:[]};
}
export function validateCampaign(s) {
  if(!s||s.schema!==3||s.ruleset!==E.RULESET||!uint(s.revision)||!uint(s.seed,0xffffffff)
    ||!uint(s.rngState,0xffffffff)||!uint(s.light)||!s.islands||!s.lines||!s.runs||!s.journal
    ||!['entries','photos','animals','story','notes'].every(k=>s.journal[k]&&typeof s.journal[k]==='object')
    ||!(s.cloak===null||typeof s.cloak==='string'||uint(s.cloak,2))
    ||!own(s.islands,s.activeIsland)||!own(s.islands,s.lastIsland)||!Array.isArray(s.lots)
    ||!s.gift||!Array.isArray(s.gift.days)||s.gift.days.length>90||!s.gift.days.every((x,i,a)=>validDate(x)&&(!i||a[i-1]<x))
    ||s.gift.lastGift!==(s.gift.days.at(-1)??null)||!uint(s.gift.streak)
    ||!s.settings||typeof s.settings.paused!=='boolean'||![1,3].includes(s.settings.speed)||!uint(s.settings.remainderMs,11999)
    ||!Array.isArray(s.receipts)||!s.receipts.every(safeId)||new Set(s.receipts).size!==s.receipts.length) return false;
  if(!Object.entries(s.lines).every(([id,l])=>safeId(id)&&l?.id===id&&label(l.name)&&E.validGenome(l.genome)
    &&l.origin&&Array.isArray(l.parentIds)&&new Set(l.parentIds).size===l.parentIds.length
    &&(l.generation===null||uint(l.generation))&&l.parentIds.every(p=>own(s.lines,p)
      &&(uint(s.lines[p].generation)||(s.lines[p].generation===null&&s.lines[p].origin?.method==='legacy'))
      &&(s.lines[p].generation??0)<l.generation)
    &&(!l.parentIds.length||l.generation===1+Math.max(...l.parentIds.map(p=>s.lines[p].generation??0))))) return false;
  if(!Object.entries(s.islands).every(([id,island])=>safeId(id)&&island?.id===id&&E.validate(island,s.lines))) return false;
  return new Set(s.lots.map(l=>l?.id)).size===s.lots.length
    &&s.lots.every(l=>l&&safeId(l.id)&&own(s.lines,l.lineId)&&uint(l.count)&&uint(l.day));
}
const replenish = s => {
  if(s.lots.some(l=>E.START.some(([id])=>l.lineId===id)&&l.count>0)) return;
  for(const [id] of E.START) if(own(s.lines,id)) {
    const lot=s.lots.find(l=>l.id==='starter-'+id);
    if(lot)lot.count=1;
    else s.lots.push({id:'starter-'+id,lineId:id,count:1,day:s.islands[s.activeIsland].day});
  }
};
export function createStore({storage,withLock,allowSingleWriter=false,initial=createCampaign(),today}={}) {
  if(!storage)fail('StorageRequired');
  const lock=withLock??globalThis.navigator?.locks?.request?.bind(globalThis.navigator.locks);
  const current = () => {
    const raw=storage.getItem(KEY);
    if(raw===null)return structuredClone(initial);
    const s=JSON.parse(raw);
    if(!validateCampaign(s))fail('InvalidSave');
    return s;
  };
  const read = () => {
    try{return {ok:true,state:current(),error:null};}
    catch{return {ok:false,state:null,error:'InvalidSave'};}
  };
  const apply = cmd => {
    const loaded=read();
    if(!loaded.ok)return {...loaded,events:[]};
    const before=loaded.state;
    const rejected=error=>({ok:false,state:before,events:[],error});
    if(!safeId(cmd?.id)||!uint(cmd.revision))return rejected('InvalidCommand');
    if(before.receipts.includes(cmd.id))return {ok:true,state:before,events:[],error:null};
    if(before.revision!==cmd.revision)return rejected('StaleRevision');
    const s=structuredClone(before), island=s.islands[s.activeIsland], p=cmd.payload??{};
    let events=[];
    const plant=()=>island.plants.find(x=>x.id===p.plantId)??fail('UnknownPlant');
    try {
      switch(cmd.type) {
        case 'Awaken':
        case 'ClearStream': {
          const stage=cmd.type==='Awaken'?0:1;
          if(island.stage!==stage)fail('Stage');
          island.stage++;break;
        }
        case 'Plant': {
          if(island.stage!==2||!E.CELLS.includes(p.cell)||island.plants.length>=6||island.plants.some(x=>x.cell===p.cell))fail('InvalidBed');
          const lot=s.lots.find(l=>l.id===p.lotId&&l.count>0)??fail('NoSeed');
          lot.count--;island.plants.push({id:'p-'+cmd.id,cell:p.cell,lineId:lot.lineId,progress60:0,stress:0});
          replenish(s);break;
        }
        case 'Uproot': {
          const id=plant().id;
          island.plants=island.plants.filter(x=>x.id!==id);
          island.ledger=island.ledger.filter(b=>b.plantId!==id);
          island.manual.water=island.manual.water.filter(x=>x!==id);break;
        }
        case 'Water': {
          const target=plant();
          const reserved=island.manual.water.reduce((total,id)=>{
            const g=s.lines[island.plants.find(x=>x.id===id).lineId].genome;
            return total+Math.min(2,g.water+Math.floor(g.size/2));
          },0);
          if(island.manual.water.includes(target.id)||reserved>=island.water)fail('NoReserve');
          island.manual.water.push(target.id);break;
        }
        case 'ClearSpring':
          if(island.stage<1||island.blight!==6||island.manual.cleared)fail('NoClearance');
          island.water=Math.min(24,island.water+3);island.manual.cleared=true;break;
        case 'Harvest': {
          const target=plant();
          const batch=island.ledger.find(b=>b.plantId===target.id&&b.day===p.day&&b.remaining>0)??fail('BatchUnavailable');
          s.lots.push({id:'lot-'+cmd.id,lineId:target.lineId,count:batch.remaining,day:island.day,sourcePlantId:target.id});
          batch.remaining=0;break;
        }
        case 'Tick': {
          if(island.stage!==2||(!p.step&&s.settings.paused)||(p.step&&!s.settings.paused))fail('ClockStopped');
          const r=E.advance({island,lines:s.lines});
          s.islands[island.id]=r.state;events=r.events;
          if(r.balances.qualified)s.light++;
          s.settings.remainderMs=0;break;
        }
        case 'Pause':
          if(typeof p.paused!=='boolean'||(p.speed!==undefined&&![1,3].includes(p.speed))
            ||(p.remainderMs!==undefined&&!uint(p.remainderMs,11999)))fail('ClockInput');
          s.settings={paused:p.paused,speed:p.speed??s.settings.speed,remainderMs:p.remainderMs??s.settings.remainderMs};break;
        case 'ClaimGift': {
          if(typeof today!=='function')fail('CalendarUnavailable');
          const date=today();
          if(!validDate(date)||date!==p.date||s.gift.days.includes(date)||(s.gift.lastGift&&date<s.gift.lastGift))fail('GiftUnavailable');
          const streak=s.gift.lastGift&&dayNo(date)-dayNo(s.gift.lastGift)===1?s.gift.streak+1:1;
          s.gift={lastGift:date,streak,days:[...s.gift.days,date].slice(-90)};
          s.light+=2;break;
        }
        case 'Travel':
        case 'Record':
        case 'CommitRun':
        case 'Undo': fail('PendingIntegration');
        default: fail('UnknownCommand');
      }
    } catch(e){return rejected(e.message);}
    s.revision++;s.receipts.push(cmd.id);
    if(!validateCampaign(s))return rejected('InvalidResult');
    try{storage.setItem(KEY,JSON.stringify(s));}
    catch{return rejected('WriteFailed');}
    return {ok:true,state:s,events,error:null};
  };
  const exclusive = async task => lock?lock(KEY,task):allowSingleWriter?task():{ok:false,state:read().state,events:[],error:'ReadOnly'};
  return {read,dispatch:cmd=>exclusive(()=>apply(cmd)),importSelection:raw=>exclusive(()=>{
    let migrated;
    try{migrated=previewSelection(raw);}
    catch{return {ok:false,state:read().state,error:'InvalidLegacy'};}
    try{
      if(storage.getItem(KEY)!==null)return {ok:false,state:read().state,error:'SaveExists'};
      storage.setItem(KEY,JSON.stringify(migrated.state));
    }catch{return {ok:false,state:read().state,error:'WriteFailed'};}
    return {ok:true,...migrated,error:null};
  })};
}
function project(values) {
  let nearest,dist=Infinity;
  const visit = x => {
    if(x.length===7) {
      if(x.slice(1).reduce((a,b)=>a+b,0)>10+x[0])return;
      const d=x.reduce((s,n,i)=>s+Math.abs(n-values[i]),0);
      if(d<dist){dist=d;nearest=x;}
      return;
    }
    const i=x.length;
    for(let n=i===5?0:1;n<=([2,5].includes(i)?3:4);n++)visit([...x,n]);
  };
  visit([]);return nearest;
}
export function previewSelection(raw) {
  const old=typeof raw==='string'?JSON.parse(raw):structuredClone(raw);
  if(!old||!uint(old.seed,0xffffffff)||!uint(old.day)||!uint(old.water)||!Array.isArray(old.lines)
    ||!old.lines.length||!old.beds||typeof old.beds!=='object')fail('InvalidLegacy');
  const s=createCampaign(old.seed), i=s.islands.awakening, changes=[];
  s.lots=[];i.day=old.day;i.water=Math.min(24,old.water);
  i.stage=old.stage===undefined?2:old.stage;
  if(!uint(i.stage,2))fail('InvalidLegacy');
  const targets=[];
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  for(const [idx,l] of old.lines.entries()) {
    if(!label(l?.name)||!uint(l.count)||!Array.isArray(l.g)||l.g.length!==6
      ||!l.g.every(n=>Number.isSafeInteger(n)&&n>=0)||l.g[2]<1)fail('InvalidLegacyLine');
    const [w,d,days,y,n,nectar]=l.g;
    const from=[clamp(w,1,4),clamp(y,1,4),clamp(n,1,3),clamp(4-days,1,4),clamp(nectar,1,4),clamp(d,0,3),2];
    const to=project(from),id=idx<E.START.length?E.START[idx][0]:'legacy-'+idx;
    s.lines[id]=line(id,l.name.trim(),E.genomeOf(to),'legacy');
    s.lines[id].origin.changes=[{from:l.g.slice(),to}];
    if(typeof l.origin==='string')s.lines[id].origin.description=l.origin;
    s.lots.push({id:'legacy-lot-'+idx,lineId:id,count:l.count,day:i.day});
    if(typeof l.note==='string')s.journal.notes[id]=l.note;
    targets.push({id,days,q:to[4]});changes.push({id,name:l.name,from:l.g.slice(),to});
  }
  for(const [key,b] of Object.entries(old.beds)) {
    const cell=Number(key), t=targets[b?.id];
    if(String(cell)!==key||!E.CELLS.includes(cell)||!t||!uint(b.age))fail('InvalidLegacyBed');
    i.plants.push({id:'legacy-p-'+cell,cell,lineId:t.id,progress60:Math.round(360*Math.min(b.age,t.days)/t.days),stress:0});
    // A prior same-day collection stays consumed. Legacy maturity alone does not mint a new batch.
    if(b.age>=t.days&&b.collected===i.day)i.ledger.push({plantId:'legacy-p-'+cell,day:i.day,remaining:0});
  }
  if(Array.isArray(old.animals)&&old.animals.length===2&&old.animals.every(n=>uint(n,3)))i.animals=old.animals.slice();
  if(typeof old.cloak==='string'||uint(old.cloak,2))s.cloak=old.cloak;
  if(old.finds?.rabbit===true)i.clues.push('two-arches-ribbon');
  if(old.finds?.butterfly===true)i.clues.push('air-path-map');
  if(Array.isArray(old.traces))s.journal.story.legacyTraces=old.traces.filter(x=>E.SPECIES.includes(x));
  if(old.readLetter||old.win)s.journal.story.legacyCompletion={letterRead:old.readLetter===true,win:old.win===true};
  i.weather={dry:i.day? [3,4].includes(i.day%5):null,nextDry:[3,4].includes((i.day+1)%5)};
  if(!validateCampaign(s))fail('InvalidLegacy');
  return {state:s,changes};
}
