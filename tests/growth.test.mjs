import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../app/model.mjs'
test('Мох у родника и полив',()=>{
 const s=M.reserve();M.awaken(s);M.place(s,13,1);M.advance(s,4);assert.equal(s.age[13],5);assert.equal(M.residents(s).frog,-1);s.wet[13]=12;M.advance(s,4);assert.equal(M.residents(s).frog,13);
 M.landscape(s,13,'clear');M.syncGarden(s);assert.equal(s.age[13],0);M.undo(s);assert.equal(M.residents(s).frog,13);
})
test('Олень без пруда, урожай и разрыв рощи',()=>{
 const s=M.reserve();M.awaken(s);for(const i of [6,12,18])assert(M.place(s,i,3));assert.equal(M.residents(s).deer,-1);
 for(let i=0;i<110;i++)M.advance(s,1);assert.equal(M.residents(s).deer,12);assert(s.harvest>=3);M.landscape(s,12,'clear');assert.equal(M.residents(s).deer,-1)
})
test('Замена посадки сбрасывает рост, соседняя грибница ускоряет',()=>{
 const s=M.reserve();M.place(s,12,2);M.advance(s,25);M.place(s,18,3);M.advance(s,10);assert.equal(s.age[18],14);s.map[18]=1;M.syncGarden(s);assert.equal(s.age[18],0)
})
test('Магия действует 15 секунд и не меняет возраст взрослых растений',()=>{
 const s=M.reserve();M.place(s,6,3);s.boost=15;M.advance(s,16);assert.equal(s.age[6],31);assert.equal(s.boost,0);M.advance(s,17);assert.equal(M.mature(s)[6],3)
})
test('Свет, фазы, строительство, усиление и отмена',()=>{
 const s=M.reserve();assert(!M.house(s,'frog'));assert(M.catchLight(s,13));assert(!M.catchLight(s,13));assert.equal(s.lights,1);
 s.clock=108;assert.equal(M.phase(s),'Ночь');assert(M.catchLight(s,13));assert.equal(s.lights,3);
 M.awaken(s);M.place(s,13,1);M.advance(s,13);assert(M.house(s,'frog'));assert(M.house(s,'frog'));assert(!M.house(s,'frog'));assert.equal(s.lights,0)
 M.place(s,12,3);M.advance(s,1);assert.equal(s.age[12],1.3);M.undo(s);M.undo(s);assert.equal(s.huts.frog,1);assert.equal(s.lights,2)
})
