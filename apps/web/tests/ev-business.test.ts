import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { randomBytes } from 'node:crypto';
import { previewSessions } from '../src/lib/csv.ts';

class Row {
	id: string;
	name: string;
	data: Record<string, unknown>;
	constructor(collection: { name: string }, data: Record<string, unknown> = {}) {
		this.id = String(data.id || randomBytes(8).toString('hex').slice(0, 15));
		this.name = collection.name;
		this.data = { created: new Date().toISOString(), ...data };
	}
	set(k: string, v: unknown) {
		this.data[k] = v;
	}
	getString(k: string) {
		return String(this.data[k] ?? '');
	}
	getInt(k: string) {
		return Math.trunc(Number(this.data[k] || 0));
	}
	getFloat(k: string) {
		return Number(this.data[k] || 0);
	}
	getBool(k: string) {
		return !!this.data[k];
	}
	setPassword(v: string) {
		this.data.password = v;
	}
	collection() {
		return { name: this.name };
	}
}
function fixture(withVehicle = true) {
	const db: Record<string, Row[]> = {};
	const app = {
		findCollectionByNameOrId: (name: string) => ({ name }),
		attempt: (work: () => unknown) => work(),
		findRecordById: (name: string, id: string) => {
			const r = (db[name] || []).find((r) => r.id === id);
			if (!r) throw new Error('missing ' + name + ':' + id);
			return r;
		},
		save: (r: Row) => {
			db[r.name] ??= [];
			const i = db[r.name].findIndex((a) => a.id === r.id);
			if (i < 0) db[r.name].push(r);
			else db[r.name][i] = r;
		},
		delete: (r: Row) => {
			db[r.name] = (db[r.name] || []).filter((a) => a.id !== r.id);
		},
		findRecordsByFilter: (
			name: string,
			filter: string,
			_sort: string,
			_limit: number,
			_offset: number,
			params: Record<string, unknown> = {},
		) => {
			return (db[name] || []).filter((r) => {
				const field = (path: string): unknown => {
					if (path === 'id') return r.id;
					let value: unknown = r.data;
					for (const part of path.split('.')) value = (value as Record<string, unknown>)?.[part];
					return value ?? '';
				};
				let expression = filter.replace(/\{:([a-z_]+)\}/g, (_m, key) =>
					JSON.stringify(params[key] ?? ''),
				);
				expression = expression.replace(
					/([a-z_]+(?:\.[a-z_]+)?)\s*(<=|>=|!=|=|<|>)\s*("[^"]*"|'[^']*'|\d+|false|true)/g,
					(_m, key, op, value) =>
						`field('${key}') ${op === '=' ? '===' : op === '!=' ? '!==' : op} ${value}`,
				);
				return Function('field', 'return ' + expression)(field) as boolean;
			});
		},
	};
	const load = (file: string) => {
		const module = { exports: {} };
		runInContext(
			readFileSync(new URL('../../api/rules/' + file, import.meta.url), 'utf8'),
			createContext({ module, BadRequestError: Error }),
		);
		return module.exports;
	};
	const hooks: Record<string, object> = { './progression.js': load('progression.js'), './loyalty.js': load('loyalty.js'), './network.js': load('network.js'), './invites.js': load('invites.js') };
  const sandbox = {
    __hooks: '.',
    require: (path: string) => {
      assert.ok(hooks[path], path);
      return hooks[path];
    },
		module: {
			exports: {} as {
				execute: (
					app: unknown,
					actor: Row,
					action: string,
					data: Record<string, unknown>,
				) => Record<string, unknown>;
			},
		},
		Record: Row,
		BadRequestError: Error,
		ForbiddenError: Error,
		$security: { randomString: (n: number) => randomBytes(n).toString('hex').slice(0, n) },
		Date,
		Math,
		JSON,
		isFinite,
	};
	runInContext(
		readFileSync(new URL('../../api/rules/ev-lib.js', import.meta.url), 'utf8'),
		createContext(sandbox),
	);
	const add = (name: string, data: Record<string, unknown>) => {
		const r = new Row({ name }, data);
		app.save(r);
		return r;
	};
	const co = add('companies', {
		name: 'Empresa de teste em memória',
		status: 'active',
		general_rewards: true,
	});
	const actor = add('users', {
		role: 'operator',
		company: co.id,
		verified: true,
		email: 'gestor@example.invalid',
	});
	const p = add('programs', {
		company: co.id,
		scope: 'operator',
		status: 'active',
		name: 'Programa interno',
		points_per_kwh: 2,
		validity_days: 365,
		referral_points: 50,
	});
	const generalProgram = add('programs', {
		scope: 'general',
		status: 'active',
		name: 'Flashub Rewards',
		points_per_kwh: 1,
		validity_days: 365,
	});
	const u = add('users', {
		role: 'driver',
		verified: true,
		name: 'Motorista em memória',
		email: 'motorista@example.invalid',
	});
	if (withVehicle) add('hub_vehicles', { owner: u.id, brand: 'BYD', model: 'Seal', body: 'sedan', color: '#ffffff' });
	const dr = add('drivers', {
		company: co.id,
		user: u.id,
		email: u.getString('email'),
		name: 'Motorista em memória',
		external_id: 'driver-1',
		referral_code: 'MEMORIA',
	});
	const execute = (action: string, data: Record<string, unknown> = {}, who = actor) =>
		sandbox.module.exports.execute(app, who, action, data);
	const row = {
		external_id: 'sessao-1',
		driver_id: 'driver-1',
		unit: '',
		occurred: new Date(Date.now() - 1000).toISOString(),
		kwh: 20,
		amount: 50,
		status: 'confirmed',
	};
	const joinGeneral = () => execute('program_join', { program: generalProgram.id }, u);
	return { db, app, add, co, actor, p, u, dr, execute, row, joinGeneral };
}

test('CSV: prévia, duplicados e validações', () => {
	const csv =
		'external_id;driver_id;unit;occurred;kwh;amount;status\ns1;d1;;2026-11-01T12:00:00-03:00;20;50;confirmed\ns1;d1;;2026-11-02T12:00:00-03:00;10;30;confirmed';
	const rows = previewSessions(csv, new Set());
	assert.equal(rows.length, 2);
	assert.equal(rows[0].errors.length, 0);
	assert.equal(rows[1].duplicate, true);
	const invalid = previewSessions('external_id;occurred;kwh\ns2;sem-data;-1', new Set());
	assert.ok(invalid[0].errors.length >= 2);
});
test('Sessão concede pontos em carteiras separadas e nunca duplica', () => {
	const f = fixture();
	f.joinGeneral();
	const result = f.execute('import_sessions', { rows: [f.row] });
	assert.equal(result.imported, 1);
	assert.equal(f.db.wallets.length, 2);
	assert.equal(f.db.wallets.find((w) => w.getString('scope') === 'operator')?.getInt('balance'), 40);
	assert.equal(f.db.wallets.find((w) => w.getString('scope') === 'general')?.getInt('balance'), 20);
	const again = f.execute('import_sessions', { rows: [f.row] });
	assert.equal(again.duplicates, 1);
	assert.equal(f.db.points.length, 2);
});
test('Sem adesão geral a recarga pontua apenas na rede', () => {
	const f = fixture();
	f.execute('import_sessions', { rows: [f.row] });
	assert.equal(f.db.wallets.length, 1);
	assert.equal(f.db.wallets[0].getString('scope'), 'operator');
	assert.equal(f.db.wallets[0].getInt('balance'), 40);
});
test('Sessão não identificada não gera pontos', () => {
	const f = fixture();
	const result = f.execute('import_sessions', { rows: [{ ...f.row, driver_id: 'desconhecido' }] });
	assert.equal(result.unmatched, 1);
	assert.equal((f.db.points || []).length, 0);
	assert.equal(f.db.sessions[0].getString('driver'), '');
});
test('Resgate idempotente, saldo no backend e estorno de sessão', () => {
	const f = fixture();
	f.execute('import_sessions', { rows: [f.row] });
	const w = f.db.wallets.find((w) => w.getString('scope') === 'operator')!;
	const reward = f.add('rewards', {
		company: f.co.id,
		program: f.p.id,
		name: 'Benefício',
		points_cost: 15,
		cost: 5,
		stock: 2,
		status: 'active',
		financier: 'Operador',
	});
	const result = f.execute('redeem', { reward: reward.id, wallet: w.id, key: 'operacao' }, f.u);
	assert.ok(result.code);
	assert.equal(w.getInt('balance'), 25);
	f.execute('redeem', { reward: reward.id, wallet: w.id, key: 'operacao' }, f.u);
	assert.equal(w.getInt('balance'), 25);
	assert.equal(reward.getInt('stock'), 1);
	assert.equal(f.db.redemptions.length, 1);
	f.execute('cancel_session', { id: f.db.sessions[0].id });
	assert.equal(w.getInt('balance'), -15);
	assert.throws(
		() => f.execute('redeem', { reward: reward.id, wallet: w.id, key: 'novo' }, f.u),
		/insuficiente/,
	);
	f.execute('cancel_session', { id: f.db.sessions[0].id });
	assert.equal(w.getInt('balance'), -15);
});
test('Outro operador não altera dados e motorista não cria campanha', () => {
	const f = fixture();
	const other = f.add('users', { role: 'operator', company: 'outraempresa1234' });
	assert.throws(
		() => f.execute('driver_save', { id: f.dr.id, name: 'Alterado' }, other),
		/missing|outra empresa/,
	);
	assert.throws(() => f.execute('campaign_save', { name: 'Não permitido' }, f.u), /exclusivo/);
});
test('Indicação recompensa somente a primeira conversão', () => {
	const f = fixture();
	const refUser = f.add('users', { role: 'driver', verified: true });
	const ref = f.add('drivers', {
		company: f.co.id,
		user: refUser.id,
		name: 'Indicador',
		email: 'indicador@example.invalid',
	});
	const referral = f.add('referrals', {
		company: f.co.id,
		referrer: ref.id,
		referred: f.dr.id,
		status: 'pending',
		created: new Date(Date.now() - 5000).toISOString(),
	});
	f.execute('import_sessions', { rows: [f.row] });
	assert.equal(referral.getString('status'), 'approved');
	assert.equal(f.db.points.filter((p) => p.getString('key').startsWith('referral:')).length, 2);
	f.execute('import_sessions', { rows: [{ ...f.row, external_id: 'sessao-2' }] });
	assert.equal(f.db.points.filter((p) => p.getString('key').startsWith('referral:')).length, 2);
});
test('Carteira de outro motorista e programa incorreto são bloqueados', () => {
	const f = fixture();
	f.joinGeneral();
	f.execute('import_sessions', { rows: [f.row] });
	const w = f.db.wallets.find((w) => w.getString('scope') === 'operator')!;
	const stranger = f.add('users', { role: 'driver', verified: true });
 f.add('hub_vehicles', { owner: stranger.id, brand: 'BYD', model: 'Seal', body: 'sedan', color: '#ffffff' });
	const reward = f.add('rewards', {
		company: f.co.id,
		program: f.p.id,
		name: 'Benefício',
		points_cost: 5,
		cost: 1,
		stock: 2,
		status: 'active',
	});
	assert.throws(
		() => f.execute('redeem', { reward: reward.id, wallet: w.id, key: 'intruso' }, stranger),
		/autorizada/,
	);
	const general = f.db.wallets.find((w) => w.getString('scope') === 'general')!;
	assert.throws(
		() => f.execute('redeem', { reward: reward.id, wallet: general.id, key: 'programa' }, f.u),
		/outra carteira/,
	);
});
test('Campanha confirma e estorna custo registrado na sessão', () => {
	const f = fixture();
	const campaign = f.add('campaigns', {
		company: f.co.id,
		name: 'Campanha',
		status: 'active',
		objective: 'special',
		budget: 20,
		spent: 0,
		reward_points: 10,
		incentive_cost: 8,
	});
	const part = f.add('participations', {
		company: f.co.id,
		campaign: campaign.id,
		driver: f.dr.id,
		status: 'pending',
		created: new Date(Date.now() - 3000).toISOString(),
	});
	f.execute('import_sessions', { rows: [f.row] });
	assert.equal(campaign.getInt('spent'), 8);
	assert.equal(part.getString('status'), 'converted');
	assert.equal(f.db.sessions[0].getInt('campaign_cost'), 8);
	campaign.set('incentive_cost', 12);
	f.execute('cancel_session', { id: f.db.sessions[0].id });
	assert.equal(campaign.getInt('spent'), 0);
	assert.equal(part.getString('status'), 'pending');
});
test('Orçamento bloqueia concessão comercial fora do limite', () => {
	const f = fixture();
	const campaign = f.add('campaigns', {
		company: f.co.id,
		name: 'Campanha',
		status: 'active',
		objective: 'special',
		budget: 5,
		spent: 0,
		reward_points: 10,
		incentive_cost: 8,
	});
	const part = f.add('participations', {
		company: f.co.id,
		campaign: campaign.id,
		driver: f.dr.id,
		status: 'pending',
		created: new Date(Date.now() - 3000).toISOString(),
	});
	f.execute('import_sessions', { rows: [f.row] });
	assert.equal(campaign.getInt('spent'), 0);
	assert.equal(part.getString('status'), 'pending');
	assert.equal(f.db.points.filter((p) => p.getString('key').startsWith('campaign:')).length, 0);
});

test('importação fixa modelo, soma estações distintas e não duplica XP', () => {
  const f = fixture();
  const car = f.db.hub_vehicles[0];
  const unit = f.add('units', {company:f.co.id, name:'A'});
  f.add('achievements',{category:'charges',level:1,threshold:1,name:'Iniciante'});
  const first = {...f.row,unit:unit.id};
  f.execute('import_sessions',{rows:[first]});
  car.set('model','King');
  f.execute('import_sessions',{rows:[first,{...first,external_id:'second'}]});
  assert.equal(f.db.sessions[0].getString('rank_vehicle'),'BYD Seal');
  assert.equal(f.db.sessions[1].getString('rank_vehicle'),'BYD King');
  const xp = () => f.execute('achievements_status',{},f.u).xp as {total:number};
  assert.equal(xp().total,620);
  assert.equal(xp().total,620);
  f.execute('cancel_session',{id:f.db.sessions[0].id});
  assert.equal(xp().total,580);
});

test('o bônus da medalha entra uma única vez no Flashub e não aumenta a carteira de rede', () => {
  const f = fixture();
  f.joinGeneral();
  f.add('achievements', {category: 'charges', level: 1, threshold: 1, name: 'Iniciante', points_reward: 30});
  f.execute('import_sessions', {rows: [f.row]});
  f.execute('achievements_status', {}, f.u);
  f.execute('achievements_status', {}, f.u);
  const balance = (scope: string) => f.db.wallets.find(w => w.getString('scope') === scope)?.getFloat('balance');
  assert.equal(balance('general'), 50);
  assert.equal(balance('operator'), 40);
  assert.equal(f.db.points.filter(p => p.getString('key').startsWith('achievement:')).length, 1);
});

test('motoristas sem carro podem consultar e ficam bloqueados nas ações de participação e resgate', () => {
  const f = fixture(false);
  assert.equal(f.execute('vehicle_get', {}, f.u).vehicle, null);
  assert.ok(f.execute('garage_list', {}, f.u));
  for (const action of ['program_join', 'join_campaign', 'redeem', 'garage_redeem']) {
    assert.throws(() => f.execute(action, {}, f.u), /Cadastre seu carro/);
  }
  assert.equal((f.db.wallets || []).length, 0);
  f.execute('vehicle_save', {brand:'BYD', model:'Dolphin', body:'hatch', color:'#ffffff'}, f.u);
  assert.equal(f.joinGeneral().enrolled, true);
});
