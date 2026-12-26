/** Turns the short filters of the rules, such as `user = {:u} && driver.user != ""`, into SQL with parameters. */
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
const TOKEN = /\s*(?:(&&|\|\||\bAND\b|\bOR\b|\(|\)|!=|>=|<=|!~|=|>|<|~)|\{:(\w+)\}|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(-?\d+(?:\.\d+)?)(?![\w.])|([a-zA-Z_][\w.]*))/y;

function tokens(text) {
	const found = [];
	TOKEN.lastIndex = 0;
	while (TOKEN.lastIndex < text.trimEnd().length) {
		const at = TOKEN.lastIndex;
		const m = TOKEN.exec(text);
		if (!m) throw new Error('Filtro inválido em "' + text.slice(at, at + 30) + '": ' + text);
		if (m[1]) found.push({ op: { AND: '&&', OR: '||' }[m[1]] || m[1] });
		else if (m[2]) found.push({ param: m[2] });
		else if (m[3] !== undefined || m[4] !== undefined) found.push({ value: (m[3] ?? m[4]).replace(/\\(.)/g, '$1') });
		else if (m[5]) found.push({ value: Number(m[5]) });
		else if (['true', 'false'].includes(m[6])) found.push({ value: m[6] === 'true' });
		else if (m[6] === 'null') found.push({ value: '' });
		else found.push({ field: m[6] });
	}
	return found;
}

const EMPTY_IS_NULL = new Set(['relation', 'date', 'json']);

function compileFilter(catalogue, table, text, params = {}, values = []) {
	if (!text) return { where: '', joins: '', values, tables: [], terms: null };
	const list = tokens(text);
	const joins = new Map();
	const equal = new Map();
	let at = 0;

	const column = (path) => {
		const parts = path.split('.');
		let from = catalogue[table], alias = 't', name = '';
		for (const part of parts.slice(0, -1)) {
			const target = from.columns[part]?.target;
			if (!target) throw new Error('Relação desconhecida em ' + table + ': ' + path);
			name += (name ? '.' : '') + part;
			if (!joins.has(name)) joins.set(name, { target, alias: 'j' + (joins.size + 1), sql: ' left join public.' + quote(target) + ' j' + (joins.size + 1) + ' on j' + (joins.size + 1) + '.id = ' + alias + '.' + quote(part) });
			alias = joins.get(name).alias;
			from = catalogue[target];
		}
		const type = from.columns[parts.at(-1)]?.type;
		if (!type) throw new Error('Campo desconhecido em ' + table + ': ' + path);
		return { sql: alias + '.' + quote(parts.at(-1)), type };
	};
	const read = (token) => {
		if (!token) throw new Error('Filtro incompleto: ' + text);
		if (token.field) return column(token.field);
		if (token.param !== undefined) {
			if (!(token.param in params)) throw new Error('Falta o valor de {:' + token.param + '} em: ' + text);
			return { value: params[token.param] };
		}
		if ('value' in token) return { value: token.value };
		throw new Error('Filtro inválido: ' + text);
	};
	const bind = (value, type) => {
		const push = (v, cast = '') => { values.push(v); return '$' + values.length + cast; };
		if (type === 'bool') return push(value === true || value === 'true' || value === 1, '::boolean');
		if (type === 'number') return push(Number(value) || 0, '::double precision');
		if (type === 'date') return push(value instanceof Date ? value.toISOString() : String(value), '::timestamptz');
		return push(value === null || value === undefined ? '' : String(value), '::text');
	};
	const compare = () => {
		let left = read(list[at++]);
		const { op } = list[at++] || {};
		let right = read(list[at++]);
		if (!left.sql) [left, right] = [right, left];
		if (!left.sql) {
			if (!['=', '!='].includes(op)) throw new Error('Comparação sem campo: ' + text);
			return (String(left.value) === String(right.value)) === (op === '=') ? 'true' : 'false';
		}
		if (right.sql) return left.sql + (op === '!=' ? ' is distinct from ' : ' ' + op + ' ') + right.sql;
		const nullable = EMPTY_IS_NULL.has(left.type);
		// A joined row may not exist: its fields are empty, as the rules expect.
		const outer = left.sql.startsWith('j');
		if (nullable && (right.value === '' || right.value === null || right.value === undefined)) {
			if (op === '=') return left.sql + ' is null';
			if (op === '!=') return left.sql + ' is not null';
			return op.startsWith('>') ? 'true' : 'false';
		}
		if (op === '~' || op === '!~') {
			const like = '%' + String(right.value).replace(/[\\%_]/g, '\\$&') + '%';
			return left.sql + '::text ' + (op === '~' ? '' : 'not ') + 'ilike ' + bind(like, 'text');
		}
		if (op === '=') {
			const sql = left.sql + ' = ' + bind(right.value, left.type);
			if (left.sql.startsWith('t.') && (left.type === 'relation' || left.sql === 't."id"')) equal.set(sql, { equals: true, column: left.sql, name: left.sql.slice(3, -1), at: values.length, value: values.at(-1) });
			return sql;
		}
		if (op === '!=') return left.sql + (nullable || outer ? ' is distinct from ' : ' <> ') + bind(right.value, left.type);
		// Text is compared byte by byte, so that dates written as text keep their order.
		const collate = ['number', 'date', 'bool'].includes(left.type) ? '' : ' collate "C"';
		return left.sql + collate + ' ' + op + ' ' + bind(right.value, left.type);
	};
	const primary = () => {
		if (list[at]?.op !== '(') return compare();
		at++;
		const inner = either();
		if (list[at++]?.op !== ')') throw new Error('Falta fechar o parêntese: ' + text);
		return '(' + inner + ')';
	};
	let terms = null;
	const both = () => {
		const all = [];
		do {
			const from = values.length;
			const sql = primary();
			all.push({ sql, value: JSON.stringify(values.slice(from)), ...equal.get(sql) });
		} while (list[at]?.op === '&&' && ++at);
		terms = all;
		return all.map((t) => t.sql).join(' and ');
	};
	const either = () => { const any = [both()]; while (list[at]?.op === '||') { at++; any.push(both()); } if (any.length > 1) terms = null; return any.length > 1 ? '(' + any.join(' or ') + ')' : any[0]; };

	const where = either();
	if (at !== list.length) throw new Error('Sobrou texto no filtro: ' + text);
	return { where, joins: [...joins.values()].map((j) => j.sql).join(''), values, tables: [...joins.values()].map((j) => j.target), terms };
}

/** `-created,id` becomes an order; the order of arrival always decides a tie. */
function compileSort(catalogue, table, sort) {
	const parts = String(sort || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
		const name = s.replace(/^[+-]/, '');
		const type = catalogue[table].columns[name]?.type;
		if (!type) throw new Error('Ordem desconhecida em ' + table + ': ' + s);
		const text = !['number', 'date', 'bool'].includes(type);
		return 't.' + quote(name) + (text ? ' collate "C"' : '') + (s.startsWith('-') ? ' desc nulls last' : ' asc nulls first');
	});
	return parts.concat('t.seq').join(', ');
}

module.exports = { compileFilter, compileSort, quote };
