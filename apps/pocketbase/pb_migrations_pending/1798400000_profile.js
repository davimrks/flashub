/** Notices that know where they lead, one invitation link per person and unlocks shown only once. The rules are in pb_hooks/invites.js and ev-lib.js. */
migrate((app) => {
	const relation = (name, collection, required, cascadeDelete) => ({
		type: 'relation', name, required, maxSelect: 1, cascadeDelete,
		collectionId: app.findCollectionByNameOrId(collection).id,
	});
	const text = (name, max) => new TextField({ name, max });

	const notices = app.findCollectionByNameOrId('notifications');
	// kind and target say which screen and which item. An address is never stored.
	for (const field of [text('kind', 20), text('target', 60), text('seen', 30)]) notices.fields.add(field);
	notices.addIndex('notification_user', false, 'user, read', '');
	app.save(notices);

	const medals = app.findCollectionByNameOrId('user_achievements');
	medals.fields.add(text('seen', 30));
	app.save(medals);
	// Whatever was unlocked before today is not news.
	app.db().newQuery("UPDATE user_achievements SET seen = CASE WHEN unlocked_at != '' THEN unlocked_at ELSE created END").execute();

	// open: the person's own link, without a guest · waiting: the guest signed up · done: points given · void: the guest had already recharged
	app.save(new Collection({
		type: 'base', name: 'invites',
		fields: [
			relation('owner', 'users', true, true), relation('guest', 'users', false, true), { type: 'text', name: 'code', max: 30 },
			{ type: 'select', name: 'status', maxSelect: 1, required: true, values: ['open', 'waiting', 'done', 'void'] },
			{ type: 'text', name: 'until', max: 30 }, { type: 'text', name: 'finished', max: 30 },
			relation('session', 'sessions', false, false), relation('company', 'companies', false, false), { type: 'number', name: 'points' },
			{ type: 'autodate', name: 'created', onCreate: true }, { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
		],
		indexes: [
			"CREATE UNIQUE INDEX invite_code ON invites(code) WHERE code != ''",
			"CREATE UNIQUE INDEX invite_open ON invites(owner) WHERE status = 'open'",
			"CREATE UNIQUE INDEX invite_guest ON invites(guest) WHERE guest != ''",
			'CREATE INDEX invite_owner ON invites(owner,created)',
			'CREATE INDEX invite_session ON invites(session)',
		],
	}));
}, (app) => {
	app.delete(app.findCollectionByNameOrId('invites'));
	const medals = app.findCollectionByNameOrId('user_achievements');
	medals.fields.removeByName('seen');
	app.save(medals);
	const notices = app.findCollectionByNameOrId('notifications');
	notices.removeIndex('notification_user');
	['kind', 'target', 'seen'].forEach((name) => notices.fields.removeByName(name));
	app.save(notices);
});
