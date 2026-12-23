import { LoginEnergy } from './login-energy';
import { SignupVehicle } from './signup-vehicle';
import { DriverPhoto, portrait } from '../driver/driver-photo';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';
import { useAuth } from '@/hooks/use-auth';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { errorText } from '@/lib/ev';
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
	const { login, signup } = useAuth();
	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (v) => {
			setMessage('');
			try {
				const email = String(v.email).trim();
				const requested = params.get('next');
				const driverDestination =
					requested && /^\/motorista\?aba=(?:mapa|programas|beneficios)$/.test(requested)
						? requested
						: '/motorista';
				if (mode === 'reset') {
					await pb.collection('users').requestPasswordReset(email);
					setMessage('Se este e-mail estiver cadastrado, você receberá um link para definir a senha.');
					return;
				}
				if (mode === 'signup') {
					const avatar = await portrait(v.avatar);
					if (!avatar) throw Error('Selecione a foto do motorista.');
					await signup(email, String(v.password), {
						avatar,
						name: v.name,
						phone: v.phone,
						role: 'driver',
						signup_vehicle: v.signup_vehicle || '',
						signup_color: v.signup_color || '',
					});
					navigate(requested?.startsWith('/convite/') ? requested : driverDestination);
					return;
				}
				await login(email, String(v.password));
				const user = pb.authStore.record;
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
			} catch (e) {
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
		<div className="auth-wrap">
			<section className="auth-art night-art">
				<Link to="/">
					<Brand />
				</Link>
				<LoginEnergy />
				<p>
					<ShieldCheck size={18} /> Acesso protegido por perfil
				</p>
			</section>
			<section className="auth-form">
				<div className="auth-form-inner">
					<Link className="mobile-word" to="/">
						<Brand />
					</Link>
					<span className="icon-box mb-6">
						<LockKeyhole size={21} />
					</span>
					<h1 className="font-extrabold">
						{mode === 'login'
							? 'Entrar na Flashub'
							: mode === 'signup'
								? 'Criar conta de motorista'
								: 'Recuperar senha'}
					</h1>
					<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
						{mode === 'login'
							? 'Use o e-mail e a senha da sua conta.'
							: mode === 'signup'
								? 'Crie sua conta de motorista e acompanhe seus benefícios.'
								: 'Informe o e-mail da conta para receber o link de redefinição.'}
					</p>
					<form method="post" onSubmit={form.onSubmit} className="mt-7">
						<fieldset disabled={!ready} className="grid min-w-0 gap-4">
							<input {...form.honeypotProps} />
							{mode === 'signup' && (
								<>
									<DriverPhoto />
									<small>Você decide em Meus dados se quer exibir sua foto e seu nome no ranking.</small>
									<label className="field">
										Nome completo
										<input name="name" autoComplete="name" placeholder="Como podemos chamar você?" required />
										{fieldError('name')}
									</label>
									<label className="field">
										Telefone
										<input name="phone" autoComplete="tel" placeholder="(11) 99999-9999" />
										{fieldError('phone')}
									</label>
								</>
							)}
							<label className="field">
								E-mail
								<input
									name="email"
									value={identity}
									onChange={(e) => setIdentity(e.target.value)}
									type="email"
									autoComplete="email"
									placeholder="voce@empresa.com.br"
									required
								/>
								{fieldError('email')}
							</label>
							{mode !== 'reset' && (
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
											? 'Criar conta de motorista'
											: 'Enviar link'}
								<ArrowRight size={16} />
							</button>
						</fieldset>
					</form>
					<div className="mt-6 text-center text-xs text-muted-foreground">
						{mode === 'login' ? (
							<>
								É motorista e ainda não tem conta?{' '}
								<button className="font-bold text-foreground underline" onClick={() => switchMode('signup')}>
									Criar conta de motorista
								</button>
							</>
						) : (
							<button className="font-bold text-foreground underline" onClick={() => switchMode('login')}>
								Voltar para entrar
							</button>
						)}
					</div>
					<div className="mt-8 rounded-lg bg-secondary/50 p-4 text-[10px] leading-relaxed text-muted-foreground">
						Tem uma rede de eletropostos?{' '}
						<Link to="/cadastro-empresa" className="font-bold text-foreground underline">
							Cadastre sua empresa
						</Link>{' '}
						— o acesso é liberado após aprovação da administração.{' '}
					</div>
					<Link to="/" className="mt-6 block text-center text-[10px] text-muted-foreground">
						Voltar ao início
					</Link>
				</div>
			</section>
		</div>
	);
}
