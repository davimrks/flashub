import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMail } from '../outside.mjs';

const letter = { to: 'ana@example.test', subject: 'Oi', html: '<p>Oi</p>' };
const mailer = (env, status = 200) => {
	const sent = [];
	return { sent, mail: createMail({ env, fetch: async (url, options) => { sent.push({ url, key: options.headers.Authorization, ...JSON.parse(options.body) }); return new Response('{}', { status }); } }) };
};

test('Resend sends with the address of the domain, or with its own while there is none', async () => {
	const own = mailer({ RESEND_API_KEY: 'k', FLASHUB_MAIL_FROM: 'oi@flashub.test' });
	await own.mail.send(letter);
	assert.deepEqual(own.sent, [{ url: 'https://api.resend.com/emails', key: 'Bearer k', from: 'Flashub <oi@flashub.test>', ...letter }]);
	const none = mailer({ RESEND_API_KEY: 'k' });
	await none.mail.send(letter);
	assert.equal(none.sent[0].from, 'Flashub <onboarding@resend.dev>');
});
test('a refusal is an error, and says why when there is no domain', async () => {
	await assert.rejects(mailer({ RESEND_API_KEY: 'k' }, 403).mail.send(letter), /só envia para o e-mail do dono/);
	await assert.rejects(mailer({ RESEND_API_KEY: 'k', FLASHUB_MAIL_FROM: 'a@b.test' }, 422).mail.send(letter), /respondeu 422\.$/);
});
test('without Resend the older service stays, and with nothing it refuses', async () => {
	const old = mailer({ BUILDER_MAILER_API_URL: 'http://correio.test', BUILDER_MAILER_API_KEY: 'k', BUILDER_MAILER_SENDER_ADDRESS: 'a@b.test' });
	await old.mail.send(letter);
	assert.equal(old.sent[0].url, 'http://correio.test/api/v2/email');
	assert.equal(mailer({}).mail.ready, false);
	await assert.rejects(mailer({}).mail.send(letter), /Nenhum serviço/);
});
