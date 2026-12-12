import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [root,out,binary]=process.argv.slice(2);
mkdirSync(out,{recursive:true});
const child=spawn(binary,['--no-sandbox','--single-process','--in-process-gpu','--disable-gpu','--remote-debugging-pipe','--user-data-dir='+join(out,'profile')],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let id=0, buf='',session;
const pending=new Map(), listeners={};
const send=(method,params={},s=session)=>new Promise((res,rej)=>{
 const key=++id; pending.set(key,[res,rej]);
 child.stdio[3].write(JSON.stringify({id:key,method,params,...(s?{sessionId:s}:{})})+'\0');
});
child.stdio[4].on('data',data=>{
 buf+=data;
 let index;
 while((index=buf.indexOf('\0'))>=0){
  const msg=JSON.parse(buf.slice(0,index));buf=buf.slice(index+1);
  if(pending.has(msg.id)){
   const [res,rej]=pending.get(msg.id);pending.delete(msg.id);
   if(msg.error)rej(Error(JSON.stringify(msg.error)));else res(msg.result);
  }else listeners[msg.method]?.(msg.params);
 }
});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const errors=[],missing=[],requests=new Set();
let offline=false;
listeners['Runtime.exceptionThrown']=p=>errors.push(p.exceptionDetails.text);
listeners['Network.requestWillBeSent']=p=>{if(offline&&/^https?:/.test(p.request.url))errors.push(p.request.url)};
listeners['Fetch.requestPaused']=async p=>{
 const url=new URL(p.request.url), path=url.pathname==='/app/'?'/app/index.html':url.pathname;
 const types={'.mjs':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.webm':'video/webm'};
 try {
  const b=readFileSync(join(root,path));
  requests.add(path);
  await send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:types[extname(path)]}],body:b.toString('base64')});
 }catch { if(path!='/favicon.ico')missing.push(path);await send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:404}); }
};
const ev=async expression=>{
 const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true});
 if(exceptionDetails)throw Error(exceptionDetails.exception?.description??exceptionDetails.text);
 return result.value;
};
async function until(expr){for(let i=0;i<100;i++){if(await ev(expr))return;await wait(45)}throw Error(expr)}
async function resize(width,height){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await wait(100)}
const button=id=>ev('document.getElementById('+JSON.stringify(id)+').click()');
const choose=k=>ev('((b)=>{if(!b.classList.contains("selected"))b.click()})(document.querySelector('+JSON.stringify('[data-tool="'+k+'"]')+'))');
function mouse(type,[x,y],extra={}){return send('Input.dispatchMouseEvent',{type,x,y,...extra})}
async function click(p){await mouse('mousePressed',p,{button:'left',clickCount:1});await mouse('mouseReleased',p,{button:'left',clickCount:1})}
let z=1,px=0,py=0;
async function point(x,y){
 const [left,top,width,height]=await ev("(()=>{const r=document.querySelector('#world').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()");
 const k=Math.min(width/960,height/650);
 return [left+(width-960*k)/2+(480+px+.762*z*(x-480))*k,top+(height-650*k)/2+(235+py+.762*z*(y-325))*k];
}
const center=i=>[480+(i%6-Math.floor(i/6))*59.2,142+(i%6+Math.floor(i/6))*29.6];
const pcell=i=>point(...center(i));
const state="JSON.parse(localStorage.getItem('eden-reserve-v4'))";
async function shot(name){await mouse('mouseMoved',[4,4]);await until("!document.querySelector('#toast').classList.contains('show')");await wait(200);const r=await send('Page.captureScreenshot',{format:'png'});writeFileSync(join(out,name),Buffer.from(r.data,'base64'))}
try{
 const {targetId}=await send('Target.createTarget',{url:'about:blank'});
 session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
 await send('Fetch.enable',{patterns:[{urlPattern:'http://eden.test/*'}]});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 const ctx=CanvasRenderingContext2D.prototype, draw=ctx.drawImage, stroke=ctx.stroke, turn=ctx.setTransform;
 const begin=ctx.beginPath, move=ctx.moveTo, line=ctx.lineTo;
 window.probe={frames:[],highlights:[]};
 ctx.setTransform=function(...a){if(this.canvas.id==='world'){probe.frames=[];probe.highlights=[]}return turn.apply(this,a)};
 ctx.drawImage=function(im,...a){if(this.canvas.id==='world')probe.frames.push([im.src||"data:canvas",a]);return draw.call(this,im,...a)};
 ctx.beginPath=function(){this.probePoints=[];return begin.call(this)};
 ctx.moveTo=function(x,y){this.probePoints?.push([x,y]);return move.call(this,x,y)};
 ctx.lineTo=function(x,y){this.probePoints?.push([x,y]);return line.call(this,x,y)};
 ctx.stroke=function(){if(this.canvas.id==='world'&&['#fff3a0','#b55d45'].includes(this.strokeStyle))probe.highlights.push(this.probePoints);return stroke.call(this)};
 `});
 await resize(1168,657);
 await send('Page.navigate',{url:'http://eden.test/app/'});
 await until("typeof probe!=='undefined' && probe.frames.some(x=>x[0].endsWith('channel_dry.png'))");
 await button('start');await button('skipIntro');await button('skipCoach');await until(state+'?.source===false');await wait(300);
 assert.equal(await ev("probe.frames.filter(x=>x[0].endsWith('waterfall_outlet.png')).length"),0);
 await shot('EDEN_ISLAND02_dry.png');
 async function checkGrid(){
  for(let i=0;i<36;i++){
   const p=await pcell(i);const [x,y]=center(i);
   await mouse('mouseMoved',p);
   await until(`probe.highlights.some(path=>path?.some(([x,y])=>Math.abs(x-${x})<.01&&Math.abs(y-${y+29.6})<.01))`);
   // Empty protection attempts exercise pointerdown and retain the same outline without changing the map.
   await click(p);
   await until(`probe.highlights.some(path=>path?.some(([x,y])=>Math.abs(x-${x})<.01&&Math.abs(y-${y+29.6})<.01))`);
  }
 }
 await choose('shield');await checkGrid();
 await choose('water');await click(await pcell(22));assert.equal(await ev(state+'.source'),false);
 await choose('water');await click(await pcell(14));await until(state+'.source');assert.equal(await ev(state+'.stream'),false);await click(await pcell(22));await until(state+'.stream');
 await until("probe.frames.filter(x=>x[0].endsWith('waterfall_outlet.png')).length===1");
 assert.ok(await ev("probe.frames.some(x=>x[0].endsWith('channel_awake.png'))"));
 await choose('moss');
 const before=await ev(state);
 for(const xy of [[508,304],[480,349],[452,395],[552,431]]){await click(await point(...xy));await wait(400);assert.deepEqual((await ev(state)).map,before.map)}
 console.log('Stream clicks blocked');
 await ev(`(()=>{
  const im=window.apronSample??=new Image();
  if(!im.src)im.src='/assets/island01/world/island02_apron_dry.png';
  return im.complete&&im.naturalWidth>0;
 })()`);
 await until('apronSample.complete&&apronSample.naturalWidth>0');
 const tile=await ev(`(()=>{
  const c=document.createElement('canvas');c.width=960;c.height=650;
  const g=c.getContext('2d');g.drawImage(apronSample,0,0);
  const a=g.getImageData(0,0,960,650).data;
  for(let y=230;y<450;y+=3)for(let x=650;x<790;x+=3){
   if(a[(x+960*y)*4+3]<240)continue;
   if(Array.from({length:36},(_,i)=>Math.abs(x-(480+(i%6-Math.floor(i/6))*59.2))/59.2+Math.abs(y-(142+(i%6+Math.floor(i/6))*29.6))/29.6).every(d=>d>1.08))return [x,y];
  }
 })()`);
 assert.ok(tile,'opaque decorative apron outside all interactive cells');
 console.log('Opaque apron miss at world coordinates',tile);
 const decor=await point(...tile);
 await mouse('mouseMoved',decor);await click(decor);await wait(500);
 assert.deepEqual({...await ev(state),clock:0},{...before,clock:0});assert.equal(await ev('probe.highlights.length'),0);
 await button('plus');z=1.15;await wait(100);
 const from=await point(480,295),k=657/650;
 await mouse('mousePressed',from,{button:'left',clickCount:1,modifiers:8});
 const to=[from[0]+18*k,from[1]-11*k];
 await mouse('mouseMoved',to,{button:'left',buttons:1,modifiers:8});
 await mouse('mouseReleased',to,{button:'left',modifiers:8});
 px=18;py=-11;await wait(100);
 await click(await pcell(29));await until(state+'.map[29]===1');
 await until("probe.frames.some(x=>x[0].endsWith('channel_awake.png'))");
 await resize(1024,768);await choose('shield');await checkGrid();
 await resize(1168,657);await button('resetCam');z=1;px=py=0;await wait(100);
 for(const [key,i,v] of [['moss',15,1],['tree',16,3],['flower',21,4],['tree',23,3],['moss',34,1],['mushroom',33,2]]){
  await choose(key);await click(await pcell(i));await until(state+`.map[${i}]===${v}`);await ev("document.getElementById('welcomeMap')?.click()");
 }
 await choose('moss');await shot('EDEN_ISLAND02_partial.png');
 assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
 console.log('HTTP routing PASS, 72 center clicks and highlights, zoom/pan/resize, source, decorative miss, planting, channel and outlet');
 await send('Fetch.disable');offline=true;
 await send('Page.navigate',{url:pathToFileURL(join(root,'EDEN_demo.html')).href});
 await until("typeof probe!=='undefined' && probe.frames.some(x=>x[0].startsWith('data:image/png')) && !!document.querySelector('#start')");
 await button('start');await button('skipIntro');await button('skipCoach');await until(state+'?.source===false');await wait(300);
 await choose('water');await click(await pcell(14));await until(state+'.source');assert.equal(await ev(state+'.stream'),false);await click(await pcell(22));await until(state+'.stream');
 await choose('moss');await click(await pcell(29));await until(state+'.map[29]===1');
 assert.ok(await ev("probe.frames.every(x=>x[0].startsWith('data:'))"));
 assert.deepEqual(errors,[]);
 console.log('Standalone file:// PASS, source + planting, drawn assets embedded and no HTTP requests');
}finally{child.kill()}
