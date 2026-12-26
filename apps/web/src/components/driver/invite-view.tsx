import './profile.css';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Gift, Send } from 'lucide-react';
import { Brand } from '@/components/brand';
import { useAuth } from '@/hooks/use-auth';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { errorText, evAction } from '@/lib/ev';
import { pointsText } from '@/lib/invite-text';
import { keepInvite, peekInvite, type InvitePeek } from '@/lib/invites';
import { readOne } from '@/lib/supabase';

/** The address of an invitation: from a friend, or the coupon of a campaign. */
export function InviteView({ code }: { code: string }) {
	const [invite, setInvite] = useState<InvitePeek | null>();
	useEffect(() => {
		let open = true;
		// Coupons, and servers from before this kind of invitation, answer that it does not exist.
		peekInvite(code).then(r => { if (!open) return; keepInvite(code); setInvite(r); }, () => { if (open) setInvite(null); });
		return () => { open = false; };
	}, [code]);
	return (
		<main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background p-6">
			<Link to="/" className="mb-8"><Brand /></Link>
			{invite === undefined ? <p role="status">Abrindo o convite…</p> : invite ? <Friend invite={invite} /> : <Coupon code={code} />}
		</main>
	);
}

function Friend({ invite }: { invite: InvitePeek }) {
	const { isAuthed, user } = useAuth();
	return (
		<section className="panel w-full max-w-md p-7 pf-welcome">
			<span className="icon-box !bg-accent"><Send size={23} className="text-primary" aria-hidden="true" /></span>
			<h1 className="duo mt-6 text-3xl">{invite.name} convidou você. <em>Os dois ganham.</em></h1>
			<p>Crie sua conta e faça a primeira recarga em até {invite.days} dias. Os pontos caem para vocês dois.</p>
			{invite.networks.length > 0 && <ul>{invite.networks.map(n => <li key={n.name}><b>{n.name}</b><span>{pointsText(n.points)} para cada um</span></li>)}</ul>}
			{isAuthed
				? <Link className="btn btn-primary w-full" to={user?.role === 'driver' ? '/motorista' : '/'}>Continuar no Flashub <ArrowRight size={16} aria-hidden="true" /></Link>
				: <><Link className="btn btn-primary w-full" to="/cadastro-motorista">Criar minha conta <ArrowRight size={16} aria-hidden="true" /></Link><p><Link to="/login-motorista">Já tenho conta</Link></p></>}
			<p><small>O convite vale para contas novas, antes da primeira recarga.</small></p>
		</section>
	);
}

function Coupon({ code }: { code: string }) {
	const { isAuthed, isLoading, user } = useAuth();
	const [error, setError] = useState('');
	const [success, setSuccess] = useState(false);
	const form = useFormSubmission({
		submit: async () => {
			setError('');
			try {
				const coupon = await readOne('coupons', { code: code.toUpperCase() });
				if (!coupon) throw Object.assign(new Error('Convite não encontrado.'), { status: 404 });
				await evAction('join_campaign', { campaign: coupon.campaign, code: coupon.code });
				setSuccess(true);
			} catch (e) {
				setError((e as { status?: number }).status === 404 ? 'Convite não encontrado. Confira o código ou peça outro convite.' : errorText(e));
				throw e;
			}
		},
	});
	return (
		<section className="panel w-full max-w-md p-7">
			<span className="icon-box !bg-accent"><Gift size={23} className="text-primary" aria-hidden="true" /></span>
			<h1 className="duo mt-6 text-3xl">Sua próxima recarga <em>pode valer mais.</em></h1>
			<p className="mt-4 text-sm leading-relaxed text-muted-foreground">Cupom <strong className="text-foreground">{code}</strong>. A participação respeita validade, elegibilidade e limites da campanha.</p>
			{isLoading ? <p className="mt-5 text-sm">Carregando sua conta…</p>
				: !isAuthed ? <Link className="btn btn-primary mt-6 w-full" to={`/login?next=${encodeURIComponent('/convite/' + code)}`}>Entrar ou criar conta <ArrowRight size={16} aria-hidden="true" /></Link>
				: success ? <div className="mt-5"><p className="success-box">Participação registrada. O benefício será liberado após a recarga elegível.</p><Link className="btn btn-primary mt-4 w-full" to="/motorista">Ver meus benefícios</Link></div>
				: user?.role !== 'driver' ? <p className="error-box mt-5">A participação em campanhas é destinada a contas de motoristas.</p>
				: <form onSubmit={form.onSubmit} className="mt-5 grid gap-4"><input {...form.honeypotProps} />{error && <p className="error-box" role="alert">{error}</p>}<button className="btn btn-primary" disabled={form.isSubmitting}>{form.isSubmitting ? 'Registrando…' : 'Participar da campanha'}</button><Link className="text-center text-sm text-muted-foreground" to="/motorista">Ir para meu ambiente</Link></form>}
		</section>
	);
}
