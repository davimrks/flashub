/** Every way into the rules. Each door receives plain data and gives plain data back; `$app` is outside of a transaction. */
const { join } = require('node:path');
const rules = (name) => require(join(__dirname, 'rules', name));

const clean = (v) => String(v ?? '').trim();
const isEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && v.length <= 254;
const make = (app, name, data) => { const row = new Record(app.findCollectionByNameOrId(name), data); app.save(row); return row; };
const strong = (password) => { if (password.length < 8) throw new BadRequestError('A senha deve ter no mínimo 8 caracteres.'); if (Buffer.byteLength(password) > 72) throw new BadRequestError('A senha deve ter no máximo 72 caracteres.'); };

/** The person behind a sign-in. */
const person = (app, uid) => {
	const user = app.findPersonByAccount(uid);
	if (!user) throw new UnauthorizedError('Entre na sua conta para continuar.');
	return user;
};
const administrator = (app, uid) => {
	const user = person(app, uid);
	if (user.getString('role') !== 'admin') throw new ForbiddenError('Acesso exclusivo da administração.');
	return user;
};
const welcome = (app, user) => {
	if (user.getString('role') !== 'driver') return;
	make(app, 'notifications', { user: user.id, title: 'E-mail confirmado', body: 'Agora você pode resgatar benefícios e participar de campanhas.', read: false, kind: 'account', target: 'email' });
};

/** Edits made by hand on a station that a network keeps up to date: the next update leaves these fields alone. */
const TRACKED = ['name', 'operator_name', 'operator_color', 'station_operator', 'address', 'city', 'state', 'cep', 'description', 'phone', 'power_kw', 'individual_power', 'connector', 'technology', 'num_chargers', 'num_connectors', 'available_connectors', 'occupied_connectors', 'unavailable_connectors', 'price_per_kwh', 'parking_fee', 'activation_fee', 'other_fees', 'hours', 'website', 'navigation_url', 'observations', 'status', 'sponsored', 'featured', 'published', 'is_free'];
function keepOverrides(row, sent) {
	const origin = row.getString('origin');
	if (!['integrated', 'manual_integrated'].includes(origin)) return;
	const before = row.original();
	const overrides = new Set(before.getStringSlice('manual_overrides'));
	const size = overrides.size;
	const moved = ['latitude', 'longitude'].some((f) => before.getFloat(f) !== row.getFloat(f));
	if (moved) for (const field of ['latitude', 'longitude']) overrides.add(field);
	for (const field of TRACKED) if (field in sent && before.getString(field) !== row.getString(field)) overrides.add(field);
	if (overrides.size === size && !moved) return;
	row.set('manual_overrides', [...overrides]);
	if (origin === 'integrated') row.set('origin', 'manual_integrated');
}
const SECRETS = ['token', 'api_key', 'client_id', 'client_secret', 'access_token', 'refresh_token'];
/** What the administration may write by itself. The other tables only change through an action. */
const EDITABLE = {
	map_stations(row, sent) {
		if (row.isNew()) for (const key of ['latitude', 'longitude']) if (!clean(sent[key]) || !isFinite(Number(sent[key]))) throw new BadRequestError('Informe latitude e longitude.');
		const lat = row.getFloat('latitude'), lon = row.getFloat('longitude');
		if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) throw new BadRequestError('Informe as coordenadas do carregador.');
		if (!row.isNew()) keepOverrides(row, sent);
	},
	station_operators() {},
	ocpi_connections() {},
	vehicle_models(row) { if (!row.getString('asset')) throw new BadRequestError('Escolha o arquivo do carro.'); },
};
const FILES = { map_stations: 'photos', station_operators: 'logo', vehicle_models: 'asset' };
/** The connections never reach the browser by themselves, so every column counts as hidden there. */
const whole = (row) => Object.fromEntries(Object.keys(row.collection().columns).map((name) => [name, row.get(name)]));
const show = (row) => row.collection().name === 'ocpi_connections' ? { ...whole(row), ...Object.fromEntries(SECRETS.map((key) => [key, ''])) } : row.publicExport();

module.exports = {
	action: ($app, { uid, body }) => $app.runInTransaction((tx) => rules('ev-lib.js').execute(tx, person(tx, uid), String(body.action || ''), body)),

	/** Who is signed in. The first time somebody arrives from Google, the driver is created here; other roles never are. */
	session: ($app, { uid, email, name, proof }) => $app.runInTransaction((tx) => {
		let user = tx.findPersonByAccount(uid);
		let fresh = false;
		if (!user) {
			if (proof !== 'google' || !isEmail(clean(email))) throw new UnauthorizedError('Esta conta ainda não tem cadastro no Flashub.');
			const [known] = tx.findRecordsByFilter('users', 'email = {:e}', '', 1, 0, { e: clean(email).toLowerCase() });
			if (known) throw new BadRequestError('Já existe uma conta com este e-mail. Entre com a sua senha.');
			user = make(tx, 'users', { email: clean(email).toLowerCase(), name: clean(name).slice(0, 200), role: 'driver', public_profile: false, verified: true, account: uid });
			fresh = true;
			return { user: user.publicExport(), fresh, forgetPassword: false };
		}
		// Coming through a link sent to the e-mail, or through Google, proves that the e-mail belongs to this person.
		const proven = !!proof && !user.getBool('verified') && clean(email).toLowerCase() === user.getString('email').toLowerCase();
		if (proven) {
			user.set('verified', true);
			tx.save(user);
			welcome(tx, user);
		}
		return { user: user.publicExport(), fresh, forgetPassword: proven && proof === 'google' };
	}),

	/** A driver signs up with a photo and, if they want, the car. */
	signup: ($app, { id, fields, avatar }) => $app.runInTransaction((tx) => {
		const email = clean(fields.email).toLowerCase();
		const password = String(fields.password || '');
		const name = clean(fields.name);
		if (!isEmail(email)) throw new BadRequestError('Informe um e-mail válido.');
		if (!name) throw new BadRequestError('Informe seu nome.');
		strong(password);
		if (!avatar) throw new BadRequestError('Escolha uma foto de perfil.');
		const car = fields.signup_vehicle ? rules('progression.js').signupVehicle(String(fields.signup_vehicle), String(fields.signup_color || '')) : null;
		if (fields.signup_vehicle && !car) throw new BadRequestError('Escolha um carro e uma cor disponíveis no catálogo.');
		if (tx.findRecordsByFilter('users', 'email = {:e}', '', 1, 0, { e: email }).length) throw new BadRequestError('Já existe uma conta com este e-mail. Faça login ou use outro e-mail.');
		const user = make(tx, 'users', { id, email, password, name, phone: clean(fields.phone).slice(0, 40), role: 'driver', public_profile: false, verified: false, avatar });
		if (car) make(tx, 'hub_vehicles', { ...car, owner: user.id });
		return { id: user.id };
	}),

	/** People change only what is theirs to change: never the role, the company or the confirmation of the e-mail. */
	profile: ($app, { uid, fields, avatar }) => $app.runInTransaction((tx) => {
		const user = person(tx, uid);
		const before = user.original();
		for (const key of ['name', 'phone', 'city', 'state', 'public_profile']) if (key in fields) user.set(key, typeof fields[key] === 'string' ? fields[key].trim() : fields[key]);
		if (avatar) user.set('avatar', avatar);
		const changed = ['name', 'public_profile'].some((k) => user.getString(k) !== before.getString(k));
		if (user.getString('role') === 'driver' && !user.getString('avatar') && changed) throw new BadRequestError('Cadastre sua foto para salvar o perfil.');
		tx.save(user);
		return { user: user.publicExport(), gone: avatar && before.getString('avatar') ? [before.getString('avatar')] : [] };
	}),

	/** The administration creates, edits and removes stations, operators, connections and car models. */
	record: ($app, { uid, table, id, method, fields = {}, files = [] }) => {
		if (!Object.hasOwn(EDITABLE, table)) throw new NotFoundError();
		const result = $app.runInTransaction((tx) => {
			administrator(tx, uid);
			const file = FILES[table];
			const row = method === 'create' ? new Record(tx.findCollectionByNameOrId(table), { id }) : tx.findRecordById(table, id);
			const had = file ? row.getStringSlice(file) : [];
			if (method === 'delete') { tx.delete(row); return { record: { id }, gone: had }; }
			for (const key of Object.keys(fields)) if (!['id', 'created', 'updated', file].includes(key)) row.set(key, fields[key]);
			if (file && (files.length || file in fields)) {
				const kept = [].concat(fields[file] ?? []).filter((name) => had.includes(name));
				row.set(file, file === 'photos' ? kept.concat(files).slice(0, 8) : files[0] || kept[0] || '');
			}
			EDITABLE[table](row, fields);
			tx.save(row);
			const has = file ? row.getStringSlice(file) : [];
			return { record: show(row), gone: had.filter((name) => !has.includes(name)), sync: table === 'ocpi_connections' && method === 'create' && row.getBool('auto_sync') };
		});
		if (result.sync) rules('ocpi.js').syncConnection($app, result.record.id);
		return result;
	},
	/** The administration sees every connection, and never its keys. */
	connections: ($app, { uid }) => { administrator($app, uid); return $app.findRecordsByFilter('ocpi_connections', '', '-created', 0, 0).map(show); },
	/** Reads and changes the connections for the server itself, keys included. */
	connection: ($app, { uid, id, fields }) => $app.runInTransaction((tx) => {
		administrator(tx, uid);
		const row = id ? tx.findRecordById('ocpi_connections', id) : new Record(tx.findCollectionByNameOrId('ocpi_connections'));
		if (fields) {
			// An empty key keeps the saved one, as long as the address is the same.
			const same = id && (!('base_url' in fields) || fields.base_url === row.getString('base_url'));
			for (const key of Object.keys(fields)) if (key !== 'id' && !(same && SECRETS.includes(key) && !fields[key])) row.set(key, fields[key]);
			tx.save(row);
		}
		return whole(row);
	}),
	connection_list: ($app) => $app.findRecordsByFilter('ocpi_connections', '', '-created', 0, 0).map(show),

	/** The conversation of a person with the assistant. */
	copilot_history: ($app, { user, limit }) => $app.findRecordsByFilter('_integratedAiMessages', 'userId = {:u}', '-created', limit, 0, { u: user }).reverse().map((row) => ({ role: row.getString('role'), content: row.get('content') })),
	copilot_save: ($app, { user, messages }) => $app.runInTransaction((tx) => { for (const { role, content } of messages) make(tx, '_integratedAiMessages', { userId: user, role, content }); }),
	copilot_clear: ($app, { uid }) => $app.runInTransaction((tx) => { for (const row of tx.findRecordsByFilter('_integratedAiMessages', 'userId = {:u}', '', 0, 0, { u: person(tx, uid).id })) tx.delete(row); }),

	/** A company asks to join: it waits for the approval of the administration. */
	company_request: ($app, data) => {
		const name = clean(data.name), document = clean(data.document), contact_email = clean(data.contact_email), operatorName = clean(data.operator_name), email = clean(data.email).toLowerCase(), phone = clean(data.phone);
		const password = String(data.password || '');
		if (name.length < 2) throw new BadRequestError('Informe o nome da empresa.');
		if (!operatorName) throw new BadRequestError('Informe o nome do responsável.');
		if (!isEmail(email)) throw new BadRequestError('Informe um e-mail válido para o gestor.');
		strong(password);
		return $app.runInTransaction((tx) => {
			if (tx.findRecordsByFilter('users', 'email = {:e}', '', 1, 0, { e: email }).length) throw new BadRequestError('Já existe uma conta com este e-mail. Faça login ou use outro e-mail.');
			if (document && tx.findRecordsByFilter('companies', 'document = {:d}', '', 1, 0, { d: document }).length) throw new BadRequestError('Já existe um cadastro com este documento.');
			const company = make(tx, 'companies', { name, document, contact_email, status: 'pending', general_rewards: false });
			make(tx, 'programs', { company: company.id, name: name + ' Rewards', scope: 'operator', status: 'active', points_per_kwh: 1, validity_days: 365, referral_points: 50 });
			const user = make(tx, 'users', { name: operatorName, email, role: 'operator', company: company.id, phone, verified: false, password });
			make(tx, 'memberships', { company: company.id, user: user.id, role: 'owner' });
			make(tx, 'audit_logs', { company: company.id, actor: user.id, action: 'empresa.solicitada', entity: 'companies', entity_id: company.id, details: { name, document, contact_email, operator: email } });
			return { ok: true };
		});
	},

	/** The page of an invitation opens before there is an account: it shows only a first name and the rule. */
	invite: ($app, { code }) => {
		const invite = rules('invites.js').peek($app, code);
		if (!invite) throw new NotFoundError('Convite não encontrado.');
		return invite;
	},

	/** Actions that call a network or send an e-mail cannot hold the database while they wait. */
	network: ($app, { uid, body }) => {
		const user = person($app, uid);
		const action = String(body.action || '');
		if (action === 'start') {
			let inside;
			const result = $app.runInTransaction((tx) => { inside = {}; return rules('ev-lib.js').execute(tx, tx.findRecordById('users', user.id), 'network_start', body, inside); });
			return { result, mail: inside.mail };
		}
		const role = user.getString('role');
		const company = role === 'admin' ? String(body.company || '') : role === 'operator' ? user.getString('company') : '';
		if (!company) throw new ForbiddenError('Acesso exclusivo do operador.');
		if ($app.findRecordById('companies', company).getString('status') !== 'active') throw new BadRequestError('Empresa suspensa. Entre em contato com a administração.');
		const link = $app.findRecordsByFilter('network_links', 'company = {:c}', '', 1, 0, { c: company })[0];
		if (!link) throw new BadRequestError('Comece informando o endereço e a chave da rede.');
		const client = rules('ocpi-client.js');
		if (action === 'handshake') return { result: client.handshake($app, link.id) };
		if (action === 'pull') return { result: client.pull($app, link.id) };
		throw new BadRequestError('Operação não reconhecida.');
	},

	ocpi_sync: ($app, { uid, id }) => {
		administrator($app, uid);
		if (!id) throw new BadRequestError('Informe a conexão OCPI.');
		return rules('ocpi.js').syncConnection($app, String(id));
	},

	/** What a charging network calls, in the format of the standard. */
	ocpi($app, { part, method, params, headers, body }) {
		const answer = { status: 200, headers: {}, body: null };
		rules('ocpi-server.js').answer({
			request: { method, header: { get: (name) => headers[name.toLowerCase()] || '' }, pathValue: (name) => params[name] || '' },
			response: { header: () => ({ set: (name, value) => { answer.headers[name] = value; } }) },
			requestInfo: () => ({ body }),
			json: (status, content) => { answer.status = status; answer.body = content; },
		}, part);
		return answer;
	},

	// ---------- By the clock
	every_minute: ($app) => { rules('ocpi-client.js').due($app); },
	every_six_hours($app) {
		for (const connection of $app.findRecordsByFilter('ocpi_connections', "auto_sync = true && status != 'disabled'", '', 0, 0)) {
			try { rules('ocpi.js').syncConnection($app, connection.id); } catch (error) { $app.logger().error('ocpi sync failed', 'connection', connection.id, 'err', String(error)); }
		}
	},
};
