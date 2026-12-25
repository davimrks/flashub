/** Search of the questions page. It runs in the browser and understands accents, plurals, verb endings and everyday words. */
import { questions } from '../data/faq.ts';

/** Words that mean the same thing for whoever is asking. */
const same = [
	'posto eletroposto estação carregador',
	'voucher código vale cupom',
	'cashback saldo pontos',
	'senha acesso login',
	'celular app aplicativo',
	'veículo carro automóvel',
	'loja comércio estabelecimento',
	'caixa balcão atendente',
	'vencer expirar validade prazo',
	'grátis gratuito graça custo custa preço',
	'amigo convidar convite indicar indicação',
	'suporte contato atendimento ajuda',
	'cadê sumiu apareceu',
	'privacidade dados lgpd',
	'fidelidade carimbo cartão',
	'baixar instalar',
];
const ignored = new Set(
	'o a os as um uma uns umas de do da dos das em no na nos nas para pra pro por com sem e ou que quem qual quais como quando onde eu me meu minha meus minhas seu sua seus suas se ao aos e eh ta to ja mais muito esse essa isso este esta aqui la estao estou ele ela voce voces vc de nao ser foi vou tem ter posso pode consigo quero preciso faco fazer flashub tudo algo tipo sobre porque pq'.split(' '),
);

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function stem(word: string) {
	let w = fold(word);
	if (w.length > 3) w = w.replace(/(oes|ao)$/, 'a').replace(/s$/, '');
	if (w.length > 3) w = w.replace(/(ando|endo|indo|ado|ada|ido|ida|ar|er|ir|ei|ou|eu|iu|am|em|a|e|o)$/, '');
	return w;
}
const stems = (text: string) =>
	fold(text)
		.replace(/e-mail/g, 'email')
		.split(/[^a-z0-9]+/)
		.filter((w) => w && !ignored.has(w))
		.map(stem);

const synonyms = new Map<string, Set<string>>();
for (const group of same.map(stems))
	for (const w of group) synonyms.set(w, new Set([...(synonyms.get(w) ?? []), ...group]));

const index = questions.map((question) => ({
	question,
	title: new Set(stems(question.q)),
	words: new Set(stems(question.words ?? '')),
	subject: new Set(stems(question.subject.name)),
	answer: new Set(stems(question.a.flat().join(' '))),
}));
export type Found = (typeof index)[number]['question'];

const has = (set: Set<string>, w: string) => set.has(w) || (w.length > 3 && [...set].some((x) => x.startsWith(w)));
/** The question weighs more than its extra words, the subject and the answer, in this order. */
const weigh = (entry: (typeof index)[number], w: string) =>
	has(entry.title, w) ? 5 : has(entry.words, w) ? 4.6 : has(entry.subject, w) ? 1.6 : has(entry.answer, w) ? 1.4 : 0;

export function searchQuestions(text: string): Found[] {
	const terms = [...new Set(stems(text))];
	if (!terms.length) return [];
	const typed = fold(text).trim();
	const ranked = index
		.map((entry, order) => {
			const points = terms.map((w) => Math.max(weigh(entry, w), ...[...(synonyms.get(w) ?? [])].map((x) => weigh(entry, x) * 0.8)));
			const covered = points.filter(Boolean).length / terms.length;
			const exact = fold(entry.question.q).includes(typed) ? 4 : 0;
			return { entry, order, covered, score: points.reduce((sum, p) => sum + p, 0) * covered + exact };
		})
		.filter((r) => r.covered >= 0.6 || r.score >= 4.6)
		.sort((a, b) => b.score - a.score || a.order - b.order);
	const top = ranked[0]?.score ?? 0;
	return top < 1.3 ? [] : ranked.filter((r) => r.score >= top * 0.42).slice(0, 12).map((r) => r.entry.question);
}

/** Splits a text into plain and matching pieces, so the page can highlight what was found. */
export function highlight(text: string, query: string): { text: string; hit: boolean }[] {
	const wanted = new Set(stems(query).flatMap((w) => [w, ...(synonyms.get(w) ?? [])]));
	return text
		.split(/([\p{L}\p{N}]+)/u)
		.filter(Boolean)
		.map((piece) => ({ text: piece, hit: !ignored.has(fold(piece)) && wanted.has(stem(piece)) }));
}

/** The sentence of the answer that explains why it was found. */
export function excerpt(question: Found, query: string) {
	const sentences = question.a.flat().flatMap((p) => p.split(/(?<=[.!?])\s/));
	return sentences.find((s) => highlight(s, query).some((p) => p.hit)) ?? sentences[0];
}
