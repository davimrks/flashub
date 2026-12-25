import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around, cheer, dispute, gapTo, placed, podium, standing } from '../src/lib/rank-step.ts';
import type { RankingEntry } from '../src/lib/rankings.ts';

const person = (position: number, score: number, extra: Partial<RankingEntry> = {}): RankingEntry => ({
	key: 'k' + position + score, userId: '', name: 'P' + position, avatar: '', position, score, isMe: false, prevPosition: null, trend: 'new', ...extra,
});
const board = (scores: number[], mine: number, extra: Partial<RankingEntry> = {}) => {
	const entries = scores.map((s, i) => person(i + 1, s, i === mine ? { isMe: true, ...extra } : {}));
	return { entries, me: entries[mine] };
};

test('sem recarga na seleção, a pessoa está fora', () => {
	assert.equal(standing(null, [person(1, 10)]).kind, 'out');
	assert.equal(standing(null, []).kind, 'out');
});

test('quem lidera vê a vantagem, e quem está só não vê rival', () => {
	const { me, entries } = board([412, 371, 318], 0);
	assert.deepEqual(standing(me, entries), { kind: 'lead', rival: entries[1], gap: 41 });
	assert.equal(standing(me, [me]).kind, 'alone');
});

test('a distância é até quem está logo à frente, sem sobra de ponto flutuante', () => {
	const { me, entries } = board([412, 371, 318.3, 306.1, 297], 3);
	assert.deepEqual(standing(me, entries), { kind: 'close', rival: entries[2], gap: 12.2 });
	assert.equal(gapTo(0.3, 0.1 + 0.2), 0);
});

test('a frase muda para pódio, queda e distância longa', () => {
	const scores = [400, 300, 200, 100, 20];
	const at = (i: number, extra?: Partial<RankingEntry>) => { const b = board(scores, i, extra); return standing(b.me, b.entries).kind; };
	assert.equal(at(1), 'podium');
	const two = board([90, 80], 1);
	assert.equal(standing(two.me, two.entries).kind, 'close');
	assert.equal(at(4, { prevPosition: 4 }), 'fell');
	assert.equal(at(4, { prevPosition: 9 }), 'climb');
});

test('empate mostra quem está acima, se houver', () => {
	const first = person(1, 50);
	const me = person(2, 30, { tied: true, isMe: true });
	assert.deepEqual(standing(me, [first, me, person(2, 30, { tied: true })]), { kind: 'tied', rival: first, gap: 20 });
	assert.equal(standing({ ...me, position: 1 }, [me]).kind === 'tied', true);
});

test('fora dos cem primeiros compara com o líder e não inventa vizinhos', () => {
	const entries = Array.from({ length: 100 }, (_, i) => person(i + 1, 500 - i));
	const me = person(340, 12, { isMe: true });
	const s = standing(me, entries);
	assert.equal(s.kind, 'below');
	assert.equal(s.kind === 'below' && s.rival.position, 1);
	assert.deepEqual(around(entries), []);
});

test('ao redor sempre mostra cinco quando existem cinco', () => {
	const positions = (mine: number) => around(board([9, 8, 7, 6, 5, 4, 3], mine).entries).map(e => e.position);
	assert.deepEqual(positions(3), [2, 3, 4, 5, 6]);
	assert.deepEqual(positions(0), [1, 2, 3, 4, 5]);
	assert.deepEqual(positions(6), [3, 4, 5, 6, 7]);
	assert.equal(around(board([9, 8], 1).entries).length, 2);
});

test('o pódio só aparece com três pessoas exatas', () => {
	assert.equal(podium(board([3, 2, 1, 0], 0).entries).length, 3);
	assert.equal(podium(board([3, 2], 0).entries).length, 0);
	assert.equal(podium([person(1, 5), person(2, 3), person(3, 1), person(3, 1)]).length, 0);
});

test('disputa: valor previsto só em posição premiada e sem empate', () => {
	const cents = [25000, 15000, 10000];
	const { entries, me } = board([400, 300, 200, 150], 2);
	const of = (m: RankingEntry | null, more = {}) => dispute({ cents, soon: false, me: m, entries, eligible: true, ...more });
	assert.deepEqual(of(me), { kind: 'paid', position: 3, cents: 10000 });
	assert.deepEqual(of({ ...me, tied: true }), { kind: 'tied', position: 3, paid: true });
	assert.deepEqual(of(entries[3]), { kind: 'unpaid', position: 4, last: 3, gap: 50 });
	assert.deepEqual(of({ ...entries[3], score: 99 }), { kind: 'unpaid', position: 4, last: 3, gap: undefined });
	assert.equal(of(null).kind, 'open');
	assert.equal(of(null, { soon: true }).kind, 'soon');
	assert.equal(of(null, { eligible: false }).kind, 'other-drive');
});

test('celebra só a subida desde a última visita', () => {
	const at = (position: number, extra = {}) => person(position, 1, extra);
	assert.equal(cheer(undefined, at(1)), null);
	assert.equal(cheer(4, at(4)), null);
	assert.equal(cheer(4, at(6)), null);
	assert.equal(cheer(8, at(6)), 'up');
	assert.equal(cheer(4, at(3)), 'podium');
	assert.equal(cheer(3, at(2)), 'up');
	assert.equal(cheer(5, at(2, { tied: true })), null);
});

test('a evolução começa na primeira recarga', () => {
	assert.equal(placed([{ at: 'a', position: 0, score: 0, leader: 3 }, { at: 'b', position: 4, score: 1, leader: 3 }]).length, 1);
	assert.deepEqual(placed(undefined), []);
});
