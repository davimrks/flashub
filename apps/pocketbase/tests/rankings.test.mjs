// Run with node apps/pocketbase/tests/rankings.test.mjs. No database writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const progression={exports:{}};
vm.runInNewContext(readFileSync(new URL('../pb_hooks/progression.js',import.meta.url),'utf8'),{module:progression});
const module={exports:{}};
vm.runInNewContext(readFileSync(new URL('../pb_hooks/ev-lib.js',import.meta.url),'utf8'),{module,__hooks:'.',require:()=>progression.exports,BadRequestError:Error});
const record=values=>({...values,getString:k=>String(values[k]??''),getFloat:k=>Number(values[k]??0),getBool:k=>Boolean(values[k])});
const users=['a','b','c','d'].map(id=>record({id,name:id,state:id==='d'?'RJ':'SP',public_profile:id!=='b'}));
const drivers=users.map(({id})=>record({id,user:id,company:id==='d'?'south':'north'}));
const start='2026-05-01T00:00:00.000Z',end='2026-05-01T23:59:59.999Z';
function charge(driver,kwh,unit='1',at=start,status='confirmed'){
 return record({driver,kwh,unit,status,company:drivers.find(d=>d.id===driver).company,occurred:at.replace('T',' ')});
}
const sessions=[charge('a',0.1),charge('a',0.2,'2',end),charge('b',0.15),charge('b',0.15),charge('c',0.3),charge('d',1),charge('d',9,'1',start,'cancelled'),charge('c',0.1,'1','2026-04-30T23:59:59.999Z')];
const app={
 findRecordById:(type,id)=>type==='companies'?record({id,name:id}):users.find(u=>u.id===id),
 findRecordsByFilter:(type,f,sort,limit,offset,p)=>type==='hub_vehicles'?[]:type==='drivers'?drivers.filter(d=>!p.u||p.u===d.user):sessions.filter(s=>s.status==='confirmed'&&s.occurred>=p.s&&s.occurred<=p.e&&(!p.c||p.c===s.company))
};
const rank=(options={})=>module.exports.execute(app,users[0],'rankings',{start,end,prevStart:'2026-04-30T00:00:00.000Z',prevEnd:start,...options});
const globalRank=rank();
assert.equal(globalRank.total,4);
assert.equal(globalRank.me.position,2);
assert.equal(globalRank.me.prevPosition,null);
assert.equal(globalRank.me.tied,true);
assert.equal(globalRank.me.score,0.3);
assert.equal(globalRank.series.at(-1).position,2);
assert.equal(globalRank.entries[2].name,'Participante anônimo');
assert.equal(globalRank.entries[2].userId,'');
assert.equal(globalRank.entries[3].position,4);
assert.equal(globalRank.entries[3].prevPosition,1);
assert.equal(rank({scope:'regional'}).total,3);
assert.equal(rank({scope:'operator'}).network,'north');
assert.equal(rank({scope:'operator'}).total,3);
assert.throws(()=>rank({scope:'operator',network:'south'}));
assert.equal(rank({metric:'charges'}).me.score,2);
assert.equal(rank({metric:'units'}).me.score,2);
assert.equal(rank({metric:'units'}).me.position,1);
assert.equal(rank({metric:'economy'}).leader.score,3);
assert.equal(rank({metric:'co2'}).leader.score,0.9);
assert.throws(()=>rank({start:end,end:start}));
const next=rank({offset:2});
assert.deepEqual(Array.from(next.entries,e=>e.key),Array.from(globalRank.entries,e=>e.key).slice(2));
assert.equal(next.total,4);
assert.equal(next.leader.key,globalRank.leader.key);
assert.equal(rank({offset:-3}).entries.length,4);
console.log('Rankings OK');
