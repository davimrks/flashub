import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// PocketBase runs these hooks as CommonJS even though the workspace uses ESM.
function hook(file: string, hooks: Record<string, object> = {}) {
  const module = {exports: {}};
  const code = readFileSync(new URL('../../pocketbase/pb_hooks/' + file + '.js', import.meta.url), 'utf8');
  runInNewContext(code, { module, __hooks: '.', require: (path: string) => hooks[path], BadRequestError: Error });
  return module.exports as Record<string, any>;
}
const rules = hook('progression');
const api = hook('ev-lib', { './progression.js': rules, './loyalty.js': hook('loyalty') });
function row(id: string, fields: Record<string, unknown>) {
  const read = (key: string) => fields[key];
  return { id, getString: (key: string) => String(read(key) ?? ''), getBool: read, getFloat: read, getInt: read };
}

test('progressão sem teto, com saldo excedente e bônus por medalha', () => {
  const { experience, medalXP } = rules;
  assert.equal(experience(0, 0, 0, []).level, 1);
  assert.equal(experience(1, 139.9, 1, []).level, 1);
  assert.equal(experience(1, 140, 1, []).level, 2);
  assert.equal(experience(2, 410, 0, []).level, 3);
  assert.equal(experience(1, 1000, 0, []).earned, 820);
  assert.equal(experience(1, 1000, 0, []).needsCharge, true);
  assert.equal(experience(10000, 2501550000, 0, []).level, 10001);
  assert.deepEqual([1,2,3,4,5,6].map(medalXP), [500,1200,3000,7500,18000,42000]);
  assert.equal(rules.catalog['BYD Atto 2'], 'hybrid');
  const highLevel = experience(1000, 250 * 99 * 106 / 10 - 20000, 0, []);
  const master = experience(1000, highLevel.energy, 0, [{xp:medalXP(5), unlocked:true}]);
  assert.equal(highLevel.level, 100);
  assert.equal(master.level, 103);
  assert.equal(experience(1, 10, 1, [{xp: 100, unlocked:true},{xp:200, unlocked:false}]).total, 170);
});

test('classificação e série histórica usam o veículo da sessão e respeitam privacidade', () => {
  const actor = row('a', { role:'driver', name:'A' });
  const sessions = ['BYD Dolphin', 'BYD King', 'GWM Ora 5', ''].map((rank_vehicle, i) =>
    row('s'+i, { driver:i===2?'db':'da', rank_vehicle, kwh:10+i, occurred:'2025-03-02 00:00:00.000Z' }));
  const range = { start:'2025-03-01T00:00:00Z', end:'2025-03-03T00:00:00Z' };
  const records = {
    hub_vehicles:[row('v',{brand:'BYD',model:'King'})],
    drivers:[row('da',{user:'a'}),row('db',{user:'b'})],
    sessions,
    ranking_prizes:[row('p',{published:true,rules:JSON.stringify({...range,metric:'kwh',ties:[],drive:'ev'})})],
  };
  const app = {
    findRecordsByFilter: (key: keyof typeof records) => records[key] || [],
    findRecordById: (_:string, id:string) => id==='a'?actor:row('b',{name:'Private',role:'driver'}),
  };
  const rank = (params={}) => api.execute(app,actor,'rankings',{...range,...params});
  assert.equal(rank().me.score,11);
  assert.equal(rank().total,1);
  assert.equal(rank({drive:'all'}).me.score,34);
  const prize = rank({prize:'p',drive:'all'});
  assert.equal(prize.me.score,10);
  assert.equal(prize.me.vehicle,'BYD Dolphin');
  assert.equal(prize.me.position,2);
  assert.equal(prize.series.at(-1).score,10);
  assert.equal(prize.leader.vehicle,'');
  assert.equal(prize.leader.userId,'');
  assert.throws(()=>rank({drive:'invalid'}),/Categoria/);
});

test('veículo opcional do cadastro usa o catálogo e valida a cor', () => {
  const car = rules.signupVehicle('BYD Atto 2', '#1d4250');
  assert.equal(car.brand, 'BYD');
  assert.equal(car.model, 'Atto 2');
  assert.equal(car.body, 'suv');
  assert.equal(rules.signupVehicle('BYD Seal', '#ffffff').body, 'sedan');
  assert.equal(rules.signupVehicle('GWM Ora 03', '#ffffff').body, 'hatch');
  assert.equal(rules.signupVehicle('constructor', '#ffffff'), null);
  assert.equal(rules.signupVehicle('BYD Seal', 'azul'), null);
});
