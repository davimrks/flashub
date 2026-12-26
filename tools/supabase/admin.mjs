/** Makes the first administrator, out of an account that already signed up: `npm run db:admin -- pessoa@exemplo.com` */
import { createPool } from '../../apps/api/index.mjs';

const [email] = process.argv.slice(2);
if (!email || !process.env.SUPABASE_DB_URL) { console.error('Use: npm run db:admin -- pessoa@exemplo.com, com apps/web/.env preenchido.'); process.exit(1); }
const pool = createPool(process.env.SUPABASE_DB_URL, { size: 1, ca: process.env.SUPABASE_DB_CA });
try {
	const { rowCount } = await pool.query("update public.users set role = 'admin', verified = true where lower(email) = lower($1)", [email]);
	console.log(rowCount ? 'Esta conta agora é da gestão.' : 'Não há conta com este e-mail. Crie pelo site e repita.');
} finally { await pool.end(); }
