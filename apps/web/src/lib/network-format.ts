import { parseCsv } from './csv.ts';

const time = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...options });
const day = time({ day: 'numeric', month: 'long' }), hour = time({ hour: '2-digit', minute: '2-digit' }), key = time({ dateStyle: 'short' });
export const parseDate = (value: string) => new Date(value.replace(' ', 'T'));
export function whenText(value: string, now = Date.now()) {
	const at = parseDate(value);
	if (!value || Number.isNaN(at.getTime())) return 'sem data';
	const label = key.format(at) === key.format(now) ? 'hoje' : key.format(at) === key.format(now - 864e5) ? 'ontem' : day.format(at);
	return label + ', ' + hour.format(at).replace(':', 'h');
}
/** Time of a receipt, typed in the clock of Brasília. */
export const receiptTime = (local: string) => (local ? new Date(local + ':00-03:00').toISOString() : '');
export const localTime = (at: number) => new Date(at - 3 * 36e5).toISOString().slice(0, 16);
export const energy = (kwh: number, digits = 2) => kwh.toLocaleString('pt-BR', { maximumFractionDigits: digits });
export const cpfMask = (value: string) => value.replace(/\D/g, '').slice(0, 11).replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');

export type ClientRow = { line: number; name: string; email: string; doc: string; phone: string; code: string };
const columns: Record<keyof Omit<ClientRow, 'line'>, string[]> = {
	name: ['nome', 'name'], email: ['email', 'e-mail'], doc: ['cpf', 'documento'], phone: ['telefone', 'celular', 'phone'],
	code: ['codigo', 'codigo do cliente', 'external_id', 'contract_id', 'uid'],
};
const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Client list of a network. The titles of the columns can come in any order. */
export function readClients(text: string): ClientRow[] {
	const [head = [], ...rows] = parseCsv(text.replace(/^\ufeff/, ''));
	const titles = head.map(plain);
	const at = Object.fromEntries(Object.entries(columns).map(([field, names]) => [field, titles.findIndex(t => names.includes(t))]));
	const missing = [['name', 'nome'], ['code', 'código']].filter(([field]) => at[field] < 0).map(([, label]) => label);
	if (missing.length) throw new Error('Falta a coluna ' + missing.join(' e a coluna ') + '. Baixe o modelo para conferir.');
	if (at.email < 0 && at.doc < 0) throw new Error('Falta a coluna e-mail ou a coluna CPF. Uma delas é preciso para achar a pessoa.');
	if (!rows.length) throw new Error('O arquivo não tem clientes.');
	const get = (cells: string[], field: string) => (at[field] < 0 ? '' : (cells[at[field]] || '').trim());
	// Spreadsheets drop the zeros at the start of a CPF.
	const doc = (v: string) => (/^\d{9,10}$/.test(v) ? v.padStart(11, '0') : v);
	return rows.map((cells, i) => ({ line: i + 2, name: get(cells, 'name'), email: get(cells, 'email'), doc: doc(get(cells, 'doc')), phone: get(cells, 'phone'), code: get(cells, 'code') }));
}
