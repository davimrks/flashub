import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Building2, CheckCircle2, House } from 'lucide-react';
import { HelpLinks, LegalNotice } from '@/components/auth/legal-notice';
import { LoginEnergy } from '@/components/auth/login-energy';
import type { MarkState } from '@/components/auth/mark-loop';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { errorText } from '@/lib/ev';
import { MOBILITY_NETWORKS } from '@/data/mobility-networks';

export function CompanySignupView() {
	const [name, setName] = useState('');
	const [second, setSecond] = useState(false);
	const [operators, setOperators] = useState<{ id: string; name: string; logo: string }[]>([]);
	useEffect(() => {
		pb.collection('station_operators')
			.getFullList<{ id: string; name: string; logo: string }>({
				fields: 'id,name,logo',
				filter: "logo != ''",
				requestKey: null,
			})
			.then(setOperators)
			.catch(() => setOperators([]));
	}, []);
	const [done, setDone] = useState(false);
	const [message, setMessage] = useState('');
	const [mark, setMark] = useState<MarkState>('idle');

	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (v) => {
			setMessage('');
			setMark('load');
			try {
				await pb.send('/api/ev/company-request', {
					method: 'POST',
					body: {
						name: v.name,
						document: v.document,
						contact_email: v.contact_email,
						operator_name: v.operator_name,
						email: v.email,
						phone: v.phone,
						password: v.password,
					},
					requestKey: null,
				});
				setMark('idle');
				setDone(true);
			} catch (e) {
				setMark('fail');
				setMessage(errorText(e));
				throw e;
			}
		},
	});

	return (
		<div className="auth-wrap access-page">
			<section className="auth-art night-art login-symbol" aria-label="Flashub">
				<LoginEnergy state={mark} />
				<Link to="/" className="access-home">
					<House size={18} /> Início
				</Link>
			</section>

			<section className="auth-form">
				<div className="auth-form-inner">
					{done ? (
						<div className="text-center">
							<span className="icon-box mx-auto mb-6 !h-14 !w-14 !rounded-2xl bg-accent text-accent-foreground">
								<CheckCircle2 size={26} />
							</span>
							<h2 className="duo text-3xl">Cadastro recebido, <em>agora é conosco.</em></h2>
							<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
								Recebemos o cadastro da sua rede. Nossa administração vai validar as informações e liberar o
								acesso pelo e-mail do responsável. Você já pode entrar com sua conta — o painel ficará
								disponível após a aprovação.
							</p>
							<Link to="/login" className="btn btn-primary mt-7 !text-sm">
								Ir para o acesso <ArrowRight size={16} />
							</Link>
							<button
								type="button"
								className="mt-3 block w-full text-center text-[10px] text-muted-foreground underline"
								onClick={() => {
									setDone(false);
									setSecond(false);
									setName('');
									form.reset();
								}}
							>
								Cadastrar outra rede
							</button>
						</div>
					) : (
						<>
							<span className="access-tag">
								<Building2 size={16} /> Operadora
							</span>
							<h1 className="duo">
								Cadastre <em>sua rede</em>
							</h1>
							<p className="mt-3" aria-live="polite">
								{second ? '2 de 2 · Quem vai gerenciar a rede?' : '1 de 2 · Qual é o nome da sua empresa?'}
							</p>
							<progress
								className="signup-progress"
								value={second ? 2 : 1}
								max={2}
								aria-label="Etapa do cadastro"
							/>
							<form
								className="mt-6 grid gap-4"
								onSubmit={(e) => {
									if (!second) {
										e.preventDefault();
										if (!name.trim()) return;
										setSecond(true);
										requestAnimationFrame(() =>
											document.querySelector<HTMLInputElement>('[name=operator_name]')?.focus(),
										);
										return;
									}
									void form.onSubmit(e);
								}}
							>
								<input {...form.honeypotProps} />
								<div hidden={second}>
									<details className="network-chooser">
										<summary>
											Procurar minha rede <span>Opcional</span>
										</summary>
										<p>Escolha para preencher o nome ou digite abaixo. A lista não indica parceria.</p>
										<div className="network-grid">
											{MOBILITY_NETWORKS.map((n) => {
												const title = n.name === 'Yellot' ? 'YellotMob' : n.name;
												const found = operators.find((o) => o.name.toLowerCase() === title.toLowerCase());
												return (
													<button
														type="button"
														key={title}
														aria-pressed={name === title}
														onClick={() => setName(title)}
													>
														{found ? (
															<img
																src={pb.files.getURL(
																	{ ...found, collectionName: 'station_operators' },
																	found.logo,
																)}
																alt=""
																loading="lazy"
															/>
														) : (
															<span>{title.slice(0, 2).toUpperCase()}</span>
														)}
														{title}
													</button>
												);
											})}
										</div>
									</details>
									<div className="grid gap-4">
										<label className="field">
											Nome da empresa / rede
											<input
												name="name"
												value={name}
												onChange={(e) => setName(e.target.value)}
												placeholder="Ex.: Rede Central"
												pattern=".*\S.*"
												required
											/>
										</label>
										<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
											<label className="field">
												CNPJ ou documento (opcional)
												<input name="document" placeholder="00.000.000/0001-00" />
											</label>
											<label className="field">
												E-mail comercial (opcional)
												<input name="contact_email" type="email" placeholder="contato@empresa.com.br" />
											</label>
										</div>
									</div>
								</div>
								<fieldset hidden={!second} disabled={!second} className="company-person">
									<button type="button" className="review-company" onClick={() => setSecond(false)}>
										<Building2 size={18} />
										{name}
										<span>Editar</span>
									</button>
									<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
										<label className="field">
											Nome do responsável
											<input
												name="operator_name"
												autoComplete="name"
												placeholder="Quem vai gerenciar"
												required
											/>
										</label>
										<label className="field">
											Telefone (opcional)
											<input name="phone" autoComplete="tel" placeholder="(11) 99999-9999" />
										</label>
									</div>
									<label className="field">
										E-mail para entrar no painel
										<input
											name="email"
											type="email"
											autoComplete="email"
											placeholder="voce@empresa.com.br"
											required
										/>
									</label>
									<label className="field">
										Senha
										<input
											name="password"
											type="password"
											minLength={8}
											autoComplete="new-password"
											placeholder="Mínimo de 8 caracteres"
											required
										/>
									</label>

									<small>
										Após o envio, a equipe Flashub analisa sua solicitação antes de liberar o painel. Use o
										e-mail do responsável para acessar.
									</small>
									<LegalNotice />
								</fieldset>
								{Object.entries(form.fieldErrors).map(([key, text]) => (
									<p className="text-xs text-destructive" key={key}>
										{key}: {text}
									</p>
								))}
								{message && (
									<div role="status" className="error-box">
										{message}
									</div>
								)}

								<button className="btn btn-primary mt-2 !text-sm" disabled={form.isSubmitting}>
									{!second
										? 'Continuar'
										: form.isSubmitting
											? 'Enviando solicitação...'
											: 'Solicitar cadastro'}
									<ArrowRight size={16} />
								</button>
							</form>

							<div className="mt-6 text-center text-xs text-muted-foreground">
								Já tem conta?{' '}
								<Link to="/login" className="font-bold text-foreground underline">
									Entrar
								</Link>
							</div>
							<Link to="/" className="mt-6 block text-center text-[10px] text-muted-foreground">
								Voltar à visão geral
							</Link>
							<HelpLinks />
						</>
					)}
				</div>
			</section>
		</div>
	);
}
