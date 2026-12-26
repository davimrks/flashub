import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';

// Only run against the throwaway PocketBase instance started by tools/qa/run.mjs.
export async function testGoogleFlow({ base, browser, request, root, email, collection }) {
	assert.equal(process.env.PB_SUPERUSER_EMAIL, 'qa-root@example.invalid');
	assert.equal(new URL(base).hostname, '127.0.0.1');
	const users = await request('/collections/users', { token: root });
	assert(!users.oauth2.enabled && !users.oauth2.providers?.length);
	const profile = {
		id: 'qa-google',
		sub: 'qa-google',
		email: email('social'),
		name: 'Motorista Social',
		verified_email: true,
		email_verified: true,
	};
	const callback = base + '/hcgi/platform/api/oauth2-redirect';
	const service = createServer((req, res) => {
		const url = new URL(req.url, 'http://127.0.0.1');
		if (url.pathname === '/authorize' && url.searchParams.get('redirect_uri') === callback) {
			const redirect = new URL(callback);
			redirect.searchParams.set('code', 'qa-only');
			redirect.searchParams.set('state', url.searchParams.get('state'));
			res.writeHead(302, { location: redirect.href }).end();
		} else if (url.pathname === '/token' || url.pathname === '/profile') {
			res.setHeader('Content-Type', 'application/json');
			res.end(
				JSON.stringify(
					url.pathname === '/profile'
						? profile
						: { access_token: 'fixture', token_type: 'Bearer', expires_in: 60 },
				),
			);
		} else res.writeHead(404).end();
	});
	service.listen(0, '127.0.0.1');
	await once(service, 'listening');
	const origin = 'http://127.0.0.1:' + service.address().port;
	const patch = (oauth2) => request('/collections/users', { token: root, method: 'PATCH', body: { oauth2 } });
	const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
	p.setDefaultTimeout(9000);
	try {
		await patch({
			enabled: true,
			mappedFields: { name: 'name', avatarURL: 'avatar' },
			providers: [
				{
					name: 'google',
					clientId: 'qa-only',
					clientSecret: 'qa-only',
					authURL: origin + '/authorize',
					tokenURL: origin + '/token',
					userInfoURL: origin + '/profile',
				},
			],
		});
		async function connect(path) {
			await p.goto(base + path);
			const consent = p.getByText('Recusar opcionais', { exact: true });
			if (await consent.isVisible()) await consent.click();
			const result = p.waitForResponse((r) => r.url().endsWith('/users/auth-with-oauth2'));
			await p.locator('.google-choice button').click();
			const response = await result;
			if (!response.ok()) throw Error('OAuth ' + response.status() + ' ' + (await response.json()).message);
		}
		await connect('/cadastro-motorista');
		await p.getByRole('button', { name: 'Concluir cadastro' }).waitFor();
		assert.equal(await p.locator('[name=email]').inputValue(), profile.email);
		assert.equal(await p.locator('[name=name]').inputValue(), profile.name);
		await p.locator('[name=avatar]').setInputFiles(join(process.cwd(), 'apps/web/public/flashub-192.png'));
		await p.getByRole('button', { name: 'Concluir cadastro' }).click();
		await p.waitForURL('**/motorista');
		await p.getByRole('button', { name: 'Conta', exact: true }).click();
		await p.getByRole('menuitem', { name: 'Sair', exact: true }).click();
		await p.waitForURL('**/login');
		await connect('/login');
		await p.waitForURL('**/motorista');
		const accounts = (await collection(root, 'users').list()).filter((u) => u.email === profile.email);
		assert.equal(accounts.length, 1);
		assert.equal(accounts[0].role, 'driver');
		assert(accounts[0].avatar && !accounts[0].public_profile);
	} finally {
		await p.close();
		service.close();
		await patch(users.oauth2);
	}
}
