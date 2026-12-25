import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firstAsked, homeQuestions, questions, subjects } from '../src/data/faq.ts';
import { contact } from '../src/data/contact.ts';
import { excerpt, highlight, searchQuestions } from '../src/lib/faq-search.ts';
import { legalPieces, readLegal } from '../src/lib/legal-document.ts';

const ids = new Set(questions.map((q) => q.id));
test('every address is unique and every shortcut points to a real question', () => {
	const all = [...questions.map((q) => q.id), ...subjects.map((s) => s.id), 'contato'];
	assert.equal(new Set(all).size, all.length);
	for (const id of [...firstAsked.map(([id]) => id), ...homeQuestions]) assert(ids.has(id), id);
	for (const q of questions) assert(q.a.length && q.a.flat().every((p) => p.trim()), q.id);
});
test('people find the answer with their own words', () => {
	const asked: Record<string, string> = {
		'cadê meus pontos': 'recarga-nao-apareceu',
		'perdi o voucher': 'perdi-codigo',
		'meus pontos vencem?': 'pontos-vencem',
		'quanto custa': 'quanto-custa',
		'é de graça': 'quanto-custa',
		'como falo com vocês': 'contato-flashub',
		'tem whatsapp': 'contato-flashub',
		'esqueci minha senha': 'esqueci-senha',
		'carreguei e não caiu ponto': 'recarga-nao-apareceu',
		'qual tomada serve': 'conector',
		'juntar pontos de duas redes': 'juntar-saldos',
		'carregando devagar': 'potencia',
		'trocar de carro': 'troquei-de-carro',
		'indicar um amigo': 'convidar',
		'minha loja quer participar': 'loja-participar',
		'subir de nível': 'subir-nivel',
		'aparecer anônimo': 'perfil-publico',
		'quero cadastrar minha empresa': 'cadastrar-rede',
		'tem app pra baixar': 'instalar',
		'não chegou o email': 'email-confirmacao',
		'resgatei errado': 'resgate-errado',
		'integração ocpi': 'integracao',
		'meu carro não tá na lista': 'carro-fora-da-lista',
		'carimbo da loja': 'cartao-da-loja',
		'quem vê meus dados': 'quem-ve-dados',
		'cupom vencido': 'codigo-vencido',
		'ganhar recarga grátis': 'recarga-gratis',
		'funcionário saiu tirar acesso': 'acesso-atendente',
		'posto mais perto': 'localizacao',
		'quanto vale cada kwh': 'quantos-pontos',
		'cancelar um resgate': 'resgate-errado',
		'meu carro é híbrido': 'hibrido',
		'saldo negativo': 'recarga-cancelada',
		'posso passar pontos para outra rede': 'juntar-saldos',
		'prêmio do ranking': 'premio-ranking',
		'mudar meu email': 'trocar-email',
		'usar cupom em outra loja': 'qualquer-loja',
		'garagem vazia': 'carro-3d',
	};
	for (const [text, id] of Object.entries(asked)) assert.equal(searchQuestions(text)[0]?.id, id, text);
});
test('nothing is invented for what the page does not answer', () => {
	for (const text of ['pizza', 'xyzabc', '', '   ', 'de', '???']) assert.deepEqual(searchQuestions(text), [], text);
});
test('the highlight keeps the text intact, even with symbols', () => {
	const [first] = searchQuestions('perdi o voucher');
	assert(highlight(first.q, 'perdi o voucher').some((p) => p.hit));
	for (const query of ['voucher', '<b>(.*', '\\']) assert.equal(highlight(first.q, query).map((p) => p.text).join(''), first.q);
	assert(excerpt(first, 'voucher'));
});
test('a model contact never opens a conversation', () => {
	for (const way of contact) if (/seudominio|0{4}-0{4}/.test(way.value)) assert.equal(way.href, '');
});
test('the legal texts are read whole', () => {
	for (const name of ['politica-de-privacidade', 'termos-de-uso']) {
		const source = readFileSync(new URL('../src/content/' + name + '.md', import.meta.url), 'utf8');
		const doc = readLegal(source);
		assert.equal(doc.sections.length, source.match(/^## /gm)!.length);
		assert.equal(new Set(doc.sections.map((s) => s.id)).size, doc.sections.length);
		assert(doc.sections.every((s) => s.id && s.blocks.length));
		assert.equal(doc.draft, source.includes('['));
	}
	assert.deepEqual(legalPieces('a **b** [c]').map((p) => p.kind), ['plain', 'bold', 'plain', 'blank']);
});
