/**
 * What a transaction already read. Inside it the database is a still picture, so the same question has the same answer
 * until the transaction itself writes. It also notices when a rule asks one by one for things that came together,
 * and brings the rest of them at once: each trip to Supabase costs time.
 */
const LARGEST = 200;

function createMemory(run) {
	const answers = new Map(); // question -> { tables, rows }
	const families = new Map(); // id -> the ids that were read beside it
	const asked = new Map(); // question without the id -> families already asked one by one

	const learn = (columns, rows) => {
		if (rows.length < 2) return rows;
		for (const [name, { type }] of Object.entries(columns)) {
			if (name !== 'id' && type !== 'relation') continue;
			const family = [...new Set(rows.map((r) => r[name]).filter(Boolean))];
			if (family.length > 1) for (const id of family) families.set(id, family);
		}
		return rows;
	};
	const keep = (key, tables, rows) => { answers.set(key, { tables, rows }); return rows; };

	return {
		/** `terms` are the parts of the filter joined by "and"; null when it has an "or". */
		read({ columns, tables, select, terms, where, values, tail, limited }) {
			const key = select + '|' + where + '|' + tail + '|' + JSON.stringify(values);
			const known = answers.get(key);
			if (known) return known.rows;
			const term = !limited && terms?.find((t) => t.equals && families.has(t.value));
			if (term) {
				const family = families.get(term.value);
				const others = terms.filter((t) => t !== term);
				const shape = select + '|' + terms.map((t) => t.sql).join('&') + '|' + tail + '|' + JSON.stringify(others.map((t) => t.value));
				if (asked.get(shape) === family) {
					const missing = family.filter((id) => !answers.has(keyFor(id))).slice(0, LARGEST);
					if (!missing.includes(term.value)) missing.push(term.value);
					const sql = select + ' where ' + where.replace(term.sql, term.column + ' = any($' + term.at + '::text[])') + tail;
					const rows = learn(columns, run(sql, values.map((v, i) => (i === term.at - 1 ? missing : v))));
					const sorted = new Map(missing.map((id) => [id, []]));
					for (const row of rows) sorted.get(row[term.name])?.push(row);
					for (const [id, own] of sorted) keep(keyFor(id), tables, own);
					return sorted.get(term.value);
				}
				asked.set(shape, family);
			}
			return keep(key, tables, learn(columns, run(select + (where ? ' where ' + where : '') + tail, values)));

			function keyFor(id) { return select + '|' + where + '|' + tail + '|' + JSON.stringify(values.map((v, i) => (i === term.at - 1 ? id : v))); }
		},
		forget(table) { for (const [key, { tables }] of answers) if (tables.includes(table)) answers.delete(key); },
		clear() { answers.clear(); },
	};
}

module.exports = { createMemory };
