/**
 * Recharges that arrive by themselves from a charging network, and who each of them belongs to.
 * The network says who its clients are and the driver confirms being one of them. See docs/conexoes.md.
 * Calls to the network itself are in ocpi-client.js, always outside a database transaction.
 */
const DAY = 86400000;
const MINUTE = 60000;
const CENTS = 0.005;
const LIMITS = { TRIES: 3, CODE_MINUTES: 10, CODE_TRIES: 5, RECEIPT_DAYS: 30, TROUBLE_MINUTES: 15, MAX_KWH: 250 };
const iso = (ms) => new Date(ms).toISOString();
const text = (v) => (v === null || v === undefined ? '' : String(v).trim());
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A server that has not received the tables yet keeps working without them. */
function installed(app) {
	try {
		return !!app.findCollectionByNameOrId('network_wishes');
	} catch {
		return false;
	}
}

function secret() {
	const key = $os.getenv('FLASHUB_KEYS_SECRET');
	if (key.length !== 32) throw new BadRequestError('Falta configurar neste servidor a proteção das chaves das redes.');
	return key;
}
const seal = (value) => $security.encrypt(value, secret());
const unseal = (value) => $security.decrypt(value, secret());
const mark = (value) => $security.hs256(value, secret());

/** Digits of a valid CPF, or nothing. */
function cpf(value) {
	const digits = text(value).replace(/\D/g, '');
	if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return '';
	for (const size of [9, 10]) {
		let sum = 0;
		for (let i = 0; i < size; i++) sum += Number(digits[i]) * (size + 1 - i);
		if (((sum * 10) % 11) % 10 !== Number(digits[size])) return '';
	}
	return digits;
}

/** The standard sends UTC and may leave out the Z. */
function moment(value) {
	const raw = text(value);
	return raw ? Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : raw + 'Z') : NaN;
}

/** What Flashub uses from a final record, in version 2.2.1 or 2.1.1. */
function readCdr(raw, link) {
	const token = raw.cdr_token || {};
	const place = raw.cdr_location || raw.location || {};
	const cost = raw.total_cost;
	const older = link.getString('version') === '2.1.1';
	const country = text(raw.country_code || (older ? link.getString('country') : '')).toUpperCase();
	const party = text(raw.party_id || (older ? link.getString('party') : '')).toUpperCase();
	return {
		id: text(raw.id), country, party, ident: country + '*' + party + '*' + text(raw.id),
		code: text(token.uid || raw.auth_id), contract: text(token.contract_id),
		start: moment(raw.start_date_time), end: moment(raw.end_date_time || raw.stop_date_time),
		kwh: Number(raw.total_energy), currency: text(raw.currency).toUpperCase(),
		amount: Number(cost && typeof cost === 'object' ? cost.incl_vat ?? cost.excl_vat : cost) || 0,
		location: text(place.id), place: text(place.name || place.address), address: text(place.address), direct: /^DC$/i.test(text(place.connector_power_type)),
		credit: raw.credit === true, reference: text(raw.credit_reference_id), charge: text(raw.session_id),
	};
}

/** Each check a final record goes through, in the order people see them. */
function inspect(cdr) {
	const hours = (cdr.end - cdr.start) / 3600000;
	const dated = isFinite(hours) && hours > 0 && cdr.end <= Date.now() + 5 * MINUTE;
	const power = cdr.direct ? 400 : 50;
	return [
		['Data e hora', dated, 'O começo e o fim não fazem sentido, ou estão no futuro.'],
		['Energia', cdr.kwh > 0 && cdr.kwh <= LIMITS.MAX_KWH && (!dated || cdr.kwh <= power * hours * 1.1 + 0.5), 'A energia não é possível para esse tempo de recarga.'],
		['Moeda', cdr.currency === 'BRL', 'O valor não está em real.'],
		['Código do cliente', !!(cdr.code || cdr.contract), 'Não veio o código do cliente.'],
	].map(([label, ok, why]) => ({ label, ok, why: ok ? '' : why }));
}

/** Same energy and same client, or same place while one of the clients is unknown. Two known people are two recharges. */
function alike(session, kwh, unit, driver) {
	if (Math.abs(session.getFloat('kwh') - kwh) >= CENTS) return false;
	const other = session.getString('driver');
	return driver && other ? driver === other : !!unit && session.getString('unit') === unit;
}

/** The same recharge that came from the network, now in a file. */
function twin(context, { kwh, at, unit, driver }) {
	if (!installed(context.app)) return false;
	return context.list('network_cdrs', 'company = {:c} && session != "" && status = "done" && ended >= {:a} && started <= {:b}', { c: context.cid, a: iso(at - 10 * MINUTE), b: iso(at + 10 * MINUTE) })
		.map((row) => context.find('sessions', row.getString('session')))
		.some((s) => alike(s, kwh, unit, driver));
}

const troubled = (link) => {
	const since = Date.parse(link.getString('failing'));
	return link.getString('stage') === 'live' && !!since && Date.now() - since >= LIMITS.TROUBLE_MINUTES * MINUTE;
};

function execute(action, d, context, inside) {
	const { app, actor, role, cid, list, first, find, make, patch, fail, audit, credit, register, undo } = context;
	const ready = installed(app);
	const linkOf = (company) => first('network_links', 'company = {:c}', { c: company });
	const clientOf = (driver) => first('network_clients', 'driver = {:d}', { d: driver });
	const driverOf = (codes) => {
		const found = {};
		codes.filter(Boolean).forEach((e) => list('drivers', 'company = {:c} && external_id = {:e}', { c: cid, e }).forEach((r) => { found[r.id] = r; }));
		return Object.keys(found).map((id) => found[id]);
	};
	const codesOf = (row) => [row.getString('contract'), row.getString('code')];

	/** The points a recharge itself gave, apart from missions and referrals. */
	const earned = (session) => {
		const got = { points: 0, general: 0 };
		list('points', 'session = {:s} && amount > 0', { s: session.id }).filter((p) => p.getString('key').startsWith('session:'))
			.forEach((p) => { got[find('wallets', p.getString('wallet')).getString('scope') === 'general' ? 'general' : 'points'] += p.getFloat('amount'); });
		return got;
	};
	const follow = (row, state, extra = {}) => {
		const live = row.getString('charge') && first('network_live', 'company = {:c} && ident = {:i}', { c: cid, i: row.getString('charge') });
		if (live) patch(live, { state, seen: iso(Date.now()), ...extra });
	};
	const unitOf = (name, address) => {
		if (!name) return '';
		const units = list('units', 'company = {:c}', { c: cid }).filter((u) => same(u.getString('name'), name));
		if (units.length > 1) return (units.find((u) => same(u.getString('address'), address)) || { id: '' }).id;
		if (units.length) return units[0].id;
		const unit = make('units', { company: cid, name, address, status: 'active' });
		audit('unidade.recebida', unit);
		return unit.id;
	};

	/** Decides what happens to a stored record. `approved` comes from a person, `claimed` from the receipt that identified the driver. */
	const settle = (row, link, { approved = false, claimed = false } = {}) => {
		const cdr = readCdr(JSON.parse(row.getString('original')), link);
		const hold = (reason) => {
			patch(row, { status: 'review', reason });
			follow(row, 'review');
			return row;
		};
		const wrong = inspect(cdr).filter((c) => !c.ok);
		if (!approved && wrong.length) return hold(wrong[0].why);
		if (first('sessions', 'company = {:c} && external_id = {:e}', { c: cid, e: cdr.id })) return hold('Já entrou por arquivo, com o mesmo número.');
		const owners = driverOf([cdr.contract, cdr.code]);
		if (owners.length > 1) return hold('O código pertence a dois clientes diferentes.');
		const driver = owners[0];
		const unit = unitOf(cdr.place, cdr.address);
		if (!approved) {
			const copy = list('sessions', 'company = {:c} && status = "confirmed" && occurred >= {:a} && occurred <= {:b}', { c: cid, a: iso(cdr.start - 10 * MINUTE).replace('T', ' '), b: iso(cdr.end + 10 * MINUTE).replace('T', ' ') })
				.some((s) => alike(s, cdr.kwh, unit, driver ? driver.id : '') && !first('network_cdrs', 'session = {:s}', { s: s.id }));
			if (copy) return hold('Parece a mesma recarga que já entrou por arquivo.');
		}
		const client = driver && driver.getString('user') && clientOf(driver.id);
		const agreed = client && Date.parse(client.getString('agreed'));
		if (!agreed || (!claimed && cdr.end < agreed)) {
			patch(row, { status: 'unmatched', reason: !driver ? 'Nenhum cliente com esse código.' : !agreed ? 'O cliente ainda não conectou a conta.' : 'Aconteceu antes de o cliente conectar a conta.' });
			return row;
		}
		const session = register({ external: cdr.id, dr: driver, unit, date: new Date(cdr.end), kwh: cdr.kwh, amount: cdr.amount, status: 'confirmed' });
		patch(row, { status: 'done', reason: '', session: session.id });
		follow(row, 'done', { user: driver.getString('user'), kwh: cdr.kwh, place: cdr.place, ...earned(session) });
		try { app.attempt(() => require(__hooks + '/ev-lib.js').syncAchievements(app, driver.getString('user'))); } catch (error) { app.logger().error('achievement sync failed', 'user', driver.getString('user'), 'err', String(error)); }
		return row;
	};
	/** The network took a recharge back. */
	const revert = (row, note) => {
		const session = row.getString('session');
		if (session) undo(find('sessions', session));
		patch(row, { status: 'credited', reason: 'A rede cancelou esta recarga.' });
		if (note) patch(note, { status: 'credit', reason: '' });
		follow(row, 'undone');
	};
	/** Recharges that ended after the driver connected and were waiting for the code. */
	const catchUp = (driver) => {
		const link = linkOf(cid);
		const client = clientOf(driver.id);
		const code = driver.getString('external_id');
		if (!link || !client || !client.getString('agreed') || !code || !driver.getString('user')) return;
		list('network_live', 'company = {:c} && user = "" && (code = {:e} || contract = {:e})', { c: cid, e: code }).forEach((l) => patch(l, { user: driver.getString('user') }));
		list('network_cdrs', 'company = {:c} && status = "unmatched" && ended >= {:a} && (code = {:e} || contract = {:e})', { c: cid, a: client.getString('agreed'), e: code })
			.sort((a, b) => (a.getString('ended') < b.getString('ended') ? -1 : 1)).forEach((row) => settle(row, link));
	};

	// ---------- What the network sends, through the receiver or a search ----------
	if (action === 'network_take') {
		if (!inside) return fail('Operação não reconhecida.');
		const { link, kind, raw } = inside;
		const country = link.getString('country'), party = link.getString('party');
		const older = link.getString('version') === '2.1.1';
		const mine = (r) => (older && !r.country_code) || (text(r.country_code).toUpperCase() === country && text(r.party_id).toUpperCase() === party);
		if (!raw || typeof raw !== 'object' || !text(raw.id)) return { refused: 'Registro sem identificação.' };
		if (!mine(raw)) {
			audit('conexao.recusada', link, { why: 'O registro diz ser de outra rede.' });
			return { refused: 'O registro não pertence a esta rede.' };
		}
		if (kind === 'session') {
			if (link.getString('stage') !== 'live') return { ok: true };
			const ident = text(raw.id);
			const old = first('network_live', 'company = {:c} && ident = {:i}', { c: cid, i: ident });
			const changed = moment(raw.last_updated);
			if (old && (['done', 'undone', 'review'].includes(old.getString('state')) || (changed && changed < Date.parse(old.getString('seen'))))) return { ok: true };
			const token = raw.cdr_token || {};
			const place = raw.location || {};
			const code = text(token.uid || raw.auth_id) || (old ? old.getString('code') : '');
			const contract = text(token.contract_id) || (old ? old.getString('contract') : '');
			const owners = driverOf([contract, code]);
			const client = owners.length === 1 && clientOf(owners[0].id);
			const start = moment(raw.start_date_time || raw.start_datetime);
			// A session of 2.2.1 only brings the code of the place, which an earlier recharge or the map can name.
			const location = text(raw.location_id || place.id);
			const seenPlace = location && first('network_cdrs', 'company = {:c} && location = {:l} && place != ""', { c: cid, l: location });
			const mapped = location && !seenPlace && first('map_stations', 'ocpi_location_id = {:l} && station_operator = {:o}', { l: location, o: link.getString('operator') });
			const known = text(place.name) || (seenPlace ? seenPlace.getString('place') : mapped ? mapped.getString('name') : '');
			const data = {
				company: cid, ident, code, contract, user: client && client.getString('agreed') ? owners[0].getString('user') : '',
				place: known || (old ? old.getString('place') : ''), started: start ? iso(start) : old ? old.getString('started') : iso(Date.now()),
				seen: iso(changed || Date.now()), kwh: isFinite(Number(raw.kwh)) ? Math.max(0, Number(raw.kwh)) : 0,
				state: /^(COMPLETED|INVALID)$/.test(text(raw.status)) ? 'ended' : 'charging',
			};
			if (old) patch(old, data);
			// A recharge already finished when it was first seen has nothing to show live.
			else if (data.state === 'charging') make('network_live', data);
			return { ok: true };
		}
		const cdr = readCdr(raw, link);
		const prior = first('network_cdrs', 'company = {:c} && ident = {:i}', { c: cid, i: cdr.ident });
		if (prior) return { ok: true, id: prior.id, status: prior.getString('status'), repeated: true };
		const testing = link.getString('stage') !== 'live';
		const row = make('network_cdrs', {
			company: cid, ident: cdr.ident, status: 'review', code: cdr.code, contract: cdr.contract, location: cdr.location, place: cdr.place, charge: cdr.charge,
			started: isFinite(cdr.start) ? iso(cdr.start) : '', ended: isFinite(cdr.end) ? iso(cdr.end) : '', kwh: isFinite(cdr.kwh) ? cdr.kwh : 0, amount: cdr.amount,
			reference: cdr.reference ? cdr.country + '*' + cdr.party + '*' + cdr.reference : '', original: raw,
		});
		if (testing) {
			const checks = inspect(cdr);
			patch(row, { status: 'test', reason: (checks.find((c) => !c.ok) || { why: '' }).why });
			if (checks.every((c) => c.ok) && link.getString('stage') === 'test') patch(link, { tested: iso(Date.now()) });
			return { ok: true, id: row.id, status: 'test', checks };
		}
		if (cdr.credit) {
			const original = first('network_cdrs', 'company = {:c} && ident = {:i}', { c: cid, i: row.getString('reference') });
			if (!original) patch(row, { status: 'waiting', reason: 'Cancela uma recarga que ainda não chegou.' });
			else if (original.getString('status') === 'credited') patch(row, { status: 'credit', reason: 'A recarga já estava cancelada.' });
			else revert(original, row);
			return { ok: true, id: row.id, status: row.getString('status') };
		}
		const early = first('network_cdrs', 'company = {:c} && status = "waiting" && reference = {:i}', { c: cid, i: cdr.ident });
		if (early) revert(row, early);
		else settle(row, link);
		return { ok: true, id: row.id, status: row.getString('status') };
	}

	// ---------- The driver ----------
	const today = iso(Date.now() - DAY).replace('T', ' ');
	/** The client record of this person in the network: already theirs, or waiting with their confirmed e-mail. */
	const recordOf = (company) => first('drivers', 'company = {:c} && user = {:u}', { c: company, u: actor.id })
		|| (actor.getBool('verified') ? first('drivers', 'company = {:c} && user = "" && email = {:e}', { c: company, e: actor.getString('email').toLowerCase() }) : null);
	const brandOf = (company) => {
		const linked = company.getString('station_operator');
		const matches = linked ? list('station_operators', 'id = {:i}', { i: linked }) : list('station_operators', 'status = "active"').filter((o) => same(o.getString('name'), company.getString('name')));
		return matches.length === 1 ? matches[0] : null;
	};

	if (action === 'network_mine') {
		const brands = list('station_operators', 'status = "active"').sort((a, b) => a.getString('name').localeCompare(b.getString('name')));
		const links = ready ? list('network_links', 'stage = "live"') : [];
		const networks = brands.map((brand) => {
			const card = { id: brand.id, name: brand.getString('name'), color: brand.getString('color'), logo: brand.getString('logo'), state: 'waiting', wished: false };
			const link = links.find((l) => l.getString('operator') === brand.id && find('companies', l.getString('company')).getString('status') === 'active');
			if (!link) return { ...card, wished: ready && !!first('network_wishes', 'operator = {:o} && user = {:u}', { o: brand.id, u: actor.id }) };
			const company = link.getString('company');
			const record = recordOf(company);
			const client = record && clientOf(record.id);
			const agreed = client ? client.getString('agreed') : '';
			// In the list of the network means it sent the code; joining a program alone does not prove it.
			const known = !!record && !!record.getString('external_id');
			return { ...card, company, since: agreed, trouble: troubled(link), state: agreed ? (known ? 'on' : 'code') : known ? 'found' : 'ready' };
		});
		const drivers = list('drivers', 'user = {:u}', { u: actor.id }).map((r) => r.id);
		const recent = [];
		drivers.forEach((id) => app.findRecordsByFilter('sessions', 'driver = {:d}', '-occurred', 15, 0, { d: id }).forEach((s) => recent.push(s)));
		recent.sort((a, b) => (a.getString('occurred') < b.getString('occurred') ? 1 : -1));
		const recharges = recent.slice(0, 15).map((s) => {
			const company = find('companies', s.getString('company'));
			const brand = brandOf(company);
			return {
				id: s.id, at: s.getString('occurred'), kwh: s.getFloat('kwh'), place: s.getString('unit') ? find('units', s.getString('unit')).getString('name') : company.getString('name'),
				network: brand ? brand.id : '', name: company.getString('name'), cancelled: s.getString('status') === 'cancelled',
				automatic: ready && !!first('network_cdrs', 'session = {:s}', { s: s.id }), ...earned(s),
			};
		});
		const live = ready ? app.findRecordsByFilter('network_live', 'user = {:u} && updated >= {:t}', '-updated', 3, 0, { u: actor.id, t: iso(Date.now() - 6 * 3600000).replace('T', ' ') })
			.filter((l) => l.getString('state') === 'charging' || Date.parse(l.getString('updated').replace(' ', 'T')) > Date.now() - 30 * MINUTE)
			.map((l) => ({ id: l.id, company: l.getString('company'), place: l.getString('place'), started: l.getString('started'), kwh: l.getFloat('kwh'), state: l.getString('state'), points: l.getFloat('points'), general: l.getFloat('general') })) : [];
		return { installed: ready, verified: actor.getBool('verified'), networks, recharges, live };
	}
	if (!ready) return fail('As recargas automáticas ainda não estão disponíveis neste servidor.');

	if (['network_connect', 'network_start', 'network_confirm', 'network_receipt', 'network_places', 'network_disconnect', 'network_wish'].includes(action)) {
		if (role !== 'driver') throw new ForbiddenError('Entre com a conta de motorista para conectar uma rede.');
		if (action === 'network_wish') {
			const brand = find('station_operators', text(d.operator));
			if (!first('network_wishes', 'operator = {:o} && user = {:u}', { o: brand.id, u: actor.id })) make('network_wishes', { operator: brand.id, user: actor.id });
			return { ok: true };
		}
		const link = linkOf(cid);
		if (!link || link.getString('stage') !== 'live' || find('companies', cid).getString('status') !== 'active') return fail('Esta rede ainda não está ligada ao Flashub.');
		if (action === 'network_disconnect') {
			const record = first('drivers', 'company = {:c} && user = {:u}', { c: cid, u: actor.id });
			const client = record && clientOf(record.id);
			if (client && client.getString('agreed')) {
				patch(client, { agreed: '' });
				list('network_live', 'company = {:c} && user = {:u} && state = "charging"', { c: cid, u: actor.id }).forEach((l) => patch(l, { user: '' }));
				audit('conexao.motorista_desligou', client);
			}
			return { ok: true };
		}
		if (action === 'network_places') {
			const names = {};
			list('units', 'company = {:c} && status = "active"', { c: cid }).forEach((u) => { names[u.getString('name')] = true; });
			return { places: Object.keys(names).sort((a, b) => a.localeCompare(b)) };
		}
		if (!actor.getBool('verified')) return fail('Confirme seu e-mail para conectar uma rede.');

		/** Records the permission of the driver. Recharges from now on give points. */
		const agree = (record) => {
			const client = clientOf(record.id) || make('network_clients', { driver: record.id, company: cid });
			if (!client.getString('agreed')) patch(client, { agreed: iso(Date.now()) });
			if (!record.getString('user')) {
				patch(record, { user: actor.id });
				list('wallets', 'driver = {:d} && scope = "operator"', { d: record.id }).forEach((w) => patch(w, { user: actor.id }));
			}
			make('notifications', { company: cid, user: actor.id, title: 'Conta conectada', body: 'Suas próximas recargas na ' + find('companies', cid).getString('name') + ' entram sozinhas e viram pontos.', read: false, kind: 'connection', target: cid });
			audit('conexao.motorista_ligou', client);
			catchUp(record);
			return { ok: true };
		};
		/** The proven client becomes this person. Who already takes part in the network keeps one record only. */
		const claim = (record) => {
			const own = first('drivers', 'company = {:c} && user = {:u}', { c: cid, u: actor.id });
			if (!own || own.id === record.id) return agree(record);
			const code = record.getString('external_id');
			const doc = clientOf(record.id);
			const hash = doc ? doc.getString('doc') : '';
			list('sessions', 'driver = {:d}', { d: record.id }).forEach((s) => patch(s, { driver: own.id }));
			list('participations', 'driver = {:d}', { d: record.id }).forEach((p) => patch(p, { driver: own.id }));
			list('referrals', 'referrer = {:d}', { d: record.id }).forEach((r) => patch(r, { referrer: own.id }));
			list('referrals', 'referred = {:d}', { d: record.id }).forEach((r) => (first('referrals', 'company = {:c} && referred = {:d}', { c: cid, d: own.id }) ? app.delete(r) : patch(r, { referred: own.id })));
			list('wallets', 'driver = {:d}', { d: record.id }).forEach((old) => {
				const wallet = context.wallet(own, find('programs', old.getString('program')));
				list('points', 'wallet = {:w}', { w: old.id }).forEach((p) => patch(p, { wallet: wallet.id }));
				list('redemptions', 'wallet = {:w}', { w: old.id }).forEach((r) => patch(r, { wallet: wallet.id }));
				patch(wallet, { balance: wallet.getFloat('balance') + old.getFloat('balance') });
				app.delete(old);
			});
			app.delete(record);
			patch(own, { external_id: code });
			const client = clientOf(own.id) || make('network_clients', { driver: own.id, company: cid });
			if (hash) patch(client, { doc: hash });
			return agree(own);
		};
		const tries = (kind) => list('network_tries', 'company = {:c} && user = {:u} && kind = {:k} && created >= {:t}', { c: cid, u: actor.id, k: kind, t: today });

		if (action === 'network_connect') {
			const record = recordOf(cid);
			if (!record || !record.getString('external_id')) return fail('Não achamos seu e-mail na lista de clientes desta rede.');
			return agree(record);
		}
		if (action === 'network_start') {
			// Only ev/network calls this, because the e-mail leaves after the database is done.
			if (!inside) return fail('Operação não reconhecida.');
			const doc = cpf(d.doc);
			if (!doc) return fail('Confira o CPF: algum número não bate.');
			if (tries('doc').length >= LIMITS.TRIES) return fail('Você já pediu ' + LIMITS.TRIES + ' códigos hoje. Tente amanhã ou use o recibo.');
			const client = first('network_clients', 'company = {:c} && doc = {:d}', { c: cid, d: mark(doc) });
			const record = client && find('drivers', client.getString('driver'));
			const free = record && record.getString('email') && (!record.getString('user') || record.getString('user') === actor.id);
			// However many accounts ask, the owner of the e-mail gets a few messages a day.
			const calm = free && list('network_tries', 'driver = {:d} && created >= {:t}', { d: record.id, t: today }).length < LIMITS.TRIES;
			const code = $security.randomStringWithAlphabet(6, '0123456789');
			make('network_tries', { company: cid, user: actor.id, driver: calm ? record.id : '', kind: 'doc', code: calm ? mark(code) : '', until: iso(Date.now() + LIMITS.CODE_MINUTES * MINUTE) });
			if (calm) inside.mail = { to: record.getString('email'), code, network: find('companies', cid).getString('name') };
			// The answer is the same whether the CPF is a client or not.
			return { ok: true, minutes: LIMITS.CODE_MINUTES, left: LIMITS.TRIES - tries('doc').length };
		}
		if (action === 'network_confirm') {
			const wrong = 'Código errado ou vencido. Confira o último e-mail que chegou.';
			const attempt = tries('doc').sort((a, b) => (a.getString('created') < b.getString('created') ? 1 : -1))[0];
			if (!attempt || Date.parse(attempt.getString('until')) < Date.now() || attempt.getInt('wrong') >= LIMITS.CODE_TRIES) return fail(wrong);
			const good = attempt.getString('code') && $security.equal(attempt.getString('code'), mark(text(d.code).replace(/\D/g, '')));
			// Throwing would undo the count, so a wrong code is an answer and not an error.
			if (!good) {
				patch(attempt, { wrong: attempt.getInt('wrong') + 1 });
				return { ok: false, message: wrong };
			}
			patch(attempt, { until: '1970-01-01T00:00:00.000Z' });
			return claim(find('drivers', attempt.getString('driver')));
		}
		if (action === 'network_receipt') {
			const at = Date.parse(text(d.at));
			const kwh = Number(text(d.kwh).replace(',', '.'));
			if (!text(d.place) || !isFinite(at) || !(kwh > 0)) return fail('Preencha o eletroposto, a hora em que terminou e a energia.');
			if (tries('receipt').length >= LIMITS.TRIES) return fail('Você já procurou ' + LIMITS.TRIES + ' vezes hoje. Tente amanhã.');
			make('network_tries', { company: cid, user: actor.id, kind: 'receipt' });
			const left = LIMITS.TRIES - tries('receipt').length;
			const nothing = { ok: false, left, message: 'Não achamos uma recarga com esses três dados. Confira no recibo.' };
			if (at < Date.now() - LIMITS.RECEIPT_DAYS * DAY) return nothing;
			const rows = list('network_cdrs', 'company = {:c} && status = "unmatched" && ended >= {:a} && ended <= {:b}', { c: cid, a: iso(at - 10 * MINUTE), b: iso(at + 10 * MINUTE) })
				.filter((r) => same(r.getString('place'), text(d.place)) && Math.abs(r.getFloat('kwh') - kwh) < CENTS);
			if (rows.length !== 1) return nothing;
			const row = rows[0];
			const owner = driverOf(codesOf(row))[0];
			if (owner && owner.getString('user') && owner.getString('user') !== actor.id) {
				audit('conexao.disputa', row, { why: 'O código desta recarga já está em outra conta.' });
				return nothing;
			}
			const own = first('drivers', 'company = {:c} && user = {:u}', { c: cid, u: actor.id });
			const code = codesOf(row).filter(Boolean)[0];
			// Whoever is already identified cannot pick up the code of somebody else.
			if (own && own.getString('external_id') && !codesOf(row).includes(own.getString('external_id'))) return nothing;
			if (owner) claim(owner);
			else {
				const email = actor.getString('email').toLowerCase();
				const record = own || recordOf(cid) || make('drivers', {
					company: cid, user: actor.id, name: actor.getString('name') || email, email: first('drivers', 'company = {:c} && email = {:e}', { c: cid, e: email }) ? '' : email,
					phone: actor.getString('phone'), referral_code: $security.randomString(10).toUpperCase(),
				});
				patch(record, { external_id: code });
				agree(record);
			}
			settle(row, link, { claimed: true });
			return { ok: true, charge: { place: row.getString('place'), kwh: row.getFloat('kwh'), at: row.getString('ended') } };
		}
	}

	// ---------- The network and Flashub ----------
	if (!['admin', 'operator'].includes(role)) throw new ForbiddenError('Acesso exclusivo do operador.');
	if (action === 'network_overview') {
		if (role !== 'admin') throw new ForbiddenError('Acesso exclusivo da administração.');
		const wishes = {};
		list('network_wishes', 'id != ""').forEach((w) => { wishes[w.getString('operator')] = (wishes[w.getString('operator')] || 0) + 1; });
		return {
			companies: list('companies', 'status = "active"').sort((a, b) => a.getString('name').localeCompare(b.getString('name'))).map((c) => {
				const link = linkOf(c.id);
				return { id: c.id, name: c.getString('name'), stage: link ? link.getString('stage') : '', trouble: !!link && troubled(link), signal: link ? link.getString('signal') : '' };
			}),
			wishes: list('station_operators', 'id != ""').filter((o) => wishes[o.id]).map((o) => ({ id: o.id, name: o.getString('name'), total: wishes[o.id] })).sort((a, b) => b.total - a.total),
		};
	}
	const company = context.company();
	const link = linkOf(cid);
	const need = () => link || fail('Comece informando o endereço e a chave da rede.');

	if (action === 'network_panel') {
		const count = (name, filter, params = {}) => app.countRecords(name, $dbx.exp(filter, { c: cid, ...params }));
		const show = (r) => ({ id: r.id, status: r.getString('status'), reason: r.getString('reason'), code: r.getString('contract') || r.getString('code'), place: r.getString('place'), ended: r.getString('ended'), kwh: r.getFloat('kwh'), amount: r.getFloat('amount') });
		const rows = (status, limit) => app.findRecordsByFilter('network_cdrs', 'company = {:c} && status = {:s}', '-ended', limit, 0, { c: cid, s: status }).map(show);
		const midnight = iso(Math.floor((Date.now() - 10800000) / DAY) * DAY + 10800000);
		const tests = link ? app.findRecordsByFilter('network_cdrs', 'company = {:c} && status = "test"', '-created', 1, 0, { c: cid }) : [];
		return {
			company: { id: company.id, name: company.getString('name'), identity: !!brandOf(company) },
			link: link && {
				stage: link.getString('stage'), url: link.getString('url'), version: link.getString('version'), code: link.getString('party') ? link.getString('country') + '-' + link.getString('party') : '',
				agreement: link.getString('agreement'), tested: link.getString('tested'), since: link.getString('since'), pushes: link.getBool('pushes'), signal: link.getString('signal'),
				failing: link.getString('failing'), trouble: troubled(link), problem: link.getString('problem'), next: link.getString('next'),
			},
			test: tests.length ? { ...show(tests[0]), checks: inspect(readCdr(JSON.parse(tests[0].getString('original')), link)) } : null,
			today: count('network_cdrs', "company = {:c} AND status = 'done' AND created >= {:t}", { t: midnight.replace('T', ' ') }),
			clients: {
				total: count('drivers', 'company = {:c}'), connected: count('network_clients', "company = {:c} AND agreed != ''"),
				coded: count('drivers', "company = {:c} AND external_id != ''"),
				missing: app.findRecordsByFilter('drivers', 'company = {:c} && external_id = ""', 'name', 8, 0, { c: cid }).map((r) => r.getString('name')),
			},
			totals: { review: count('network_cdrs', "company = {:c} AND status = 'review'"), unmatched: count('network_cdrs', "company = {:c} AND status = 'unmatched'") },
			review: rows('review', 50), unmatched: rows('unmatched', 20), recent: rows('done', 10),
		};
	}
	if (action === 'network_save') {
		const url = text(d.url).replace(/\/+$/, '');
		const problem = require(__hooks + '/ocpi-client.js').refuse(url);
		if (problem) return fail(problem);
		if (d.agreement !== true) return fail('Confirme que existe acordo com a rede para receber os dados.');
		const brand = brandOf(company);
		if (!brand) return fail('Escolha a identidade desta empresa em Empresas, no campo operadora do mapa.');
		if (link && link.getString('stage') === 'live') return fail('Pare a ligação antes de trocar o endereço ou a chave.');
		const key = text(d.key);
		// A key belongs to its address, so a new address needs a new key.
		if (!key && (!link || !link.getString('key_out') || link.getString('url') !== url)) return fail('Informe a chave que a rede entregou.');
		if (key.length > 500) return fail('A chave é longa demais.');
		const data = { company: cid, operator: brand.id, stage: 'keys', url, agreement: (link && link.getString('agreement')) || iso(Date.now()), tested: '', problem: '', failing: '', failures: 0 };
		if (key) data.key_out = seal(key);
		const saved = link ? patch(link, data) : make('network_links', data);
		audit('conexao.salva', saved);
		return { ok: true, id: saved.id };
	}
	if (action === 'network_start_live') {
		const l = need();
		if (l.getString('stage') === 'live') return { ok: true };
		if (!l.getString('tested') || !l.getString('party')) return fail('A recarga de teste precisa passar por todas as conferências antes.');
		const now = iso(Date.now());
		patch(l, { stage: 'live', since: l.getString('since') || now, cursor: l.getString('cursor') || now, next: now, failing: '', failures: 0, problem: '' });
		audit('conexao.ligada', l);
		return { ok: true };
	}
	if (action === 'network_stop') {
		patch(need(), { stage: 'off' });
		audit('conexao.parada', link);
		return { ok: true };
	}
	if (action === 'network_review') {
		const row = find('network_cdrs', text(d.id));
		if (row.getString('company') !== cid) throw new ForbiddenError('Registro de outra empresa.');
		if (row.getString('status') !== 'review') return fail('Este registro já foi resolvido.');
		if (d.approve !== true) {
			patch(row, { status: 'refused', reason: 'Recusada: ' + row.getString('reason') });
			follow(row, 'undone');
		} else {
			const cdr = readCdr(JSON.parse(row.getString('original')), need());
			if (!(cdr.kwh > 0) || !isFinite(cdr.end) || cdr.end > Date.now() + 5 * MINUTE) return fail('Sem energia ou data válida não dá para aprovar. Peça a correção à rede.');
			settle(row, link, { approved: true });
			if (row.getString('status') === 'review') return fail(row.getString('reason'));
		}
		audit(d.approve === true ? 'conexao.recarga_aprovada' : 'conexao.recarga_recusada', row);
		return { ok: true, status: row.getString('status') };
	}
	if (action === 'network_clients_save') {
		if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > 500) return fail('Envie de 1 a 500 clientes por vez.');
		const report = { created: 0, updated: 0, problems: [] };
		const seen = {};
		d.rows.forEach((raw, i) => {
			const row = { name: text(raw.name), email: text(raw.email).toLowerCase(), doc: text(raw.doc), phone: text(raw.phone), code: text(raw.code) };
			const skip = (why) => { report.problems.push({ line: Number(raw.line) || i + 2, name: row.name || row.email, why }); };
			const doc = row.doc && cpf(row.doc);
			if (!row.name) return skip('Falta o nome.');
			if (!row.code) return skip('Falta o código do cliente.');
			if (row.name.length > 200 || row.code.length > 60) return skip('Nome ou código longo demais.');
			if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return skip('E-mail inválido.');
			if (row.doc && !doc) return skip('CPF inválido.');
			if (!row.email && !doc) return skip('Precisa do e-mail ou do CPF.');
			if (seen['c' + row.code] || (row.email && seen['e' + row.email])) return skip('Repetido no arquivo.');
			seen['c' + row.code] = true;
			if (row.email) seen['e' + row.email] = true;
			const byCode = first('drivers', 'company = {:c} && external_id = {:e}', { c: cid, e: row.code });
			const byEmail = row.email && first('drivers', 'company = {:c} && email = {:e}', { c: cid, e: row.email });
			if (byCode && byEmail && byCode.id !== byEmail.id) return skip('O código e o e-mail são de clientes diferentes.');
			const old = byCode || byEmail;
			const hash = doc ? mark(doc) : '';
			const taken = hash && first('network_clients', 'company = {:c} && doc = {:d}', { c: cid, d: hash });
			if (taken && (!old || taken.getString('driver') !== old.id)) return skip('CPF já usado por outro cliente.');
			const linked = old && old.getString('user');
			if (linked && old.getString('external_id') && old.getString('external_id') !== row.code) return skip('Este cliente já conectou a conta com outro código.');
			const record = old
				? patch(old, { external_id: row.code, ...(!linked && { name: row.name, ...(row.email && { email: row.email }) }), ...(row.phone && { phone: row.phone }) })
				: make('drivers', { company: cid, name: row.name, email: row.email, phone: row.phone, external_id: row.code, referral_code: $security.randomString(10).toUpperCase() });
			if (hash) {
				const client = clientOf(record.id) || make('network_clients', { driver: record.id, company: cid });
				patch(client, { doc: hash });
			}
			if (linked) catchUp(record);
			report[old ? 'updated' : 'created']++;
		});
		audit('conexao.clientes', company, { created: report.created, updated: report.updated, problems: report.problems.length });
		return { ok: true, ...report, problems: report.problems.slice(0, 50), refused: report.problems.length };
	}
	return fail('Operação não reconhecida.');
}

module.exports = { execute, installed, twin, seal, unseal, mark, troubled };
