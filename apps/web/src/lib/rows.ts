import tables from './tables.json';

/** One row of a table, with the values as the screens expect them. */
export type Row = {
	id: string;
	// Each table has its own columns; the screens say which ones they read.
	// oxlint-disable-next-line typescript/no-explicit-any
	[column: string]: any;
};

const kinds = tables as Record<string, Record<string, string>>;

/** The columns are asked by name: some of them never leave the server, and asking for everything would be refused. */
export const columnsOf = (table: string) => Object.keys(kinds[table]).map((name) => '"' + name + '"').join(',');

/** Empty values arrive as '' and moments as `2026-12-26 17:22:44.365Z`, always in UTC. */
export function cleanRow<T extends Row = Row>(table: string, row: Record<string, unknown>): T {
	const clean: Record<string, unknown> = {};
	for (const [name, value] of Object.entries(row)) {
		const kind = kinds[table]?.[name];
		if (!kind) continue;
		if (value === null) clean[name] = kind === 'json' ? null : '';
		else clean[name] = kind === 'date' ? new Date(String(value)).toISOString().replace('T', ' ') : value;
	}
	return clean as T;
}
