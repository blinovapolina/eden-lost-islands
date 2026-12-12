import assert from 'node:assert/strict';
import {spawn} from 'node:child_process'
import fs from 'node:fs'
const proc=spawn(process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',['--remote-debugging-pipe','--no-sandbox','--single-process','--in-process-gpu','--disable-gpu','--user-data-dir='+fs.mkdtempSync('/tmp/rc-')],{stdio:['ignore','ignore','pipe','pipe','pipe']})
proc.stderr.on('data',d=>{if(/FATAL/.test(d))console.log(String(d))})
let id=0,b='',q={},sessionId
proc.stdio[4].on('data',d=>{b+=d;while(b.includes('\0')){let i=b.indexOf('\0'),o=JSON.parse(b.slice(0,i));b=b.slice(i+1);if(o.id)q[o.id](o.result||o.error);if(o.method==='Runtime.exceptionThrown')console.log(o.params.exceptionDetails.exception?.description)}})
let c=(method,params={})=>new Promise(r=>{q[++id]=r;proc.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0')})
const {targetId}=await c('Target.createTarget',{url:'about:blank'})
sessionId=(await c('Target.attachToTarget',{targetId,flatten:true})).sessionId
await c('Runtime.enable')
await c('Page.enable')
await c('Page.addScriptToEvaluateOnNewDocument',{source:"const connect=AudioNode.prototype.connect; AudioNode.prototype.connect=function(dest,...args){if(dest===this.context.destination){window.meter??=this.context.createAnalyser();connect.call(this,window.meter)}return connect.call(this,dest,...args)}"})
await c('Emulation.setDeviceMetricsOverride',{width:1672,height:941,deviceScaleFactor:1,mobile:false})
await c('Page.navigate',{url:'file://'+process.cwd()+'/EDEN_demo.html'})
const wait=t=>new Promise(r=>setTimeout(r,t)),js=async expression=>(await c('Runtime.evaluate',{expression,returnByValue:true})).result?.value
async function shot(name){fs.writeFileSync('../'+name+'.png',Buffer.from((await c('Page.captureScreenshot')).data,'base64'))}
await wait(850)
let xy=await js('(()=>{let r=document.getElementById("start").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
for(let type of ['mousePressed','mouseReleased'])await c('Input.dispatchMouseEvent',{type,x:xy[0],y:xy[1],button:'left',clickCount:1})
await wait(650)
console.log(await js('[introVideo.duration,introVideo.currentTime,introVideo.hidden]'))
if(process.argv[2]){await wait(22400);console.log(await js('[cinematic.hidden,hud.hidden,introVideo.currentTime]'))}else await js("document.getElementById('skipIntro').click()")
await wait(350)
await js('skipCoach.click()');await wait(400)
await shot('RC9_start')
assert.deepEqual(await js(`(()=>{gift9.click();gift9.click();return [gift9.disabled,JSON.parse(localStorage['eden-reserve-v4']).lights,document.querySelector('[data-tool=pool]').previousElementSibling.dataset.tool,houses.parentElement.id]})()`),[true,2,'water','shelters9'])
await js('houses.click()')
assert.match(await js('dialog.innerText'),/ускоряет соседние посадки/)
await js('document.getElementById("cancel").click()')
for(const id of ['isle8','tasks8','tracks8']){
 for(const d of [1,-1]){
 const [x,y]=await js('(()=>{let r=document.querySelector("#'+id+' .grip8").getBoundingClientRect();return [r.x+r.width/2,r.y+12]})()')
 const end=x+(id==='tracks8'?1:-1)*d*120
 for(const [type,px] of [['mousePressed',x],['mouseMoved',end],['mouseReleased',end]])await c('Input.dispatchMouseEvent',{type,x:px,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
 await wait(300)
 console.log(id,d,await js('['+id+'.classList.contains("fold8"),pause.getBoundingClientRect().x]'))
 }
}
await js(`world.dispatchEvent(new WheelEvent('wheel',{clientX:830,clientY:480,deltaX:62,deltaY:-40}));world.dispatchEvent(new WheelEvent('wheel',{clientX:830,clientY:480,ctrlKey:true,deltaY:-25}))`)
await wait(240);await shot('RC9_pan')
await js(`let o=JSON.parse(localStorage['eden-reserve-v4']);Object.assign(o,{cleared:[1,3,17,24],source:true,stream:true,clock:76,weather:'dry'});o.map[12]=o.crop[12]=3;o.age[12]=20;localStorage['eden-reserve-v4']=JSON.stringify(o)`)
await c('Page.reload');await wait(1250);await js('document.getElementById("continue").click()');await wait(440);await shot('RC9_dry')
assert.equal(await js('gift9.disabled'),true)
assert.match(await js('document.getElementById("whisper").innerText'),/Полей участки/)
await js("document.querySelector('[data-tool=water]').click()")
const thirsty=await js(`(()=>{const r=world.getBoundingClientRect(), k=Math.min(r.width/960,r.height/650);return [r.left+r.width/2-2*59.2*.762*k,r.top+r.height/2+(-90+(142+2*29.6-325)*.762)*k]})()`)
for(const type of ['mousePressed','mouseReleased'])await c('Input.dispatchMouseEvent',{type,x:thirsty[0],y:thirsty[1],button:'left',clickCount:1})
await wait(800)
assert.ok(await js("JSON.parse(localStorage['eden-reserve-v4']).wet[12]>0"))
await shot('RC9_watered')
console.log(await js(`document.querySelector('[data-tool=cross]').click();document.querySelector('[data-parent="0"]').click();document.querySelector('[data-parent="1"]').click();preview.click();[dialog.innerText.includes('Мутация'),dialog.scrollHeight,dialog.clientHeight]`))
await shot('RC9_cross')
await js('document.getElementById("apply").click()');await wait(300)
await js("world.dispatchEvent(new PointerEvent('pointerdown',{clientX:836,clientY:330,isPrimary:true,button:0}))")
await wait(200);console.log(await js('strong.click();prev8.click();document.getElementById("dip8")?.click();[dialog.innerText.slice(0,120),dialog.scrollHeight,dialog.clientHeight]'));await shot('RC9_wind');proc.kill()
