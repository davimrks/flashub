// Active catalog entries. Ownership and debits stay in the existing inventory transaction.
migrate(
	(app) => {
		const catalog = app.findCollectionByNameOrId('garage_items');
		for (const [design, name, color, cost] of [
			['factory', 'Oficina industrial', '#ddd4c9', 80],
			['loft', 'Loft em ardósia', '#e2d4bf', 120],
			['gallery', 'Galeria de mármore', '#c6d3df', 160],
		]) {
			const existing = app.findRecordsByFilter(
				'garage_items',
				'kind="texture" && design={:design} && color={:color}',
				'',
				1,
				0,
				{ design, color },
			)[0];
			if (existing) {
				existing.set('active', true);
				app.save(existing);
				continue;
			}
			const row = new Record(catalog);
			for (const [key, value] of Object.entries({
				kind: 'texture',
				design,
				name,
				color,
				cost,
				active: true,
				version: 1,
			}))
				row.set(key, value);
			app.save(row);
		}
	},
	(app) => {
		// Keep purchased finishes available to their owners on rollback.
		for (const row of app.findRecordsByFilter('garage_items', 'kind="texture"', '', 0, 0)) {
			row.set('active', false);
			row.set('version', row.getInt('version') + 1);
			app.save(row);
		}
	},
);
