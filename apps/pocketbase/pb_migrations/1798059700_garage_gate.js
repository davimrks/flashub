migrate(
	(app) => {
		const catalog = app.findCollectionByNameOrId('garage_items');
		for (const [id, kind, design, name, color, cost] of [
			['finishpanels001', 'texture', 'panels', 'Estúdio de concreto', '#b4bdc3', 60],
			['finishgate00001', 'gate', 'wood', 'Madeira mel', '#f1d2ac', 70],
			['finishgate00002', 'gate', 'stone', 'Ardósia azul', '#a5c9dd', 90],
			['finishgate00003', 'gate', 'cement', 'Concreto pérola', '#e8e6e1', 60],
		]) {
			const existing = app.findRecordsByFilter('garage_items', 'id={:id}', '', 1, 0, { id })[0];
			if (existing) {
				existing.set('active', true);
				app.save(existing);
				continue;
			}
			const row = new Record(catalog);
			for (const [key, value] of Object.entries({ id, kind, design, name, color, cost, active: true, version: 1 }))
				row.set(key, value);
			app.save(row);
		}
	},
	(app) => {
		for (const id of ['finishpanels001', 'finishgate00001', 'finishgate00002', 'finishgate00003']) {
			const row = app.findRecordById('garage_items', id);
			row.set('active', false);
			row.set('version', row.getInt('version') + 1);
			app.save(row);
		}
	},
);
