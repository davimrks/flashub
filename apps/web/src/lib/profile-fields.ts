export const states = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' } as const;

type Person = { name?: string; phone?: string; city?: string; state?: string; avatar?: string };
export const phoneMask = (value: string) => {
	let digits = value.replace(/\D/g, '');
	// Phones filled in by the browser bring the code of the country.
	if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
	digits = digits.slice(0, 11);
	if (digits.length < 3) return digits;
	const middle = digits.length > 10 ? 7 : 6;
	return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, middle) + (digits.length > middle ? '-' + digits.slice(middle) : '');
};
/** An empty value is a choice: the phone and the city are optional. */
export function fieldProblem(field: string, value: string): string {
	const text = value.trim();
	if (field === 'name') return !text ? 'Escreva o seu nome.' : text.length > 100 ? 'Use até 100 letras.' : '';
	if (field === 'phone') return text && !/^\d{10,11}$/.test(text.replace(/\D/g, '')) ? 'Confira o telefone: são 10 ou 11 números, com o DDD.' : '';
	if (field === 'city') return text.length > 80 ? 'Use até 80 letras.' : '';
	return '';
}
const parts: [keyof Person, string][] = [['avatar', 'a foto'], ['name', 'o nome'], ['phone', 'o telefone'], ['city', 'a cidade'], ['state', 'o estado']];
export function completion(person: Person) {
	const missing = parts.filter(([key]) => !String(person[key] ?? '').trim()).map(([, label]) => label);
	const list = missing.length > 1 ? missing.slice(0, -1).join(', ') + ' e ' + missing.at(-1) : missing[0];
	return { done: parts.length - missing.length, total: parts.length, missing: missing.length, text: !missing.length ? 'Tudo preenchido' : missing.length === 1 ? 'Falta só ' + list : 'Faltam ' + list };
}
/** Some accounts wrote the whole name of the state before there was a list. */
export function stateCode(value = '') {
	const text = value.trim().toLowerCase();
	return Object.entries(states).find(([code, name]) => code.toLowerCase() === text || name.toLowerCase() === text)?.[0] ?? '';
}
