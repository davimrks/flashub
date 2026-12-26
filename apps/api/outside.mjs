/** Everything that is not a table: sign-ins, files and e-mails. The secret key of Supabase stays in this file. */
import { randomBytes, randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const failure = (status, message) => Object.assign(new Error(message), { status });
const stateless = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const randomPassword = () => randomBytes(24).toString('base64url');

/** The people prove who they are to Supabase; the server only believes a signed token. */
export function createAccounts({ url, secret }) {
	const supabase = createClient(url, secret, stateless);
	const { admin } = supabase.auth;
	const explain = (error) => {
		if (error.code === 'email_exists' || error.code === 'user_already_exists') return failure(400, 'Já existe uma conta com este e-mail. Faça login ou use outro e-mail.');
		if (error.code === 'weak_password') return failure(400, 'Escolha uma senha mais forte.');
		return Object.assign(failure(502, 'Não foi possível falar com o serviço de contas. Tente novamente.'), { cause: error });
	};
	return {
		/** The e-mail can be used to sign in from the start; `users.verified` says whether it was confirmed. */
		async create({ email, password }) {
			const { data, error } = await admin.createUser({ email, password: password || randomPassword(), email_confirm: true });
			if (error) throw explain(error);
			const { id } = data.user;
			return { uid: id, undo: async () => { const { error: kept } = await admin.deleteUser(id); if (kept) throw kept; } };
		},
		async change(uid, { email, password }) {
			const { error } = await admin.updateUserById(uid, { ...(email && { email, email_confirm: true }), ...(password && { password }) });
			if (error) throw explain(error);
		},
		/** Whoever created the account before the owner of the e-mail arrived stops having access to it. */
		async takeOver(uid, token) {
			const { error } = await admin.updateUserById(uid, { password: randomPassword() });
			if (error) throw explain(error);
			await admin.signOut(token, 'others');
		},
		async read(token) {
			if (!token) return null;
			const { data, error } = await supabase.auth.getClaims(token);
			if (error || !data || data.claims.role !== 'authenticated' || data.claims.is_anonymous) return null;
			const { claims } = data;
			const methods = (claims.amr || []).map((entry) => (typeof entry === 'string' ? entry : entry.method));
			const link = ['otp', 'magiclink', 'recovery', 'invite', 'email/signup'].some((m) => methods.includes(m));
			return { uid: claims.sub, email: claims.email, name: claims.user_metadata?.full_name || claims.user_metadata?.name || '', proof: methods.includes('oauth') ? 'google' : link ? 'link' : '' };
		},
		/** A link that opens the account once. Nothing is returned when nobody has this e-mail. */
		async link(email, type) {
			const { data, error } = await admin.generateLink({ email, type });
			if (error) { if (error.code === 'user_not_found' || error.status === 404) return null; throw explain(error); }
			return data.properties.hashed_token;
		},
	};
}

const PICTURES = ['image/jpeg', 'image/png', 'image/webp'];
/** Where each file lives and what is accepted there. */
export const SHELVES = {
	users: { bucket: 'fotos', limit: 8_000_000, types: [...PICTURES, 'image/gif'] },
	station_operators: { bucket: 'fotos', limit: 3_145_728, types: [...PICTURES, 'image/svg+xml'] },
	map_stations: { bucket: 'fotos', limit: 5_242_880, types: PICTURES },
	vehicle_models: { bucket: 'modelos', limit: 12_000_000, types: null },
	copilot: { bucket: 'copilot', limit: 20_971_520, types: PICTURES },
};
export function createFiles({ url, secret, log }) {
	const { storage } = createClient(url, secret, stateless);
	const name = (file) => {
		const [, base, extension] = /^(.*?)(?:\.([a-z0-9]{1,8}))?$/i.exec(file.name || 'arquivo');
		const plain = base.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'arquivo';
		return plain + '_' + Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36)]).join('') + (extension ? '.' + extension.toLowerCase() : '');
	};
	const files = {
		/** Keeps the files and gives their names. */
		async keep(table, id, list) {
			const shelf = SHELVES[table];
			for (const file of list) {
				if (file.size > shelf.limit) throw failure(400, 'O arquivo é grande demais. O limite é de ' + Math.floor(shelf.limit / 1_000_000) + ' MB.');
				if (shelf.types && !shelf.types.includes(file.type)) throw failure(400, 'Este tipo de arquivo não é aceito aqui.');
			}
			const names = list.map(name);
			const results = await Promise.all(list.map(async (file, i) => storage.from(shelf.bucket).upload([table, id, names[i]].join('/'), await file.arrayBuffer(), { contentType: file.type || 'application/octet-stream', cacheControl: '31536000' })));
			const broken = results.find((r) => r.error);
			if (broken) { await files.drop(table, id, names); throw Object.assign(failure(502, 'Não foi possível guardar o arquivo. Tente novamente.'), { cause: broken.error }); }
			return names;
		},
		/** An address that opens a closed file for ten minutes. */
		async link(table, path) {
			const { data, error } = await storage.from(SHELVES[table].bucket).createSignedUrl(path, 600);
			if (error) throw Object.assign(failure(404, 'Arquivo não encontrado.'), { cause: error });
			return data.signedUrl;
		},
		/** A file left behind is not a reason to fail what already worked. */
		async drop(table, id, names) {
			if (!names?.length || !SHELVES[table]) return;
			const { error } = await storage.from(SHELVES[table].bucket).remove(names.map((n) => [table, id, n].join('/')));
			if (error) log('warn', 'file not removed', [table, id, error.message]);
		},
	};
	return files;
}

/** Resend, or the older service of BUILDER_MAILER when there is no key of Resend. */
export function createMail({ env, fetch = globalThis.fetch }) {
	const { BUILDER_MAILER_API_URL: url, BUILDER_MAILER_API_KEY: key, BUILDER_MAILER_SENDER_ADDRESS: from, RESEND_API_KEY: resend } = env;
	// Without a domain of our own, this sender only reaches the owner of the Resend account.
	const sender = env.FLASHUB_MAIL_FROM || 'onboarding@resend.dev';
	return {
		ready: !!(resend || (url && key && from)),
		async send({ to, subject, html }) {
			if (resend) {
				const response = await fetch('https://api.resend.com/emails', {
					method: 'POST', signal: AbortSignal.timeout(20000),
					headers: { Authorization: 'Bearer ' + resend, 'Content-Type': 'application/json' },
					body: JSON.stringify({ from: 'Flashub <' + sender + '>', to, subject, html }),
				});
				if (response.ok) return;
				throw new Error('O Resend respondeu ' + response.status + '.' + (response.status === 403 && !env.FLASHUB_MAIL_FROM ? ' Sem domínio próprio, ele só envia para o e-mail do dono da conta.' : ''));
			}
			if (!url) throw new Error('Nenhum serviço de e-mail configurado.');
			const response = await fetch(url + '/api/v2/email', {
				method: 'POST', signal: AbortSignal.timeout(20000),
				headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
				body: JSON.stringify({ subject, content: { html, type: 'plain' }, from, fromName: 'Flashub', replyTo: from, to }),
			});
			if (response.status !== 200) throw new Error('O serviço de e-mail respondeu ' + response.status + '.');
		},
	};
}
