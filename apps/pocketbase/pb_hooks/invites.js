/** One link per person. The friend signs up with it and the first recharge in a network that pays gives points to both. */
const DAY = 86400000;
const DAYS = 30;
const at = (value) => Date.parse(String(value).replace(' ', 'T'));

function installed(app) {
	try { app.findCollectionByNameOrId('invites'); return true; } catch (_) { return false; }
}
/** Nobody sees more than the first name of the other. */
function firstName(name) {
	const word = String(name || '').trim().split(/\s+/)[0];
	return word && !word.includes('@') ? word.slice(0, 24) : 'Motorista';
}
const rows = (app, collection, filter, params, sort) => app.findRecordsByFilter(collection, filter, sort || '', 0, 0, params || {});
const user = (app, id) => { try { return id ? app.findRecordById('users', id) : null; } catch (_) { return null; } };

/** The networks that pay for an invitation, and how much each one gives. */
function payers(app) {
	return rows(app, 'programs', 'scope = "operator" && status = "active" && referral_points > 0 && company.status = "active"').map((p) => {
		const company = app.findRecordById('companies', p.getString('company'));
		let brand = null;
		try { brand = app.findRecordById('station_operators', company.getString('station_operator')); } catch (_) { /* a company without its place on the map */ }
		return { company: company.id, id: brand ? brand.id : company.id, name: brand ? brand.getString('name') : company.getString('name'), color: brand ? brand.getString('color') : '', logo: brand ? brand.getString('logo') : '', points: p.getInt('referral_points') };
	}).sort((a, b) => b.points - a.points || (a.name < b.name ? -1 : 1));
}
/** Codes of the old networks keep working: each one belongs to a person. */
function ownerOf(app, code) {
	const clean = String(code || '').trim().toUpperCase();
	if (!clean || clean.length > 30) return null;
	const link = rows(app, 'invites', 'code = {:c} && status = "open"', { c: clean })[0];
	if (link) return user(app, link.getString('owner'));
	const driver = rows(app, 'drivers', 'referral_code = {:c} && user != ""', { c: clean })[0];
	return driver ? user(app, driver.getString('user')) : null;
}
/** What the page of the link shows to somebody without an account. */
function peek(app, code) {
	const owner = installed(app) && ownerOf(app, code);
	return owner ? { name: firstName(owner.getString('name')), days: DAYS, networks: payers(app).map(({ name, points }) => ({ name, points })) } : null;
}
const chargesOf = (app, uid) => rows(app, 'drivers', 'user = {:u}', { u: uid }).reduce((all, d) => all.concat(rows(app, 'sessions', 'driver = {:d} && status = "confirmed"', { d: d.id })), []);

function join({ app, actor, role, make, fail }, code) {
	if (!installed(app)) fail('Os convites ainda não estão disponíveis neste servidor.');
	if (role !== 'driver') fail('O convite é para contas de motorista.');
	if (rows(app, 'invites', 'guest = {:u}', { u: actor.id }).length) return { ok: true, joined: false };
	const owner = ownerOf(app, code);
	if (!owner) fail('Convite não encontrado. Confira o link com quem convidou você.');
	if (owner.id === actor.id) fail('Este convite é seu. Envie para um amigo.');
	if (Date.now() - at(actor.getString('created')) > DAY) fail('O convite vale só para contas novas.');
	if (chargesOf(app, actor.id).length) fail('O convite vale só antes da primeira recarga.');
	if (rows(app, 'referrals', 'referred.user = {:u}', { u: actor.id }).length) fail('Você já entrou com outro convite.');
	const row = make('invites', { owner: owner.id, guest: actor.id, status: 'waiting', until: new Date(Date.now() + DAYS * DAY).toISOString() });
	make('notifications', { company: '', user: owner.id, title: firstName(actor.getString('name')) + ' entrou pelo seu convite', body: 'Falta a primeira recarga para vocês dois ganharem.', read: false, kind: 'referral', target: row.id });
	return { ok: true, joined: true, name: firstName(owner.getString('name')) };
}

function status({ app, actor, make }) {
	if (!installed(app)) return { installed: false };
	const nameOf = (id) => { try { return id ? app.findRecordById('companies', id).getString('name') : ''; } catch (_) { return ''; } };
	let link = rows(app, 'invites', 'owner = {:u} && status = "open"', { u: actor.id })[0];
	if (!link) {
		const plain = firstName(actor.getString('name')).normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 10) || 'FLASHUB';
		link = make('invites', { owner: actor.id, status: 'open', code: plain + $security.randomStringWithAlphabet(4, '23456789ABCDEFGHJKMNPQRSTUVWXYZ') });
	}
	const view = (row, other) => {
		const person = user(app, row.getString(other));
		const state = row.getString('status');
		return {
			id: row.id, name: firstName(person && person.getString('name')), joined: row.getString('created'), until: row.getString('until'), finished: row.getString('finished'),
			stage: state === 'waiting' && at(row.getString('until')) < Date.now() ? 'late' : state, network: nameOf(row.getString('company')), points: row.getInt('points'),
		};
	};
	const guests = rows(app, 'invites', 'owner = {:u} && guest != ""', { u: actor.id }, '-created').map((row) => view(row, 'guest'));
	const known = {};
	rows(app, 'invites', 'owner = {:u} && guest != ""', { u: actor.id }).forEach((row) => { known[row.getString('guest')] = true; });
	// Friends who came with the code of one network, before the single link existed.
	rows(app, 'referrals', 'referrer.user = {:u} && status != "rejected"', { u: actor.id }, '-created').forEach((r) => {
		const driver = app.findRecordById('drivers', r.getString('referred'));
		if (known[driver.getString('user')]) return;
		const done = r.getString('status') === 'approved';
		guests.push({ id: r.id, name: firstName(driver.getString('name')), joined: r.getString('created'), until: '', finished: done ? r.getString('updated') : '', stage: done ? 'done' : 'waiting', network: nameOf(r.getString('company')), points: 0 });
	});
	const mine = rows(app, 'invites', 'guest = {:u}', { u: actor.id })[0];
	return { installed: true, code: link.getString('code'), days: DAYS, networks: payers(app), guests, mine: mine ? view(mine, 'owner') : null };
}

/** Called for every confirmed recharge of a driver, after its own points. */
function settle({ app, first, find, make, patch, audit, credit }, session, driver, program, date) {
	const uid = driver.getString('user');
	if (!uid || !program || !(program.getInt('referral_points') > 0) || !installed(app)) return false;
	const row = first('invites', 'guest = {:u} && status = "waiting"', { u: uid });
	if (!row) return false;
	const born = at(row.getString('created'));
	const owner = user(app, row.getString('owner'));
	if (!owner || date.getTime() < born || date.getTime() > at(row.getString('until'))) return false;
	// The network can bring recharges from before the account existed.
	if (chargesOf(app, uid).some((s) => s.id !== session.id && at(s.getString('occurred')) < born)) { patch(row, { status: 'void' }); return false; }
	const company = driver.getString('company');
	const points = program.getInt('referral_points');
	let own = first('drivers', 'company = {:c} && user = {:u}', { c: company, u: owner.id });
	if (!own) {
		const email = owner.getString('email').toLowerCase();
		const record = first('drivers', 'company = {:c} && email = {:e}', { c: company, e: email });
		own = record && !record.getString('user') && owner.getBool('verified') ? patch(record, { user: owner.id })
			: make('drivers', { company, user: owner.id, name: owner.getString('name') || email, email: record ? '' : email, phone: owner.getString('phone'), referral_code: $security.randomString(10).toUpperCase() });
	}
	credit(own, program, points, 'invite:owner:' + row.id, 'Indicação convertida', session.id);
	credit(driver, program, points, 'invite:guest:' + row.id, 'Primeira recarga por indicação', session.id);
	patch(row, { status: 'done', session: session.id, company, points, finished: session.getString('occurred') });
	// The network follows its invitations in its own list.
	if (!first('referrals', 'referred = {:d}', { d: driver.id })) make('referrals', { company, referrer: own.id, referred: driver.id, session: session.id, status: 'approved' });
	audit('convite.convertido', row);
	make('notifications', { company, user: owner.id, title: firstName(find('users', uid).getString('name')) + ' fez a primeira recarga', body: '+' + points + ' pontos para cada um na ' + find('companies', company).getString('name') + '.', read: false, kind: 'referral', target: row.id });
	return true;
}
/** The points go back with the recharge. The invitation waits again while there is time. */
function undo({ app, list, make, patch }, session) {
	if (!installed(app)) return;
	list('invites', 'session = {:s}', { s: session.id }).forEach((row) => {
		list('referrals', 'session = {:s}', { s: session.id }).forEach((r) => app.delete(r));
		patch(row, { status: 'waiting', session: '', company: '', points: 0, finished: '' });
		const guest = user(app, row.getString('guest'));
		make('notifications', { company: '', user: row.getString('owner'), title: 'Uma recarga do seu convite foi cancelada', body: 'Os pontos dela voltaram. O convite de ' + firstName(guest && guest.getString('name')) + ' continua valendo até o fim do prazo.', read: false, kind: 'referral', target: row.id });
	});
}
module.exports = { installed, join, status, settle, undo, peek };
