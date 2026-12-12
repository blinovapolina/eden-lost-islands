import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
const M=await import(pathToFileURL(root+'/app/model.mjs'));
const store=new Map();
function make(standalone=false){
 const nodes=new Map();
 const noop=()=>{};
 const gradient={addColorStop:noop};
 const paint=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'?()=>gradient:noop});
 const dialogIds=new Set();
 function node(id){
  if(nodes.has(id))return nodes.get(id);
  const el={
   textContent:'',hidden:id==='cinematic',disabled:false,dataset:{},
   getAttribute:key=>key==='src'?el.src:null,setAttribute:noop,focus:noop,pause:noop,
   play:()=>({then:()=>({catch:noop})}),classList:{add:noop,remove:noop,toggle:noop},
   getContext:()=>paint,addEventListener:noop,append:noop,
   toDataURL:()=>'data:image/jpeg;base64,AAAA',
   get innerHTML(){return this.html||''},
   set innerHTML(html){
    this.html=html;
    if(id==='dialog'){
     for(const old of dialogIds)nodes.delete(old);
     dialogIds.clear();
     for(const match of html.matchAll(/id="([^"]+)"/g)){dialogIds.add(match[1]);node(match[1]);}
    }
   }
  };
  nodes.set(id,el);
  return el;
 }
 const timers=new Map();let seq=0, frame, time=1;
 const sandbox={
  M,performance:{now:()=>time},structuredClone,console,
  document:{getElementById:node,createElement:()=>node('dynamic'),querySelectorAll:selector=>selector==='[data-parent]'?Array.from({length:4},(_,i)=>Object.assign(node('parent'+i),{dataset:{parent:String(i)}})):[]},
  window:{addEventListener:noop},Image:class {constructor(){this.complete=true;this.naturalWidth=64;}},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  requestAnimationFrame:cb=>{frame=cb},setInterval:cb=>{timers.set(++seq,cb);return seq},clearInterval:id=>timers.delete(id),setTimeout:cb=>{timers.set(++seq,cb);return seq},clearTimeout:id=>timers.delete(id)
 };
 const html=fs.readFileSync(root+'/EDEN_demo.html','utf8');
 const code=standalone?html.match(/<script type="module">([\s\S]+)<\/script>/)[1]:fs.readFileSync(root+'/app/game.mjs','utf8').replace(/^import.*\n/,'');
 vm.runInNewContext(code+'\nglobalThis.test={action,choose,render,grow:()=>{for(let k=0;k<110;k++)M.advance(s,1);refresh()}};',sandbox);
 return {node,click:id=>{const el=node(id);assert.equal(typeof el.onclick,'function',id);el.onclick()},frame:()=>frame(time+1000),flush:()=>{for(const [,cb] of [...timers])cb()}, tick:t=>{time=t;for(const [,cb] of [...timers])cb()}, ...sandbox.test};
}
const saved=()=>JSON.parse(store.get('eden-reserve-v4'));
for(const noBook of [false,true])for(const standalone of [false,true]){
 store.clear();
 let g=make(standalone);
 g.click('start');assert.equal(g.node('cinematic').hidden,false);
 assert.match(g.node('introText').textContent,/остров затих/);g.tick(3500);
 assert.match(g.node('introText').textContent,/Хранительница исчезла/);
 g.click('skipIntro');assert.equal(g.node('cinematic').hidden,true);g.choose('clear');for(const i of [1,3,17,24]){g.action(i);g.frame()}g.choose('water');g.action(14);g.frame();g.action(22);g.frame();assert.equal(saved().source,true);
 g.action(13);g.frame();assert(!saved().keeper.book.frog);g.grow();assert.equal(saved().map[13],1);
 if(!noBook){
 assert.match(g.node('dialog').innerHTML,/Лягушка нашла дом/);g.click('watchNew');for(let j=0;j<3;j++)g.click('watchPic');g.click('answer0');assert(!saved().keeper.book.frog.clue);g.click('answer1');assert(saved().keeper.book.frog.clue);g.click('toBook');g.click('record');assert.equal(saved().keeper.book.frog.recorded,true);
 g.node('fieldNote').oninput({target:{value:'Лягушка у камня'}});
 g.click('photo');g.click('capture');assert.match(saved().keeper.book.frog.photo,/jpeg/);
 g.click('pageNext');assert.match(g.node('dialog').innerHTML,/Кролик/);
 g.click('pageBack');assert.doesNotMatch(g.node('dialog').innerHTML,/id="record"/);
 g.click('cancel');g.click('pond');assert.equal(saved().keeper.pondRestored,true);
 g=make(standalone);g.click('continue');g.frame();g.click('journal');g.click('pageNext');
 assert.equal(g.node('fieldNote').value,'Лягушка у камня');assert.match(g.node('fieldPhoto').src,/jpeg/);
 assert.match(g.node('dialog').innerHTML,/РОСА 0/);
 }
 const dismiss=()=>{if(!g.node('modal').hidden&&g.node('dialog').innerHTML.includes('welcomeMap'))g.click('welcomeMap')};
 if(noBook)dismiss();else g.click('cancel');g.choose('tree');g.action(12);g.frame();g.grow();dismiss();g.choose('flower');g.action(18);g.frame();g.grow();dismiss();
 g.choose('shield');g.action(13);g.choose('cross');g.click('parent0');g.click('parent1');
 g.click('preview');g.click('apply');dismiss();
 const before=saved();
 assert.equal(before.boost,15);assert.equal(before.magic,4);assert.deepEqual(before.locks,[13]);
 g.action(13);g.click('strong');
 assert.match(g.node('dialog').innerHTML,/Что изменит ветер/);assert.deepEqual(saved().map,before.map);
 g.click('applyWind');dismiss();g.flush();
 assert.doesNotMatch(g.node('dialog').innerHTML,/Остров ожил/);assert.equal(saved().magic,3);assert.equal(saved().boost,15);
 assert.equal(saved().map[13],1);assert.notDeepEqual(saved().map,before.map);
 g.choose('clear');
 for(const i of M.CELLS)if(saved().map[i]&&i!==13){g.action(i);g.frame();g.grow();dismiss()}
 g.choose('pool');g.action(29);g.frame();g.grow();dismiss();assert.deepEqual(saved().pools,[29]);
 g.choose('tree');for(const i of [6,12,18]){g.action(i);g.frame();g.grow();dismiss()}
 g.choose('flower');for(const i of [19,20]){g.action(i);g.frame();g.grow();dismiss()}
 assert.equal(Object.values(M.habitats(saved().map,true,[29])).filter(i=>i>=0).length,4);
 if(!noBook)for(let i=0;i<3;i++){
  g.click('journal');for(let j=0;j<i+2;j++)g.click('pageNext');assert.doesNotMatch(g.node('dialog').innerHTML,/id="record"/)
  g.click('observe');for(let j=0;j<3;j++)g.click('watchPic')
  g.click('answer'+[0,2,1][i]);g.click('toBook');g.click('record');g.click('cancel')
 }
 assert.equal(saved().records,noBook?0:4);assert(!M.won(saved()));
 g.choose('moss');for(const i of M.CELLS)if(!saved().map[i]&&i!==29){g.action(i);g.frame();g.grow();dismiss()}
 assert.equal(M.restored(saved()),30);assert(!M.won(saved()),'a monoculture cannot win');
 const extra=M.CELLS.filter(i=>saved().map[i]===1&&i!==13).slice(0,12);
 for(const [k,i] of extra.entries()){g.choose('clear');g.action(i);g.frame();g.grow();dismiss();g.choose(k<6?'mushroom':'flower');g.action(i);g.frame();g.grow();dismiss()}
 if(noBook){
  for(let i=0;i<4;i++){
   assert(!M.won(saved()));g.click('plan');
   assert.match(g.node('dialog').innerHTML,new RegExp('Подсказки · '+i+'/4'));
   g.click('species'+i);
   for(let j=0;j<3;j++)g.click('watchPic');
   g.click('answer'+[1,0,2,1][i]);g.click('cancel');
  }
  assert.equal(saved().records,0);
 }
 assert(M.won(saved()));g.flush();
 assert.match(g.node('dialog').innerHTML,/Остров ожил/);g.click('open11');assert.match(g.node('dialog').innerHTML,/Шепчущего леса/);g.click('stay');g.action(0);assert.match(g.node('dialog').innerHTML,/Шепчущего леса/);g.click('stay');
 g.choose('clear');g.action(12);g.frame();g.grow();dismiss();assert(!M.won(saved()));assert.equal(M.habitats(saved().map,true,[29]).deer,-1);
 g.click('undo');assert(M.won(saved()));
 console.log('PASS',noBook?'zero records':'four records',standalone?'standalone':'ESM','GA → SA → 30/30 → 4 species → victory → habitat loss → undo');
}
