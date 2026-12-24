import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { experience, level, money, offers, ranking, stations, summary, thousands, visits } from '../src/components/home/driver/data.ts';
import { recharge } from '../src/components/home/city/story.ts';

test('dez recargas somam o que a tela mostra', () => {
	const total = summary(36);
	assert.deepEqual([total.count, total.kwh, money(total.cost), total.fridays], [10, 320, 'R$ 550,80', 4]);
	const last = visits(36).at(-1)!;
	assert.deepEqual([last.weekday, last.date, last.station, money(last.cost)], ['sexta', '16 de outubro', 'Alameda', 'R$ 68,40']);
});

test('o nível segue a mesma regra do servidor', () => {
	const module = { exports: {} as Record<string, (...args: unknown[]) => Record<string, number>> };
	runInNewContext(readFileSync(new URL('../../pocketbase/pb_hooks/progression.js', import.meta.url), 'utf8'), { module });
	for (const [count, kwh, places, medals] of [[1, 140, 1, 0], [9, 284, 3, 1500], [10, 320, 4, 2700], [400, 9000, 30, 60000]]) {
		const server = module.exports.experience(count, kwh, places, [{ xp: medals, unlocked: true }]);
		assert.deepEqual(level(count, kwh, places, medals), { level: server.level, total: server.total, earned: server.earned, required: server.required });
	}
});

test('a décima recarga leva do 7 ao 9 em qualquer posição do controle', () => {
	for (let kwh = 1; kwh <= 100; kwh++) {
		const { from, to, parts } = experience(kwh);
		assert.deepEqual([from.level, to.level], [7, 9]);
		assert.equal(from.total + parts.reduce((n, p) => n + p.xp, 0), to.total);
	}
	assert.deepEqual([experience(36).to.earned, experience(36).to.required], [380, 600]);
});

test('benefícios usam os mesmos saldos da cidade', () => {
	const [coffee, discount, studio] = offers(36, false);
	assert.equal(coffee.balance - coffee.cost, recharge(36).afterCoffee);
	assert.equal(discount.balance - discount.cost, 22);
	assert.equal(offers(36, true)[2].balance - studio.cost, 31);
	assert.equal(offers(24, true)[1].balance - discount.cost, -2);
});

test('o ranking muda com a medida e com a energia escolhida', () => {
	assert.deepEqual([ranking('kwh', 36).place, ranking('kwh', 36).ahead], [2, { name: 'Motorista 064', gap: 31 }]);
	assert.deepEqual([ranking('count', 36).place, ranking('places', 36).place], [3, 3]);
	assert.equal(ranking('kwh', 100).place, 1);
});

test('estações combinam com a cidade', () => {
	const by = (name: string) => stations.find((s) => s.name === name)!;
	assert.deepEqual([by('Alameda').power, by('Centro').power, by('Centro').connector, by('Parque Central').connector], [120, 60, 'CCS2', 'Tipo 2']);
	assert.equal(thousands(1200), '1.200');
});
