import * as M from './model.mjs';
const $=id=>document.getElementById(id), canvas=$('world'),ctx=canvas.getContext('2d');
const path='../assets/sprites/', images={}, fileNames=['earth','grass','water','stone_ground','moss_ground','rock','ruin','dead_tree','ancient_tree','portal','moss','mushroom','oak','pine','flower','blossom','reed','sprout','icon_drop','icon_seed',...['se','sw','ne','nw'].flatMap(d=>[0,1,2,3].map(n=>`spirit_${d}_${n}`)),...['rabbit','frog','deer','butterfly'].flatMap(d=>[0,1].map(n=>`${d}_${n}`)),...['growth','wind','spark'].flatMap(d=>[0,1,2,3].map(n=>`fx_${d}_${n}`))];
let s=M.reserve(), tool='moss', hover=-1, zoom=1, pan={x:0,y:0}, drag=null, started=false, sound=true, audio=null, busy=false, anim=null, spirit={i:0,x:0,y:0,dir:'se'}, effects=[], toastTimer, completed=false;
const tools=[['moss','Мох','moss',1],['mushroom','Грибница','mushroom',2],['tree','Дерево','oak',3],['flower','Цветы','flower',4],['water','Источник','icon_drop',0],['pool','Пруд','water',0],['cross','Ростки','icon_cross',0],['wind','Ветер','icon_wind',0],['shield','Защита','icon_shield',0]];
const W=960,H=650,scale=1.85,DX=32*scale,DY=16*scale,origin={x:480,y:142};
const center={x:W/2,y:H/2};
const islandFraming={scale:.762, lift:90};
const ordered=Array.from({length:M.TERRAIN.length},(_,i)=>i)
 .sort((a,b)=>Math.floor(a/M.N)+a%M.N-Math.floor(b/M.N)-b%M.N||a-b);
const oldDryTrees=new Set(M.SNAGS);
const islandWorld={
 ...Object.fromEntries(['fragments','base','rim','apron'].flatMap(part=>
  ['dry','restored'].map(state=>['island02_'+part+'_'+state,[0,0,1]]))),
 channel_dry:[0,0,1], channel_awake:[0,0,1], waterfall_outlet:[85,2,.38],
 artAtlas:[0,0,1], sky: [0,0,1],
 tile_dry: [64,32,.925], tile_grass: [64,32,.925],
 tile_stone: [64,32,.925], tile_water: [64,32,.925],
 boulder: [112,144,.50], ruin: [113,173,.50],
 spring_awake: [112,83,.50], spring_dormant: [112,80,.50],
 tree_blossom: [111,196,.55], tree_dry: [108,198,.55],
 tree_oak: [117,201,.55], tree_pine: [78,205,.55],
};
const islandIcons={
 moss:'moss',mushroom:'mushroom',tree:'tree',flower:'flower',water:'source',
 cross:'cross',wind:'wind',shield:'shield',
};
const islandImages={};
function islandAsset(key){return '../assets/island01/'+key+'.png'}
function loadIslandImage(key){
 const im=new Image();
 im.src=islandAsset(key);
 islandImages[key]=im;
}
function ready(im){return im?.complete&&im.naturalWidth>0}
function pos(i){
 const row=Math.floor(i/M.N),col=i%M.N;
 return {x:origin.x+(col-row)*DX,y:origin.y+(col+row)*DY};
}
function viewAt(t){
 const approach=introTimer?Math.min(1,Math.max(0,(t-introStarted)/10000)):1;
 return {x:center.x+pan.x,y:center.y-islandFraming.lift+pan.y-36*(1-approach),scale:islandFraming.scale*zoom*(.86+.14*approach)};
}
let drawnView={...center,scale:1};
function sprite(name,x,y,k=scale,anchor=52){
 const im=images[name];
 if(ready(im))ctx.drawImage(im,Math.round(x-32*k),Math.round(y-anchor*k),Math.round(64*k),Math.round(64*k));
}
function drawIsland(name,p,depth=1){
 const im=islandImages['world/'+name];
 if(!ready(im))return false;
 const [ax,ay,k]=islandWorld[name];
 ctx.drawImage(im,p.x-ax*k,p.y-ay*k,im.naturalWidth*k,im.naturalHeight*k*depth);
 return true;
}
function traceDiamond(p){
 ctx.moveTo(p.x,p.y-DY);
 ctx.lineTo(p.x+DX,p.y);
 ctx.lineTo(p.x,p.y+DY);
 ctx.lineTo(p.x-DX,p.y);
 ctx.closePath();
}
function diamond(p,color,stroke){
 ctx.beginPath();
 traceDiamond(p);
 if(color){ctx.fillStyle=color;ctx.fill()}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}
}
function frontOutline(p,color){
 ctx.beginPath();ctx.moveTo(p.x-DX,p.y);ctx.lineTo(p.x,p.y+DY);ctx.lineTo(p.x+DX,p.y);
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
}
function drawCloud(x,y,w,h){ctx.fillStyle='#fffae7a0';ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.ellipse(x-w*.4,y-h*.45,w*.6,h*.8,0,0,Math.PI*2);ctx.ellipse(x+w*.35,y-h*.2,w*.65,h*.9,0,0,Math.PI*2);ctx.fill()}
function drawSky(t){
 const sky=islandImages['world/sky'];
 if(ready(sky)){
  const k=Math.max(W/sky.naturalWidth,H/sky.naturalHeight);
  const width=sky.naturalWidth*k,height=sky.naturalHeight*k;
  ctx.drawImage(sky,(W-width)/2,(H-height)/2,width,height);
  return;
 }
 const g=ctx.createLinearGradient(0,0,0,H);
 g.addColorStop(0,'#6298ce');g.addColorStop(.58,'#b9dbe4');g.addColorStop(1,'#f4ccb9');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 for(const [x,y,k] of [[152,118,.73],[730,87,.7],[857,185,.48]]){
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);
  ctx.fillStyle='#74879b';ctx.beginPath();ctx.moveTo(-62,4);ctx.lineTo(72,3);ctx.lineTo(47,24);ctx.lineTo(5,69);ctx.lineTo(-34,38);ctx.closePath();ctx.fill();
  ctx.fillStyle='#91b089';ctx.beginPath();ctx.ellipse(4,4,68,16,0,0,Math.PI*2);ctx.fill();
  sprite('pine',-14,13,.83);sprite('ruin',26,11,.59);ctx.restore();
 }
 for(let j=0;j<7;j++){
  const x=((j*171+t*.006)%1100)-70,y=72+j*81%550;
  drawCloud(x,y,55+j%3*13,14+j%2*8);
 }
}
function greenAt(i){return s.map[i]>0&&s.age[i]>=M.DAYS[s.map[i]]*.65}
const platformParts=['fragments','base','rim','apron'];
// Render peripheral masonry from the supplied atlas. The centre is always live.
function masonry(atlas){
 ctx.save();
 ctx.translate(480,290);ctx.scale(1/1.12,1/1.12);ctx.translate(-836,-300);
 ctx.imageSmoothingEnabled=true;
 const outline=[[327,310],[359,299],[404,299],[409,243],[430,186],[500,135],[669,91],[726,71],[828,100],[922,91],[1160,136],[1368,278],[1380,445],[1087,631],[958,662],[777,640],[702,664],[495,550],[330,453]];
 ctx.beginPath();for(const [x,y] of outline)ctx.lineTo(x,y);ctx.closePath();
 ctx.moveTo(836,104);ctx.lineTo(1229,300);ctx.lineTo(836,496);ctx.lineTo(443,300);ctx.closePath();
 ctx.clip('evenodd');
 if(!atlas.rock){
  const layer=document.createElement('canvas');layer.width=1058;layer.height=595;
  const brush=layer.getContext('2d');brush.drawImage(atlas,-324,-70);
  const pixels=brush.getImageData(0,0,1058,595),d=pixels.data;
  for(let i=0;i<d.length;i+=4){
   const b=d[i+2],r=d[i],g=d[i+1];
   if(b>170&&b>r+12&&g>110)d[i+3]=Math.max(0,255-(b-170)*6);
  }
  brush.putImageData(pixels,0,0);atlas.rock=layer;
 }
 ctx.drawImage(atlas.rock,324,70);
 ctx.restore();
 if(s.source&&s.map.some(Boolean)){
  const life=M.restored(s);
  for(let n=0;n<life;n++){
   const off=((n*17)%30-14.5)*25, x=480+off, y=476-Math.abs(off)*.48;
   sprite('moss',x,y,.77);
   if(life>=12&&n%3===0)sprite('reed',x,y+10,.58);
   if(life>=21&&n%2===0)sprite('flower',x,y-4,.52);
  }
  for(const i of ordered){
   if(!greenAt(i))continue;
   const p=pos(i),r=i/6|0,c=i%6;
   for(const [dx,dy] of [[r===5?-1:0,1],[c===5?1:0,1],[r===0?1:0,-1],[c===0?-1:0,-1]]){
    if(!dx||i===29)continue;
    sprite('moss',p.x+dx*38,p.y+dy*20,.76);
    if(greenAt(i))sprite('flower',p.x+dx*43,p.y+dy*19,.51);
   }
  }
 }
 if(s.stream){
  const x=568.8,y=423.2;
  drawIsland('waterfall_outlet',{x,y},1.88);
 }
}
function drawPlatform(){
 const atlas=islandImages['world/artAtlas'];
 if(ready(atlas)&&atlas.naturalWidth===1672){masonry(atlas);return}
 const state=s.source&&s.map.some(Boolean)?'restored':'dry';
 for(const part of platformParts){
  if(part==='rim'&&s.stream)drawIsland('waterfall_outlet',{x:568.8,y:423.2});
  drawIsland('island02_'+part+'_'+state,{x:0,y:0});
 }
}
function drawTerrain(i,t){
 const p=pos(i),type=M.TERRAIN[i];
 const water=s.pools.includes(i)||(s.stream&&type==='w')||(s.source&&type==='s');
 const stone=type==='w'||type==='#'||type==='r';
 const green=type!=='s'&&greenAt(i);
 const name=water?'water':stone?'stone':green?'grass':'dry';
 const atlas=islandImages['world/artAtlas'];
 if(!water&&!green&&ready(atlas)&&atlas.naturalWidth===1672){
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(1.025,1.025);
  ctx.beginPath();traceDiamond({x:0,y:0});ctx.clip();
  ctx.fillStyle='#be7750';ctx.fillRect(-60,-30,120,60);
  ctx.imageSmoothingEnabled=true;
  const soil=ctx.createLinearGradient(-24,-25,24,25);
  soil.addColorStop(0,'#edab7c');soil.addColorStop(1,'#bd6746');
  ctx.fillStyle=soil;ctx.fillRect(-60,-30,120,60);
  const random=M.rng(913+i);
  for(let k=0;k<110;k++){
   ctx.fillStyle=k%2?'#ffdab843':'#84361b22';
   ctx.fillRect(random()*120-60,random()*60-30,1+random()*5,1+random());
  }
  ctx.strokeStyle='#753b2160';ctx.lineWidth=1.1;
  ctx.beginPath();ctx.moveTo(-30,-15);ctx.lineTo(30,15);ctx.moveTo(-30,15);ctx.lineTo(30,-15);ctx.stroke();
  ctx.restore();diamond(p,null,'#67381e88');return;
 }
 if(drawIsland('tile_'+name,p))return;
 sprite(water?'water':stone?'stone_ground':green?(s.map[i]===1?'moss_ground':'grass'):'earth',p.x,p.y,scale,16);
 if(water){
  const d=(t*.013+i*9)%32;
  ctx.strokeStyle='#e2f5e29a';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(p.x-18+d*.4,p.y-2);ctx.lineTo(p.x-5+d*.4,p.y-2);ctx.stroke();
 }
}
function objectAt(i,won){
 const type=M.TERRAIN[i],v=s.map[i],p=pos(i);
 let art,fallback;if(v&&s.age[i]<M.DAYS[v])return {i,v,x:p.x,y:p.y+9};
 if(type==='r'){return {art:'ruin',name:'ruin',x:p.x,y:p.y+9}}
 else if(type==='#'){art='boulder';fallback='rock'}
 else if(type==='s'){
  return {art:s.source?'spring_awake':'spring_dormant',name:s.source?null:'rock',x:p.x,y:p.y};
 }
 else if(type==='a'){if(s.stump&&!won)return null;art=won?null:'tree_dry';fallback=won?'portal':'dead_tree'}
 else if(v===3){
  fallback=i%2?'pine':'oak';
  art=M.neighbors(i).some(j=>s.map[j]===2||s.map[j]===4)?'tree_blossom':'tree_'+fallback;
 }
 else if(v){fallback=['','moss','mushroom','','flower'][v]}
 else if(M.wild(s,i)){art='tree_dry';fallback='dead_tree'}
 else return null;
 return {art,name:fallback,x:p.x,y:p.y+10};
}
let firefly=null;
let lastFrame=0,elapsed=0;
function tick(t){
 const dt=Math.max(0,Math.min(.5,(t-lastFrame)/1000));lastFrame=t;
 if(!started||busy||photoTarget||tour>=0||document.hidden||!$('modal').hidden)return;
 elapsed+=dt;if(elapsed<.25)return;
 const old=s.harvest,weather=s.weather,before=M.mature(s).join('');
 M.advance(s,elapsed);elapsed=0;fieldStatus();
 if(s.harvest>old)toast('Взрослые деревья дали веточки · +'+(s.harvest-old));

 if(document.body&&$('gardenStatus'))$('gardenStatus').textContent=s.boost>0?'Магия ×2 · '+Math.ceil(s.boost)+' с':s.weather==='rain'?'Дождь':s.weather==='dry'?'Сушь':firefly?'Лови огонёк!':'';
 if(before!==M.mature(s).join('')||old!==s.harvest||s.weather!==weather)refresh();
 else if(s.clock%3<.3)save();
}
function sprouting(o){
 const {x,y,v,i}=o,q=s.age[i]/M.DAYS[v],rand=M.rng(781+i);
 ctx.save();ctx.translate(x,y-7);
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
 function leaf(x,y,side,color){
  rect(x+(side<0?-8:0),y-3,8,4,'#305821');rect(x+(side<0?-9:2),y-5,7,4,color);
 }
 for(let n=0;n<6+q*65;n++){
  const a=rand()*6.28,r=Math.sqrt(rand())*(.28+.72*q);
  const u=Math.cos(a)*43*r,b=Math.sin(a)*19*r;
  rect(u,b,4,2,'#416529');rect(u+1,b-2,2,3,n%2?'#98c834':'#cedc53');
 }
 if(v===3){
  const height=8+q*70;
  rect(-2-q*3,-height,5+q*6,height,'#60391f');rect(-1,-height,2+q*2,height,'#c38441');
  for(let n=0;n<2+q*10;n++){
   const k=n%2?1:-1,b=-height*(1-n*.055),length=3+q*(7+n);
   for(let j=0;j<length;j+=2)rect(k*j-1,b-j*.65,3,4,'#704022');
   leaf(k*length,b-length*.65,k,n%3?'#7dbb2a':'#d4df46');
   if(q>.55)for(let j=0;j<10;j++)rect(k*length+rand()*18-9,b-length*.65-rand()*12,7,6,j%2?'#518d22':'#98bd27');
  }
 }else if(v!==1){
  for(let n=0;n<1+q*5;n++){
   const u=(n%2?1:-1)*n*4,b=n%3*3,H=5+q*(v===4?30:16)-n;
   rect(u,b-H,3,H,v===4?'#446927':'#fff3c8');
   if(v===4){leaf(u,b-H*.5,n%2?1:-1,'#93b43b');if(q>.35)rect(u-2,b-H-4,6,6,'#ed6578');if(q>.72){rect(u-5,b-H-2,13,4,'#fff2dc');rect(u,b-H-3,3,5,'#ffb620')}}
   else{rect(u-2-q*5,b-H,6+q*10,4,'#a32e19');rect(u-1-q*4,b-H-3,5+q*8,4,'#fc6532');if(q>.6)rect(u,b-H-3,3,2,'#fff8c6')}
  }
 }
 rect(-18,10,36,4,'#173628');rect(-17,11,34*q,2,s.wet[i]?'#55eaff':'#faff91');ctx.restore();
}

function render(t){tick(t);
 ctx.setTransform(1,0,0,1,0,0);
 ctx.imageSmoothingEnabled=false;
 ctx.clearRect(0,0,W,H);
 const view=viewAt(t);
 ctx.save();
 ctx.translate(view.x,view.y);ctx.scale(view.scale,view.scale);ctx.translate(-center.x,-center.y);
 drawnView=view;
 const h=M.residents(s);
 const activeHover=started&&!busy&&hover>=0&&tool!=='hand';
 const allowed=activeHover&&isAllowed(hover);
 drawPlatform();
 for(const i of ordered)drawTerrain(i,t);
 river(t);
 if(s.stump&&!wonNow()){const p=pos(35);diamond(p,'#3d4a5888','#efd18d');ctx.save();ctx.translate(p.x,p.y);ctx.scale(.35,.35);diamond({x:0,y:0},'#ffd672','#fffbc1');ctx.restore()}
 if(pondRestored&&s.source){
  const p=pos(M.SOURCE);
  ctx.fillStyle='#44bbac85';ctx.beginPath();ctx.ellipse(p.x,p.y+5,38,13,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#e7ffdba0';ctx.lineWidth=2;
  for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(p.x+j*10-10,p.y+j*4,7+(t/150+j*4)%12,2.4,0,0,Math.PI*2);ctx.stroke()}
  sprite('reed',p.x+19,p.y+23,scale*.65);
 }
 for(const i of ordered){
  const p=pos(i);
  if(s.locks.includes(i))diamond(p,'#e7c96a25','#f7de8c');
  if(i===M.SOURCE&&!s.source&&started)diamond(p,'#ffe28533','#ffed99');
  if(tool==='clear'&&(M.wild(s,i)||i===35&&!s.stump&&!wonNow())||marked.includes(i)||started&&s.source&&h.frog<0&&tool==='moss'&&banks().includes(i)&&!s.map[i])
   diamond(p,'#ffec8133','#fff0a0');
 }
 const pickStroke=allowed?'#fff3a0':'#b55d45';
 if(activeHover)diamond(pos(hover),allowed?'#fff5a542':'#d89b763d',pickStroke);
 const won=wonNow();
 const objects=ordered.map(i=>objectAt(i,won)).filter(Boolean);
 // Archways sit behind the playable surface, along the left side in the opening view.
 for(const i of [6,12]){
  const p=pos(i);
  objects.push({art:'ruin',name:'ruin',x:p.x-30,y:p.y-9});
 }

 for(const [name,i] of Object.entries(h)){
  if(i<0)continue;
  const p=pos(i),a=t/1000;
  objects.push({animal:true,name:`${name}_${Math.floor(t/230)%2}`,x:p.x+(spirit.i===i?31:0)+Math.sin(a*.7+i)*9,y:p.y+16+Math.cos(a*.5+i)*6,k:scale*1.12});
 }
 if(anim){
  const q=Math.min(1,(t-anim.start)/anim.duration);
  spirit.x=anim.from.x+(anim.to.x-anim.from.x)*q;spirit.y=anim.from.y+(anim.to.y-anim.from.y)*q;
  if(q===1){const next=anim.next;anim=null;next?.()}
 }
 objects.push({name:`spirit_${spirit.dir}_${anim?Math.floor(t/130)%4:0}`,x:spirit.x,y:spirit.y+12-Math.sin(t/500)*1.5,k:scale*.9});
 objects.sort((a,b)=>Number(!!a.animal)-Number(!!b.animal)||a.y-b.y);
 for(const [n,{id}] of species.entries()){
  if(h[id]>=0&&s.huts[id])drawHut(h[id],n,s.huts[id])
 }
 for(const o of objects){if(o.v){sprouting(o);continue}
 if(o.animal&&!photoTarget){
 ctx.save();ctx.beginPath();ctx.ellipse(o.x,o.y-12,32,12,0,0,Math.PI*2);ctx.fillStyle='#ffefa699';ctx.fill();ctx.strokeStyle='#fff9bb';ctx.lineWidth=2;ctx.stroke();ctx.restore()}
 if(o.art&&drawIsland(o.art,o))continue;
  if(o.name?.startsWith('spirit_')&&cloak){ctx.save();ctx.filter=cloak===1?'hue-rotate(95deg)':'hue-rotate(255deg)';sprite(o.name,o.x,o.y,o.k);ctx.restore()}
  else if(o.name)sprite(o.name,o.x,o.y,o.k);
 }
 if(activeHover){
  const p=pos(hover),v=allowed&&tools.find(entry=>entry[0]===tool)?.[3];
  if(v){ctx.globalAlpha=.48;sprite(['','moss','mushroom','oak','flower'][v],p.x,p.y+10);ctx.globalAlpha=1}
  // Keep the front half of the same diamond visible above tall props.
  frontOutline(p,pickStroke);
 }
 effects=effects.filter(e=>t-e.t<850);
 for(const e of effects){
  const p=pos(e.i),q=(t-e.t)/850;
  ctx.globalAlpha=1-q;
  sprite(`fx_${e.kind}_${Math.min(3,Math.floor(q*4))}`,p.x,p.y-25*q,scale*1.2,32);
  ctx.globalAlpha=1;
 }
 const guideCell=tool==='clear'?[...oldDryTrees].find(i=>M.wild(s,i))??-1:s.source&&!s.stream?22:started&&!s.source?M.SOURCE:started&&h.frog<0&&tool==='moss'&&!s.crossed?banks().find(i=>!s.map[i]):-1;
 if(guideCell>=0){
  const p=pos(guideCell),y=p.y-23+Math.sin(t/185)*4;
  ctx.save();ctx.shadowColor='#ffad00';ctx.shadowBlur=10;
  ctx.beginPath();traceDiamond(p);ctx.strokeStyle='#ffae13';ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle='#fffbc0';ctx.lineWidth=3;ctx.stroke();ctx.restore();
  ctx.beginPath();ctx.moveTo(p.x,y+12);ctx.lineTo(p.x-9,y);ctx.lineTo(p.x+9,y);ctx.closePath();
  ctx.fillStyle='#ffdc78';ctx.fill();
  ctx.strokeStyle='#694c25';ctx.lineWidth=1.5;ctx.stroke();
 }
 if(document.body)positionSpeech(view,t);
 season(t);firefly=null;
 if(started&&!photoTarget&&!busy&&s.clock-s.lastGlow>=(M.phase(s)==='Ночь'?2:4)){
 const young=M.CELLS.filter(i=>s.map[i]&&s.age[i]<M.DAYS[s.map[i]]);
 if(!young.length)young.push(13,16,19,25);{
 const i=young[Math.floor(s.clock/6)%young.length],p=pos(i);
 let x=p.x+26*Math.cos(t*.002),y=p.y-49+8*Math.sin(t*.004);if(onRiver({x,y})){x=p.x;y=p.y-10}
 firefly={i,x,y};ctx.save();ctx.shadowColor='#ffc211';ctx.shadowBlur=14;
 ctx.fillStyle='#fff7bd';ctx.beginPath();ctx.ellipse(x,y,9,9,0,0,Math.PI*2);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#f9b021';ctx.stroke();ctx.fillStyle='#835915';ctx.fillRect(x-5,y-1,10,2);ctx.fillRect(x-1,y-5,2,10);ctx.restore()
 }}
 if(started&&!photoTarget){
  drawThirst(view);
  if(focus11>=0){
   const target=pos(focus11);
   ctx.save();ctx.beginPath();traceDiamond(target);
   ctx.strokeStyle='#492a17';ctx.lineWidth=9;ctx.stroke();
   ctx.strokeStyle='#ffe550';ctx.lineWidth=5;ctx.stroke();
   ctx.fillStyle='#ffdf55';ctx.font='bold 30px Georgia';ctx.textAlign='center';
   ctx.fillText('▼',target.x,target.y-12+Math.sin(t/160)*5);ctx.restore()
  }
 }
 ctx.restore();
 requestAnimationFrame(render);
}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function ping(kind='growth'){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(kind==='wind'?330:523,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(kind==='wind'?560:784,audio.currentTime+.19);gain.gain.setValueAtTime(.055,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.32);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.35)}catch{}}
const SAVE_KEY='eden-reserve-v4';

const species=[
 {id:'frog',name:'Лягушка',rule:'Посади мох сбоку от родника или пруда.',log:'Поселилась во мху у пробуждённого источника.'},
 {id:'rabbit',name:'Кролик',rule:'Найди участок, от которого до мха, цветов и дерева не больше двух шагов по сторонам.',log:'Нашёл укрытие там, где рядом растут мох, цветы и дерево.'},
 {id:'butterfly',name:'Бабочка',rule:'Посади цветы на двух соседних клетках.',log:'Прилетела к двум соседним цветочным клеткам.'},
 {id:'deer',name:'Олень',rule:'Нужен родник и три взрослых дерева в ряд или буквой Г. Пруд не нужен.',log:'Вернулся к группе деревьев на острове с живым источником.'}
];
let cloak=0, book={}, pondRestored=false, journalPage=0, marked=[], photoTarget=null;
let introTimer, introStarted=0, introLine=-1, narrateIntro=false, victoryTimer;
const hasNote=id=>Boolean(book[id]?.recorded);
const dew=()=>species.filter(animal=>hasNote(animal.id)).length-Number(pondRestored);
function banks(){return [M.SOURCE,...s.pools].flatMap(M.neighbors).filter(i=>M.CELLS.includes(i)&&!M.blocked(s,i))}

function loadJournal(prev){
 book={};cloak=[1,2].includes(prev?.keeper?.cloak)?prev.keeper.cloak:0;
 for(const {id} of species){
  const entry=prev?.keeper?.book?.[id];
  if(!entry || typeof entry!=='object')continue;
  book[id]={
   clue:entry.clue===true,seen:entry.seen===true||entry.recorded===true,
   recorded:entry.recorded===true,
   rounds:Number.isInteger(entry.rounds)?entry.rounds:Number(!!entry.clue),
   events:Array.isArray(entry.events)?entry.events.filter(e=>Number.isFinite(e.time)&&Number.isInteger(e.kind)&&e.kind>=0&&e.kind<6).slice(-30):[],
   note:typeof entry.note==='string'?entry.note.slice(0,320):'',
   photo:typeof entry.photo==='string'&&/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(entry.photo)&&entry.photo.length<180000?entry.photo:''
  };
 }
 pondRestored=prev?.keeper?.pondRestored===true&&species.some(animal=>hasNote(animal.id));
}
function welcomeAnimals(arrivals,homes){
 
 coach(-1);
 const living=species.filter(a=>homes[a.id]>=0);
 const next=species.find(a=>homes[a.id]<0);
 const names={frog:'Лягушка нашла дом!',rabbit:'Кролик нашёл дом!',deer:'Олень вернулся!',butterfly:'Бабочка прилетела!'};
 const why={frog:'Мох у воды сохраняет влагу. Теперь лягушке есть где укрыться.',rabbit:'Здесь рядом мох, цветы и дерево. У кролика есть корм и укрытие.',deer:'Три дерева образовали рощу, а родник даёт воду. Оленю здесь спокойно.',butterfly:'Два цветка рядом дают достаточно нектара для бабочки.'};
 const lead=arrivals[0];
 modal(`<section class="meeting" aria-labelledby="welcomeTitle">
 <small>НОВОЕ ОТКРЫТИЕ</small>
 <h2 id="welcomeTitle">${arrivals.length===1?names[lead.id]:'Новые обитатели острова!'}</h2>
 <div class="portraits">${arrivals.map(a=>`<img id="welcome_${a.id}" alt="${a.name}">`).join('')}</div>
 ${arrivals.map(a=>`<p>${why[a.id]}</p>`).join('')}
 <div class="habitatRow">${species.map(a=>`<span class="${homes[a.id]>=0?'home':''}">${homes[a.id]>=0?'✓ ':''}${a.name}</span>`).join('')}</div>
 <b>На острове ${living.length} из 4 видов · Обустроено ${M.restored(s)} из 30</b>
 <div class="nextHome"><b>${next?'Следующая цель · '+next.name:'Все четыре вида дома!'}</b><br>${next?next.rule:'Сохрани их дома и проверь оставшиеся задачи в плане.'}</div>
 <p>Реши загадку животного. Для открытия арки нужны все четыре подсказки. За запись получишь 12 веток и росу. Это по желанию.</p>
 <div class="actions"><button id="watchNew">Искать следы · загадка</button><button id="welcomeMap">На остров</button><button id="welcomeBook" class="primary">Открыть дневник</button></div></section>`);
 for(const a of arrivals)$('welcome_'+a.id).src=images[a.id+'_0'].src;
 bind('watchNew',()=>observe(species.indexOf(lead)));bind('welcomeBook',()=>{journalPage=species.indexOf(lead);showJournal()});
 bind('welcomeMap',()=>{close();marked=arrivals.map(a=>homes[a.id]);$('journal').focus()});
 $('welcomeBook').focus();
}
function updateJournal(habitats){
 const arrivals=[];
 for(const {id,name} of species){
  if(habitats[id]<0||book[id]?.seen)continue;
  book[id]={seen:true,recorded:false,note:'',photo:'',events:[],rounds:0};remember(book[id],0);
  arrivals.push(species.find(a=>a.id===id));
 }
 const pending=species.some(({id})=>book[id]?.clue&&!hasNote(id));
 $('journal').classList.toggle('discovery',pending);
 $('journalLabel').textContent=pending?'Дневник Хранительницы · новое':'Дневник Хранительницы';
 if(arrivals.length&&started&&$('modal').hidden)welcomeAnimals(arrivals,habitats);
 $('pond').hidden=!s.source||pondRestored||dew()<1;
}
function currentGoal(h){
 if(!s.cleared.length)return ['Собери ветки','Выбери «Расчистить» и нажми на землю под сухим деревом. Получишь 4 веточки.'];
 if(!s.source)return ['Верни воду','Выбери «Источник» и нажми на золотой ромб. Вода пока останется в чаше.'];
 if(!s.stream)return ['Открой русло','С инструментом «Русло» нажми на отмеченный затор. Вода дойдёт до обрыва.'];
 if(h.frog<0&&banks().some(i=>s.map[i]===1))return ['Мох прорастает','Полей мох для ускорения. Пока он растёт, расчисти сухостой.'];
 if(h.frog<0)return ['Посели лягушку','Посади мох вплотную к роднику или своему пруду. По диагонали не считается.'];
 if(s.cleared.length<4)return ['Освободи землю','Расчисти остальные сухие деревья. Это даст место и ветки для сада.'];
 if(!s.crossed)return ['Сохрани берег','Защити мох щитом. «Ростки» заменяют все незащищённые посадки. Сравни варианты.'];
 if(!s.windUsed)return ['Испытай ветер','Выбери участок. Проверь, какие дома сохранятся, прежде чем принять ветер.'];
 for(const a of species)if(h[a.id]<0)return M.habitats(s.map,s.source,s.pools)[a.id]>=0?['Сад растёт · '+a.name,'Соседи подобраны. Полей молодые растения или дождись их роста.']:['Верни вид · '+a.name,a.rule];
 if(!M.diverse(s)){
  const counts=[1,2,3,4].map(v=>s.map.filter(x=>x===v).length);
  const max=counts.findIndex(n=>n>12),min=counts.findIndex(n=>n<2);
  return ['Разнообразие сада',max>=0?'Слишком много · '+M.NAMES[max+1]+'. Оставь до 12 участков этого вида.':'Нужно хотя бы два участка каждого вида. Добавь · '+M.NAMES[min+1]+'.'];
 }
 if(M.restored(s)<30)return ['Заверши сад','Заполни все участки. Оставь от 2 до 12 посадок каждого вида.'];
 if(M.mature(s).filter(Boolean).length+s.pools.length<30)return ['Сад растёт','Полей молодые растения и дождись их созревания.']; 
 const missing=species.find(a=>!book[a.id]?.clue);
 if(missing)return ['Подсказки · '+tracks()+'/4','Открой план и выбери «'+missing.name+'». Реши загадку, чтобы открыть арку.'];
 return ['Заповедник открыт','Остров остаётся твоим. Меняй сад, наблюдай за животными и делай снимки.'];
}
function plan(){
 const h=M.residents(s),n=M.mature(s).filter(Boolean).length;
 const item=(ok,label)=>`<div class="taskLine">${ok?'✓':'○'} ${label}</div>`;
 modal(`<section class="atlas"><small>ДНЕВНИК ХРАНИТЕЛЬНИЦЫ · I</small><h2>Путь к арке</h2>
 <div class="pages"><article><h3>Остров</h3>
 ${item(s.cleared.length===4,'Сухостой · '+s.cleared.length+'/4')}
 ${item(s.source,'Родник')}${item(s.stream,'Ручей')}
 ${item(s.crossed,'Соединить ростки')}${item(s.windUsed,'Применить ветер')}
 ${item(M.restored(s)===30,'Занято · '+M.restored(s)+'/30')}
 ${item(n+s.pools.length===30,'Созрело · '+n+'/'+(30-s.pools.length))}
 <h3>От 2 до 12 посадок</h3>${[1,2,3,4].map(v=>{const k=s.map.filter(x=>x===v).length;return item(k>=2&&k<=12,M.NAMES[v]+' · '+k)}).join('')}</article>
 <article><h3>Подсказки · ${tracks()}/4</h3>
 ${item(tracks()===4,'Решить загадки всех животных')}
 <p>Выбери животное, чтобы найти подсказку. Записи в дневнике по желанию.</p>
 <h3>Животные · дома ${Object.values(h).filter(v=>v>=0).length}/4</h3>
 ${species.map((a,i)=>`<button id="species${i}">${h[a.id]>=0?'✓':'○'} ${a.name} · ${book[a.id]?.clue?'✓ найдено':h[a.id]>=0?'Решить загадку':'Верни в сад'}<small>${a.rule}</small></button>`).join('')}
 <p>${s.source?'✓ Вода для оленя есть':'Оленю нужен родник'} · ${M.mature(s).filter(v=>v===3).length} взрослых деревьев</p>
 <button id="cloak">Плащ · ${['Лист','Лагуна','Закат'][cloak]} · сменить</button></article></div>
 <div class="actions"><button id="cancel">На остров</button><button id="guideAgain">Инструкция</button></div></section>`);
 bind('cancel',close);bind('guideAgain',()=>{close();coach(0)});
 species.forEach((a,i)=>bind('species'+i,()=>observe(i)));
 bind('cloak',()=>{wardrobe()})
}
function isAllowed(i){
 if(tool==='clear')return i===35?!s.stump&&!wonNow():M.CELLS.includes(i)&&!s.locks.includes(i)&&(M.blocked(s,i)||!!s.map[i]);
 if(tool==='pool')return s.source&&s.pools.length<3&&M.CELLS.includes(i)&&!M.blocked(s,i)&&!s.map[i]&&M.budget(s)-M.cost(s.map)>=3;
 if(tool==='water')return !s.source?i===14&&M.cost(s.map)<=M.budget(s)-3:s.stream?!!s.map[i]&&s.age[i]<M.DAYS[s.map[i]]:i===22;
 if(M.blocked(s,i))return false;
 const v=tools.find(a=>a[0]===tool)?.[3];
 if(v)return M.CELLS.includes(i)&&!s.map[i]&&M.cost(s.map)+M.COST[v]<=M.budget(s);
 if(tool==='shield')return !!s.map[i];
 return tool==='wind'&&M.CELLS.includes(i)&&s.magic>0;
}
function action(i){
 if(!started||busy||!$('modal').hidden||photoTarget)return;
 marked=[];focus11=-1;
 if(i===0&&(s.letter||wonNow()))return s.letter?letter11():victory();
 if(i===0||i===8||i===35&&tool!=='clear'){toast(i===0?'Северная арка · здесь начинается тропа Хранительницы.':i===8?'Скала · здесь нельзя сажать.':'Площадка портала · откроется после восстановления.');return}
 if(tool==='hand'&&M.flooding(s)&&M.floodRisk(s.map,s).includes(i)){
  moveTo(i,()=>{s.drained??={};s.drained[i]=s.clock+24;say8('Канавка готова. Вода уходит!')});return
 }
 if(tool==='hand'){const h=M.residents(s),n=species.findIndex(a=>h[a.id]===i);if(n>=0)observe(n);else if(M.CELLS.includes(i))moveTo(i,()=>{
  say8(M.wild(s,i)?'Сухостой. Расчистим место?':s.pools.includes(i)?'Пруд питает четыре соседних участка.':M.sheltered(s.map,s,i)?'Здесь ростки переживут засуху.':s.wet[i]?'Земля ещё влажная.':'Здесь сухо. Рядом нужны мох и дерево или пруд.')
 });return}
 if(tool==='cross')return crossDialog();
 if((i===22||i===27)&&tool!=='water'){toast(s.stream?'Здесь течёт ручей. Посади на берегу — рост быстрее на 25%.':'Это русло. Разбуди родник и убери затор.');return}
 if(i===35&&tool==='clear'&&isAllowed(i)){M.commit(s);s.stump=true;refresh();toast('Место арки свободно. Здесь нельзя сажать.');return}
 if(tool==='water'&&s.stream&&isAllowed(i)){moveTo(i,()=>{s.wet[i]=16;save();say8('Готово! Полив ускорит рост на 16 секунд.')});return}
 if(!isAllowed(i)){
  toast(s.locks.includes(i)?'Сначала сними защиту.':tool==='water'?(s.stream?'Вода уже есть. Полей молодое растение. Оленю нужны три взрослых дерева рядом.':s.source?'Открой отмеченный затор.':'Нажми на родник.'):tool==='pool'&&!s.source?'Сначала разбуди источник.':tool==='pool'&&s.pools.length>=3?'На острове уже три пруда.':M.wild(s,i)?'Сначала расчисти сухое дерево.':s.map[i]||s.pools.includes(i)?'Участок занят. Расчисти его.':tool==='clear'?'Здесь нечего убирать.':tool==='shield'?'Щит ставится на растение.':'Проверь запас веток и выбери свободную землю.');return
 }
 if(tool==='wind')return windDialog(i);
 if(tool==='shield'){M.commit(s);s.locks=s.locks.includes(i)?s.locks.filter(j=>j!==i):[...s.locks,i];toast(s.locks.includes(i)?'Растение защищено.':'Защита снята.');refresh();return}
 const mode=tool, before=M.residents(s),available=M.budget(s)-M.cost(s.map);
 moveTo(i,()=>{
  const v=tools.find(a=>a[0]===mode)?.[3];
  if(mode==='water'&&s.source){M.commit(s);s.stream=true;tool='moss';toast('Ручей течёт! Теперь создай влажный берег.')}
  else if(mode==='water'){if(!M.awaken(s))return;toast('Вода в чаше. Открой затор в русле.')}
  else if(mode==='pool'||mode==='clear'){
   if(!M.landscape(s,i,mode))return;
   toast(mode==='pool'?'Посади мох рядом с прудом.':'Участок свободен · +'+(M.budget(s)-M.cost(s.map)-available)+' веточек');
  }else if(!M.place(s,i,v))return;
  const after=M.residents(s);
  const lost=species.filter(a=>before[a.id]>=0&&after[a.id]<0);
  if(lost.length)toast('Дом потерян · '+lost.map(a=>a.name).join(', ')+'. Вернуть ход — Z.');
  else if(v===1&&!banks().includes(i))toast('Здесь сухо. Нужен соседний пруд или родник. Z — отменить.');
  if(tour>=0)coach(tour+1);
  effects.push({i,t:performance.now(),kind:'growth'});ping();
 })
}
const introStory=[
 'Когда вода ушла, остров затих.',
 'Хранительница исчезла. От неё остался дневник.',
 'Верни воду — и у зверей снова появится дом.',
 'Твой первый шаг — разбудить источник.'
];
function showHelp(){
 modal(`<h2>Как играть</h2><div class="guide-steps">
 <div><img id="helpWater" alt=""><b>Подготовь землю</b><small>Собери ветки с сухих деревьев. Наполни родник, затем открой затор.</small></div>
 <div><span class="guide-tile" aria-hidden="true"></span><b>Выбирай соседей</b><small>Мох у воды вернёт лягушку. Два цветка рядом привлекут бабочку.</small></div>
 <div><img id="helpFrog" alt=""><b>Посмотри, кто вернулся</b><small>Зафиксируй вид в дневнике. Награда — 12 веток и роса. Открой «План», чтобы увидеть условия всех четырёх видов.</small></div>
 </div><p>Камера: Shift + перетаскивание. Масштаб: щипок или ±. Отмена: <kbd>Z</kbd>.</p><div class="actions"><button id="cancel" class="primary">Понятно</button></div>`);
 $('helpWater').src=images.icon_drop.src;
 $('helpFrog').src=images.frog_0.src;
 bind('cancel',close);
}
function showIntro(){
 $('menu').hidden=true;
 close();
 $('cinematic').hidden=false;
 $('skipIntro').focus();
 introStarted=performance.now();
 introLine=-1;
 narrateIntro=false;
 $('introVoice').hidden=true;
 $('introText').hidden=false;
 $('introVoice').textContent='Озвучить легенду';
 $('introVoice').setAttribute('aria-pressed','false');
 const step=()=>{
  const video=$('introVideo');
  const elapsed=(performance.now()-introStarted)/1000;
  const seconds=video.hidden?elapsed:video.currentTime;
  if(elapsed>30){start();return;}
  if(video.hidden&&elapsed>=12){start();return;}
  const index=Math.min(3,Math.floor(seconds/3));
  if(introLine===index)return;
  introLine=index;
  $('introText').textContent=introStory[index];
  $('introFallback').dataset.scene=String(index);
  if(narrateIntro)sayLegend();
 };
 const video=$('introVideo');
 $('introFallback').hidden=false;
 video.hidden=true;
 if(video.getAttribute('src')){
  video.muted=!sound;
  video.onerror=()=>{if(!$('cinematic').hidden)start()};
  video.currentTime=0;
  video.play().then(()=>{
   if($('cinematic').hidden){video.pause();return;}
   video.hidden=false;
   $('introText').hidden=true;
   $('introFallback').hidden=true;
  }).catch(()=>{if(!$('cinematic').hidden){video.muted=true;video.play().then(()=>{video.hidden=false;$('introText').hidden=true;$('introFallback').hidden=true}).catch(()=>start())}});
 }
 video.onended=()=>{if(!$('cinematic').hidden)start();};
 introTimer=setInterval(step,100);
 step();
}
function sayLegend(){
 if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance!=='function')return;
 window.speechSynthesis.cancel();
 const line=new SpeechSynthesisUtterance(introStory[introLine]);
 line.lang='ru-RU';
 line.rate=1.07;
 window.speechSynthesis.speak(line);
}
function setupCinematic(){
 $('skipIntro').onclick=()=>start();
 $('introVoice').onclick=()=>{
  narrateIntro=!narrateIntro;
  $('introVoice').setAttribute('aria-pressed',String(narrateIntro));
  $('introVoice').textContent=narrateIntro?'Выключить озвучку':'Озвучить легенду';
  if(narrateIntro)sayLegend();
  else window.speechSynthesis.cancel();
 };
}
function showJournal(){
 if(busy||photoTarget)return;
 const animal=species[journalPage], entry=book[animal.id];
 const seen=Boolean(entry?.seen), recorded=hasNote(animal.id);
 
 modal(`<section class="book"><header class="book-title"><small>СТРАНИЦА ${journalPage+2} ИЗ 5 · РОСА ${dew()}</small>
 <h2>Дневник Хранительницы</h2></header><div class="book-spread"><article class="book-page book-left">
 <div class="book-animal"><img id="animalPortrait" alt=""><div><h3>${animal.name}</h3><span>${seen?M.residents(s)[animal.id]>=0?'Живёт здесь':'Дом утрачен':'Ищет дом'}</span></div></div>
 <blockquote>${habits12[journalPage]}</blockquote>${M.residents(s)[animal.id]>=0?'<button id="observe">К загадкам · '+tracks()+'/4</button>':''}</article><article class="book-page book-right"><h3>История встреч</h3>${timeline(entry,journalPage)}<p>${animal.rule}</p>
 ${seen?`<p><b>Наблюдение</b> · ${animal.log}</p>`:''}
 ${recorded?'<label for="fieldNote">О животном · сохраняется автоматически</label><textarea id="fieldNote" rows="2" maxlength="320" placeholder="Какая повадка запомнилась?"></textarea>':''}
 <img id="fieldPhoto" class="field-photo" hidden alt="Твой снимок острова">
 </article></div><div class="actions book-actions">
 <button id="bookPlan">План</button><button id="pageBack" aria-label="Предыдущая страница" >←</button>
 <button id="pageNext" aria-label="Следующая страница" ${journalPage===species.length-1?'disabled':''}>→</button>
 <button id="locate">Показать на острове</button>
 ${seen&&entry.clue&&!recorded?'<button id="record" class="primary">Записать · +12 веточек и роса</button>':''}
 ${recorded?'<button id="photo">Добавить фото</button>':''}
 <button id="cancel">Закрыть</button></div></section>`);
 $('animalPortrait').src=images[`${animal.id}_0`].src;
 if(entry?.photo){$('fieldPhoto').src=entry.photo;$('fieldPhoto').hidden=false;}
 if(M.residents(s)[animal.id]>=0)bind('observe',()=>observe(journalPage));bind('bookPlan',plan);bind('pageBack',()=>{if(!journalPage)return index12();journalPage--;showJournal()});
 bind('pageNext',()=>{journalPage++;showJournal()});
 bind('cancel',close);
 bind('locate',()=>{
  const home=M.residents(s)[animal.id];
  if(home<0&&animal.id==='deer'){
   const trees=M.CELLS.filter(i=>s.map[i]===3);
   const sets=M.CELLS.flatMap(i=>{const ns=M.neighbors(i).filter(j=>M.CELLS.includes(j)&&!M.blocked(s,j));return M.blocked(s,i)?[]:ns.flatMap((j,k)=>ns.slice(k+1).map(l=>[i,j,l]))});
   const score=group=>group.reduce((n,i)=>n+(trees.includes(i)?5:s.map[i]?-1:0),0);
   marked=sets.sort((a,b)=>score(b)-score(a))[0]||[];
   close();toast(!s.source?'Разбуди родник.':marked.every(i=>trees.includes(i))?'Три дерева на месте. Дождись роста.':'Выделена подходящая роща. Вырасти здесь три дерева.');return;
  }
  marked=home>=0?[home]:animal.id==='frog'?[M.SOURCE,...banks()]:M.CELLS.filter(i=>s.map[i]!==0);
  close();
  toast(home>=0?'На карте выделен дом.':animal.id==='frog'?'Мох нужен рядом с отмеченным источником.':'Выделены существующие посадки. Проверь их соседей.');
 });
 if(seen&&entry.clue&&!recorded)bind('record',()=>{
  entry.recorded=true;remember(entry,2);
  refresh();
  showJournal();
  toast('Наблюдение записано. +12 веточек и капля росы.');
 });
 if(recorded){
  $('fieldNote').value=entry.note;
  $('fieldNote').oninput=e=>{entry.note=e.target.value;save()};
  bind('photo',()=>{
   photoTarget=animal.id;
   $('capture').hidden=false;
   $('cancelCapture').hidden=false;
   close();
   toast('Выбери ракурс и нажми «Снять остров».');
  });
 }
}
function captureIsland(){
 if(!photoTarget)return;
 const photo=document.createElement('canvas');
 photo.width=480;
 photo.height=325;
 const bg=islandImages['world/sky'];if(ready(bg))photo.getContext('2d').drawImage(bg,0,0,480,325);
 photo.getContext('2d').drawImage(canvas,0,0,480,325);
 book[photoTarget].photo=photo.toDataURL('image/jpeg',.78);
 leaveCamera();
 save();
 showJournal();
}
function improvePond(){
 if(!s.source||pondRestored||dew()<1||busy||photoTarget)return;
 pondRestored=true;
 effects.push({i:M.SOURCE,t:performance.now(),kind:'growth'});
 refresh();
 toast('Заводь восстановлена. Рост ускорен на 15%.');
}

function isSavedMap(map){
 return Array.isArray(map)&&map.length===M.TERRAIN.length&&map.every((v,i)=>
  Number.isInteger(v)&&v>=0&&v<M.COST.length&&(v===0||M.CELLS.includes(i)));
}
function isSavedSession(prev){
 if(!['age','wet','fruit','crop'].every(k=>Array.isArray(prev?.[k])&&prev[k].length===36&&prev[k].every(x=>Number.isFinite(x)&&x>=0))||!Number.isFinite(prev.clock)||!Number.isFinite(prev.harvest))return false;

 if(!prev?.reserve||!Array.isArray(prev.cleared)||!Array.isArray(prev.pools)||typeof prev.stream!=='boolean'||prev.stream&&!prev.source||prev.pools.length>3||!prev.cleared.every(i=>M.SNAGS.includes(i))||!prev.pools.every(i=>M.CELLS.includes(i)&&!M.wild(prev,i))||new Set(prev.cleared).size!==prev.cleared.length||new Set(prev.pools).size!==prev.pools.length||prev.records!==species.filter(a=>prev.keeper?.book?.[a.id]?.recorded===true).length)return false;

 if(!prev||typeof prev!=='object'||Array.isArray(prev))return false;
 const flags=['source','crossed','windUsed','lessonCross','lessonWind'];
 const counters=['magic','nfe','errors','turn'];
 if(!Number.isSafeInteger(prev.seed)||flags.some(key=>typeof prev[key]!=='boolean')||
    counters.some(key=>!Number.isSafeInteger(prev[key])||prev[key]<0)||
    prev.magic>5||prev.nfe>M.LIMIT)return false;
 if(!Array.isArray(prev.map)||!M.valid(prev.map,prev))return false;
 if(!Array.isArray(prev.locks)||new Set(prev.locks).size!==prev.locks.length||
    !prev.locks.every(i=>M.CELLS.includes(i)&&prev.map[i]>0))return false;
 // OPT repairs stored sprout maps against the current source budget and locks when used.
 return Array.isArray(prev.population)&&prev.population.length>=1&&
  prev.population.length<=4&&prev.population.every(isSavedMap);
}
function saved(){
 try{
  const prev=JSON.parse(localStorage.getItem(SAVE_KEY));
  return isSavedSession(prev)?prev:null;
 }catch{return null}
}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({...s,history:[],keeper:{book,pondRestored,cloak}}));return true}catch{return false}}
function wonNow(){return M.won(s,book)}
function refresh(){
 M.syncGarden(s);s.irrigated=pondRestored&&s.source;
 if(document.body){
 updateGift();

 fieldStatus();$('hand').classList.toggle('free',tool==='hand');$('hand').setAttribute('aria-pressed',String(tool==='hand'));
 const w=document.querySelector('[data-tool="water"]'),label=s.stream?'Полив':s.source?'Русло':'Источник';
 w.querySelector('span').textContent=label;
 w.querySelector('small').innerHTML=s.source?'Бесплатно':'3 ветки';
 w.setAttribute('aria-label',label+(s.source?' бесплатно':' за 3 ветки'));
 
 }

 s.records=species.filter(a=>hasNote(a.id)).length;
 const homes=M.residents(s);
 if(document.body){
 const panel=$('wildlife');panel.hidden=!started;
 panel.innerHTML='<b>Секреты · '+tracks()+'/4</b>'+species.map((a,i)=>'<button id="wild'+i+'" aria-label="'+a.name+'"><img alt="" src="'+images[a.id+'_0'].src+'" style="opacity:'+(homes[a.id]>=0?1:.45)+'">'+(book[a.id]?.clue?'✓ ':homes[a.id]>=0?'★ ':'')+a.name+(s.huts[a.id]?'<span class="hutBadge" title="Укрытие уровня '+s.huts[a.id]+'">⌂'+s.huts[a.id]+'</span>':'')+'</button>').join('')+'<small id="gardenStatus"></small>';
 species.forEach((a,i)=>bind('wild'+i,()=>{if(!busy&&!photoTarget)observe(i)}))
 }
 $('plan').textContent='План · '+M.restored(s)+'/30 · Виды '+Object.values(homes).filter(i=>i>=0).length+'/4';
 for(const id of ['clear','pool'])$(id).classList.toggle('active',tool===id);
 const h=M.residents(s);$('energy').textContent=M.budget(s)-M.cost(s.map);$('magic').textContent=s.magic;$('undo').disabled=!s.history.length||busy;const [goal,detail]=currentGoal(h);$('goals').innerHTML=`<b>${goal}</b><p>${detail}</p>`;updateJournal(h);document.querySelectorAll('.tool').forEach(b=>{
 b.classList.toggle('selected',b.dataset.tool===tool);
 b.classList.toggle('first-tool',!s.source&&b.dataset.tool==='water'||s.source&&h.frog<0&&!s.crossed&&b.dataset.tool==='moss');
 });$('hint').textContent=({hand:'Поймай светлячка или выбери животное.',clear:'Убери сухостой или верни стоимость посадки.',pool:'Выбери пустой участок для пруда.',moss:'Мох оживляет землю. Посади его рядом с источником.',mushroom:'Грибница помогает деревьям. Посади её рядом с деревом.',tree:'Дерево даёт животным укрытие.',flower:'Цветы привлекают бабочек и помогают кролику.',water:'Родник → русло → полив молодых растений.',cross:'Соедини особенности двух ростков.',wind:'Выбери участок острова, на который направить ветер.',shield:'Отметь растения, которые магия не должна менять.'})[tool];save();if(wonNow()&&!completed&&!busy){completed=true;victoryTimer=setTimeout(()=>{if(wonNow()&&started&&$('modal').hidden)victory();else completed=false},450)}}
function choose(t){if(busy||photoTarget)return;if((t==='wind'||t==='cross')&&(!s.stream||s.cleared.length<4)){toast('Для магии открой ручей и убери четыре сухих дерева.');return}if(t==='wind'&&!s.crossed){toast('Сначала соедини два ростка.');return}if(t==='cross'&&!s.windUsed&&s.nfe+1+s.population.length+1+7>M.LIMIT){toast('Оставим последние попытки для ветра.');return}if(t==='cross'&&!s.windUsed&&s.magic===1){toast('Последняя звезда нужна для ветра.');return}marked=[];tool=t;refresh();if(t==='cross')crossDialog();if(t==='pool')toast(s.source?'Пруд на свободной земле · 3 ветки. Он увлажняет соседние участки.':'Сначала разбуди единственный родник.');if(t==='water')toast(s.stream?'Полей молодое растение. Родник уже поит оленя.':s.source?'Нажми на подсвеченный затор.':'Нажми на родник · 3 ветки');if(t==='wind')toast('Выбери центр области на карте.');if(t==='shield')toast('Нажми на растение, чтобы защитить или снять защиту.')}
function moveTo(i,fn){busy=true;const p=pos(i),from={x:spirit.x,y:spirit.y};const dx=p.x-from.x,dy=p.y-from.y;spirit.dir=dy>=0?(dx>=0?'se':'sw'):(dx>=0?'ne':'nw');anim={from,to:p,start:performance.now(),duration:Math.min(650,180+Math.hypot(dx,dy)*.7),next:()=>{busy=false;spirit.i=i;fn();refresh()}}}
function canvasLayout(){
 const rect=canvas.getBoundingClientRect();
 const k=Math.min(rect.width/W,rect.height/H);
 return {k,left:rect.left+(rect.width-W*k)/2,top:rect.top+(rect.height-H*k)/2};
}
function coords(e){
 const {k,left,top}=canvasLayout();
 if(!k)return null;
 const x=(e.clientX-left)/k,y=(e.clientY-top)/k;
 if(x<0||x>W||y<0||y>H)return null;
 const view=drawnView;
 return {x:center.x+(x-view.x)/view.scale,y:center.y+(y-view.y)/view.scale};
}
function hit(e){
 const p=coords(e);
 if(!p)return -1;
 if(onRiver(p)&&Math.hypot(p.x-480,p.y-260.4)>20)return p.x<455&&p.y>318?27:22;
 if(tool==='clear')for(const i of [35,...M.SNAGS]){
 const a=pos(i);if((i===35?!s.stump&&!wonNow():M.wild(s,i))&&Math.abs(p.x-a.x)<14&&p.y<a.y+6&&p.y>a.y-53)return i;
 }
 const epsilon=1e-5;
 let best=-1,dist=Infinity;
 for(let i=0;i<M.TERRAIN.length;i++){
  const a=pos(i),d=Math.abs(p.x-a.x)/DX+Math.abs(p.y-a.y)/DY;
  if(d<=1+epsilon&&d<dist-epsilon){best=i;dist=d}
 }
 return best;
}
function changeZoom(next){
 zoom=Math.max(.7,Math.min(1.7,next));
 hover=-1;
}
function resetCamera(){
 zoom=1;
 pan={x:0,y:0};
 hover=-1;
}
const capture=document.createElement('button');
capture.id='capture';capture.hidden=true;capture.textContent='Снять остров';
const cancelCapture=document.createElement('button');
cancelCapture.id='cancelCapture';cancelCapture.hidden=true;cancelCapture.textContent='Отмена';
$('photoDock').append(capture,cancelCapture);
function leaveCamera(){
 photoTarget=null;
 capture.hidden=true;
 cancelCapture.hidden=true;
}
cancelCapture.onclick=()=>{leaveCamera();showJournal();};
canvas.addEventListener('pointermove',e=>{
 if(drag){
  if(drag.id!==e.pointerId)return;
  pan.x=Math.max(-300,Math.min(300,drag.px+(e.clientX-drag.x)/drag.k));
  pan.y=Math.max(-200,Math.min(200,drag.py+(e.clientY-drag.y)/drag.k));
 }else if(e.isPrimary!==false)hover=hit(e);
});
canvas.addEventListener('pointerleave',()=>hover=-1);
canvas.addEventListener('pointerdown',e=>{
 if(!started||!$('modal').hidden||drag||e.isPrimary===false)return;
 if(e.shiftKey||e.button===1||e.button===2){
  if(!coords(e))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:pan.x,py:pan.y,k:canvasLayout().k};
  hover=-1;
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
  return;
 }
 if(e.button!==0)return;
 const point=coords(e);
 if(firefly&&point&&!onRiver(point)&&!photoTarget&&!busy&&Math.hypot(point.x-firefly.x,point.y-firefly.y)<(tool==='hand'?24:13)){
 const i=firefly.i,old=s.lights,age=s.age[i];firefly=null;
 if(M.catchLight(s,i)){ping();refresh();toast('Свет +'+(s.lights-old)+(s.age[i]>age?' · рост ускорен':''))}return}
 hover=hit(e);
 if(hover>=0)action(hover);
});
function endPointer(e){
 if(drag?.id===e.pointerId)drag=null;
 if(e.type==='pointercancel'||e.pointerType==='touch')hover=-1;
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,endPointer);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 if(!started||!$('modal').hidden||!coords(e))return;
 e.preventDefault();
 if(e.ctrlKey||e.metaKey||e.deltaMode!==0&&!e.shiftKey)return changeZoom(zoom-e.deltaY*(e.deltaMode?.04:.007));
 const k=canvasLayout().k;
 pan.x=Math.max(-300,Math.min(300,pan.x-(e.deltaX||(e.shiftKey?e.deltaY:0))/k));
 if(!e.shiftKey)pan.y=Math.max(-200,Math.min(200,pan.y-e.deltaY/k));
 hover=-1;
},{passive:false});
window.addEventListener('resize',()=>{hover=-1;drag=null});
function modal(html){$('dialog').innerHTML=html;$('modal').hidden=false;hover=-1}function close(){ $('modal').hidden=true;if(started&&!completed&&wonNow())refresh() }
const cancel=()=>'<button id="cancel">Назад</button>';const bind=(id,fn)=>$(id).onclick=fn;
function mini(x){return `<div class="mini">${x.map((v,i)=>`<i style="background:${M.TERRAIN[i]==='w'?'#6ca8b8':M.CELLS.includes(i)?['#b59a74','#9fb96c','#b96c4c','#386d48','#e6a3ac'][v]:'#77796b'}"></i>`).join('')}</div>`}
function crossDialog(){if(!s.magic||s.population.length<2){toast('Недостаточно зарядов или ростков.');return}let selected=[],cut=3,child=null,mutation={};const show=()=>{modal(`<h2>Скрещивание ростков</h2><div class="steps9"><b>1 · Верх и низ</b><b>2 · Граница</b><b>3 · Новый росток</b></div>${legend8()}<div class="parents">${s.population.map((x,i)=>`<button class="parent ${selected.includes(i)?'selected':''}" data-parent="${i}">${genes8(x,cut,selected.indexOf(i))}<b>${selected.includes(i)?(selected[0]===i?'Верх · ':'Низ · '):''}Росток ${i+1}</b></button>`).join('')}</div><p><label>Граница рядов <select id="cut"><option value="2" ${cut===2?'selected':''}>2 + 4 ряда</option><option value="3" ${cut===3?'selected':''}>3 + 3 ряда</option><option value="4" ${cut===4?'selected':''}>4 + 2 ряда</option></select></label></p>${child?`<div class="result9"><div>${genes8(child,cut,2,mutation.i)}</div><div>${mutation8(mutation,child)}${impact8(child)}</div></div>`:'<small>Тусклые клетки остаются у родителя. Белая рамка защищает посадку.</small>'}<div class="actions">${cancel()}<button id="preview" ${selected.length!==2?'disabled':''}>Соединить</button><button id="apply" class="primary" ${!child?'disabled':''}>Посадить росток · ✦ 1</button></div>`);document.querySelectorAll('[data-parent]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.parent);selected=selected.includes(i)?selected.filter(j=>j!==i):[...selected.slice(-1),i];child=null;show()});$('cut').onchange=e=>{cut=Number(e.target.value);child=null;show()};bind('cancel',()=>{close();refresh()});bind('preview',()=>{if(child)return;if(!s.windUsed&&s.nfe+1+s.population.length+1+7>M.LIMIT){toast("Сохрани этот росток для посадки или вернись к ветру.");return}mutation={};child=M.cross(s,...selected,cut,mutation);save();if(!child)toast('Магия не нашла допустимый росток.');show()});bind('apply',()=>{const lost=loss8(child);if(!M.applyCross(s,child)){toast('Не хватает попыток для посадки.');return}if(lost)say8(lost);close();effects.push({i:14,t:performance.now(),kind:'spark'});ping();s.lessonCross=true;tool='wind';toast('Рост ×2 на 15 секунд. Теперь попробуй ветер.');refresh()});};show()}
function windDialog(i){
 if(!s.magic){toast('Не осталось зарядов магии.');return}
 modal(`<h2>Какой ветер позвать?</h2><div class="windCards9">
 <button id="soft"><strong>〰 Мягкий</strong><span>Для осторожной перестройки</span><small>Редко принимает временный спад</small></button>
 <button id="strong"><strong>≋ Сильный</strong><span>Чтобы выйти из тупика</span><small>Чаще пробует временный спад</small></button></div>
 <div class="steps9"><b>Предпросмотр</b><b>Щит сохраняет посадки</b><b>✦ 1 при применении</b></div><div class="actions">${cancel()}</div>`);
 bind('cancel',close);
 const run=strong=>{
  const nfeBefore=s.nfe;
  const result=M.anneal(s,{strong,center:i});
  close();
  // Search spends evaluations before application, even on an unsuccessful search.
  save();
  if(!result){
   // OPT-01 needs two search evaluations and a reserve for the collection.
   const limitReached=nfeBefore+2+s.population.length+1>M.LIMIT;
   toast(limitReached
    ?'Запас попыток «Ветра» на этом острове исчерпан.'
    :'Ветер не нашёл допустимой перестройки. Попробуй другую область, измени защиту или освободи энергию.');
   return;
  }
  const changes=result.best.filter((v,j)=>v!==s.map[j]).length;
  modal(`<h2>Что изменит ветер</h2>${legend8()}<div id="replay8"></div>${impact8(result.best)}<div class="actions">${cancel()}<button id="applyWind" class="primary" ${changes?'':'disabled'}>${changes?'Принять · ✦ 1':'Поле без изменений'}</button></div>`);
  if(document.body)replay8(result);
  bind('cancel',close);
  bind('applyWind',()=>{
   const lost=loss8(result.best);if(!M.applyWind(s,result)){toast('Вариант больше недоступен. Попробуй снова.');close();return;}
   close();
   effects.push({i,t:performance.now(),kind:'wind'});
   ping('wind');if(document.body)gust11(strong,result);
   if(lost)say8(lost);s.lessonWind=true;toast('Ветер ускорил рост вдвое на 15 секунд');
   refresh();
  });
 };
 bind('soft',()=>run(false));
 bind('strong',()=>run(true));
}
function victory(){
 modal(`<section class="post11"><h2>Остров ожил!</h2><p>У северной арки тебя ждёт письмо.</p>
 <button class="seal11" id="open11"><span>✉</span>Снять печать Хранительницы</button>
 <div class="actions"><button id="stay">Остаться на острове</button></div></section>`);
 bind('stay',close);bind('open11',()=>{s.letter=true;save();letter11()})
}
function letter11(){
 modal(`<section class="post11 paper11"><small>ИЗ-ЗА СЕВЕРНОЙ АРКИ</small><h2>Дорогой дух!</h2>
 <p>Сегодня сквозь шум водопада я услышала лягушек. Значит, тебе удалось вернуть воду. Я так скучала по этому звуку.</p>
 <p>В ту ночь я увидела за облаками крошечный огонёк. Он мигнул трижды и погас. Я узнала этот сигнал и поспешила на помощь. Прости, что ушла, не попрощавшись.</p>
 <p>Ты разгадал все четыре загадки! Лягушка показала, где в тихой воде лежит ключ. На ленте из кроличьей норы вышиты две арки. Бабочка указала путь на карте, а олень привёл тебя к обрывку с твоим именем. Теперь ты знаешь, кому я оставила эти знаки.</p>
 <p><b>Ищи меня за водопадом Шепчущего леса, у второго каменного свода.</b> Там я оставлю фонарь.</p>
 <i>Твоя Хранительница</i>
 <section class="enclosed13"><small>К ПИСЬМУ ПРИЛОЖЕНЫ ЧЕТЫРЕ ПОДСКАЗКИ</small>
 <div class="attachments13">${finds13(true)}</div><div id="riddle13" aria-live="polite">Нажми на находку, чтобы вспомнить загадку.</div></section><div class="actions"><button id="stay">Вернуться в сад</button></div></section>`);
 if(document.body)document.querySelectorAll('.attachments13 button').forEach(button=>{
  button.onclick=()=>{
   const i=Number(button.dataset.animal),q=clues[i];
   $('riddle13').innerHTML='<b>'+species[i].name+'</b> · '+q[0]+'<br><b>Ответ</b> · '+q[1][q[2]]+'. '+q[3]
  }
 });
 bind('stay',close)
}
let tour=-1;
const lessons=[
 ['#goals','Найди Хранительницу','После бури она исчезла. Верни четырёх животных, реши их загадки и оживи 30 участков, чтобы прочесть послание у арки. Здесь всегда видна ближайшая цель.'],
 ['#journal','Четыре следа','В дневнике остались её подсказки. За первую запись каждого вида получишь 12 веток и росу. Фото по желанию. Роса улучшает заводь и ускоряет рост на 15%.'],
 ['#plan','План острова','Здесь отмечены выполненные задачи. Оставь от 2 до 12 посадок каждого вида. Учитываются взрослые растения. Пруды тоже занимают место.'],
 ['#clear','Освободи землю','Четыре сухих дерева дают по 4 ветки. Пятое у арки можно убрать бесплатно. Расчистка посадки вернёт её цену. Z отменяет ход.'],
 ['.resources','Запасы','Ветки тратятся на посадки и воду. Взрослое дерево даёт ветку каждые 30 секунд, до 60 за остров. Звёзды нужны для магии. Портреты справа открывают наблюдения. Две записи откроют второй плащ.'],
 ['[data-tool="water"]','Одна капля, три действия','Разбуди родник за 3 ветки. Затем этой же кнопкой открой подсвеченное русло. Потом бесплатно поливай ростки для двойного роста на 16 секунд.'],
 ['#pool','Дополнительная вода','До трёх прудов по 3 ветки на свободной земле. Мох рядом с прудом или родником привлекает лягушку. Оленю хватит родника и трёх деревьев в ряд или буквой Г.'],
 ['[data-tool="moss"]','Дай саду время','Мох растёт 12 секунд, грибница 20, дерево 48, цветы 24. Нажми «Рука» или Esc и лови огоньки для домиков. Ночью они дают двойной свет. У воды рост быстрее на 25%. Взрослая грибница ускоряет соседнее дерево на 40%. Дождь помогает, сушь замедляет.'],
 ['[data-tool="shield"]','Сохрани важное','Щит бесплатный и бессрочный. Нажми на посадку, чтобы защитить её от магии и расчистки. Второй клик снимает защиту.'],
 ['[data-tool="cross"]','Соедини ростки','После расчистки четырёх деревьев и открытия ручья выбери два плана сада и линию раздела. Проверь результат. Применение стоит звезду. Каждое применение магии удваивает рост сада на 15 секунд.'],
 ['[data-tool="wind"]','Направь ветер','Выбери участок. Ветер ищет сочетание соседей с учётом домов и разнообразия. Применение стоит звезду. Используй оба вида магии хотя бы раз.'],
 ['#help','Начни с сухостоя','Выбери «Расчистить» слева и нажми на сухое дерево. Наведи мышь на участок для подсказки. Щипок меняет масштаб, Shift и перетаскивание двигают камеру. Здесь можно повторить инструкцию.']
];
function layoutTour(){
 if(tour<0)return;
 const [target]=lessons[tour],box=$('coach'),ring=$('coachFocus');
 let x,y,w,h;
 if(typeof target==='number'){
  const p=pos(target),{left,top,k}=canvasLayout(),v=viewAt(performance.now());
  x=left+k*(v.x+(p.x-center.x)*v.scale);
  y=top+k*(v.y+(p.y-center.y)*v.scale);
  w=DX*2*v.scale*k+18;h=DY*2*v.scale*k+24;
 }else{
  const b=document.querySelector(target).getBoundingClientRect();
  x=b.left+b.width/2;y=b.top+b.height/2;w=b.width+8;h=b.height+8;
 }
 Object.assign(ring.style,{width:w+'px',height:h+'px',left:x-w/2+'px',top:y-h/2+'px'});
 const below=y+h/2+20;
 box.style.left=Math.max(6,Math.min(innerWidth-box.offsetWidth-6,x-box.offsetWidth/2))+'px';
 box.style.top=Math.max(5,below+box.offsetHeight<innerHeight-5?below:y-h/2-box.offsetHeight-20)+'px';
}
function coach(step){
 if(!document.body)return;
 document.querySelector('.coached')?.classList.remove('coached');
 tour=step>=lessons.length?-1:step;
 $('coach').hidden=$('coachFocus').hidden=tour<0;
 if(tour<0)return;
 document.querySelectorAll('.drawer8').forEach(p=>p.expand8?.());
 const [target,title,detail]=lessons[tour];
 if(typeof target==='string')document.querySelector(target).classList.add('coached');
 $('stepCount').textContent='ШАГ '+(tour+1)+' ИЗ '+lessons.length;
 $('stepTitle').textContent=title;$('stepText').textContent=detail;
 $('prevCoach').disabled=!tour;$('nextCoach').textContent=tour===lessons.length-1?'На остров':'Далее →';
 layoutTour();requestAnimationFrame(layoutTour);
}
if(document.body){
 $('skipCoach').onclick=()=>coach(-1);
 window.addEventListener('resize',layoutTour);
 $('prevCoach').onclick=()=>coach(Math.max(0,tour-1));$('nextCoach').onclick=()=>coach(tour+1);
 for(const type of ['pointerdown','click','wheel','keydown'])window.addEventListener(type,e=>{
 if(tour<0||type!=='keydown'&&$('coach').contains(e.target))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(type==='keydown'&&!e.repeat){
 if(e.key==='Escape')coach(-1);
 if(e.key==='ArrowRight'||e.key==='Enter')coach(tour+1);
 if(e.key==='ArrowLeft')coach(Math.max(0,tour-1));
 }
 },{capture:true,passive:false});
}
function start(resume=false){
 const prev=resume?saved():null;
 if(resume&&!prev){
  $('continue').disabled=true;
  toast('Сохранение недоступно. Можно начать новое путешествие.');
  return;
 }
 clearTimeout(victoryTimer);
 clearInterval(introTimer);
 introTimer=null;
 $('cinematic').hidden=true;
 $('introVideo').pause();
 if(narrateIntro)window.speechSynthesis.cancel();
 narrateIntro=false;
 const {lastGift,streak,days}=saved()||{};
 s=prev?{...prev,history:[]}:{...M.reserve(),lastGift,streak,days};
 loadJournal(prev);
 if(tracks()<4)s.letter=false;
 focus11=-1;journalPage=0;marked=[];s.huts??={};s.lights??=0;s.lastGlow??=-5;firefly=null;leaveCamera();
 started=true;tune();completed=wonNow()&&!!s.letter;busy=false;anim=null;effects=[];tool=!s.cleared.length?'clear':s.stream?'moss':'water';resetCamera();spirit.i=19;Object.assign(spirit,pos(19));$('menu').hidden=true;$('hud').hidden=false;$('controls').hidden=false;$('camera').hidden=false;close();refresh();coach(resume?-1:0);}
const preferences={music:true,nature:true,sound:true,tips:true};
try{for(const [k,v] of Object.entries(JSON.parse(localStorage.getItem('eden-prefs')||'{}')))if(k in preferences&&typeof v==='boolean')preferences[k]=v}catch{}
sound=preferences.sound;
let volume=70;try{volume=Number(localStorage.getItem('eden-volume')??70)}catch{}
let mix,beat=0,nextBeat=0;
function tune(){
 if(!document.body)return;
 try{
 audio??=new (window.AudioContext||window.webkitAudioContext)();
 if(audio.state==='suspended')audio.resume().catch(()=>{});
 if(mix)return;
 const gain=()=>{const g=audio.createGain();g.gain.value=0;g.connect(audio.destination);return g};
 mix={music:gain(),nature:gain(),flow:gain()};
 const buffer=audio.createBuffer(1,audio.sampleRate*5,audio.sampleRate),d=buffer.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 for(const [bus,freq] of [[mix.nature,460],[mix.flow,2100]]){
 const n=audio.createBufferSource(),f=audio.createBiquadFilter();n.buffer=buffer;n.loop=true;f.type='lowpass';f.frequency.value=freq;
 const swell=audio.createOscillator(),amp=audio.createGain();swell.frequency.value=freq===460?.083:.34;amp.gain.value=freq*.32;swell.connect(amp);amp.connect(f.frequency);swell.start();
 n.connect(f);f.connect(bus);n.start();
 }
 const notes=[74,78,81,0,83,81,78,0,76,78,74,0,71,0,69,0,67,71,74,78,76,0,74,0,69,73,76,0,78,76,0,0];
 function tone(bus,t,hz,end,len,volume){
 const o=audio.createOscillator(),g=audio.createGain();o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+len*.77);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+Math.min(.045,len*.2));g.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.01)
 }
 const hz=k=>440*2**((k-69)/12);
 setInterval(()=>{
 const now=audio.currentTime,live=started&&!document.hidden&&$('cinematic').hidden;
 for(const [key,g] of Object.entries(mix))g.gain.setTargetAtTime(live?volume/70*(key==='music'?(preferences.music?.34:0):preferences.nature?(key==='nature'?.095:s.stream?.04:0):0):0,now,.14);
 if(!live||nextBeat>now+.16)return;
 nextBeat=Math.max(now,nextBeat);const k=beat%32,m=notes[k],root=[50,47,43,45][k>>3];
 if(m)tone(mix.music,nextBeat,hz(m),hz(m),1.85,.13);
 if(k%2===0){const f=hz(root+[0,7,12,7][k%8/2]);tone(mix.music,nextBeat,f,f,2.7,.105)}
 if(beat%19===5)for(let j=0;j<3;j++)tone(mix.nature,nextBeat+j*.18,1950+j*180,3100-j*330,.17,.12);
 nextBeat+=.49;beat++;
 },110)
 }catch{}
}
function settings(){
 modal('<h2>Настройки</h2><div class="prefs">'+Object.entries({music:'Мелодия',nature:'Ветер, птицы и ручей',sound:'Звуки действий',tips:'Подсказки при наведении'}).map(([k,label])=>'<label><input id="opt_'+k+'" type="checkbox" '+(preferences[k]?'checked':'')+'> '+label+'</label>').join('')+'<label>Фон <input id="volume" type="range" min="0" max="100" value="'+volume+'"></label></div><div class="actions">'+cancel()+'</div>');
 $('volume').oninput=e=>{volume=Number(e.target.value);try{localStorage.setItem('eden-volume',volume)}catch{}};
 for(const k in preferences)$('opt_'+k).onchange=e=>{preferences[k]=e.target.checked;sound=preferences.sound;tune();try{localStorage.setItem('eden-prefs',JSON.stringify(preferences))}catch{}};
 bind('cancel',close)
}
const route=[[480,260.4],[480,290],[539.2,319.6],[539.2,349.2],[480,349.2],[420.8,349.2],[420.8,378.8],[480,408.4],[539.2,438],[568.8,423.2]];
function onRiver(p){
 return route.slice(1).some(([x,y],j)=>{
 const [u,v]=route[j],a=x-u,b=y-v,t=Math.max(0,Math.min(1,((p.x-u)*a+(p.y-v)*b)/(a*a+b*b)));
 return Math.hypot(p.x-u-t*a,p.y-v-t*b)<11
 })
}
function river(t){
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 ctx.moveTo(...route[0]);
 for(let j=1;j<route.length-1;j++){
 const [x,y]=route[j],[a,b]=route[j+1];
 ctx.lineTo(x+(route[j-1][0]-x)*.2,y+(route[j-1][1]-y)*.2);ctx.quadraticCurveTo(x,y,x+(a-x)*.2,y+(b-y)*.2)
 }
 ctx.lineTo(...route.at(-1));
 for(const [w,c] of [[23,'#603e37'],[20,'#bc9571'],[16,s.stream?'#087e9d':'#694844'],[11,s.stream?'#27c5d4':'#876051']]){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
 }
 if(s.stream){ctx.setLineDash([6,20,2,14]);ctx.lineDashOffset=-t*.032;ctx.strokeStyle='#cbffff';ctx.lineWidth=2;ctx.stroke()}
 ctx.restore();
 ctx.save();ctx.beginPath();for(const i of [22,27])traceDiamond(pos(i));ctx.clip();
 drawIsland(s.stream?'channel_awake':'channel_dry',{x:0,y:0});ctx.restore();
 const r=M.rng(431);
 for(let j=1;j<route.length;j++){
 const [x,y]=route[j-1],[u,v]=route[j],a=u-x,b=v-y,len=Math.hypot(a,b);
 for(let k=0;k<len;k+=2){
 const d=(r()>.5?1:-1)*(8+r()*4),X=Math.round(x+(a*k-b*d)/len),Y=Math.round(y+(b*k+a*d)/len);
 ctx.fillStyle=r()<.27&&s.stream?'#739932':'#795549';ctx.fillRect(X-2,Y-1,5,4);
 ctx.fillStyle=s.stream&&r()<.32?'#c1d852':'#e2b87e';ctx.fillRect(X-2,Y-2,4,2);
 if(s.stream){ctx.fillStyle=r()<.5?'#b4ffff99':'#007b9955';ctx.fillRect(x+a*k/len+r()*6-3,y+b*k/len+r()*6-3,3,1)}
 }
 }

}
const shelters=['Камышовый навес','Нора под корнями','Домик для бабочек','Лесной навес'];
function workshop(){
 const h=M.residents(s);
 modal('<section class="shop"><small>МАСТЕРСКАЯ · СВЕТ '+s.lights+'</small><h2>Укрытия для животных</h2><p>Укрытие ускоряет соседние посадки, пока животное дома. Лови светлячков рукой · днём +1, ночью +2.</p><div>'+species.map(({name,id},i)=>{
 const l=s.huts[id]||0,price=l+1;
 return '<button id="build'+i+'" '+(l===2||h[id]<0||price>s.lights?'disabled':'')+'><canvas class="hut11" width="64" height="60" id="hut'+i+'"></canvas><img id="tenant'+i+'" alt=""><b>'+name+'</b><br>'+shelters[i]+'<br>Рост рядом · '+(l===2?'+30%':l===1?'+15% → +30%':'0 → +15%')+'<br>'+(h[id]<0?'Сначала верни животное':l===2?'Готово':(l?'Улучшить':'Построить')+' · '+price+' ед. света')+'</button>'
 }).join('')+'</div><div class="actions"><button id="hunt">Ловить светлячков</button><button id="cancel">На остров</button></div></section>');
 species.forEach(({id},i)=>{if(document.body)drawHut(null,i,s.huts[id]||1,$('hut'+i).getContext('2d'));$('tenant'+i).src=images[id+'_0'].src;bind('build'+i,()=>{if(M.house(s,id)){remember(book[id],s.huts[id]===1?3:4);ping();refresh();workshop()}})});
 bind('hunt',()=>{close();choose('hand')});bind('cancel',close)
}
const worldContext11=ctx;
function drawHut(i,n,l,ctx=worldContext11){
 const p=i===null?{x:32,y:37}:pos(i);
 ctx.save();ctx.translate(p.x,p.y+18);if(i!==null)ctx.scale(.48,.48);
 const roof=['#64904b','#996341','#d88646','#386446'][n];
 function block(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 block(-21,-3,42,6,'#41241388');
 for(const x of [-16,11])block(x,-26,5,26,'#583925');
 if(n===1||n===2)for(let y=-23;y<-3;y+=4)block(-14,y,28,3,'#da9a54');
 if(n===1){block(-7,-12,14,12,'#462c1d');block(-4,-15,8,4,'#462c1d')}
 if(n===2)for(let x=-8;x<10;x+=7)block(x,-19,3,11,'#432d1b');
 block(-22,-23,44,5,'#4d3424');
 for(let y=0;y<6;y++){block(-21+y*3,-25-y*3,42-y*6,4,roof);block(-21+y*3,-25-y*3,5,3,'#ffde81')}
 if(l===2){block(-4,-45,8,6,'#6dac39');block(2,-48,7,5,'#a4de45');ctx.shadowColor='#ffd45c';ctx.shadowBlur=10;block(9,-17,7,8,'#fff797')}
 ctx.restore()
}
function season(t){
 if(!started)return;
 const time=(s.clock/2)%80,night=Math.max(0,Math.min(1,(time-46)/8,(80-time)/6)),rain=s.weather==='rain';
 ctx.save();ctx.resetTransform();
 ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(12,21,80,'+(night*.38+(rain?.1:0))+')';ctx.fillRect(0,0,W,H);
 if(s.weather==='dry'){
  ctx.fillStyle='#ff882944';ctx.fillRect(0,0,W,H);ctx.fillStyle='#ffeab3bb';
  for(let n=0;n<65;n++)ctx.fillRect((n*199+t*.17)%W,n*83%H+Math.sin(n+t*.004)*10,6+n%18,2)
 }
 ctx.globalCompositeOperation='source-over';if(rain){ctx.fillStyle='#cef7ff9c';for(let j=0;j<90;j++)ctx.fillRect((j*193+Math.floor(t/24))%W,(j*67+t*.38)%H,1.5,9)}
 ctx.restore()
}
function fieldStatus(){
 if(!document.body)return;
 const phase=M.phase(s);
 $('cycle').textContent=phase;$('lights10').textContent=s.lights;
 const shade=Math.max(0,Math.min(1,((s.clock/2)%80-46)/8,(80-(s.clock/2)%80)/6));
 $('game').style.setProperty('--dusk',shade*.42);
 const warning=s.clock%75>=65;
 const n=M.risk(s.map,s).length;
 const flood=M.floodRisk(s.map,s).length;
 const words=warning?(M.forecast(s)==='rain'?(flood?'Ливень близко! Выбери руку и нажми на синие метки.':'Скоро ливень. Защити берега мхом.'):n?(s.stream?'Скоро засуха! Полей участки со знаком «!».':'Скоро засуха! Открой ручей или посади рядом мох и дерево.'):'Идёт засуха. Сажай у воды.') :
 s.weather==='rain'?(flood?'Подтопление · '+flood+'. Рука → синяя метка.':'Ливень поливает сад. Берега в порядке!'):s.weather==='dry'?n?(s.stream?'Вянут ростки · '+n+'. Полей участки со знаком «!».':'Засуха. Открой ручей, чтобы полить ростки.'):'Засуха. Все ростки под защитой!':
 phase==='Закат'?'Смеркается. Ночью огоньки ярче!':phase==='Ночь'?'Лови светлячков за двойной свет.':phase==='Рассвет'?'Рассвет! Проверим следы?':
 !s.source?'Разбудим родник в центре?':!s.stream?'Помоги мне убрать затор.':tool==='hand'?'Укажи росток, я проверю почву.':'Мох и дерево вместе спасают соседей от засухи.';
 updateGift();
 const text=performance.now()<speechUntil?personal:words;
 if($('whisper').textContent!==text){$('whisper').textContent=text;showUntil=performance.now()+4600}
 urgent=warning||!!s.weather;

}

const clues=[
 ['В воде отражены две арки. Хранительница написала «Мой ключ лежит там, где луна не дрожит». Где искать?',['Под водопадом','В тихой заводи','На перекате'],1,'Под листом в тихой заводи блеснул ключ с гравировкой «Север».','У падающей воды отражение разбивается. Где почти нет течения?'],
 ['Следы кролика ведут от цветов под корни. В дневнике сказано «Лента спрятана там, где сухо во время дождя». Что осмотреть?',['Свод норы','Цветочную поляну','Отпечаток в грязи'],0,'Под корнями спрятана лента Хранительницы. На ней вышиты две арки.','Капли падают сверху. Посмотри, что может стать крышей.'],
 ['На крыле бабочки узор из трёх точек. В каком порядке коснуться камней, повторяя её путь?',['Синий, красный, белый','Белый, синий, красный','Белый, красный, синий'],2,'Пыльца осела на камне. На нём проступила карта воздушной тропы.','Повтори путь бабочки от первого цветка до последнего.'],
 ['От копыт расходятся две тропы. На западной следы смыты дождём. На северной они поверх мокрых листьев. Где олень прошёл после ливня?',['На западной','На северной','На обеих до дождя'],1,'Олень дошёл до арки. Между камнями застрял обрывок письма с твоим именем.','Свежие следы остались поверх листьев, которые намочил дождь.']
];
const tracks=()=>species.filter(a=>book[a.id]?.clue).length;
const sightings=[
 [['Лягушка прыгает к воде','Она обходит бурный перекат','Здесь луна отражается целиком'],['Гладь пруда неподвижна','Лягушка нырнула с листа','По воде разбежались круги']],
 [['Кролик уходит с поляны','Капли стекают по корням','Под сводом сухая земля'],['Кролик отряхивает шерсть','На коре белеет клочок','Дождь не достал до него']],
 [['Первый цветок белый','Второй — красный','Последний — синий'],['Бабочка садится на бутон','Лепестки касаются лапок','На лапках остаётся пыльца']],
 [['Дождь смыл западную тропу','На севере блестят листья','Поверх них видны следы копыт'],['Олень ищет густую тень','Здесь кроны смыкаются','Два дерева прикрывают его с боков']]
];
const thoughts=[
 '«Когда вода замирает, в ней отражаются сразу две луны».',
 '«Я спрятал ленту под корнями. Там она пахнет весной».',
 '«За облаками я видела синий цветок прямо на камне».',
 '«За вторым сводом я слышал шаги. Потом их заглушил водопад».'
];
const extra=[
 ['На листе у заводи круги. Что нарушило отражение?',['Лягушка прыгнула','Застыл туман','Вышла луна'],0,'Ищи движение в воде.'],
 ['Кролик оставил клочок шерсти на сухой коре. Где он прятался?',['В ручье','Под корнями','В облаках'],1,'Шерсть осталась сухой.'],
 ['На лапках жёлтая пыльца. Куда садилась бабочка?',['На цветок','На скалу','В воду'],0,'Что цветёт в саду?'],
 ['На тропе три дерева буквой Г. Где остановится олень?',['В пруду','У дерева на углу','На пустой земле'],1,'Два соседа дают укрытие.']
];
function remember(entry,kind){
 if(!entry)return;
 entry.events??=[];
 entry.events.push({time:Date.now(),kind});
 entry.events=entry.events.slice(-30)
}
function timeline(entry,i){
 if(!entry?.seen)return '<p>Здесь появятся даты встреч и улики.</p>';
 const labels=['Первая встреча','Найдена улика','Запись сохранена','Построено укрытие','Укрытие улучшено','Повторное наблюдение'];
 return '<div class="events10">'+(entry.events?.length?entry.events.slice().reverse().map(e=>'<div><time>'+new Date(e.time).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})+'</time> '+labels[e.kind]+'</div>').join(''):'Ранняя запись · дата неизвестна')+'</div>'+(entry.clue?'<p><i>'+thoughts[i]+'</i></p>':'')
}
function observe(i,result='',step=0,reveal=false){
 const a=species[i],entry=book[a.id],home=M.residents(s)[a.id];
 if(home<0){journalPage=i;showJournal();return}
 const q=entry.rounds%2?extra[i]:clues[i];
 const done=step===4;
 const seeking=step<3;
 const observations=sightings[i][entry.rounds%2];
 const prompt=seeking?observations[step]+'<br><small>Нажми на животное · '+(step+1)+'/3</small>':done?thoughts[i]:q[0];
 const actions='<div class="actions"><button id="toBook">'+(entry.clue&&!entry.recorded?'В дневник за наградой':'В дневник')+'</button><button id="cancel">На остров</button></div>';
 const reward=reveal?`<section class="relicReveal" role="dialog" aria-modal="true" aria-labelledby="relicRevealTitle">
 <small>✦ НОВАЯ ПОДСКАЗКА · ${tracks()}/4</small>
 <div class="relicRevealIcon">${relicIcon(i)}</div>
 <h2 id="relicRevealTitle">${relicNames[i]}</h2><p>${clues[i][3]}</p>
 <small>Находка сохранена в дневнике. За запись можно получить 12 веток и росу.</small>${actions}</section>`:'';
 modal('<div class="watchLayer"><section class="watch"'+(reveal?' inert':'')+'><div class="secret11">'+(entry.clue?'Секрет открыт · загляни в начало дневника':'✦ Реши загадку и открой секрет · '+a.name)+'</div><small>СЛЕДЫ · '+tracks()+'/4 · '+(entry.recorded?'ИСТОРИЯ ВИДА':'ЗАГАДКА ЗА 12 ВЕТОК И РОСУ')+'</small><h2>'+a.name+'</h2><div class="glade"><img id="watchPic" alt="'+a.name+'"></div><p>'+prompt+'</p>'+
 (seeking||done?'':q[1].map((x,j)=>'<button id="answer'+j+'">'+x+'</button>').join(''))+
 '<p aria-live="polite">'+result+'</p>'+(reveal?'':actions)+'</section>'+reward+'</div>');
 if(reveal&&document.body)$('toBook').focus({preventScroll:true});
 $('watchPic').src=images[a.id+'_0'].src;
 if(document.body){
 const field=$('watchPic').parentElement;
 if(s.huts[a.id]){
  const cabin=document.createElement('canvas');cabin.width=64;cabin.height=60;cabin.className='cabin11';
  field.append(cabin);drawHut(null,i,s.huts[a.id],cabin.getContext('2d'))
 }
 for(const [key,x,y,h] of [['pine',0,0,85],['oak',76,-8,94],['moss',12,42,45],['flower',70,38,53],['reed',2,45,57],['flower',22,45,35],['moss',78,47,51]]){
 const el=document.createElement('img');el.src=images[key].src;el.alt='';el.style.cssText='position:absolute;animation:none;left:'+x+'%;top:'+y+'%;height:'+h+'%;width:23%;object-fit:contain;object-position:center bottom';field.append(el)
 }}
 const pic=$('watchPic');let phase=0;
 if(document.body){const flip=setInterval(()=>{if(!pic.isConnected||$('modal').hidden){clearInterval(flip);return}pic.src=images[a.id+'_'+(++phase%2)].src},450)}
 if(seeking){
  if(document.body){
   pic.style.cssText='position:absolute;animation:none;cursor:pointer;height:71%;top:20%;width:26%;object-fit:contain;left:'+([8,66,30][(step+i+entry.rounds)%3])+'%';
   pic.tabIndex=0;pic.setAttribute('role','button');
   pic.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pic.click()}}
  }
  bind('watchPic',()=>observe(i,'',step+1))
 }else if(!done)q[1].forEach((_,j)=>bind('answer'+j,()=>{
  if(j!==q[2])return observe(i,'Дух · '+(q[4]||q[3])+' '+observations.join(' → '),3);
  const firstFind=!entry.clue;
  remember(entry,firstFind?1:5);
  entry.clue=true;entry.rounds++;save();ping();
  observe(i,firstFind?'':'Встреча добавлена в историю.',4,firstFind)
 }));
 bind('toBook',()=>{journalPage=i;showJournal()});bind('cancel',()=>{close();refresh()})
}
function wardrobe(){
 modal('<h2>Плащ духа</h2><div class="closet">'+['Лист','Лагуна','Закат'].map((name,i)=>'<button id="skin'+i+'" '+(s.records<i*2?'disabled':'')+'><img id="skinPic'+i+'" style="filter:hue-rotate('+[0,95,255][i]+'deg)" alt="">'+name+'<br>'+(cloak===i?'✓ Надет':s.records<i*2?'Записи '+s.records+'/'+(2*i):'Надеть')+'</button>').join('')+'</div><div class="actions">'+cancel()+'</div>');
 for(let i=0;i<3;i++){$('skinPic'+i).src=images.spirit_se_0.src;bind('skin'+i,()=>{if(s.records>=i*2){cloak=i;save();close();ping();toast('Плащ изменён')}})}
 bind('cancel',close)
}

function toolbarButton([key,label,icon,v],i){
 const natureCost=v?M.COST[v]:key==='water'?M.SOURCE_COST:0;
 const magicCost=key==='cross'||key==='wind';
 const costIcon=natureCost?'energy_twig':magicCost?'magic_star':null;
 const cost=costIcon?`<img src="${islandAsset('ui/'+costIcon)}" alt="">${natureCost||1}`:'Бесплатно';
 const costLabel=natureCost?`${natureCost} энергии`:magicCost?'1 заряд магии':'Бесплатно';
 if(key==='pool')return `<button class="tool" id="pool" data-tool="pool" aria-label="Пруд за 3 ветки"><img src="${islandAsset('world/tile_water')}" alt=""><span>Пруд</span><small><img src="${islandAsset('ui/energy_twig')}" alt="">3</small></button>`;
 return `<button class="tool" data-tool="${key}" aria-label="${label} · ${costLabel}"><img src="${islandAsset('ui/'+islandIcons[key])}" data-fallback="${path}${icon}.png" alt=""><span>${label}</span><small>${cost}</small></button>`;
}
$('toolbar').innerHTML=tools.map(toolbarButton).join('');
for(const icon of document.querySelectorAll('.tool img[data-fallback]')){
 icon.addEventListener('error',()=>{icon.src=icon.dataset.fallback},{once:true});
 if(icon.complete&&!icon.naturalWidth)icon.src=icon.dataset.fallback;
}
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>choose(tool===b.dataset.tool&&['moss','flower','tree','mushroom','pool'].includes(tool)?'hand':b.dataset.tool));setupCinematic();if(document.body)document.addEventListener("pointerdown",tune,{capture:true});bind('start',showIntro);bind('menuHelp',showHelp);bind('help',()=>{if(!busy&&!photoTarget)coach(0)});bind('pond',improvePond);bind('capture',captureIsland);$('continue').disabled=!saved();bind('continue',()=>start(true));bind('settings',settings);bind('pause',()=>{if(busy||photoTarget)return;modal(`<h2>Пауза</h2><div class="actions"><button id="resume">Продолжить</button><button id="restart">Начать остров заново</button><button id="soundset">Настройки</button><button id="exit">Главное меню</button></div>`);bind('resume',close);bind('restart',()=>start());bind('soundset',settings);bind('exit',()=>{save();close();started=false;$('game').style?.setProperty('--dusk',0);$('wildlife').hidden=true;$('menu').hidden=false;$('hud').hidden=true;$('controls').hidden=true;$('camera').hidden=true;$('continue').disabled=!saved()})});bind('undo',()=>{if(busy)return;if(M.undo(s)){completed=wonNow();refresh();toast('Последнее действие отменено.')}});bind('journal',index12);bind('clear',()=>choose('clear'));bind('dress',wardrobe);bind('hand',()=>choose('hand'));bind('houses',()=>{if(!busy&&!photoTarget)workshop()});bind('plan',plan);bind('plus',()=>changeZoom(zoom+.15));bind('minus',()=>changeZoom(zoom-.15));bind('resetCam',resetCamera);window.addEventListener('keydown',e=>{if(!$('cinematic').hidden){if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();start();}return;}if(!started||!$('modal').hidden||busy)return;if(e.key>='1'&&e.key<='9')choose(tools[Number(e.key)-1][0]);if(e.key==='Escape'&&photoTarget){leaveCamera();showJournal();return;}if(e.key==='Escape'){if(tool==='hand')$('pause').click();else choose('hand')};if(e.key.toLowerCase()==='z')$('undo').click()});
const clip=$('introVideo');
const cinematicVideo='../assets/intro.webm';
clip.src=cinematicVideo;
for(const name of fileNames){const im=new Image();im.src=path+name+'.png';images[name]=im}for(const name of Object.keys(islandWorld))loadIslandImage('world/'+name);
Object.assign(spirit,pos(1));requestAnimationFrame(render);


if(document.body){
 const tip=$('tip4');
 const hints={clear:'Сухостой даёт 4 ветки. Удаление посадки или пруда возвращает цену.',pool:'Дополнительный водоём за 3 ветки. Можно выкопать до трёх.',shield:'Бесплатная защита от магии и расчистки. Повторный клик снимает щит.',journal:'Запиши открытие и получи 12 веток и росу за новый вид. Фото необязательно.',plan:'Проверь дома, записи, посадки и путь к арке.',cross:'Смешать два плана сада за звезду. Защити важные растения.',wind:'Подобрать соседей для участка за звезду.',pond:'Одна роса ускоряет рост всего сада на 15% до конца игры.',plus:'Приблизить',minus:'Отдалить',resetCam:'Вернуть камеру',energy:'Ветки на посадки и воду',magic:'Звёзды для ростков и ветра',dress:'Выбрать цвет плаща духа',hand:'Свободная рука · ловить светлячков без посадки',houses:'Строить и улучшать укрытия за свет',pause:'Пауза и настройки'};
 function describe(i){
 if(i<0)return '';
 const v=s.map[i],home=species.filter(a=>M.residents(s)[a.id]===i).map(a=>a.name).join(', ');
 const land=M.wild(s,i)?'Сухое дерево · расчисти за +4 ветки':i===35?'Место арки'+(s.stump||wonNow()?'':' · дерево можно убрать'):i===14?s.source?'Родник · вода для оленя есть':'Родник · выбери «Источник»':i===22||i===27?s.stream?'Ручей · ускоряет рост рядом':i===22?'Затор · открой после родника':'Сухое русло':s.pools.includes(i)?'Пруд · дополнительная вода':i===0?'Северная арка · путь Хранительницы':!M.CELLS.includes(i)?'Камни · посадка недоступна':!v?'Свободная земля':M.NAMES[v]+' · '+(s.age[i]>=M.DAYS[v]?'взрослое растение':Math.floor(100*s.age[i]/M.DAYS[v])+'%'+(s.wet[i]?' · полито':' · растёт'))+(s.locks.includes(i)?' · под защитой':'');
 return [home,land].filter(Boolean).join(' · ');
 }
 document.addEventListener('pointermove',e=>{
 tip.hidden=true;if(!preferences.tips||!started||busy||drag||photoTarget||tour>=0||!$('modal').hidden)return;
 const b=e.target.closest('button,#energy,#magic'),key=b?.dataset.tool||b?.id,v=tools.find(a=>a[0]===key)?.[3];
 const point=e.target===canvas?coords(e):null;const label=point&&firefly&&!onRiver(point)&&Math.hypot(point.x-firefly.x,point.y-firefly.y)<15?'Светлячок · нажми для ускорения роста на 6 секунд':e.target===canvas?describe(hover):key==='water'?s.stream?'Полей молодое растение бесплатно. Рост вдвое быстрее 16 секунд.':s.source?'Убери затор в русле бесплатно.':'Разбуди родник за 3 ветки.':v?M.NAMES[v]+' · '+M.DAYS[v]+' с · '+['','Дом для лягушки у родника или пруда','Ускоряет дерево рядом','Даёт ветки и укрытие','Два рядом привлекут бабочку'][v]:hints[key];
 if(!label)return;tip.textContent=label;tip.hidden=false;
 tip.style.left=Math.min(innerWidth-tip.offsetWidth-6,e.clientX+16)+'px';
 tip.style.top=(e.clientY+tip.offsetHeight+25>innerHeight?e.clientY-tip.offsetHeight-10:e.clientY+18)+'px';
 });
 for(const type of ['pointerdown','pointerleave','keydown'])document.addEventListener(type,()=>tip.hidden=true);
}

let personal='',speechUntil=0,showUntil=0,urgent=false;
function say8(text){
 personal=text;speechUntil=performance.now()+3600;
 if(document.body)fieldStatus()
}
function positionSpeech(v,t){
 const b=$('whisper');
 b.hidden=!started||busy||tour>=0||!!photoTarget||!$('modal').hidden||(!urgent&&t>showUntil)||!b.textContent;
 if(b.hidden)return;
 if(pinned11){
  b.style.left=Math.max(0,Math.min(innerWidth-b.offsetWidth,pinned11.x))+'px';
  b.style.top=Math.max(0,Math.min(innerHeight-b.offsetHeight,pinned11.y))+'px';return
 }
 const {left,top,k}=canvasLayout(),x=left+k*(v.x+(spirit.x-center.x)*v.scale),y=top+k*(v.y+(spirit.y-center.y-49)*v.scale);
 if(x<0||x>innerWidth||y>innerHeight){b.hidden=true;return}
 const leftEdge=Math.max(6,...Array.from(document.querySelectorAll('#left8 .drawer8:not(.fold8)')).map(el=>el.getBoundingClientRect()).filter(r=>r.bottom>y-b.offsetHeight&&r.top<y+35).map(r=>r.right+26));
 const rightEdge=$('tracks8').classList.contains('fold8')?innerWidth-6:$('tracks8').getBoundingClientRect().left-26;
 const l=Math.max(leftEdge,Math.min(rightEdge-b.offsetWidth,x-b.offsetWidth/2));
 const below=y<b.offsetHeight+12;
 let bubbleTop=Math.max(4,below?y+66*k*v.scale:y-b.offsetHeight);
 if(thirstVisible()){
  for(const i of M.risk(s.map,s)){
   const tile=pos(i);
   const bx=left+k*(v.x+(tile.x+19-center.x)*v.scale);
   const by=top+k*(v.y+(tile.y+9-center.y)*v.scale);
   if(bx>=l-16*k&&bx<=l+b.offsetWidth+16*k&&by>=bubbleTop-16*k&&by<=bubbleTop+b.offsetHeight+16*k){
    const lifted=by-b.offsetHeight-19*k;
    bubbleTop=lifted>=4?lifted:by+19*k
   }
  }
 }
 b.style.left=l+'px';b.style.top=bubbleTop+'px';
 b.style.setProperty('--tail',Math.min(b.offsetWidth-15,Math.max(15,x-l))+'px');
 b.classList.toggle('below8',below);
}
function legend8(){
 return '<div class="key8">'+['#accf58','#be6a43','#25583d','#e687a5'].map((c,i)=>'<span><i style="background:'+c+'"></i>'+M.NAMES[i+1]+'</span>').join('')+'</div>'
}
function genes8(x,cut,side,index=-1){
 return '<div class="mini gene8">'+x.map((v,i)=>{
  const row=Math.floor(i/6),top=row<cut;
  const color=M.TERRAIN[i]==='w'||i===14||s.pools.includes(i)?'#5899b2':M.CELLS.includes(i)?['#c8af85','#accf58','#be6a43','#25583d','#e687a5'][v]:'#655c54';
  return '<i title="'+M.NAMES[v]+'" style="background:'+color+';opacity:'+((side===0&&!top||side===1&&top)?.21:1)+';'+(row===cut-1?'border-bottom:3px solid #ffc831;':'')+(s.locks.includes(i)?'box-shadow:inset 0 0 0 2px white;':'')+(i===index?'outline:3px solid #762759;z-index:1;':'')+'"></i>'
 }).join('')+'</div>'
}
function mutation8(m,x){
 const repaired=m.raw.filter((v,i)=>v!==x[i]).length;
 return '<p>'+(m.i==null?'Свободных мест для мутации нет.':'Мутация в рамке · '+M.NAMES[m.from]+' → '+M.NAMES[m.to]+(x[m.i]!==m.to?' → '+M.NAMES[x[m.i]]:'')+'.')+' Ограничения изменили клеток · '+repaired+'.</p>'
}
function loss8(x){
 const living=M.residents(s),after=M.habitats(M.mature(s).map((v,i)=>x[i]===v?v:0),s.source,s.pools);
 const gone=species.filter(a=>living[a.id]>=0&&after[a.id]<0).map(a=>a.name);
 const lost=M.mature(s).filter((v,i)=>v&&v!==x[i]).length;
 return gone.length?'Без дома · '+gone.join(', ')+'. Верни взрослые посадки.':lost?'Взрослых посадок потеряно · '+lost+'. Новые растут с нуля.':''
}
function impact8(x){
 const next=M.habitats(x,s.source,s.pools);
 const homes=species.map(a=>'<span class="'+(next[a.id]>=0?'home9':'missing9')+'">'+(next[a.id]>=0?'✓ ':'○ ')+a.name+'</span>').join('');
 const hazard=M.flooding(s)?M.floodRisk:M.risk;
 const risks=hazard(s.map,s).length+' → '+hazard(x,s).length;
 const twigs=(M.budget(s)-M.cost(s.map))+' → '+(M.budget(s)-M.cost(x));
 return '<div class="steps9"><b>Уязвимые ростки '+risks+'</b><b>Ветки '+twigs+'</b><b>Изменения '+x.filter((v,i)=>v!==s.map[i]).length+'</b></div><small>Дома после роста</small><div class="steps9">'+homes+'</div>'+(loss8(x)?'<p class="impact8">'+loss8(x)+'</p>':'')

}
function replay8(r){
 const root=$('replay8'),steps=r.trace;
 const dip=steps.findIndex(a=>a.accepted&&a.delta<0);
 root.innerHTML='<div id="snap8"></div><div class="step8"><button id="prev8" aria-label="Назад по шагам">‹</button><input id="seek8" aria-label="Шаг ветра" type="range" min="0" max="'+(steps.length-1)+'"><button id="next8" aria-label="Вперёд по шагам">›</button>'+(dip<0?'':'<button id="dip8">Временный спад</button>')+'</div><p id="wind8"></p>';
 function show(j){
  const a=steps[j];$('seek8').value=j;
  $('prev8').disabled=!j;$('next8').disabled=j===steps.length-1;
  $('snap8').innerHTML=[['Старт',r.initial],['Порыв',a.proposal],['Принятое поле',a.map],['Лучшее пока',a.best],['К посадке',r.best]].map(([label,x])=>'<div>'+label+genes8(x,9,2)+'</div>').join('');
  $('wind8').innerHTML='Шаг '+(j+1)+' из '+steps.length+' · '+(!a.accepted?'Худший вариант отклонён.':a.delta<0?'Принят временный спад, чтобы выйти из тупика.':a.delta>0?'Общая оценка сада выросла.':'Равноценный обмен.')+'<br>Температура <meter min="0" max="0.05" value="'+a.temperature+'"></meter> Чем холоднее ветер, тем реже он рискует.'
 }
 $('seek8').oninput=e=>show(+e.target.value);
 bind('prev8',()=>show(+$('seek8').value-1));bind('next8',()=>show(+$('seek8').value+1));
 if(dip>=0)bind('dip8',()=>show(dip));
 show(steps.length-1)
}
if(document.body){
 for(const grip of document.querySelectorAll('.grip8')){
  const pane=grip.parentElement,right=pane.id==='tracks8',dir=right?1:-1;
  let start=null;
  function set(fold){
   pane.classList.toggle('fold8',fold);
   grip.textContent=right!==fold?'›':'‹';grip.setAttribute('aria-expanded',String(!fold));
   pane.style.removeProperty('transform');pane.style.removeProperty('transition')
  }
  grip.onpointerdown=e=>{start=e.clientX;grip.setPointerCapture(e.pointerId);pane.style.transition='none'};
  grip.onpointermove=e=>{
   if(start==null)return;
   const w=pane.offsetWidth,d=Math.max(0,Math.min(w,(pane.classList.contains('fold8')?w:0)+dir*(e.clientX-start)));
   pane.style.transform='translateX('+dir*d+'px)'
  };
  grip.onpointerup=e=>{
   if(start==null)return;
   const dx=e.clientX-start;start=null;
   set(Math.abs(dx)<6?!pane.classList.contains('fold8'):dir*dx>0)
  };
  grip.onpointercancel=()=>{start=null;set(pane.classList.contains('fold8'))};
  grip.onclick=e=>{if(!e.detail)set(!pane.classList.contains('fold8'))};
  pane.expand8=()=>set(false)
 }
}

function thirstVisible(){
 return s.weather==='dry'||s.clock%75>=65&&M.forecast(s)==='dry'||tool==='water'
}
function drawThirst(view){
 const rain=M.flooding(s);
 if(!rain&&!thirstVisible())return;
 const size=25/view.scale;
 for(const i of rain?M.floodRisk(s.map,s):M.risk(s.map,s)){
  const p=pos(i);
  ctx.save();
  ctx.beginPath();traceDiamond(p);
  ctx.fillStyle='#ffae343c';ctx.fill();
  ctx.lineWidth=5/view.scale;ctx.strokeStyle='#4b2517';ctx.stroke();
  ctx.lineWidth=2/view.scale;ctx.strokeStyle='#fff099';ctx.stroke();
  ctx.translate(p.x+19,p.y+9);
  ctx.beginPath();ctx.arc(0,0,size/2,0,Math.PI*2);
  ctx.fillStyle=rain?'#1553ac':'#a83310';ctx.fill();
  ctx.lineWidth=2/view.scale;ctx.strokeStyle='#fff2ca';ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold '+size*.8+'px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(rain?'≈':'!',0,0);
  ctx.restore()
 }
}

function giftDay(){
 const d=new Date();
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
}
function giftSeries(){
 const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
 const key=[yesterday.getFullYear(),yesterday.getMonth()+1,yesterday.getDate()].join('-');
 return s.lastGift===key||s.lastGift===giftDay()?s.streak||1:0
}
function updateGift(){
 const claimed=s.lastGift===giftDay();
 const label=(claimed?'Дар получен':'Дар дня')+' · Серия '+giftSeries();
 if($('gift9').textContent!==label)$('gift9').textContent=label
}
if(document.body)bind('gift9',()=>{
 if(busy||photoTarget)return;
 const claimed=s.lastGift===giftDay();
 modal('<section class="gift10"><small>СЕРИЯ · '+giftSeries()+' ДН.</small><h2>'+(claimed?'Дар уже у тебя!':'Дух принёс подарок!')+'</h2><div id="calendar11">'+calendar11()+'</div><button id="mist10" aria-label="Рассеять туман"><img alt="" src="'+images.spirit_se_0.src+'"><b>✦ +2 света</b></button><p id="gesture10">'+(claimed?'Возвращайся завтра за новым даром.':'Проведи по туману три раза · 0/3')+'</p><small>Заходи каждый день, чтобы продлить серию. Сад и свет сохраняются при пропуске.</small><div class="actions">'+cancel()+'</div></section>');
 bind('cancel',close);
 const fog=$('mist10');
 let start=null,count=0;
 function sweep(){
  if(s.lastGift===giftDay()||count>=3)return;
  count++;fog.style.setProperty('--fog',String((3-count)/3));
  $('gesture10').textContent='Туман рассеивается · '+count+'/3';
  if(count<3)return;
  const previous={days:s.days,lastGift:s.lastGift,streak:s.streak,lights:s.lights};
  s.days=[...giftDays11(),giftDay()].slice(-90);
  s.streak=giftSeries()+1;s.lastGift=giftDay();s.lights+=2;
  if(!save()){Object.assign(s,previous);$('gesture10').textContent='Не удалось сохранить дар. Открой окно ещё раз.';return}
  for(const past of s.history){past.days=s.days;past.lastGift=s.lastGift;past.streak=s.streak;past.lights+=2}
  refresh();$('calendar11').innerHTML=calendar11();ping();fog.classList.add('awaken10');
  document.querySelector('.gift10 h2').textContent='Поздравляем! +2 света';
  document.querySelector('.gift10 small').textContent='СЕРИЯ · '+s.streak+' ДН.';
  $('gesture10').textContent='Потрать свет на укрытия для животных.'
 }
 if(claimed){fog.style.setProperty('--fog','0');fog.disabled=true;return}
 fog.onpointerdown=e=>{start=[e.clientX,e.clientY];fog.setPointerCapture(e.pointerId)};
 fog.onpointercancel=()=>start=null;
 fog.onpointerup=e=>{
  if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>=45)sweep();
  start=null
 };
 fog.onkeydown=e=>{if(!e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();sweep()}}
});

const habits12=[
 'Моя лягушка любит один и тот же лист. Когда начинается дождь, она забирается под него и выглядывает из-под края.',
 'Кролик сначала высовывает из норы одно ухо. Если вокруг тихо, появляется и второе. А потом уже нос.',
 'Бабочка каждое утро облетает цветы в одном порядке. Интересно, узнаёт ли она меня по цвету плаща?',
 'Олень надолго замирает у родника. Сегодня я тоже прислушалась и впервые услышала, как гудит вода под камнями.'
];
const relicNames=['Ключ «Север»','Лента двух арок','Карта тропы','Обрывок письма'];
const relicArt=[
 '<g transform="rotate(38 40 40)"><path fill="#e1a336" d="M36 29h8v26h11v6h-6v5h-5v5h-8z"/><circle cx="40" cy="21" r="13" fill="#efb547"/><circle cx="40" cy="21" r="6" fill="#fff1bc"/><path d="M33 37h14M39 44v21" stroke="#fff1b1"/></g>',
 '<path fill="#ad3835" d="M36 35L15 63l12-1 6 8 9-30 9 30 5-9 13 1-24-29z"/><path fill="#db5646" d="M40 36Q5 3 10 34T40 42Q74 66 70 33T40 36Z"/><path stroke="#ffb881" d="M16 31l19 8m30-8-19 8"/><rect x="34" y="32" width="13" height="14" rx="4" fill="#efab46"/>',
 '<path fill="#f3cb7c" d="M8 21l22-8 21 9 20-8v45l-20 8-21-9-22 8z"/><path fill="#93b996" d="M9 33l20-10 10 14-13 9-17-2zm62 1L55 45l6 13 10-3z"/><path d="M30 14v44m21-36v44" opacity=".45"/><path d="M20 53Q38 22 43 43T61 29" stroke-dasharray="3 5"/><path stroke="#ab3531" d="M56 24l10 10m0-10L56 34"/>',
 '<g transform="rotate(-9 40 40)"><rect x="9" y="20" width="62" height="43" rx="3" fill="#e9b86c"/><path fill="#ffe1a3" d="M10 61l30-25 30 25zM10 21l30 25 30-25z"/><circle cx="40" cy="44" r="9" fill="#b03e38"/><path stroke="#ffda91" d="M37 46l6-6"/></g>'
 ];
function relicIcon(i){
 return `<svg aria-hidden="true" viewBox="0 0 80 80" fill="none" stroke="#704322" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${relicArt[i]}</svg>`;
}
function finds13(attachment=false){
 const items=species.map((a,i)=>{
  const found=attachment||book[a.id]?.clue;
  return `<button class="relic12 ${found?'':'locked12'}" data-animal="${i}">${relicIcon(i)}${found?relicNames[i]:'? · '+a.name}</button>`
 }).join('');
 return items
}
function index12(){
 if(busy||photoTarget)return;
 const items=finds13();
 const links=species.map((a,i)=>`<button class="link12" data-animal="${i}"><img alt="" src="${images[a.id+'_0'].src}">${a.name}<small>${i+2} →</small></button>`).join('');
 modal(`<section class="book"><header class="book-title"><small>СТРАНИЦА 1 ИЗ 5 · РОСА ${dew()}</small><h2>Дневник Хранительницы</h2></header>
 <div class="book-spread"><article class="book-page book-left"><h3>Находки · ${tracks()}/4</h3><div class="relics12">${items}</div><p>Разгадывай загадки животных, чтобы собрать мои вещи.</p></article>
 <article class="book-page book-right"><h3>Мои соседи</h3>${links}</article></div>
 <div class="actions book-actions">${s.letter?'<button id="letter12">Перечитать письмо</button>':''}<button id="pageNext">Листать →</button><button id="cancel">Закрыть</button></div></section>`);
 document.querySelectorAll('[data-animal]').forEach(btn=>btn.onclick=()=>{journalPage=Number(btn.dataset.animal);showJournal()});
 bind('pageNext',()=>{journalPage=0;showJournal()});bind('cancel',close);
 if(s.letter)bind('letter12',letter11)
}
function giftDays11(){
 if(Array.isArray(s.days))return s.days;
 if(!s.lastGift)return [];
 const [year,month,day]=s.lastGift.split('-').map(Number);
 return Array.from({length:Math.min(90,s.streak||1)},(_,i)=>{
  const d=new Date(year,month-1,day-i);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
 }).reverse()
}
function calendar11(){
 const today=new Date(),days=giftDays11();
 let html='';
 for(let i=-4;i<=2;i++){
  const d=new Date(today);d.setDate(today.getDate()+i);
  const taken=days.includes([d.getFullYear(),d.getMonth()+1,d.getDate()].join('-'));
  html+='<span class="'+(taken?'taken11 ':'')+(i===0?'today11':'')+'">'+(i===0?'Сегодня':d.toLocaleDateString('ru-RU',{weekday:'short'}))+'<br><b>'+d.getDate()+'</b><br>'+(taken?'✓':'✧')+'</span>'
 }
 return html
}
function map11(){
 const empty=M.CELLS.filter(i=>!s.map[i]&&!s.pools.includes(i));
 const tiles=s.map.map((v,i)=>{
  const label=M.wild(s,i)?'Сухостой':empty.includes(i)?'Пусто':s.pools.includes(i)?'Пруд':v?M.NAMES[v]:({0:'Арка',8:'Скала',14:'Родник',22:'Русло',27:'Русло',35:'Портал'})[i];
  return '<button data-cell="'+i+'" class="'+(empty.includes(i)?'bare11':v?'grown11':'fixed11')+'">'+label+'</button>'
 }).join('');
 modal('<h2>Вид сверху · осталось '+empty.length+' из 30</h2><p>Выбери участок. Я покажу его на острове. Северная арка в левом верхнем углу.</p><div id="grid11">'+tiles+'</div><div class="actions">'+(s.letter||wonNow()?'<button id="mail11">✉ Письмо</button>':'')+cancel()+'</div>');
 bind('cancel',close);
 if($('mail11'))bind('mail11',s.letter?letter11:victory);
 document.querySelectorAll('[data-cell]').forEach(button=>button.onclick=()=>{
  const i=Number(button.dataset.cell);
  resetCamera();close();marked=[i];focus11=i;
  toast(M.wild(s,i)?'Расчисти сухостой':empty.includes(i)?'Выбери посадку для отмеченной клетки':button.textContent)
 })
}
let focus11=-1,pinned11=null,windTimer11;
function gust11(strong,result){
 const gust=$('gust11');
 clearTimeout(windTimer11);
 gust.hidden=false;
 gust.innerHTML='<b>'+(strong?'Сильный ветер':'Мягкий ветер')+' · Рост ×2</b>';
 for(let n=0;n<28;n++){
  const leaf=document.createElement('i');
  leaf.style.top=(n*31%97)+'%';leaf.style.animationDelay=(n%8)*.075+'s';
  gust.append(leaf)
 }
 result.best.forEach((v,i)=>{if(v!==result.initial[i])effects.push({i,t:performance.now(),kind:'wind'})});
 windTimer11=setTimeout(()=>gust.hidden=true,2100)
}
if(document.body){
 bind('map11',map11);
 const bubble=$('whisper');let grab=null;
 bubble.title='Перетащи за край. Двойной щелчок вернёт к духу.';
 bubble.onpointerdown=e=>{
  const r=bubble.getBoundingClientRect();grab={x:e.clientX-r.left,y:e.clientY-r.top};
  bubble.setPointerCapture(e.pointerId)
 };
 bubble.onpointermove=e=>{
  if(!grab)return;
  pinned11={x:e.clientX-grab.x,y:e.clientY-grab.y};bubble.classList.add('pinned11')
 };
 bubble.onpointerup=bubble.onpointercancel=()=>grab=null;
 bubble.ondblclick=()=>{pinned11=null;bubble.classList.remove('pinned11')}
}
