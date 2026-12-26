import { LoginEnergy } from './login-energy';
import type { MarkState } from './mark-loop';
import { GoogleAccess } from './google-access';
import { cars } from '../driver/vehicle';
import { HelpLinks, LegalNotice } from './legal-notice';
import { SignupVehicle } from './signup-vehicle';
import { DriverPhoto, portrait } from '../driver/driver-photo';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ArrowRight, ArrowUpRight, Building2, CarFront, LockKeyhole, KeyRound, House } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { askPassword, finishGoogle, saveProfile, session } from '@/lib/supabase';
import { photoUrl } from '@/lib/public-config';
import { errorText, evAction } from '@/lib/ev';
export function AuthForm() {
	const [ready, setReady] = useState(false);
	useEffect(() => setReady(true), []);
	const [identity, setIdentity] = useState('');
	const { pathname } = useLocation();
	const [params] = useSearchParams();
	const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(
		pathname === '/cadastro-motorista' || params.get('modo') === 'cadastro' ? 'signup' : 'login',
	);
	const [message, setMessage] = useState('');
	const navigate = useNavigate();
	const { login, signup, logout } = useAuth();
	const [googleBusy, setGoogleBusy] = useState(false);
	const [googleFailed, setGoogleFailed] = useState(false);
	const [mark, setMark] = useState<MarkState>('idle');
	const [completing, setCompleting] = useState(false);
	const googleUser = completing ? session.user : null;
	const requested = params.get('next');
	const driverDestination =
		requested && /^\/motorista\?aba=(?:inicio|mapa|programas|beneficios|rankings|perfil)$/.test(requested)
			? requested
			: '/motorista';

	function openWorkspace() {
		const user = session.user;
		setMark('open');
		navigate(
			user?.role === 'merchant'
				? '/comercio'
				: requested?.startsWith('/convite/')
					? requested
					: user?.role === 'admin'
						? '/admin'
						: user?.role === 'operator'
							? '/app/dashboard'
							: driverDestination,
		);
	}
	function onGoogle(newAccount: boolean) {
		const record = session.user;
		if (record?.role === 'driver' && (newAccount || !record.avatar || !record.name)) {
			setIdentity(record.email);
			switchMode('signup');
			setMark('idle');
			setCompleting(true);
		} else openWorkspace();
	}
	// Back from Google, with a code that works once.
	const back = useRef(false);
	useEffect(() => {
		if (!params.get('google') || back.current) return;
		back.current = true;
		const code = params.get('code');
		navigate(pathname + (requested ? '?next=' + encodeURIComponent(requested) : ''), { replace: true });
		setGoogleBusy(true);
		setMark('load');
		(code ? finishGoogle(code) : Promise.reject(new Error('Sem código.')))
			.then(({ fresh }) => onGoogle(fresh))
			.catch(() => { setGoogleFailed(true); setMark('fail'); })
			.finally(() => setGoogleBusy(false));
	});
	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (v) => {
			setMessage('');
			setMark('load');
			try {
				const email = String(v.email).trim();
				if (mode === 'reset') {
					await askPassword(email);
					setMark('idle');
					setMessage('Se este e-mail estiver cadastrado, você receberá um link para definir a senha.');
					return;
				}
				if (mode === 'signup') {
					const avatar = await portrait(v.avatar);
					if (googleUser) {
						if (!avatar && !googleUser.avatar) throw Error('Escolha uma foto para o perfil.');
						await saveProfile({ name: v.name, phone: v.phone, avatar });
						const selected = cars.find(([brand, name]) => brand + ' ' + name === v.signup_vehicle);
						if (selected) {
							const [brand, model, body] = selected;
							await evAction('vehicle_save', { brand, model, body, color: v.signup_color });
						}
						openWorkspace();
						return;
					}
					if (!avatar) throw Error('Selecione a foto do motorista.');
					await signup({
						email,
						password: String(v.password),
						avatar,
						name: String(v.name),
						phone: String(v.phone || ''),
						signup_vehicle: String(v.signup_vehicle || ''),
						signup_color: String(v.signup_color || ''),
					});
					setMark('open');
					navigate(requested?.startsWith('/convite/') ? requested : driverDestination);
					return;
				}
				await login(email, String(v.password));
				openWorkspace();
			} catch (e) {
				setMark('fail');
				setMessage(
					(e as { status?: number }).status === 0
						? 'Sem conexão com o servidor. Seus dados continuam aqui. Tente novamente.'
						: mode === 'login' && (e as { status?: number }).status === 400
							? 'Confira o e-mail e a senha ou recupere o acesso.'
							: errorText(e),
				);
				throw e;
			}
		},
	});
	function fieldError(key: string) {
		return form.fieldErrors[key] ? <small role="alert">{form.fieldErrors[key]}</small> : null;
	}
	function switchMode(next: typeof mode) {
		setMode(next);
		setMessage('');
		form.reset();
	}
	return (
		<div className="auth-wrap access-page">
			<section className="auth-art night-art login-symbol" aria-label="Flashub">
				<LoginEnergy state={mark} />
				<Link className="access-home" to="/">
					<House size={18} />
					Início
				</Link>
			</section>
			<section className="auth-form">
				<div className="auth-form-inner">
					<span className="access-tag">
						{mode === 'login' ? (
							<>
								<LockKeyhole size={16} /> Acesso à plataforma
							</>
						) : mode === 'signup' ? (
							<>
								<CarFront size={17} /> Motorista
							</>
						) : (
							<>
								<KeyRound size={17} /> Recuperação de acesso
							</>
						)}
					</span>
					<h1 className="duo">
						{mode === 'login' ? (
							<>
								Entrar na <em>Flashub.</em>
							</>
						) : mode === 'signup' ? (
							<>
								{completing ? 'Complete seu perfil de' : 'Criar conta de'} <em>motorista</em>
							</>
						) : (
							<>
								Recuperar <em>senha</em>
							</>
						)}
					</h1>
					<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
						{mode === 'login'
							? 'Use o e-mail e a senha que você cadastrou.'
							: mode === 'signup'
								? 'Comece com seus dados. Você pode adicionar o carro agora ou depois, na Garagem.'
								: 'Informe o e-mail da conta para receber o link de redefinição.'}
					</p>
					<form key={completing ? 'google' : mode} method="post" onSubmit={form.onSubmit} className="mt-7">
						<fieldset disabled={!ready || googleBusy} className="grid min-w-0 gap-4">
							<input {...form.honeypotProps} />
							{mode === 'signup' && (
								<>
									<h2 className="access-step">01 · Seu perfil</h2>
									<DriverPhoto
										current={googleUser?.avatar ? photoUrl('users', googleUser.id, googleUser.avatar) : ''}
									/>
									<small>Você decide em Meus dados se quer exibir sua foto e seu nome no ranking.</small>
									<label className="field">
										Nome completo
										<input
											name="name"
											defaultValue={googleUser?.name || ''}
											autoComplete="name"
											placeholder="Como podemos chamar você?"
											required
										/>
										{fieldError('name')}
									</label>
									<label className="field">
										Telefone
										<input
											name="phone"
											defaultValue={googleUser?.phone || ''}
											autoComplete="tel"
											placeholder="(11) 99999-9999"
										/>
										{fieldError('phone')}
									</label>
								</>
							)}
							{mode === 'signup' && <h2 className="access-step">02 · Dados de acesso</h2>}
							<label className="field">
								E-mail
								<input
									name="email"
									value={identity}
									readOnly={completing}
									onChange={(e) => setIdentity(e.target.value)}
									type="email"
									autoComplete="email"
									placeholder="seu@email.com"
									required
								/>
								{fieldError('email')}
							</label>
							{!completing && mode !== 'reset' && (
								<label className="field">
									<span className="flex justify-between">
										Senha
										{mode === 'login' && (
											<button
												type="button"
												className="text-muted-foreground underline"
												onClick={() => switchMode('reset')}
											>
												Esqueci minha senha
											</button>
										)}
									</span>
									<input
										name="password"
										type="password"
										minLength={8}
										autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
										placeholder="Mínimo de 8 caracteres"
										required
									/>
									{fieldError('password')}
									{mode === 'signup' && <small>Use pelo menos 8 caracteres.</small>}
								</label>
							)}
							{mode === 'signup' && <SignupVehicle />}
							{Object.entries(form.fieldErrors)
								.filter(([key]) => !['name', 'phone', 'email', 'password'].includes(key))
								.map(([key, text]) => (
									<p className="text-xs text-destructive" key={key}>
										{(
											{ name: 'Nome', phone: 'Telefone', email: 'E-mail', password: 'Senha' } as Record<
												string,
												string
											>
										)[key] || 'Cadastro'}{' '}
										· {text}
									</p>
								))}
							{mode === 'signup' && <LegalNotice />}
							{message && (
								<div role="status" className={form.isError ? 'error-box' : 'success-box'}>
									{message}
								</div>
							)}
							<button className="btn btn-primary mt-2 !text-sm" disabled={form.isSubmitting}>
								{form.isSubmitting
									? 'Aguarde...'
									: mode === 'login'
										? 'Entrar na plataforma'
										: mode === 'signup'
											? completing
												? 'Concluir cadastro'
												: 'Criar conta de motorista'
											: 'Enviar link'}
								<ArrowRight size={16} />
							</button>
						</fieldset>
					</form>
					{mode !== 'reset' && !completing && (
						<GoogleAccess
							signup={mode === 'signup'}
							disabled={form.isSubmitting || googleBusy}
							failed={googleFailed}
							onBusy={(busy) => {
								setGoogleBusy(busy);
								setMark(busy ? 'load' : 'fail');
							}}
						/>
					)}
					{mode === 'login' ? (
						<div className="access-options">
							<button type="button" onClick={() => switchMode('signup')}>
								<CarFront />
								<span>
									Criar conta de motorista<small>Mapa, pontos e benefícios</small>
								</span>
								<ArrowRight />
							</button>
							<Link to="/cadastro-empresa">
								<Building2 />
								<span>
									Cadastre sua empresa<small>Para operadoras de eletropostos</small>
								</span>
								<ArrowUpRight />
							</Link>
						</div>
					) : (
						<button
							type="button"
							className="access-return"
							onClick={() => {
								if (completing) {
									logout();
									setCompleting(false);
									setIdentity('');
								}
								switchMode('login');
							}}
						>
							Voltar para entrar
						</button>
					)}
					<Link to="/" className="mt-6 block text-center text-sm text-muted-foreground">
						Voltar ao início
					</Link>
					<HelpLinks />
				</div>
			</section>
		</div>
	);
}
