/** Loyalty cards of networks and shops. The rules of a card are copied when a round starts, so later edits never change it. */
const KINDS = { network: ['free', 'discount', 'balance', 'points'], shop: ['product'] };
const PASS_MINUTES = 5;
const decimal = (n) => String(n).replace('.', ',');
const cash = (n) => 'R$ ' + decimal(Number.isInteger(n) ? n : n.toFixed(2));

function prizeOf(rules) {
	const { kind, value, name } = rules;
	const label = {
		free: 'Recarga grátis' + (value ? ' de até ' + decimal(value) + ' kWh' : ''),
		discount: decimal(value) + '% de desconto na recarga',
		balance: cash(value) + ' de saldo',
		points: value + (value === 1 ? ' ponto extra' : ' pontos extras'),
		product: name + ' grátis',
	}[kind];
	const short = { free: 'Grátis', discount: decimal(value) + '%', balance: cash(value), points: '+' + value, product: 'Grátis' }[kind];
	return { kind, value, name, label, short };
}
const rulesOf = (record) => JSON.parse(record.getString('rules'));
const stateOf = (holder, today) => {
	const status = holder.getString('status');
	return ['ready', 'redeemed'].includes(status) && holder.getString('until') < today ? 'expired' : status;
};
const rounds = ({ list }, card, user) =>
	list('loyalty_holders', 'card = {:c} && user = {:u}', { c: card, u: user }).sort((a, b) => a.getInt('round') - b.getInt('round'));

/** A server that has not received the tables yet keeps working without the card. */
function installed({ app }) {
	try {
		return !!app.findCollectionByNameOrId('loyalty_stamps');
	} catch {
		return false;
	}
}

function ownerOf({ find }, card) {
	const merchant = card.getString('merchant');
	return merchant
		? { owner: 'shop', merchant, company: '', record: find('hub_merchants', merchant) }
		: { owner: 'network', merchant: '', company: card.getString('company'), record: find('companies', card.getString('company')) };
}

function stamp(context, card, user, { place, session = '', key, at }) {
	const { make, patch, list, first, audit, find, today } = context;
	const all = rounds(context, card.id, user);
	let holder = all.find((h) => h.getString('status') === 'open');
	if (!holder) {
		holder = make('loyalty_holders', {
			card: card.id, user, round: all.length ? all[all.length - 1].getInt('round') + 1 : 1, rules: card.getString('rules'), count: 0, status: 'open',
		});
	}
	make('loyalty_stamps', { holder: holder.id, session, place, key, at });
	const rules = rulesOf(holder);
	const count = holder.getInt('count') + 1;
	patch(holder, { count });
	audit('fidelidade.carimbo', holder, { count, total: rules.total });
	if (count < rules.total) return { done: count, total: rules.total, complete: false };

	const { record, owner, company } = ownerOf(context, card);
	const prize = prizeOf(rules);
	let status = 'ready';
	let credit = '';
	if (prize.kind === 'points') {
		// Points go straight to the wallet of the network. Without an active program there is nowhere to put them.
		const program = first('programs', 'company = {:c} && scope = "operator" && status = "active"', { c: company });
		const driver = first('drivers', 'company = {:c} && user = {:u}', { c: company, u: user });
		if (program && driver) {
			credit = 'loyalty:' + holder.id + ':' + $security.randomString(6);
			context.credit(driver, program, prize.value, credit, 'Cartão fidelidade completo');
			status = 'credited';
		}
	}
	const until = new Date(Date.parse(today() + 'T12:00:00Z') + rules.days * 86400000).toISOString().slice(0, 10);
	const finished = new Date().toISOString();
	patch(holder, { status, credit, until, finished, used: status === 'credited' ? finished : '' });
	audit('fidelidade.completo', holder);
	make('notifications', {
		company, user, read: false, title: 'Cartão completo', kind: 'loyalty', target: holder.getString('card'),
		body: record.getString('name') + ': ' + prize.label + (status === 'credited' ? ' na sua carteira.' : '. Resgate em Benefícios.'),
	});
	return { done: count, total: rules.total, complete: true };
}

/** One stamp for each confirmed recharge of a driver who takes part in the network. */
function stampSession(context, session, driver) {
	if (!installed(context)) return;
	const { first, find } = context;
	const company = session.getString('company');
	const user = driver.getString('user');
	const card = user && first('loyalty_cards', 'company = {:c} && merchant = "" && active = true', { c: company });
	if (!card || !(session.getFloat('kwh') > 0)) return;
	if (Date.parse(session.getString('occurred').replace(' ', 'T')) < Date.parse(card.getString('since'))) return;
	if (!first('wallets', 'driver = {:d} && scope = "operator"', { d: driver.id })) return;
	const unit = session.getString('unit');
	const place = unit ? find('units', unit).getString('name') : find('companies', company).getString('name');
	stamp(context, card, user, { place, session: session.id, key: 'session:' + session.id, at: session.getString('occurred') });
}

/** A card lost one stamp. The latest round that is still unused gives one back, so the prize already earned stays if it is still deserved. */
function lose(context, holder) {
	const { app, list, patch, first, find, make, audit } = context;
	const status = holder.getString('status');
	if (status === 'used') return;
	if (status === 'open') {
		const count = holder.getInt('count') - 1;
		if (count > 0) patch(holder, { count });
		else app.delete(holder);
		return;
	}
	const donor = rounds(context, holder.getString('card'), holder.getString('user'))
		.filter((h) => h.getInt('round') > holder.getInt('round') && h.getString('status') !== 'used').pop();
	if (donor) {
		const moved = list('loyalty_stamps', 'holder = {:h}', { h: donor.id }).sort((a, b) => (a.getString('at') < b.getString('at') ? -1 : 1))[0];
		patch(moved, { holder: holder.id });
		return lose(context, donor);
	}
	const given = holder.getString('credit') && first('points', 'key = {:k}', { k: holder.getString('credit') });
	if (given) {
		const wallet = find('wallets', given.getString('wallet'));
		const expired = first('points', 'key = {:k}', { k: 'expiry:' + given.id });
		const amount = Math.max(0, given.getFloat('amount') + (expired ? expired.getFloat('amount') : 0));
		make('points', { company: wallet.getString('company'), wallet: wallet.id, amount: -amount, key: 'cancel:' + given.id, reason: 'Estorno do cartão fidelidade' });
		patch(wallet, { balance: wallet.getFloat('balance') - amount });
	}
	patch(holder, { status: 'open', count: holder.getInt('count') - 1, until: '', code: '', credit: '', finished: '', used: '' });
	audit('fidelidade.reaberto', holder);
}

function cancelSession(context, session) {
	if (!installed(context)) return;
	const { app, list, find } = context;
	for (const row of list('loyalty_stamps', 'session = {:s}', { s: session.id })) {
		const holder = find('loyalty_holders', row.getString('holder'));
		// The stamp of a used prize stays as history.
		if (holder.getString('status') === 'used') continue;
		app.delete(row);
		lose(context, holder);
	}
}

/** The prize of a shop, in the same shape the counter already shows for vouchers. */
function shopReceipt({ today }, shop, holder) {
	const rules = rulesOf(holder);
	const state = stateOf(holder, today());
	return {
		id: holder.id, code: holder.getString('code'), station: shop.getString('station'),
		place: prizeOf(rules).label, terms: 'Prêmio do cartão fidelidade: ' + rules.total + ' visitas.', until: holder.getString('until'),
		status: state === 'redeemed' ? 'available' : state, cost: rules.cost || 0, financier: shop.getString('name'), settlement: '',
		issued: holder.getString('finished'), loyalty: true,
	};
}
const shopHolders = (context, shop) =>
	installed(context) ? context.list('loyalty_holders', 'card.merchant = {:m} && code != ""', { m: shop.id }) : [];
const shopCard = (context, shop) => (installed(context) ? context.first('loyalty_cards', 'merchant = {:m}', { m: shop.id }) : undefined);
function findShopPrize(context, shop, code) {
	if (!installed(context)) return;
	return context.first('loyalty_holders', 'card.merchant = {:m} && code = {:c}', { m: shop.id, c: code });
}
function use({ patch, audit, make, find }, holder, details = {}) {
	patch(holder, { status: 'used', used: new Date().toISOString() });
	audit('fidelidade.usado', holder, details);
	make('notifications', { company: '', user: holder.getString('user'), title: 'Prêmio utilizado', body: prizeOf(rulesOf(holder)).label, read: false, kind: 'loyalty', target: holder.getString('card') });
}

function execute(action, data, context) {
	const { actor, role, cid, list, first, find, make, patch, fail, audit, clean, today } = context;
	if (!installed(context)) fail('Operação não reconhecida.');
	const admin = role === 'admin';
	const deny = (message) => { throw new ForbiddenError(message); };
	const published = (station) => station.getBool('published') && !station.getBool('deleted');

	/** The owner of a card, after checking that this account may change it. */
	function managed() {
		if (data.merchant) {
			const shop = find('hub_merchants', clean(data.merchant));
			if (!admin && !(role === 'merchant' && first('hub_merchant_staff', 'user = {:u} && merchant = {:m} && active = true && owner = true', { u: actor.id, m: shop.id }))) {
				deny('Só quem responde pela loja pode mudar o cartão.');
			}
			return { owner: 'shop', company: '', merchant: shop.id, record: shop };
		}
		if (!admin && role !== 'operator') deny('Acesso exclusivo da operadora.');
		if (!cid) fail('Escolha a operadora do cartão.');
		const company = find('companies', cid);
		if (company.getString('status') !== 'active') fail('Esta operadora não está ativa.');
		return { owner: 'network', company: company.id, merchant: '', record: company };
	}
	const cardOf = ({ company, merchant }) => first('loyalty_cards', 'company = {:c} && merchant = {:m}', { c: company, m: merchant });
	const summary = (card) => {
		const month = Date.now() - 30 * 86400000;
		const stats = { open: 0, almost: 0, waiting: 0, used: 0, cost: 0 };
		const holders = card ? list('loyalty_holders', 'card = {:c}', { c: card.id }) : [];
		for (const h of holders) {
			const state = stateOf(h, today());
			const rules = rulesOf(h);
			if (state === 'open') {
				stats.open++;
				if (h.getInt('count') === rules.total - 1) stats.almost++;
			} else if (state === 'ready' || state === 'redeemed') stats.waiting++;
			else if (['used', 'credited'].includes(state) && Date.parse(h.getString('used')) > month) {
				stats.used++;
				stats.cost += rules.cost || 0;
			}
		}
		return { stats, holders };
	};

	if (action === 'loyalty_manage') {
		if (data.all === true) {
			if (!admin) deny('Acesso exclusivo da administração.');
			return {
				cards: list('loyalty_cards', 'id != ""').map((card) => {
					const { owner, record } = ownerOf(context, card);
					const rules = rulesOf(card);
					return { id: card.id, owner, name: record.getString('name'), total: rules.total, prize: prizeOf(rules), active: card.getBool('active'), stats: summary(card).stats };
				}),
			};
		}
		const target = managed();
		const card = cardOf(target);
		const { stats, holders } = summary(card);
		return {
			card: card ? { id: card.id, active: card.getBool('active'), ...rulesOf(card), prize: prizeOf(rulesOf(card)) } : null,
			name: target.record.getString('name'), stats,
			prizes: holders.filter((h) => h.getString('status') !== 'open').sort((a, b) => (a.getString('finished') < b.getString('finished') ? 1 : -1)).slice(0, 100).map((h) => ({
				id: h.id, label: prizeOf(rulesOf(h)).label, code: h.getString('code'), until: h.getString('until'), state: stateOf(h, today()), finished: h.getString('finished'),
				driver: target.owner === 'network' ? find('users', h.getString('user')).getString('name') : '',
			})),
		};
	}
	if (action === 'loyalty_save') {
		const target = managed();
		const rules = { total: Number(data.total), kind: clean(data.kind), value: Number(data.value || 0), name: clean(data.name), days: Number(data.days), cost: Number(data.cost || 0) };
		const whole = Number.isSafeInteger(rules.value);
		if (!Number.isInteger(rules.total) || rules.total < 5 || rules.total > 12) fail('O cartão tem de 5 a 12 carimbos.');
		if (!KINDS[target.owner].includes(rules.kind)) fail('Escolha o prêmio do cartão.');
		if (!Number.isInteger(rules.days) || rules.days < 1 || rules.days > 365) fail('O prazo do prêmio vai de 1 a 365 dias.');
		if (!isFinite(rules.cost) || rules.cost < 0) fail('Confira o custo do prêmio.');
		if (!isFinite(rules.value) || rules.value < 0) fail('Confira o valor do prêmio.');
		if (rules.kind === 'discount' && !(rules.value > 0 && rules.value <= 100)) fail('O desconto vai de 1 a 100%.');
		if (rules.kind === 'balance' && !(rules.value > 0)) fail('Informe o valor do saldo.');
		if (rules.kind === 'points') {
			if (!whole || rules.value < 1) fail('Informe um número inteiro de pontos.');
			if (!first('programs', 'company = {:c} && scope = "operator" && status = "active"', { c: target.company })) fail('Ative o programa de pontos da rede para dar pontos extras.');
		}
		if (rules.kind === 'product' && (!rules.name || rules.name.length > 60)) fail('Informe o produto do prêmio, com até 60 letras.');
		if (rules.kind !== 'product') rules.name = '';
		if (rules.kind === 'product') rules.value = 0;
		const active = data.active !== false;
		const old = cardOf(target);
		const fields = { rules: JSON.stringify(rules), active };
		// Recharges made while the card was paused do not count later.
		if (active && !(old && old.getBool('active'))) fields.since = new Date().toISOString();
		const saved = old ? patch(old, fields) : make('loyalty_cards', { company: target.company, merchant: target.merchant, ...fields });
		audit(active ? 'fidelidade.publicado' : 'fidelidade.pausado', saved, rules);
		return { id: saved.id };
	}
	if (action === 'loyalty_toggle') {
		if (!admin) deny('Acesso exclusivo da administração.');
		const card = find('loyalty_cards', data.id);
		const active = data.active === true;
		if (card.getBool('active') !== active) {
			patch(card, active ? { active, since: new Date().toISOString() } : { active });
			audit(active ? 'fidelidade.publicado' : 'fidelidade.pausado', card);
		}
		return { ok: true };
	}
	if (action === 'loyalty_use') {
		if (!admin && role !== 'operator') deny('Acesso exclusivo da operadora.');
		const holder = find('loyalty_holders', data.id);
		const card = find('loyalty_cards', holder.getString('card'));
		if (card.getString('merchant') || (!admin && card.getString('company') !== cid)) deny('Este prêmio é de outra conta.');
		if (stateOf(holder, today()) !== 'redeemed') fail('Este prêmio não está disponível para uso.');
		use(context, holder);
		return { ok: true };
	}

	if (action === 'merchant_client' || action === 'merchant_stamp') {
		if (role !== 'merchant' && !admin) deny('Acesso exclusivo da loja ou da gestão.');
		const shop = find('hub_merchants', clean(data.merchant));
		if (!admin && !first('hub_merchant_staff', 'user = {:u} && merchant = {:m} && active = true', { u: actor.id, m: shop.id })) deny('Você não tem acesso a esta loja.');
		const code = clean(data.code).replace(/\D/g, '');
		if (code.length !== 6) fail('O código do cliente tem seis números.');
		const card = cardOf({ company: '', merchant: shop.id });
		if (!card || !card.getBool('active') || !shop.getBool('active')) fail('Esta loja não tem cartão fidelidade ativo.');
		const pass = first('loyalty_passes', 'code = {:c}', { c: code });
		if (!pass || Date.parse(pass.getString('until')) < Date.now()) fail('Código não encontrado ou vencido. Peça ao cliente para abrir o cartão de novo.');
		const user = pass.getString('user');
		const key = 'shop:' + card.id + ':' + user + ':' + today();
		const open = rounds(context, card.id, user).find((h) => h.getString('status') === 'open');
		const rules = rulesOf(open || card);
		const client = {
			name: find('users', user).getString('name').trim().split(/\s+/)[0] || 'Cliente',
			done: open ? open.getInt('count') : 0, total: rules.total, prize: prizeOf(rules), today: !!first('loyalty_stamps', 'key = {:k}', { k: key }),
		};
		if (action === 'merchant_client') return { client };
		if (client.today) fail('Este cliente já ganhou o carimbo de hoje nesta loja.');
		const result = stamp(context, card, user, { place: shop.getString('name'), key, at: new Date().toISOString() });
		// Each code stamps once.
		context.app.delete(pass);
		return { client: { ...client, ...result, today: true } };
	}

	if (role !== 'driver') deny('Acesso exclusivo do motorista.');
	if (action === 'loyalty_pass') {
		const now = Date.now();
		const old = first('loyalty_passes', 'user = {:u}', { u: actor.id });
		if (old && data.renew !== true && Date.parse(old.getString('until')) > now + 20000) return { code: old.getString('code'), until: old.getString('until') };
		let code;
		do code = $security.randomStringWithAlphabet(6, '0123456789');
		while (first('loyalty_passes', 'code = {:c}', { c: code }));
		const fields = { user: actor.id, code, until: new Date(now + PASS_MINUTES * 60000).toISOString() };
		if (old) patch(old, fields);
		else make('loyalty_passes', fields);
		return { code, until: fields.until };
	}
	if (action === 'loyalty_redeem') {
		if (!actor.getBool('verified')) fail('Confirme seu e-mail para resgatar.');
		const holder = find('loyalty_holders', data.id);
		if (holder.getString('user') !== actor.id) deny('Este prêmio é de outra conta.');
		const state = stateOf(holder, today());
		if (state === 'redeemed') return { code: holder.getString('code'), until: holder.getString('until') };
		if (state === 'expired') fail('O prazo deste prêmio terminou.');
		if (state !== 'ready') fail('Este prêmio já foi usado.');
		let code;
		do code = 'EV-' + $security.randomString(8).toUpperCase();
		while (first('redemptions', 'code = {:c}', { c: code }) || first('loyalty_holders', 'code = {:c}', { c: code }));
		patch(holder, { status: 'redeemed', code });
		audit('fidelidade.resgatado', holder);
		return { code, until: holder.getString('until') };
	}
	if (action === 'loyalty_list') {
		const cards = [];
		const prizes = [];
		const joined = {};
		list('wallets', 'user = {:u} && scope = "operator"', { u: actor.id }).forEach((w) => { joined[w.getString('company')] = true; });
		const held = {};
		list('loyalty_holders', 'user = {:u}', { u: actor.id }).forEach((h) => { (held[h.getString('card')] = held[h.getString('card')] || []).push(h); });
		list('loyalty_cards', 'id != ""').forEach((card) => {
			const mine = held[card.id] || [];
			const { owner, merchant, company, record } = ownerOf(context, card);
			const station = merchant && find('map_stations', record.getString('station'));
			const base = {
				owner, company, merchant, name: record.getString('name'), station: station ? station.id : '',
				place: station ? record.getString('address') : '', near: station ? station.getString('name') : '',
			};
			for (const h of mine) {
				if (h.getString('status') === 'open') continue;
				prizes.push({ ...base, id: h.id, card: card.id, prize: prizeOf(rulesOf(h)), total: rulesOf(h).total, code: h.getString('code'), until: h.getString('until'), state: stateOf(h, today()), finished: h.getString('finished') });
			}
			const open = mine.find((h) => h.getString('status') === 'open');
			const live = card.getBool('active') && (owner === 'shop' ? record.getBool('active') && published(station) : record.getString('status') === 'active');
			if (!open && !live) return;
			const rules = rulesOf(open || card);
			cards.push({
				...base, id: card.id, live, joined: owner === 'shop' || !!joined[company], total: rules.total, days: rules.days, prize: prizeOf(rules), done: open ? open.getInt('count') : 0,
				today: owner === 'shop' && !!first('loyalty_stamps', 'key = {:k}', { k: 'shop:' + card.id + ':' + actor.id + ':' + today() }),
				stamps: open ? list('loyalty_stamps', 'holder = {:h}', { h: open.id }).map((s) => ({ place: s.getString('place'), at: s.getString('at') })).sort((a, b) => (a.at < b.at ? -1 : 1)) : [],
			});
		});
		prizes.sort((a, b) => (a.finished < b.finished ? 1 : -1));
		return { cards, prizes };
	}
	fail('Operação de fidelidade inválida.');
}
module.exports = { execute, stampSession, cancelSession, shopReceipt, shopHolders, shopCard, findShopPrize, stateOf, use };
