/** The doors of the server plus four that only exist in the tests, to prepare and look at any table. */
/** Every column, also the ones that never leave the server. */
const whole = (row) => Object.fromEntries(Object.keys(row.collection().columns).map((name) => [name, row.get(name)]));
module.exports = {
	...require('../doors.js'),
	test_save: ($app, { table, data }) => $app.runInTransaction((app) => { const row = new Record(app.findCollectionByNameOrId(table), data); app.save(row); return whole(row); }),
	test_patch: ($app, { table, id, data }) => $app.runInTransaction((app) => { const row = app.findRecordById(table, id); for (const key of Object.keys(data)) row.set(key, data[key]); app.save(row); return whole(row); }),
	test_remove: ($app, { table, id }) => $app.runInTransaction((app) => { app.delete(app.findRecordById(table, id)); }),
	test_list: ($app, { table, filter }) => $app.findRecordsByFilter(table, filter, '', 0, 0).map(whole),
};
