/** Contests people choose to join. Only the actions in pb_hooks/contests.js read and write these tables. */
migrate((app) => {
	const relation = (name, collection, cascadeDelete = true) => ({
		type: 'relation', name, required: cascadeDelete, maxSelect: 1, cascadeDelete,
		collectionId: app.findCollectionByNameOrId(collection).id,
	});
	const text = (name, max, required = false) => ({ type: 'text', name, max, required });
	const created = { type: 'autodate', name: 'created', onCreate: true };

	const prizes = app.findCollectionByNameOrId('ranking_prizes');
	// Without a company the contest belongs to Flashub.
	prizes.fields.add(new RelationField({ name: 'company', maxSelect: 1, collectionId: app.findCollectionByNameOrId('companies').id }));
	prizes.fields.add(new TextField({ name: 'series', max: 15 }));
	prizes.fields.add(new TextField({ name: 'closed', max: 30 }));
	prizes.fields.add(new TextField({ name: 'paused', max: 300 }));
	app.save(prizes);

	app.save(new Collection({
		type: 'base', name: 'contest_entries',
		fields: [relation('prize', 'ranking_prizes'), relation('user', 'users'), text('joined', 30, true), text('left', 30), created],
		indexes: ["CREATE UNIQUE INDEX contest_entry_active ON contest_entries(prize,user) WHERE left = ''"],
	}));
	app.save(new Collection({
		type: 'base', name: 'contest_results',
		fields: [
			relation('prize', 'ranking_prizes'), relation('user', 'users'), { type: 'number', name: 'position' }, { type: 'number', name: 'score' },
			{ type: 'number', name: 'amount' }, { type: 'bool', name: 'tied' }, text('paid', 30), created,
		],
		indexes: ['CREATE UNIQUE INDEX contest_result_user ON contest_results(prize,user)'],
	}));

	// The two that come with the platform wait as drafts until Flashub chooses dates and prizes.
	for (const [title, drive] of [['Copa Elétricos', 'ev'], ['Copa Híbridos', 'hybrid']]) {
		const cup = new Record(prizes);
		cup.set('version', 1);
		cup.set('rules', JSON.stringify({ optin: true, title, drive, start: '', end: '', metric: 'kwh', ties: ['charges', 'units'], cents: [], reward: 'cash', period: 'month', repeat: true, edition: 1, note: '' }));
		app.save(cup);
	}
}, (app) => {
	for (const name of ['contest_results', 'contest_entries']) app.delete(app.findCollectionByNameOrId(name));
	const prizes = app.findCollectionByNameOrId('ranking_prizes');
	// Without these columns the old rule would count everybody, so these contests leave too.
	for (const row of app.findRecordsByFilter('ranking_prizes', 'rules ~ \'"optin":true\'')) app.delete(row);
	for (const name of ['company', 'series', 'closed', 'paused']) prizes.fields.removeByName(name);
	app.save(prizes);
});
