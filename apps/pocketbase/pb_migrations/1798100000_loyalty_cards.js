/** Loyalty cards: one per network or shop. Only the actions in pb_hooks/loyalty.js read and write them. */
migrate((app) => {
	const relation = (name, collection, required = true) => ({
		type: 'relation', name, required, maxSelect: 1, cascadeDelete: required,
		collectionId: app.findCollectionByNameOrId(collection).id,
	});
	const text = (name, max, required = false) => ({ type: 'text', name, max, required });
	const created = { type: 'autodate', name: 'created', onCreate: true };
	const make = (name, fields, indexes) => app.save(new Collection({ type: 'base', name, fields: [...fields, created], indexes }));

	make('loyalty_cards', [
		relation('company', 'companies', false), relation('merchant', 'hub_merchants', false),
		text('rules', 1000, true), { type: 'bool', name: 'active' }, text('since', 30),
	], ['CREATE UNIQUE INDEX loyalty_owner ON loyalty_cards(company,merchant)']);
	make('loyalty_holders', [
		relation('card', 'loyalty_cards'), relation('user', 'users'), { type: 'number', name: 'round' },
		text('rules', 1000, true), { type: 'number', name: 'count' }, text('status', 10, true),
		text('until', 10), text('code', 20), text('credit', 60), text('finished', 30), text('used', 30),
	], [
		'CREATE UNIQUE INDEX loyalty_round ON loyalty_holders(card,user,round)',
		"CREATE UNIQUE INDEX loyalty_code ON loyalty_holders(code) WHERE code != ''",
	]);
	make('loyalty_stamps', [
		relation('holder', 'loyalty_holders'), relation('session', 'sessions', false),
		text('place', 200), text('at', 30), text('key', 120, true),
	], [
		'CREATE UNIQUE INDEX loyalty_stamp_key ON loyalty_stamps(key)',
		'CREATE INDEX loyalty_stamp_session ON loyalty_stamps(session)',
	]);
	make('loyalty_passes', [relation('user', 'users'), text('code', 6, true), text('until', 30, true)], [
		'CREATE UNIQUE INDEX loyalty_pass_user ON loyalty_passes(user)',
		'CREATE UNIQUE INDEX loyalty_pass_code ON loyalty_passes(code)',
	]);

	const staff = app.findCollectionByNameOrId('hub_merchant_staff');
	staff.fields.add(new BoolField({ name: 'owner' }));
	app.save(staff);
}, (app) => {
	for (const name of ['loyalty_passes', 'loyalty_stamps', 'loyalty_holders', 'loyalty_cards']) app.delete(app.findCollectionByNameOrId(name));
	const staff = app.findCollectionByNameOrId('hub_merchant_staff');
	staff.fields.removeByName('owner');
	app.save(staff);
});
