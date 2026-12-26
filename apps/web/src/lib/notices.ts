import { parseDate } from './network-format.ts';

export type NoticeKind = 'recharge' | 'medal' | 'benefit' | 'loyalty' | 'contest' | 'referral' | 'connection' | 'account' | 'general';
export type Notice = { id: string; title: string; body: string; read: boolean; created: string; kind?: string; target?: string };
/** One line of the screen. Recharges of the same day become a single one. */
export type NoticeEntry = { key: string; ids: string[]; kind: NoticeKind; target: string; title: string; body: string; created: string; read: boolean };

export const noticeKinds: Record<NoticeKind, { name: string; plural: string; action: string }> = {
	recharge: { name: 'Recarga', plural: 'Recargas', action: 'Ver a recarga' },
	medal: { name: 'Conquista', plural: 'Conquistas', action: 'Ver a conquista' },
	benefit: { name: 'Benefício', plural: 'Benefícios', action: 'Abrir o vale' },
	loyalty: { name: 'Cartão fidelidade', plural: 'Cartões fidelidade', action: 'Ver meu prêmio' },
	contest: { name: 'Disputa', plural: 'Disputas', action: 'Ver a tabela' },
	referral: { name: 'Indicação', plural: 'Indicações', action: 'Ver o convite' },
	connection: { name: 'Conexão', plural: 'Conexões', action: 'Ver a rede' },
	account: { name: 'Conta', plural: 'Conta', action: 'Ver meus dados' },
	general: { name: 'Geral', plural: 'Geral', action: '' },
};

/** Notices from before the type existed. Only the titles that leave no doubt get one. */
const titles: [RegExp, NoticeKind][] = [
	[/^Recarga confirmada$/, 'recharge'], [/^Nova conquista desbloqueada!$/, 'medal'], [/^(Benefício resgatado|Vale utilizado)$/, 'benefit'],
	[/^(Cartão completo|Prêmio utilizado)$/, 'loyalty'], [/^(Conta conectada|Vinculado ao operador)$/, 'connection'], [/^(Uma disputa mudou$|Você ganhou na )/, 'contest'],
];
const reasons: [RegExp, NoticeKind][] = [[/· Recarga confirmada$/, 'recharge'], [/indicação|Indicação/, 'referral'], [/· Prêmio: /, 'contest'], [/· Cartão fidelidade/, 'loyalty']];
export function kindOf(notice: Notice): NoticeKind {
	if (notice.kind && notice.kind in noticeKinds) return notice.kind as NoticeKind;
	const table = notice.title === 'Você recebeu pontos' ? reasons : titles;
	const text = notice.title === 'Você recebeu pontos' ? notice.body : notice.title;
	return table.find(([test]) => test.test(text))?.[1] ?? 'general';
}

/** The address is built here, from the type and the item. A notice never carries one. */
export function destination({ kind, target }: Pick<NoticeEntry, 'kind' | 'target'>): string {
	const id = /^[a-z0-9]{1,40}$/i.test(target) ? target : '';
	const at = (query: string, key = 'foco') => '/motorista?' + query + (id ? '&' + key + '=' + id : '');
	switch (kind) {
		case 'recharge': case 'connection': return at('aba=perfil&area=conexoes');
		case 'medal': return at('aba=perfil&area=conquistas');
		case 'referral': return at('aba=perfil&area=indicacoes');
		case 'account': return at('aba=perfil&area=dados');
		case 'benefit': return id ? at('aba=beneficios', 'codigo') : '/motorista?aba=beneficios&codigo=list';
		case 'loyalty': return at('aba=programas', 'cartao');
		case 'contest': return at('aba=rankings&ver=disputas', 'premio') + (id ? '&foco=eu' : '');
		default: return '';
	}
}

const dayKey = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' });
const amount = (n: number) => n.toLocaleString('pt-BR');
/** Adds the points of each wallet, never of two wallets together. */
function sumPoints(bodies: string[]) {
	const got = new Map<string, number>();
	for (const body of bodies) for (const [, value, place] of body.matchAll(/\+(\d+(?:\.\d+)?) pontos (n[ao] .+?)(?= e \+|\.$)/g)) got.set(place, (got.get(place) ?? 0) + Number(value));
	return [...got].map(([place, value]) => '+' + amount(value) + ' pontos ' + place).join(' e ');
}
/** Newest first. A read recharge and a new one do not share a line. */
export function groupNotices(notices: Notice[]): NoticeEntry[] {
	const entries: (NoticeEntry & { bodies: string[]; exact: boolean })[] = [];
	const days = new Map<string, (typeof entries)[number]>();
	for (const n of [...notices].sort((a, b) => b.created.localeCompare(a.created))) {
		const kind = kindOf(n);
		const day = kind === 'recharge' ? dayKey.format(parseDate(n.created)) + n.read : '';
		const same = day && days.get(day);
		if (same) {
			same.ids.push(n.id);
			same.bodies.push(n.body);
			same.exact &&= !!n.target;
			continue;
		}
		const entry = { key: n.id, ids: [n.id], kind, target: n.target ?? '', title: n.title, body: n.body, created: n.created, read: n.read, bodies: [n.body], exact: !!n.target };
		if (day) days.set(day, entry);
		entries.push(entry);
	}
	return entries.map(({ bodies, exact, ...e }) => {
		if (e.ids.length < 2) return e;
		const points = sumPoints(bodies);
		// Old notices came one per wallet, so they do not say how many recharges there were.
		return { ...e, target: '', title: exact ? e.ids.length + ' recargas confirmadas' : 'Recargas confirmadas', body: points ? points + '.' : 'Elas já estão na sua lista.' };
	});
}
export const entryAction = (e: NoticeEntry) => (e.kind === 'recharge' && e.ids.length > 1 ? 'Ver as recargas' : noticeKinds[e.kind].action);

const screens: Record<string, string> = { mapa: 'ao Mapa', programas: 'aos Programas', carteiras: 'aos Programas', beneficios: 'aos Benefícios', rankings: 'aos Rankings', premiacoes: 'às Disputas', perfil: 'ao Perfil' };
/** Where the way out of the notices leads, from the address the person came from. */
export function backTo(search = ''): string {
	const from = new URLSearchParams(search);
	const contests = from.get('aba') === 'rankings' && (from.get('ver') === 'disputas' || from.has('premio'));
	return 'Voltar ' + (contests ? 'às Disputas' : screens[from.get('aba') ?? ''] ?? 'ao Início');
}
