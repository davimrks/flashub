/**
 * Contests with prizes. People choose to join, and only the charges made after joining count.
 * Contests from before this module have no `optin` in their rules and keep counting everybody.
 */
const METRICS = ['kwh', 'charges', 'units', 'co2', 'economy'];
const TIES = ['kwh', 'charges', 'units'];
const REWARDS = ['cash', 'credit', 'points'];
const MONTHS = { month: 1, bimester: 2, quarter: 3, semester: 6, year: 12 };
const PAGE = 100;
const DAY = 86400000;
/** Brasília, the same clock as the rest of the platform. */
const ZONE = 3 * 3600000;

const rulesOf = (row) => JSON.parse(row.getString('rules'));
const stamp = (ms) => new Date(ms).toISOString().replace('T', ' ');
const read = (value) => Date.parse(String(value).replace(' ', 'T'));
const dayOf = (ms) => Math.floor((ms - ZONE) / DAY);

/** The same day some months later. A month that is too short uses its last day. */
function addMonths(iso, months) {
	const at = new Date(Date.parse(iso) - ZONE);
	const day = at.getUTCDate();
	at.setUTCDate(1);
	at.setUTCMonth(at.getUTCMonth() + months);
	at.setUTCDate(Math.min(day, new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate()));
	return new Date(at.getTime() + ZONE).toISOString();
}

/** A server without the tables yet keeps showing the old contests, which need none of them. */
function installed(context) {
	if (context.ready === undefined) {
		try {
			context.ready = !!context.app.findCollectionByNameOrId('contest_entries');
		} catch {
			context.ready = false;
		}
	}
	return context.ready;
}

const scoreOf = (p, metric) => metric === 'units' ? Object.keys(p.units).length : metric === 'charges' ? p.charges : p.kwh * (metric === 'co2' ? 0.9 : metric === 'economy' ? 3 : 1);
const tieOf = (p, key) => key === 'units' ? Object.keys(p.units).length : p[key];
/** Same result without floating-point dust. */
const gap = (a, b) => Number(Math.max(0, a - b).toFixed(6));

function people(context) {
	if (context.people) return context.people;
	const drivers = {};
	context.list('drivers', 'user != ""').forEach((d) => { drivers[d.id] = d.getString('user'); });
	const users = {};
	const user = (id) => {
		if (!(id in users)) {
			try { users[id] = context.find('users', id); } catch { users[id] = null; }
		}
		return users[id];
	};
	context.people = { drivers, user };
	return context.people;
}

const entriesOf = ({ list }, id) => list('contest_entries', 'prize = {:p} && left = ""', { p: id });

/** Everybody with a charge that counts, in order, as of `at`. */
function board(context, row, at) {
	const { list, catalog } = context;
	const rules = rulesOf(row);
	const start = Date.parse(rules.start);
	const end = Math.min(at || Date.now(), Date.parse(rules.end));
	if (!(start < end)) return [];
	const { drivers, user } = people(context);
	let joined = null;
	if (rules.optin) {
		joined = {};
		entriesOf(context, row.id).forEach((e) => { joined[e.getString('user')] = Math.max(start, Date.parse(e.getString('joined'))); });
	}
	const company = row.getString('company');
	const params = { s: stamp(start), e: stamp(end) };
	if (company) params.c = company;
	const parts = {};
	list('sessions', 'status = "confirmed" && occurred >= {:s} && occurred <= {:e}' + (company ? ' && company = {:c}' : ''), params).forEach((s) => {
		const id = drivers[s.getString('driver')];
		const vehicle = s.getString('rank_vehicle');
		if (!id || catalog[vehicle] !== rules.drive) return;
		const when = read(s.getString('occurred'));
		if (joined && !(when >= joined[id])) return;
		const who = user(id);
		if (!who || who.getString('role') !== 'driver') return;
		const p = parts[id] || (parts[id] = { user: id, who, kwh: 0, charges: 0, units: {}, days: {}, last: 0 });
		if (when >= p.last) {
			p.last = when;
			p.vehicle = vehicle;
		}
		p.kwh = Number((p.kwh + s.getFloat('kwh')).toFixed(9));
		p.charges++;
		if (s.getString('unit')) p.units[s.getString('unit')] = true;
		p.days[dayOf(when)] = true;
	});
	const compare = (a, b) => {
		for (const [x, y] of [[scoreOf(a, rules.metric), scoreOf(b, rules.metric)], ...rules.ties.map((k) => [tieOf(a, k), tieOf(b, k)])]) if (x !== y) return y - x;
		return 0;
	};
	const sorted = Object.keys(parts).map((k) => parts[k]).sort((a, b) => compare(a, b) || a.user.localeCompare(b.user));
	sorted.forEach((p, i) => {
		const same = i > 0 && compare(sorted[i - 1], p) === 0;
		p.position = same ? sorted[i - 1].position : i + 1;
		p.score = scoreOf(p, rules.metric);
		if (same) p.tied = sorted[i - 1].tied = true;
	});
	return sorted;
}

/** The table people see. Once the result is confirmed it stays as it was, whatever happens to the charges. */
function table(context, row) {
	const live = board(context, row);
	if (!installed(context) || !row.getString('closed')) return live;
	const { user } = people(context);
	return context.list('contest_results', 'prize = {:p}', { p: row.id }).map((r) => {
		const id = r.getString('user');
		return { charges: 0, days: {}, ...live.find((p) => p.user === id), user: id, who: user(id), position: r.getInt('position'), score: r.getFloat('score'), tied: r.getBool('tied') };
	}).filter((p) => p.who).sort((a, b) => a.position - b.position || a.user.localeCompare(b.user));
}

/** What is missing to reach the last paid place, or the lead over the first person outside it. */
function mineOf(rules, sorted, id) {
	const me = sorted.find((p) => p.user === id);
	if (!me) return {};
	const paid = me.position <= rules.cents.length;
	const last = sorted.filter((p) => p.position <= rules.cents.length).pop();
	const next = sorted.find((p) => p.position > rules.cents.length);
	return {
		position: me.position, tied: !!me.tied, score: me.score, charges: me.charges, paid,
		gap: paid ? (next ? gap(me.score, next.score) : null) : gap(last.score, me.score), target: last.score,
	};
}

function sponsorOf(context, row) {
	const { list, find } = context;
	const id = row.getString('company');
	if (!id) return { name: 'Flashub', active: true };
	const company = find('companies', id);
	const name = company.getString('name');
	const linked = company.getString('station_operator');
	context.brands = context.brands || list('station_operators', 'status = "active"');
	const found = context.brands.filter((b) => linked ? b.id === linked : b.getString('name').trim().toLowerCase() === name.trim().toLowerCase());
	const brand = found.length === 1 ? found[0] : null;
	return {
		name, company: id, active: company.getString('status') === 'active',
		...(brand && { id: brand.id, color: brand.getString('color'), logo: brand.getString('logo') }),
	};
}

const view = (context, row) => {
	const rules = rulesOf(row);
	return {
		reward: 'cash', period: 'custom', repeat: false, edition: 1, optin: false, ...rules,
		id: row.id, version: row.getInt('version'), published: row.getBool('published'), series: row.getString('series'),
		paused: row.getString('paused'), closed: row.getString('closed'), sponsor: sponsorOf(context, row),
	};
};

/** Opens the edition of today for contests that start over. Editions nobody could see are skipped. */
function startOver(context) {
	if (!installed(context)) return;
	const { list, first, make, audit } = context;
	list('ranking_prizes', 'published = true && paused = ""').forEach((row) => {
		const rules = rulesOf(row);
		if (!rules.optin || !rules.repeat || !MONTHS[rules.period] || Date.parse(rules.end) > Date.now()) return;
		if (!sponsorOf(context, row).active) return;
		const series = row.getString('series') || row.id;
		if (list('ranking_prizes', 'series = {:s}', { s: series }).some((r) => rulesOf(r).edition > rules.edition)) return;
		const opening = rules.first || rules.start;
		let edition = rules.edition;
		do edition++; while (Date.parse(addMonths(opening, MONTHS[rules.period] * edition)) <= Date.now());
		const next = { ...rules, edition, first: opening, start: addMonths(opening, MONTHS[rules.period] * (edition - 1)), end: addMonths(opening, MONTHS[rules.period] * edition) };
		const saved = make('ranking_prizes', { rules: JSON.stringify(next), published: true, version: 1, company: row.getString('company'), series });
		audit('disputa.nova_edicao', saved, { edition });
	});
}

function check(context, d, company) {
	const { fail, clean } = context;
	const title = clean(d.title);
	const note = clean(d.note);
	const { drive, metric, ties, cents, reward, period } = d;
	const publishing = d.published === true;
	if (!title || title.length > 90) fail('Dê um nome à disputa, com até 90 letras.');
	if (!['ev', 'hybrid'].includes(drive)) fail('Escolha quem disputa: elétricos ou híbridos.');
	if (!METRICS.includes(metric) || !Array.isArray(ties)) fail('Escolha o que conta na disputa.');
	const main = ['economy', 'co2'].includes(metric) ? 'kwh' : metric;
	if (ties.length > 2 || ties.some((t, i) => !TIES.includes(t) || t === main || ties.indexOf(t) !== i)) fail('Escolha critérios de desempate diferentes.');
	if (!REWARDS.includes(reward)) fail('Escolha o tipo de prêmio.');
	if (note.length > 1800) fail('Use até 1.800 letras nas instruções.');
	if (!Array.isArray(cents) || cents.length > 50 || cents.some((v) => !Number.isSafeInteger(v) || v < 0) || !Number.isSafeInteger(cents.reduce((a, b) => a + b, 0))) fail('Confira o valor de cada lugar.');
	if (period !== 'custom' && !MONTHS[period]) fail('Escolha quanto a disputa dura.');
	const start = d.start ? new Date(d.start) : null;
	if (start && !Number.isFinite(start.getTime())) fail('Confira a data de início.');
	const from = start ? start.toISOString() : '';
	const finish = !start ? '' : period === 'custom' ? (Number.isFinite(Date.parse(d.end)) ? new Date(d.end).toISOString() : '') : addMonths(from, MONTHS[period]);
	if (publishing) {
		if (!cents.length || cents.some((v) => !v)) fail('Preencha o prêmio de cada lugar.');
		if (cents.some((v, i) => i && v > cents[i - 1])) fail('Um lugar não pode ganhar mais que o lugar acima dele.');
		if (!from || !finish || Date.parse(finish) <= Date.parse(from)) fail('Confira as datas de início e fim.');
		if (Date.parse(finish) <= Date.now()) fail('O fim da disputa deve estar no futuro.');
		if (reward === 'points' && !programOf(context, company)) fail('Para dar pontos, é preciso ter um programa ativo.');
	}
	return { optin: true, title, drive, start: from, end: finish, metric, ties, cents, reward, period, repeat: d.repeat === true && period !== 'custom', edition: 1, note };
}

const programOf = ({ first }, company) => company
	? first('programs', 'company = {:c} && scope = "operator" && status = "active"', { c: company })
	: first('programs', 'scope = "general" && status = "active"');

/** Paid places once the contest is over, with the pot each shared place has to split. */
function winnersOf(rules, sorted) {
	const last = rules.cents.length;
	return sorted.filter((p) => p.position <= last).map((p) => {
		const together = p.tied ? sorted.filter((o) => o.position === p.position).length : 1;
		const pot = rules.cents.slice(p.position - 1, p.position - 1 + together).reduce((a, b) => a + b, 0);
		return { user: p.user, position: p.position, score: p.score, tied: together > 1, pot, amount: together > 1 ? null : pot };
	});
}

function execute(action, d, context) {
	const { app, actor, role, cid, list, first, find, make, patch, fail, audit, clean, catalog, vehicle } = context;
	const isAdmin = role === 'admin';
	if (!installed(context) && !['contests', 'contest'].includes(action)) fail('As disputas com inscrição ainda não estão ligadas neste servidor.');
	const now = Date.now();
	const mine = () => first('contest_entries', 'prize = {:p} && user = {:u} && left = ""', { p: d.id, u: actor.id });
	const open = () => {
		const row = first('ranking_prizes', 'id = {:id} && published = true', { id: clean(d.id) });
		if (!row || !sponsorOf(context, row).active) fail('Disputa indisponível.');
		return row;
	};
	const prizeOf = (row) => installed(context) ? first('contest_results', 'prize = {:p} && user = {:u}', { p: row.id, u: actor.id }) : null;
	/** Why this person cannot join, if anything. */
	const drive = catalog[vehicle(actor.id)] || '';
	const blocked = (row, rules) => {
		const company = row.getString('company');
		if (role !== 'driver') return 'role';
		if (!drive) return 'car';
		if (drive !== rules.drive) return 'drive';
		if (company && !first('drivers', 'company = {:c} && user = {:u}', { c: company, u: actor.id })) return 'network';
		return '';
	};

	if (action === 'contests') {
		startOver(context);
		const rows = list('ranking_prizes', 'published = true').filter((row) => sponsorOf(context, row).active)
			.sort((a, b) => rulesOf(a).end.localeCompare(rulesOf(b).end));
		const over = rows.filter((row) => Date.parse(rulesOf(row).end) <= now).slice(-12);
		return {
			now: new Date(now).toISOString(), drive,
			contests: rows.filter((row) => over.includes(row) || Date.parse(rulesOf(row).end) > now).map((row) => {
				const rules = rulesOf(row);
				const sorted = table(context, row);
				const entry = rules.optin ? first('contest_entries', 'prize = {:p} && user = {:u} && left = ""', { p: row.id, u: actor.id }) : null;
				const place = mineOf(rules, sorted, actor.id);
				const result = prizeOf(row);
				const { note, ...card } = view(context, row);
				return {
					...card, blocked: blocked(row, rules), people: rules.optin ? entriesOf(context, row.id).length : sorted.length,
					mine: entry || place.position ? { ...place, joined: entry ? entry.getString('joined') : '', amount: result && result.getInt('position') <= rules.cents.length ? result.getInt('amount') : null, received: result ? result.getString('paid') : '' } : null,
				};
			}),
		};
	}
	if (action === 'contest') {
		const row = open();
		const rules = rulesOf(row);
		const sorted = table(context, row);
		const before = {};
		if (now - DAY > Date.parse(rules.start)) board(context, row, Math.min(now, Date.parse(rules.end)) - DAY).forEach((p) => { before[p.user] = p.position; });
		const today = dayOf(Math.min(now, Date.parse(rules.end) - 1));
		const show = (p) => {
			const isMe = p.user === actor.id;
			const open = isMe || p.who.getBool('public_profile');
			const prev = before[p.user] || null;
			return {
				key: open ? p.user : 'anon-' + sorted.indexOf(p), userId: open ? p.user : '', name: open ? p.who.getString('name') || 'Participante' : 'Participante anônimo',
				avatar: open ? p.who.getString('avatar') : '', vehicle: open ? p.vehicle : '', drive: rules.drive, position: p.position, tied: !!p.tied, score: p.score, charges: p.charges, isMe,
				prevPosition: prev, trend: !prev ? 'new' : prev > p.position ? 'up' : prev < p.position ? 'down' : 'same', days: [4, 3, 2, 1, 0].map((n) => !!p.days[today - n]),
			};
		};
		const from = Number.isSafeInteger(d.offset) && d.offset > 0 ? d.offset : 0;
		const entry = rules.optin ? mine() : null;
		const place = mineOf(rules, sorted, actor.id);
		const me = sorted.find((p) => p.user === actor.id);
		const result = prizeOf(row);
		return {
			now: new Date(now).toISOString(), drive, entries: sorted.slice(from, from + PAGE).map(show), me: me ? show(me) : null, total: sorted.length,
			contest: {
				...view(context, row), blocked: blocked(row, rules), people: rules.optin ? entriesOf(context, row.id).length : sorted.length,
				mine: entry || me ? { ...place, joined: entry ? entry.getString('joined') : '', amount: result && result.getInt('position') <= rules.cents.length ? result.getInt('amount') : null, received: result ? result.getString('paid') : '' } : null,
			},
		};
	}
	if (action === 'contest_join') {
		const row = open();
		const rules = rulesOf(row);
		if (!rules.optin) fail('Nesta disputa, todo mundo já participa.');
		if (mine()) return { ok: true };
		if (!actor.getBool('verified')) fail('Confirme seu e-mail para participar.');
		if (Date.parse(rules.end) <= now) fail('Esta disputa já terminou.');
		if (row.getString('paused')) fail('Esta disputa está pausada e não recebe novas entradas.');
		// The person agreed to these rules, not to the ones that came after.
		if (row.getInt('version') !== d.version) fail('As regras mudaram. Confira antes de entrar.');
		const why = blocked(row, rules);
		if (why) fail({ role: 'Só motoristas participam das disputas.', car: 'Cadastre um carro elétrico ou híbrido do catálogo para participar.', drive: rules.drive === 'ev' ? 'Esta disputa é só para carros elétricos.' : 'Esta disputa é só para carros híbridos.', network: 'Entre na rede para participar desta disputa.' }[why]);
		const entry = make('contest_entries', { prize: row.id, user: actor.id, joined: new Date().toISOString() });
		audit('disputa.entrada', entry, { prize: row.id });
		return { ok: true };
	}
	if (action === 'contest_leave') {
		const row = open();
		if (Date.parse(rulesOf(row).end) <= now) fail('Esta disputa já terminou.');
		const entry = mine();
		if (entry) {
			patch(entry, { left: new Date().toISOString() });
			audit('disputa.saida', entry, { prize: row.id });
		}
		return { ok: true };
	}

	// From here on, whoever runs contests: Flashub for its own, each network for its own.
	if (!isAdmin && role !== 'operator') throw new ForbiddenError('Só operadoras e a administração criam disputas.');
	if (!isAdmin && (!cid || find('companies', cid).getString('status') !== 'active')) throw new ForbiddenError('Sua empresa precisa estar ativa para criar disputas.');
	const company = isAdmin ? '' : cid;
	const own = () => {
		const row = find('ranking_prizes', d.id);
		if (row.getString('company') !== company) throw new ForbiddenError('Esta disputa é de outra rede.');
		return row;
	};
	const tell = (user, title, body, target) => make('notifications', { company, user, title, body, read: false, kind: 'contest', target });

	if (action === 'contests_manage') {
		startOver(context);
		const rows = list('ranking_prizes', isAdmin ? 'id != ""' : 'company = {:c}', isAdmin ? {} : { c: company });
		return {
			now: new Date(now).toISOString(), points: !!programOf(context, company), sponsor: company ? sponsorOf(context, { getString: () => company }) : { name: 'Flashub', active: true },
			contests: rows.map((row) => {
				const rules = rulesOf(row);
				const results = list('contest_results', 'prize = {:p}', { p: row.id });
				return {
					...view(context, row), own: row.getString('company') === company, people: rules.optin ? entriesOf(context, row.id).length : board(context, row).length,
					pending: results.filter((r) => r.getInt('position') <= rules.cents.length && !r.getString('paid')).length,
				};
			}).sort((a, b) => (a.start || '9').localeCompare(b.start || '9')),
		};
	}
	if (action === 'contest_save') {
		const old = d.id ? own() : null;
		if (old && old.getInt('version') !== d.version) fail('Esta disputa mudou em outra tela. Abra de novo antes de salvar.');
		if (old && old.getBool('published') && Date.parse(rulesOf(old).start) <= now) fail('A disputa já começou, e as regras não mudam mais.');
		const rules = check(context, d, company);
		if (old) rules.edition = rulesOf(old).edition || 1;
		if (old && rules.edition > 1) fail('Esta edição veio da repetição. Pare a repetição e crie outra disputa.');
		const fields = { rules: JSON.stringify(rules), published: d.published === true, version: old ? old.getInt('version') + 1 : 1, company };
		const saved = old ? patch(old, fields) : make('ranking_prizes', fields);
		if (!saved.getString('series')) patch(saved, { series: saved.id });
		if (old) entriesOf(context, saved.id).forEach((e) => tell(e.getString('user'), 'Uma disputa mudou', fields.published ? rules.title + ' tem regras novas. Confira antes do começo.' : rules.title + ' saiu do ar antes de começar.', saved.id));
		audit(fields.published ? 'disputa.publicada' : 'disputa.rascunho', saved, { rules: fields.rules, version: fields.version });
		return { contest: view(context, saved) };
	}
	if (action === 'contest_delete') {
		const row = own();
		if (row.getBool('published')) fail('Só um rascunho pode ser apagado.');
		audit('disputa.apagada', row, { rules: row.getString('rules') });
		app.delete(row);
		return { ok: true };
	}
	if (action === 'contest_repeat') {
		const row = own();
		const rules = rulesOf(row);
		if (!rules.optin || rules.period === 'custom') fail('Uma disputa com datas escolhidas não se repete.');
		patch(row, { rules: JSON.stringify({ ...rules, repeat: d.repeat === true }) });
		audit('disputa.repeticao', row, { repeat: d.repeat === true });
		return { ok: true };
	}
	if (action === 'contest_pause') {
		if (!isAdmin) throw new ForbiddenError('Só a administração pausa uma disputa.');
		const row = find('ranking_prizes', d.id);
		const reason = clean(d.reason).slice(0, 300);
		if (d.paused === true && !reason) fail('Diga o motivo da pausa. Ele aparece para os motoristas.');
		patch(row, { paused: d.paused === true ? reason : '' });
		audit(d.paused === true ? 'disputa.pausada' : 'disputa.retomada', row, { reason });
		return { ok: true };
	}

	const row = own();
	const rules = rulesOf(row);
	const person = (id) => {
		const who = people(context).user(id);
		return who ? { name: who.getString('name'), email: who.getString('email') } : { name: 'Conta removida', email: '' };
	};
	if (['contest_results', 'contest_close', 'contest_pay'].includes(action) && (!row.getBool('published') || Date.parse(rules.end) > now)) fail('O resultado aparece quando a disputa terminar.');
	if (action === 'contest_results') {
		const closed = row.getString('closed');
		const winners = closed
			? list('contest_results', 'prize = {:p}', { p: row.id }).map((r) => ({ id: r.id, user: r.getString('user'), position: r.getInt('position'), score: r.getFloat('score'), tied: r.getBool('tied'), amount: r.getInt('amount'), paid: r.getString('paid') })).filter((w) => w.position <= rules.cents.length).sort((a, b) => a.position - b.position)
			: winnersOf(rules, board(context, row));
		return { closed, winners: winners.map((w) => ({ ...w, ...person(w.user) })) };
	}
	if (action === 'contest_close') {
		if (row.getString('closed')) fail('O resultado já foi confirmado.');
		if (row.getString('paused')) fail('A disputa está pausada. Retome antes de confirmar o resultado.');
		const sorted = board(context, row);
		const winners = winnersOf(rules, sorted);
		const chosen = d.amounts || {};
		winners.forEach((w) => { if (w.tied) w.amount = chosen[w.user]; });
		// What was seen has to be what is confirmed: a late or cancelled charge changes the table.
		if (JSON.stringify(winners.map((w) => w.user)) !== JSON.stringify(d.seen || [])) fail('A tabela mudou. Confira o resultado de novo.');
		winners.filter((w) => w.tied).forEach((w) => {
			const together = winners.filter((o) => o.position === w.position);
			if (together.some((o) => !Number.isSafeInteger(o.amount) || o.amount < 0) || together.reduce((a, o) => a + o.amount, 0) !== w.pot) fail('No empate do ' + w.position + 'º lugar, a soma precisa ser igual ao prêmio.');
		});
		sorted.forEach((p) => {
			const w = winners.find((o) => o.user === p.user);
			make('contest_results', { prize: row.id, user: p.user, position: p.position, score: p.score, tied: !!p.tied, amount: w ? w.amount : 0 });
		});
		winners.forEach((w) => {
			tell(w.user, 'Você ganhou na ' + rules.title, 'O ' + w.position + 'º lugar está confirmado. Agora falta o pagamento.', row.id);
		});
		patch(row, { closed: new Date().toISOString() });
		audit('disputa.resultado', row, { winners: winners.length });
		return { ok: true };
	}
	if (action === 'contest_pay') {
		const result = find('contest_results', d.result);
		if (result.getString('prize') !== row.id) fail('Resultado de outra disputa.');
		if (result.getString('paid')) return { ok: true };
		if (result.getInt('position') > rules.cents.length) fail('Este lugar não tem prêmio.');
		const amount = result.getInt('amount');
		if (rules.reward === 'points' && amount) {
			const program = programOf(context, company);
			const driver = first('drivers', company ? 'user = {:u} && company = {:c}' : 'user = {:u}', company ? { u: result.getString('user'), c: company } : { u: result.getString('user') });
			if (!program || !driver) fail('O programa de pontos não está ativo ou a pessoa saiu dele.');
			context.credit(driver, program, amount, 'contest:' + result.id, 'Prêmio: ' + rules.title);
		}
		patch(result, { paid: new Date().toISOString() });
		if (rules.reward !== 'points') tell(result.getString('user'), 'Prêmio pago', 'O prêmio do ' + result.getInt('position') + 'º lugar em ' + rules.title + ' foi marcado como pago.', row.id);
		audit('disputa.premio_pago', result, { amount, reward: rules.reward });
		return { ok: true };
	}
	fail('Ação não reconhecida.');
}

module.exports = { execute, addMonths };
