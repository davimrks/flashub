/** Recharges that arrive by themselves from a charging network. Only pb_hooks/network.js reads and writes these tables. */
migrate((app) => {
	const relation = (name, collection, required = true, cascadeDelete = required) => ({
		type: 'relation', name, required, maxSelect: 1, cascadeDelete,
		collectionId: app.findCollectionByNameOrId(collection).id,
	});
	const text = (name, max = 200, required = false) => ({ type: 'text', name, max, required });
	const number = (name) => ({ type: 'number', name });
	const created = { type: 'autodate', name: 'created', onCreate: true };
	const updated = { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true };
	const save = (name, fields, indexes, rules = {}) => app.save(new Collection({ type: 'base', name, fields, indexes, ...rules }));

	save('network_links', [
		relation('company', 'companies'), relation('operator', 'station_operators', false),
		// keys: address typed · test: keys exchanged · live: receiving · off: stopped
		{ type: 'select', name: 'stage', maxSelect: 1, required: true, values: ['keys', 'test', 'live', 'off'] },
		text('url', 500, true), text('version', 10), text('country', 2), text('party', 3),
		// The key Flashub uses is encrypted. Of the one the network uses, only the hash is kept.
		text('key_out', 4000), text('key_in', 64), { type: 'json', name: 'endpoints', maxSize: 20000 },
		text('agreement', 30), text('tested', 30), text('since', 30), { type: 'bool', name: 'pushes' },
		text('cursor', 30), text('next', 30), text('signal', 30), text('failing', 30), number('failures'), text('problem', 300), created, updated,
	], [
		'CREATE UNIQUE INDEX network_link_company ON network_links(company)',
		"CREATE UNIQUE INDEX network_link_party ON network_links(country,party) WHERE party != ''",
		"CREATE UNIQUE INDEX network_link_key ON network_links(key_in) WHERE key_in != ''",
	]);
	save('network_clients', [relation('driver', 'drivers'), relation('company', 'companies'), text('doc', 64), text('agreed', 30), created], [
		'CREATE UNIQUE INDEX network_client_driver ON network_clients(driver)',
		"CREATE UNIQUE INDEX network_client_doc ON network_clients(company,doc) WHERE doc != ''",
	]);
	save('network_cdrs', [
		relation('company', 'companies'), text('ident', 60, true),
		{ type: 'select', name: 'status', maxSelect: 1, required: true, values: ['test', 'done', 'unmatched', 'review', 'refused', 'waiting', 'credit', 'credited'] },
		text('reason', 300), text('code', 60), text('contract', 60), text('location', 60), text('place', 300), text('started', 30), text('ended', 30), number('kwh'), number('amount'),
		text('reference', 60), text('charge', 60), relation('session', 'sessions', false), { type: 'json', name: 'original', maxSize: 500000 }, created,
	], [
		'CREATE UNIQUE INDEX network_cdr_ident ON network_cdrs(company,ident)',
		'CREATE INDEX network_cdr_status ON network_cdrs(company,status,ended)',
		'CREATE INDEX network_cdr_session ON network_cdrs(session)',
	]);
	// The driver's screen listens to this one, so it holds nothing about anybody else.
	save('network_live', [
		relation('company', 'companies'), relation('user', 'users', false, true), text('ident', 60, true), { type: 'text', name: 'code', max: 60, hidden: true }, { type: 'text', name: 'contract', max: 60, hidden: true },
		text('place', 300), text('started', 30), text('seen', 30), number('kwh'), number('points'), number('general'),
		{ type: 'select', name: 'state', maxSelect: 1, required: true, values: ['charging', 'ended', 'review', 'done', 'undone'] }, created, updated,
	], [
		'CREATE UNIQUE INDEX network_live_ident ON network_live(company,ident)',
		'CREATE INDEX network_live_user ON network_live(user,updated)',
	], { listRule: '@request.auth.id != "" && user = @request.auth.id', viewRule: '@request.auth.id != "" && user = @request.auth.id' });
	save('network_tries', [
		relation('company', 'companies'), relation('user', 'users'), relation('driver', 'drivers', false, true),
		{ type: 'select', name: 'kind', maxSelect: 1, required: true, values: ['doc', 'receipt'] },
		text('code', 64), text('until', 30), number('wrong'), created,
	], ['CREATE INDEX network_try_user ON network_tries(user,company,kind,created)']);
	save('network_wishes', [relation('operator', 'station_operators'), relation('user', 'users'), created], ['CREATE UNIQUE INDEX network_wish_user ON network_wishes(operator,user)']);
}, (app) => {
	for (const name of ['network_wishes', 'network_tries', 'network_live', 'network_cdrs', 'network_clients', 'network_links']) app.delete(app.findCollectionByNameOrId(name));
});
