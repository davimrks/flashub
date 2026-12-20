/**
 * CSV parsing + validation for mass station import.
 *
 * Pure and client-safe so the admin can preview rows before committing. The
 * server action re-validates and is the source of truth — this only produces a
 * human-readable preview with per-row error flags and duplicate detection.
 *
 * Searching an address is NOT registering a station: this module only shapes
 * uploaded cadastre rows into station records.
 */

export type StationRow = {
	name: string;
	operator_name: string;
	address: string;
	city: string;
	state: string;
	country: string;
	cep: string;
	latitude: number;
	longitude: number;
	power_kw: number | null;
	connector: string;
	technology: string;
	num_chargers: number | null;
	num_connectors: number | null;
	price_per_kwh: number | null;
	parking_fee: string;
	activation_fee: string;
	other_fees: string;
	hours: string;
	website: string;
	phone: string;
	status: string;
	is_free: boolean;
	errors: string[];
	duplicate: boolean;
};

const NUMERIC = ['power_kw', 'num_chargers', 'num_connectors', 'price_per_kwh'] as const;
const BOOL_FIELDS = ['is_free'] as const;

/** Parse CSV text into a 2D array (handles quoted fields, ; or , delimiters). */
export function parseCsv(text: string): string[][] {
	const delimiter = text.split('\n')[0].includes(';') ? ';' : ',';
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === '"') {
			if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
			else quoted = !quoted;
		} else if (c === delimiter && !quoted) {
			row.push(cell.trim()); cell = '';
		} else if ((c === '\n' || c === '\r') && !quoted) {
			if (c === '\r' && text[i + 1] === '\n') i++;
			row.push(cell.trim());
			if (row.some(Boolean)) rows.push(row);
			row = []; cell = '';
		} else {
			cell += c;
		}
	}
	if (quoted) throw new Error('CSV inválido: campo entre aspas não foi fechado.');
	row.push(cell.trim());
	if (row.some(Boolean)) rows.push(row);
	return rows;
}

const num = (v: string): number | null => {
	if (!v) return null;
	const n = Number(String(v).replace(',', '.'));
	return Number.isFinite(n) ? n : null;
};

/** Build a preview of station rows from CSV text, flagging errors and duplicates. */
export function previewStations(text: string, existingKeys: Set<string>): StationRow[] {
	const data = parseCsv(text.replace(/^\ufeff/, ''));
	const headers = (data.shift() || []).map((h) => h.toLowerCase().trim());
	if (!headers.includes('name')) throw new Error('O CSV precisa da coluna "name". Baixe o modelo para conferir os campos.');
	if (!headers.includes('latitude') || !headers.includes('longitude')) throw new Error('O CSV precisa das colunas "latitude" e "longitude".');

	const seen = new Set(existingKeys);
	const validStatus = ['available', 'occupied', 'offline', 'maintenance', 'unknown'];
	const validTech = ['', 'AC', 'DC', 'AC/DC'];

	return data.map((cells, index) => {
		const source = Object.fromEntries(headers.map((h, i) => [h, cells[i] || '']));
		const errors: string[] = [];
		const name = String(source.name || '').trim();
		if (!name) errors.push('Nome ausente');
		const lat = num(source.latitude);
		const lon = num(source.longitude);
		if (lat === null || lat < -90 || lat > 90) errors.push('Latitude inválida');
		if (lon === null || lon < -180 || lon > 180) errors.push('Longitude inválida');

		const technology = String(source.technology || '').trim().toUpperCase();
		if (technology && !validTech.includes(technology)) errors.push('Tecnologia inválida (use AC, DC ou AC/DC)');
		const status = String(source.status || 'available').trim().toLowerCase();
		if (!validStatus.includes(status)) errors.push('Status inválido');

		NUMERIC.forEach((k) => {
			const v = source[k];
			if (v && num(v) === null) errors.push(`${k} inválido`);
		});

		if (cells.length !== headers.length) errors.push(`Linha ${index + 2}: número de colunas inválido`);

		// Duplicate detection: by source_id if provided, else by name+rounded coords.
		const sourceId = String(source.source_id || '').trim();
		const dedupKey = sourceId || `${name.toLowerCase()}|${lat?.toFixed(5)}|${lon?.toFixed(5)}`;
		const duplicate = seen.has(dedupKey);
		seen.add(dedupKey);

		return {
			name,
			operator_name: String(source.operator_name || '').trim(),
			address: String(source.address || '').trim(),
			city: String(source.city || '').trim(),
			state: String(source.state || '').trim(),
			country: String(source.country || 'Brasil').trim(),
			cep: String(source.cep || '').trim(),
			latitude: lat ?? 0,
			longitude: lon ?? 0,
			power_kw: num(source.power_kw),
			connector: String(source.connector || '').trim(),
			technology,
			num_chargers: num(source.num_chargers),
			num_connectors: num(source.num_connectors),
			price_per_kwh: num(source.price_per_kwh),
			parking_fee: String(source.parking_fee || '').trim(),
			activation_fee: String(source.activation_fee || '').trim(),
			other_fees: String(source.other_fees || '').trim(),
			hours: String(source.hours || '').trim(),
			website: String(source.website || '').trim(),
			phone: String(source.phone || '').trim(),
			status,
			is_free: BOOL_FIELDS.some(() => ['true', '1', 'sim', 'yes'].includes(String(source.is_free || '').toLowerCase())),
			errors,
			duplicate,
		};
	});
}

/** Download the CSV template with the expected columns. */
export function downloadStationTemplate() {
	const header = 'name;operator_name;address;city;state;cep;latitude;longitude;power_kw;connector;technology;num_chargers;num_connectors;price_per_kwh;parking_fee;activation_fee;other_fees;hours;website;phone;status;is_free;source_id\n';
	const sample = 'Eletroposto Exemplo;Tupi;Av. Paulista 1000;São Paulo;SP;01310-100;-23.5614;-46.6559;120;CCS2, Type 2;DC;4;4;1.99;Gratuito;;;24 horas;https://exemplo.com;11999999999;available;false;exemplo_001\n';
	const blob = new Blob(['\ufeff' + header + sample], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = 'modelo-eletropostos.csv';
	link.click();
	URL.revokeObjectURL(url);
}
