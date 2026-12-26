import assert from 'node:assert/strict';
import test from 'node:test';
import { backTo, destination, entryAction, groupNotices, kindOf, type Notice } from '../src/lib/notices.ts';
import { daysLeft, guestText, reminder, type Guest } from '../src/lib/invite-text.ts';
import { amountOf, closest, mainUnlock, missingText, reach } from '../src/lib/medal-step.ts';
import { completion, fieldProblem, phoneMask, stateCode } from '../src/lib/profile-fields.ts';

const notice = (id: string, more: Partial<Notice> = {}): Notice => ({ id, title: 'Recarga confirmada', body: '10 kWh em Alameda. +20 pontos na Rede Violeta e +10 pontos no Flashub Rewards.', read: false, created: '2026-12-23 15:0' + (id.length % 10) + ':00.000Z', kind: 'recharge', target: 'sessao' + id, ...more });

test('avisos antigos só ganham tipo quando o título não deixa dúvida', () => {
	const old = (title: string, body = '') => kindOf(notice('a', { title, body, kind: '' }));
	assert.equal(old('Você recebeu pontos', '56 pontos · Recarga confirmada'), 'recharge');
	assert.equal(old('Você recebeu pontos', '50 pontos · Indicação convertida'), 'referral');
	assert.equal(old('Você recebeu pontos', '10 pontos · Missão: Três recargas'), 'general');
	assert.equal(old('Vale utilizado'), 'benefit');
	assert.equal(old('Você ganhou na Copa Elétricos'), 'contest');
	assert.equal(old('Bem-vindo ao Flashub Rewards!'), 'general');
	assert.equal(kindOf(notice('a', { kind: 'inventado' })), 'recharge');
});
test('recargas do mesmo dia viram um aviso, sem somar carteiras diferentes', () => {
	const [day, other] = groupNotices([notice('a'), notice('bb'), notice('ccc', { created: '2026-12-22 15:00:00.000Z' })]);
	assert.deepEqual(day.ids, ['bb', 'a']);
	assert.equal(day.title, '2 recargas confirmadas');
	assert.equal(day.body, '+40 pontos na Rede Violeta e +20 pontos no Flashub Rewards.');
	assert.equal(entryAction(day), 'Ver as recargas');
	assert.equal(destination(day), '/motorista?aba=perfil&area=conexoes');
	assert.equal(destination(other), '/motorista?aba=perfil&area=conexoes&foco=sessaoccc');
	assert.equal(groupNotices([notice('a'), notice('bb', { read: true })]).length, 2, 'nova e vista não se misturam');
	assert.equal(groupNotices([notice('a', { target: '' }), notice('bb', { target: '' })])[0].title, 'Recargas confirmadas');
});
test('o dia do aviso é o de Brasília', () => {
	assert.equal(groupNotices([notice('a', { created: '2026-12-23 02:30:00.000Z' }), notice('bb', { created: '2026-12-23 12:00:00.000Z' })]).length, 2);
});
test('cada tipo leva ao seu lugar e um destino estranho é ignorado', () => {
	assert.equal(destination({ kind: 'benefit', target: 'vale1' }), '/motorista?aba=beneficios&codigo=vale1');
	assert.equal(destination({ kind: 'contest', target: 'copa1' }), '/motorista?aba=rankings&ver=disputas&premio=copa1&foco=eu');
	assert.equal(destination({ kind: 'medal', target: 'https://outro.site' }), '/motorista?aba=perfil&area=conquistas');
	assert.equal(destination({ kind: 'general', target: 'x' }), '');
});
const now = Date.parse('2026-12-25T12:00:00Z');
const guest: Guest = { id: 'g', name: 'Ana', joined: '2026-12-13 12:00:00.000Z', until: '2027-01-12T12:00:00.000Z', finished: '', stage: 'waiting', network: '', points: 0 };
test('o convidado mostra a etapa e o prazo', () => {
	assert.equal(daysLeft(guest.until, now), 18);
	assert.equal(guestText(guest, now), 'Entrou em 13 de dezembro. Restam 18 dias para a primeira recarga');
	assert.equal(guestText({ ...guest, until: '2026-12-25T20:00:00.000Z' }, now), 'Entrou em 13 de dezembro. Hoje é o último dia para a primeira recarga');
	assert.equal(guestText({ ...guest, stage: 'done', finished: '2026-12-25T10:00:00.000Z', network: 'Rede Violeta' }, now), 'Recarregou hoje na Rede Violeta');
	assert.match(reminder(guest, 'https://x', now), /Oi, Ana!.*restam 18 dias/);
});
const step = (threshold: number, current: number, more = {}) => ({ id: 'm' + threshold, category: 'charges', level: 1, threshold, current, unlocked: current >= threshold, unlocked_at: '', xp: threshold, ...more });
test('a trilha acende só até onde a pessoa chegou', () => {
	const track = [step(1, 9), step(10, 9), step(100, 9)];
	assert.equal(reach(track, 0), 1);
	assert.ok(Math.abs(reach(track, 1) - (8 / 9) * 0.5) < 1e-9);
	assert.equal(reach(track, 2), 0);
	assert.equal(closest(track)?.threshold, 10);
	assert.equal(missingText(track[1]), 'Falta 1 recarga');
	assert.equal(missingText(step(100, 9)), 'Faltam 91 recargas');
	assert.equal(amountOf('explorer', 1), '1 eletroposto');
	assert.equal(mainUnlock([step(1, 1), step(10, 10)])?.threshold, 10);
	assert.equal(closest([step(1, 1)]), undefined);
});
test('cadastro: telefone, estado e o que falta', () => {
	assert.equal(phoneMask('11987654321'), '(11) 98765-4321');
	assert.equal(phoneMask('1132654321'), '(11) 3265-4321');
	assert.equal(phoneMask('+55 11 98765-4321'), '(11) 98765-4321');
	assert.equal(phoneMask('1'), '1');
	assert.ok(fieldProblem('phone', '(11) 9876'));
	assert.equal(fieldProblem('phone', ''), '');
	assert.ok(fieldProblem('name', '  '));
	assert.equal(stateCode('são paulo'), 'SP');
	assert.equal(stateCode('xx'), '');
	assert.equal(completion({ name: 'A', avatar: 'a', city: 'c', state: 'SP' }).text, 'Falta só o telefone');
	assert.equal(completion({ name: 'A', avatar: 'a' }).text, 'Faltam o telefone, a cidade e o estado');
	assert.equal(completion({ name: 'A', avatar: 'a', phone: '1', city: 'c', state: 'SP' }).text, 'Tudo preenchido');
});
test('a saída dos avisos diz para onde volta', () => {
	assert.equal(backTo(), 'Voltar ao Início');
	assert.equal(backTo('?aba=mapa&ponto=x'), 'Voltar ao Mapa');
	assert.equal(backTo('?aba=perfil&area=dados'), 'Voltar ao Perfil');
	assert.equal(backTo('?aba=rankings'), 'Voltar aos Rankings');
	assert.equal(backTo('?aba=rankings&ver=disputas'), 'Voltar às Disputas');
	assert.equal(backTo('?aba=inventada'), 'Voltar ao Início');
});
