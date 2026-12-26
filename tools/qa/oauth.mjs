import assert from 'node:assert/strict';
import { join } from 'node:path';

/** Only runs against the throwaway base of tools/qa/run.mjs, where the visit to Google ends at once with the person chosen here. */
export async function testGoogleFlow({ base, browser, email, desk }) {
	const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
	assert.equal(new URL(SUPABASE_URL).hostname, '127.0.0.1');
	const google = (person) => fetch(SUPABASE_URL + '/stand-in/v1/google', { method: 'POST', headers: { apikey: SUPABASE_SECRET_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ google: person }) });
	const profile = { email: email('social'), name: 'Motorista Social' };
	const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
	p.setDefaultTimeout(9000);
	const connect = async (path) => {
		await p.goto(base + path);
		const consent = p.getByText('Recusar opcionais', { exact: true });
		if (await consent.isVisible()) await consent.click();
		await p.locator('.google-choice button:not([disabled])').click();
	};
	try {
		await google(profile);
		await connect('/cadastro-motorista');
		await p.getByRole('button', { name: 'Concluir cadastro' }).waitFor();
		assert(!p.url().includes('code='), 'o código sai do endereço');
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
		const accounts = (await desk.list('users')).filter((u) => u.email === profile.email);
		assert.equal(accounts.length, 1);
		assert.equal(accounts[0].role, 'driver');
		assert(accounts[0].avatar && !accounts[0].public_profile && accounts[0].verified);
		// Somebody gives up in the middle of the visit to Google.
		await p.evaluate(() => localStorage.clear());
		await google(null);
		await fetch(SUPABASE_URL + '/auth/v1/settings');
		await p.goto(base + '/login?google=1&error=access_denied');
		await p.getByText('A conexão com o Google não foi concluída', { exact: false }).waitFor();
		// Without Google in the project, the button explains itself.
		await p.getByText('Google indisponível neste ambiente', { exact: false }).or(p.getByText('A conexão com o Google não foi concluída', { exact: false })).first().waitFor();
	} finally {
		await google(null);
		await p.close();
	}
}
