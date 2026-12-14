import assert from 'node:assert/strict';
import * as ECO from '../../app/core/eco.mjs';
import {search,searchRng} from '../../app/core/search.mjs';

export const start = seed=>({
  island:ECO.createIsland({stage:2},seed),
  lines:Object.fromEntries(ECO.START.map(([id,name,v])=>[id,{id,name,genome:ECO.genomeOf(v),generation:0}]))
});
const cells=[7,13,15,20,21,28];
const baseIds=ECO.START.map(([id])=>id);
export function plant(s,cell,lineId) {
  s.island.plants.push({id:'plot-'+cell+'-'+s.island.day,cell,lineId,progress60:0,stress:0});
}
export function grow(s) {
  const result=ECO.advance(s);
  s.island=result.state;
  return result;
}
const call=(s,method,cell,seed,goal,options)=>search({context:s,method,cell,seed,goal,budget:32,...options});

function trial(seed,policy) {
  const s=start(seed), rng=searchRng(seed);
  const lots=Object.fromEntries(baseIds.map(id=>[id,3]));
  const draws=items=>items[Math.floor(rng()*items.length)];
  let nfe=0,actions=0,rejected=0,best=0,dead=0,migrations=0,minWater=s.island.water,restored='',ga=false,sa=false;
  for(let day=0;day<20;day++) {
    const open=cells.filter(c=>!s.island.plants.some(p=>p.cell===c));
    const goal=s.island.food[0]<s.island.food[1]?'fruit':'nectar';
    const chosen=policy==='B'?draws(open):open[0];
    const mature=s.island.ledger.filter(b=>b.remaining>0);
    const gaAllowed=['B','C','D'].includes(policy)&&!ga;
    const sourcePlants=mature.map(b=>s.island.plants.find(p=>p.id===b.plantId))
      .filter(p=>policy!=='C'||p.lineId==='trial-ga');
    const saAllowed=['B','C','E'].includes(policy)&&!sa&&sourcePlants.length>0;
    const modes=['plant',...(gaAllowed?['ga']:[]),...(saAllowed?['sa']:[])];
    const mode=policy==='B'?draws(modes):saAllowed?'sa':gaAllowed?'ga':'plant';
    if(chosen!==undefined&&actions<30&&mode!=='plant') {
      let result;
      if(mode==='ga') {
        ga=true;
        const a=policy==='B'?draws(baseIds):goal==='fruit'?'cranberry':'lungwort';
        const b=policy==='B'?draws(baseIds.filter(id=>id!==a)):'silver';
        result=call(s,'ga',chosen,seed,policy==='B'?draws(['balanced','fruit','nectar']):goal,{parents:[a,b]});
      } else {
        sa=true;
        const source=policy==='B'?draws(sourcePlants):sourcePlants[0];
        result=call(s,'sa',chosen,seed,goal,{plantId:source.id,strength:policy==='B'?draws(['soft','strong']):'strong'});
        if(result.offspring) {
          const batch=mature.find(b=>b.plantId===source.id);
          lots[source.lineId]=(lots[source.lineId]??0)+batch.remaining-1;
          batch.remaining=0;
        }
      }
      nfe+=result.nfe;
      actions++;
      best=Math.max(best,result.best?.score??0);
      if(result.offspring) {
        const id='trial-'+mode;
        s.lines[id]={id,...result.offspring};
        lots[id]=1;
      } else rejected++;
    }
    if(chosen!==undefined&&actions<30) {
      const inventory=Object.keys(lots).filter(id=>lots[id]>0);
      const id=policy==='B'?draws(inventory):
        inventory.find(i=>i==='trial-sa')??inventory.find(i=>i==='trial-ga')??
        inventory.sort((a,b)=>{
          const value=id=>{
            const g=s.lines[id].genome;
            return (goal==='fruit'?g.yield*g.nutrition:(g.seeds+g.growth-1)/(2*g.yield*g.nutrition))/(g.water+Math.floor(g.size/2));
          };
          return value(b)-value(a);
        })[0];
      if(id) {plant(s,chosen,id);lots[id]--;actions++;}
    }
    const {events}=grow(s);
    minWater=Math.min(minWater,s.island.water);
    dead+=events.filter(e=>e.type==='Death').length;
    migrations+=events.filter(e=>e.type==='Migration').length;
    if(restored===''&&s.island.restored) restored=s.island.day;
  }
  assert(nfe<=64&&actions<=30);
  return [seed,ECO.RULESET,policy,actions,nfe,best,restored,Number(restored!==''),dead,migrations,minWater,s.island.blight,rejected];
}

function chain(seed) {
  const s=start(seed);
  const ga=call(s,'ga',13,seed,'nectar',{parents:['lungwort','silver']});
  if(!ga.offspring) return null;
  s.lines.child={id:'child',...ga.offspring};
  plant(s,13,'child');
  for(let i=0;i<10;i++) {
    grow(s);
    if(!s.island.ledger.some(b=>b.remaining)) continue;
    const before=structuredClone(s);
    const sa=call(s,'sa',15,seed,'fruit',{plantId:s.island.plants[0].id,strength:'strong'});
    assert.deepEqual(s,before);
    if(!sa.offspring) continue;
    s.lines.adapted={id:'adapted',...sa.offspring};
    const second=call(s,'ga',20,seed,'balanced',{parents:['adapted','cranberry'],budget:8});
    assert.equal(second.trace.evaluations[0].lineId,'adapted');
    return {seed,day:s.island.day,plant:s.island.plants[0],batch:s.island.ledger[0],ga,sa,second};
  }
  return null;
}

if(process.argv[2]==='chain') {
  const result=Array.from({length:30},(_,i)=>41+i).map(chain).find(Boolean);
  assert(result);
  console.log(JSON.stringify(result,null,2));
} else if(process.argv[2]==='fixed') {
  console.log('seed,method,nfe,best');
  for(const seed of [41,73]) {
    const s=start(seed);
    plant(s,13,'lungwort');
    while(!s.island.ledger.some(b=>b.remaining)) grow(s);
    // Laboratory adapter supplies a mature batch in a clone. Its plot is replaced
    // by each forecast, so all scored genomes see the same surrounding garden.
    const hybrid=structuredClone(s);
    const source=hybrid.island.plants[0];
    const cell=source.cell;
    const common={context:s,cell,seed,goal:'balanced'};
    const g=search({...common,method:'ga',parents:['lungwort','silver'],budget:64});
    const a=search({...common,method:'sa',plantId:source.id,strength:'strong',budget:64});
    const half=search({...common,method:'ga',parents:['lungwort','silver'],budget:32});
    hybrid.lines.bridge={genome:half.best.genome};
    source.lineId='bridge';
    hybrid.island.ledger[0].remaining=half.best.genome.seeds;
    const finish=search({...common,context:hybrid,method:'sa',plantId:source.id,strength:'strong',budget:32});
    assert.equal(finish.trace.evaluations[0].score,half.best.score);
    assert.deepEqual([g.nfe,a.nfe,half.nfe+finish.nfe],[64,64,64]);
    for(const [name,nfe,best] of [['GA',g.nfe,g.best.score],['SA',a.nfe,a.best.score],['GA-SA',half.nfe+finish.nfe,finish.best.score]]) console.log([seed,name,nfe,best].join(','));
  }
} else {
  console.log('seed,ruleset,policy,actions,nfe,best,daysToRestore,won,dead,migrations,minWater,finalBlight,rejected');
  for(const low of [41,101]) for(let seed=low;seed<low+30;seed++) for(const policy of 'ABCDE') {
    console.log(trial(seed,policy).join(','));
  }
}
