import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpfMask, localTime, readClients, receiptTime, whenText } from '../src/lib/network-format.ts';

test('client list accepts any order of columns, both delimiters and a CPF without its first zeros', () => {
	const rows = readClients('\ufeffCódigo;Nome;E-mail;CPF;Telefone\nC-1;Ana Lima;ana@example.test;1234567890;\n;"Rui; filho";;529.982.247-25;11 90000-0000\n');
	assert.deepEqual(rows[0], { line: 2, name: 'Ana Lima', email: 'ana@example.test', doc: '01234567890', phone: '', code: 'C-1' });
	assert.deepEqual([rows[1].line, rows[1].name, rows[1].code, rows[1].doc], [3, 'Rui; filho', '', '529.982.247-25']);
	assert.equal(readClients('nome,email,codigo\nAna,ana@example.test,C-1')[0].code, 'C-1');
});
test('client list says what is missing', () => {
	assert.throws(() => readClients('nome;email\nAna;a@example.test'), /Falta a coluna código/);
	assert.throws(() => readClients('nome;codigo\nAna;1'), /coluna e-mail ou a coluna CPF/);
	assert.throws(() => readClients('nome;codigo;cpf\n'), /não tem clientes/);
});
test('CPF is masked while the person types', () => {
	assert.deepEqual(['5', '5299', '5299822', '52998224725999'].map(cpfMask), ['5', '529.9', '529.982.2', '529.982.247-25']);
});
test('times are read and shown in the clock of Brasília', () => {
	assert.equal(receiptTime('2026-12-24T22:30'), '2026-12-25T01:30:00.000Z');
	assert.equal(localTime(Date.parse('2026-12-25T01:30:00Z')), '2026-12-24T22:30');
	const now = Date.parse('2026-12-25T15:00:00Z');
	assert.equal(whenText('2026-12-25 14:05:00.000Z', now), 'hoje, 11h05');
	assert.equal(whenText('2026-12-25 01:30:00.000Z', now), 'ontem, 22h30');
	assert.equal(whenText('2026-12-20 12:00:00.000Z', now), '20 de dezembro, 09h00');
	assert.equal(whenText('', now), 'sem data');
});
