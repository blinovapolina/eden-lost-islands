export const RULESET = 'eco-r1';
export const GENES = ['water','yield','nutrition','growth','seeds','drought','size'];
export const START = [
  ['lungwort','Медуница',[3,1,1,3,4,1,1]],
  ['apple','Яблоня',[4,4,2,2,1,0,4]],
  ['silver','Серебрянка',[1,1,1,2,2,3,1]],
  ['cranberry','Брусника',[2,3,2,2,1,1,2]]
];
export const CELLS = Array.from({length:36}, (_,i)=>i).filter(i=>![0,8,14,22,27,35].includes(i));
export const SPECIES = ['rabbit','butterfly'];
export const genomeOf = values => Object.fromEntries(GENES.map((k,i)=>[k,values[i]]));
const integer = (n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validGenome(v) {
  return !!v && Object.keys(v).length===7
    && GENES.every(k=>integer(v[k],k==='drought'?0:1,['nutrition','drought'].includes(k)?3:4))
    && GENES.slice(1).reduce((sum,k)=>sum+v[k],0)<=10+v.water;
}
const isBank = i => [14,22,27].some(j=>Math.abs(i%6-j%6)+Math.abs(Math.floor(i/6)-Math.floor(j/6))===1);
const isDry = day => day%5===3 || day%5===4;
const demandOf = g => g.water+Math.floor(g.size/2);
export function createIsland({id='awakening',stage=0}={},seed=41) {
  if(typeof id!=='string'||!id||!integer(stage,0,2)||!integer(seed,0,0xffffffff)) throw Error('IslandConfig');
  return {id,day:0,stage,plants:[],ledger:[],water:12,food:[0,0],animals:[0,0],
    stressDays:0,blight:3,stable:0,restored:false,clues:[],letter:false,chapterComplete:false,
    rng:seed,weather:{dry:null,nextDry:false},cursor:0,window:[],manual:{water:[],cleared:false}};
}
export function validate(state,lines) {
  const s=state;
  if(!s||typeof s.id!=='string'||!s.id||!integer(s.day,0)||!integer(s.stage,0,2)
    ||!integer(s.water,0,24)||!integer(s.blight,0,6)||!integer(s.cursor,0)||!integer(s.rng,0,0xffffffff)
    ||!integer(s.stressDays,0)||!integer(s.stable,0)||!Array.isArray(s.clues)
    ||!s.clues.every(x=>typeof x==='string'&&x)||new Set(s.clues).size!==s.clues.length
    ||!['restored','letter','chapterComplete'].every(k=>typeof s[k]==='boolean')
    ||!s.weather||!(s.weather.dry===null||typeof s.weather.dry==='boolean')||typeof s.weather.nextDry!=='boolean'
    ||!Array.isArray(s.food)||s.food.length!==2||!s.food.every(n=>integer(n,0))
    ||!Array.isArray(s.animals)||s.animals.length!==2||!s.animals.every(n=>integer(n,0,3))
    ||!Array.isArray(s.window)||s.window.length>5||!s.window.every(x=>x&&integer(x.start,0,24)&&integer(x.end,0,24)&&integer(x.overflow,0,24))
    ||!Array.isArray(s.plants)||s.plants.length>6||!Array.isArray(s.ledger)||!Array.isArray(s.manual?.water)
    ||typeof s.manual.cleared!=='boolean') return false;
  const ids=new Set(),cells=new Set();
  for(const p of s.plants) {
    if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||!CELLS.includes(p.cell)||cells.has(p.cell)
      ||typeof p.lineId!=='string'||!integer(p.progress60,0,360)||!integer(p.stress,0,2)
      ||(lines&&!validGenome(Object.hasOwn(lines,p.lineId)&&lines[p.lineId]?.genome))) return false;
    ids.add(p.id);cells.add(p.cell);
  }
  if(new Set(s.manual.water).size!==s.manual.water.length||s.manual.water.some(id=>!ids.has(id))) return false;
  const batches=new Set();
  return s.ledger.every(b=>{
    if(!b||!ids.has(b.plantId)||batches.has(b.plantId)||b.day!==s.day||!integer(b.remaining,0,4)
      ||(b.remaining>0&&lines&&b.remaining!==lines[s.plants.find(p=>p.id===b.plantId).lineId].genome.seeds)) return false;
    batches.add(b.plantId);
    return s.plants.find(p=>p.id===b.plantId).progress60===360;
  });
}
export function advance(snapshot,actions={}) {
  const {island,lines}=snapshot;
  if(!lines||!validate(island,lines)) throw Error('InvalidSnapshot');
  const s=structuredClone(island);
  const watered=actions.water??s.manual.water;
  const cleared=actions.cleared??s.manual.cleared;
  if(!Array.isArray(watered)||new Set(watered).size!==watered.length
    ||watered.some(id=>!s.plants.some(p=>p.id===id))||typeof cleared!=='boolean') throw Error('InvalidActions');
  const day=++s.day, dry=isDry(day), events=[];
  const emit=(type,data={})=>events.push({type,day,...data});
  const replenishment=Math.max(0,(dry?7:15)-Math.floor(s.blight/3));
  const start=s.water, available=Math.min(24,start+replenishment);
  const overflow=start+replenishment-available;
  const byCell=s.plants.slice().sort((a,b)=>a.cell-b.cell);
  const index=s.cursor%Math.max(1,byCell.length);
  const plots=[...byCell.slice(index),...byCell.slice(0,index)].map(p=>{
    const g=lines[p.lineId].genome;
    return {p,g,r:demandOf(g),limit:(isBank(p.cell)?4:3)-2*Number(dry),a:0};
  });
  let free=available,oldWater=start;
  for(const x of plots) {
    if(watered.includes(x.p.id)) {
      const reserve=Math.min(2,x.r,oldWater);
      oldWater-=reserve;free-=reserve;x.a=reserve;x.limit+=reserve;
    }
    x.limit=Math.min(x.r,x.limit);
  }
  for(let issued=true;free>0&&issued;) {
    issued=false;
    for(const x of plots) if(free>0&&x.a<x.limit) {x.a++;free--;issued=true;}
  }
  s.water=free;
  s.cursor++;
  s.weather={dry,nextDry:isDry(day+1)};
  const food=[0,0], dead=new Set();
  let severe=false;
  s.ledger=[];
  for(const {p,g,r,a} of plots) {
    const h=a===0?0:Math.min(r,a+(dry?Math.min(g.drought,r-1):0));
    const heavy=2*h<r;
    if(a<r) emit('WaterShort',{plantId:p.id,cell:p.cell,received:a,demand:r});
    p.progress60=Math.min(360,p.progress60+g.growth*h*(60/r));
    p.stress=heavy?p.stress+1:0;
    severe ||= heavy;
    if(heavy) emit('Wilt',{plantId:p.id,cell:p.cell,stress:p.stress});
    if(p.stress===3) {
      dead.add(p.id);emit('Death',{plantId:p.id,cell:p.cell});continue;
    }
    if(p.progress60===360) {
      const fruit=Math.floor(g.yield*g.nutrition*h/r);
      const nectar=Math.floor((g.seeds+g.growth-1)*h/(2*g.yield*g.nutrition*r));
      food[0]+=fruit;food[1]+=nectar;
      if(!heavy) s.ledger.push({plantId:p.id,day,remaining:g.seeds});
      emit('Harvest',{plantId:p.id,cell:p.cell,food:[fruit,nectar],seeds:heavy?0:g.seeds});
    }
  }
  s.plants=s.plants.filter(p=>!dead.has(p.id));
  const before=s.animals.slice(), consumed=[], hungry=[];
  for(let k=0;k<2;k++) {
    const capacity=Math.min(3,Math.floor(food[k]/4)), n=before[k];
    const next=n+Math.sign(capacity-n);
    s.animals[k]=next;
    consumed[k]=Math.min(food[k],4*next);
    hungry[k]=consumed[k]<4*next;
    if(next!==n) emit(next<n?'Migration':n===0?'Arrival':'Birth',{species:SPECIES[k],before:n,after:next,capacity});
  }
  s.food=food;
  s.stressDays=severe?s.stressDays+1:0;
  const migration=s.animals.some((n,k)=>n<before[k]);
  const healthy=s.animals.every(n=>n>=2)&&!hungry.some(Boolean)&&!severe
    &&!dead.size&&!watered.length&&!cleared&&s.water>=2;
  const oldBlight=s.blight;
  if(healthy) s.blight=Math.max(0,s.blight-1);
  else if(byCell.length&&(hungry.some(Boolean)||migration||severe)) s.blight=Math.min(6,s.blight+1);
  if(s.blight!==oldBlight) emit('BlightChanged',{before:oldBlight,after:s.blight});
  if(healthy&&s.blight<=1) {
    s.stable++;
    s.window=[...s.window,{start,end:s.water,overflow}].slice(-5);
    emit('StableDay',{streak:s.stable});
    if(!s.restored&&s.window.length===5&&s.blight===0&&s.water>=s.window[0].start) {
      s.restored=true;emit('Restored');
    }
  } else {s.stable=0;s.window=[];}
  s.chapterComplete ||= s.restored&&s.clues.length>=2&&s.letter;
  s.manual={water:[],cleared:false};
  const balances={day,dry,start,replenishment,available,overflow,end:s.water,
    allocations:plots.map(x=>({plantId:x.p.id,cell:x.p.cell,demand:x.r,received:x.a})),
    food,consumed,spoiled:food.map((n,k)=>n-consumed[k]),hungry,animalsBefore:before,animalsAfter:s.animals.slice(),
    alive:s.plants.length,blight:s.blight,healthy,qualified:healthy&&s.blight<=1};
  return {state:s,events,balances};
}
export function forecast(snapshot,cell=null,line=null,days=10) {
  if(!integer(days,1,30)||!snapshot.lines||!validate(snapshot.island,snapshot.lines)) throw Error('ForecastInput');
  let island=structuredClone(snapshot.island);
  const lines=structuredClone(snapshot.lines);
  if(cell!==null) {
    if(!CELLS.includes(cell)||!validGenome(line?.genome)||typeof line.id!=='string'||!line.id) throw Error('ForecastCandidate');
    const replaced=island.plants.find(p=>p.cell===cell);
    if(!replaced&&island.plants.length===6) throw Error('ForecastFull');
    island.plants=island.plants.filter(p=>p!==replaced);
    island.ledger=island.ledger.filter(b=>b.plantId!==replaced?.id);
    let id='forecast';
    while(Object.hasOwn(lines,id)||island.plants.some(p=>p.id===id)) id+='_';
    lines[id]=line;
    island.plants.push({id,lineId:id,cell,progress60:0,stress:0});
  } else if(line!==null) throw Error('ForecastCandidate');
  island.manual={water:[],cleared:false};
  const rows=[];
  for(let i=0;i<days;i++) {
    const {state,balances,events}=advance({island,lines});
    rows.push({...balances,events});island=state;
  }
  return rows;
}
