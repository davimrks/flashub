import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowRight, House, KeyRound, MailCheck } from 'lucide-react';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { errorText } from '@/lib/ev';
import { changePassword, openLink, session } from '@/lib/supabase';
import { HelpLinks } from './legal-notice';
import { LoginEnergy } from './login-energy';
import type { MarkState } from './mark-loop';

const HOME: Record<string, string> = { admin: '/admin', operator: '/app/dashboard', merchant: '/comercio' };

/**
 * Where the links sent by e-mail arrive: to confirm the address or to choose a password. The link is only spent on the
 * button, because some e-mail services open every link before the person does.
 */
export function EmailLink() {
	const [params] = useSearchParams();
	const code = params.get('codigo') || '';
	const password = params.get('tipo') === 'recovery';
	const navigate = useNavigate();
	const [ready, setReady] = useState(false);
	const [opened, setOpened] = useState(false);
	const [message, setMessage] = useState('');
	const [mark, setMark] = useState<MarkState>('idle');
	useEffect(() => setReady(true), []);
	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (values) => {
			setMessage('');
			if (password && values.password !== values.again) {
				setMessage('As duas senhas precisam ser iguais.');
				throw new Error('As senhas são diferentes.');
			}
			setMark('load');
			try {
				// A password refused by the server can be typed again: the link was already spent, but the session is open.
				if (!opened) {
					await openLink(password ? 'recovery' : 'magiclink', code);
					setOpened(true);
				}
				if (password) await changePassword(String(values.password));
				setMark('open');
				navigate(HOME[session.user?.role] || '/motorista');
			} catch (error) {
				setMark('fail');
				const status = (error as { status?: number }).status;
				setMessage(!opened && (status === 403 || status === 400) ? 'Este link já foi usado ou passou do prazo. Peça outro na tela de entrada.' : errorText(error));
				throw error;
			}
		},
	});
	return (
		<div className="auth-wrap access-page">
			<section className="auth-art night-art login-symbol" aria-label="Flashub">
				<LoginEnergy state={mark} />
				<Link className="access-home" to="/"><House size={18} />Início</Link>
			</section>
			<section className="auth-form">
				<div className="auth-form-inner">
					<span className="access-tag">{password ? <><KeyRound size={17} /> Nova senha</> : <><MailCheck size={17} /> Confirmação</>}</span>
					<h1 className="duo">{password ? <>Escolha sua <em>senha</em></> : <>Confirme seu <em>e-mail</em></>}</h1>
					<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
						{password ? 'Use pelo menos 8 caracteres.' : 'Falta um toque para resgatar benefícios e participar de campanhas.'}
					</p>
					<form method="post" onSubmit={form.onSubmit} className="mt-7">
						<fieldset disabled={!ready || !code} className="grid min-w-0 gap-4">
							{password && (
								<>
									<label className="field">Nova senha<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
									<label className="field">Repita a senha<input name="again" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
								</>
							)}
							{message && <p className="error-box" role="alert">{message}</p>}
							{ready && !code && <p className="error-box" role="alert">Este endereço está incompleto. Abra o link que chegou no seu e-mail.</p>}
							<button className="btn btn-primary" disabled={form.isSubmitting}>{form.isSubmitting ? 'Aguarde…' : password ? 'Salvar senha' : 'Confirmar meu e-mail'}<ArrowRight size={16} aria-hidden="true" /></button>
						</fieldset>
					</form>
					<Link to="/login" className="mt-6 block text-center text-sm text-muted-foreground">Ir para a entrada</Link>
					<HelpLinks />
				</div>
			</section>
		</div>
	);
}
