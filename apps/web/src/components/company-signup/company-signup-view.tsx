import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Building2, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { LoginEnergy } from '@/components/auth/login-energy';
import { Brand } from '@/components/brand';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { errorText } from '@/lib/ev';
import { MOBILITY_NETWORKS } from '@/data/mobility-networks';

export function CompanySignupView() {
	const [name, setName] = useState('');
	const [done, setDone] = useState(false);
	const [message, setMessage] = useState('');

	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (v) => {
			setMessage('');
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
				setDone(true);
			} catch (e) {
				setMessage(errorText(e));
				throw e;
			}
		},
	});

	return (
		<div className="auth-wrap">
			<section className="auth-art night-art">
				<div className="auth-art-content">
					<Link to="/">
						<Brand />
					</Link>
				</div>
				<LoginEnergy />
				<div className="auth-art-content pb-6">
					<span className="eyebrow !text-[#d4ee88]">CADASTRO DE OPERADOR</span>
					<h1 className="mt-5 max-w-[460px] text-[40px] font-extrabold leading-[1.18] tracking-[-.05em]">
						Sua rede no <span className="text-[#d4ee88]">centro</span> da inteligência comercial.
					</h1>
					<p className="mt-5 max-w-[360px] text-sm leading-relaxed text-[#c4ccd0]">
						Cadastre sua empresa de eletropostos. Após aprovação, você acessa CRM, campanhas, fidelidade e relatórios em um só lugar.
					</p>
					<ul className="mt-7 space-y-3 text-[11px] text-[#c4ccd0]">
						{['Aprovação manual pela administração', 'Dados isolados por empresa', 'Programa de fidelidade próprio'].map((t) => (
							<li key={t} className="flex items-center gap-2">
								<CheckCircle2 size={14} className="text-[#d4ee88]" /> {t}
							</li>
						))}
					</ul>
				</div>
				<div className="auth-art-content auth-art-footer flex items-center justify-between text-[10px] text-[#a7b1b9]">
					<span>Flashub © 2026</span>
					<span className="flex items-center gap-2">
						<ShieldCheck size={13} /> Dados protegidos por perfil
					</span>
				</div>
			</section>

			<section className="auth-form">
				<div className="auth-form-inner">
					{done ? (
						<div className="text-center">
							<span className="icon-box mx-auto mb-6 !h-14 !w-14 !rounded-2xl bg-accent text-accent-foreground">
								<CheckCircle2 size={26} />
							</span>
							<h2 className="text-2xl font-extrabold tracking-tight">Solicitação enviada!</h2>
							<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
								Recebemos o cadastro da sua rede. Nossa administração vai validar as
								informações e liberar o acesso pelo e-mail do responsável. Você já pode
								entrar com sua conta — o painel ficará disponível após a aprovação.
							</p>
							<Link to="/login" className="btn btn-primary mt-7 !text-sm">
								Ir para o acesso <ArrowRight size={16} />
							</Link>
							<button
								type="button"
								className="mt-3 block w-full text-center text-[10px] text-muted-foreground underline"
								onClick={() => {
									setDone(false);
									setName('');
									form.reset();
								}}
							>
								Cadastrar outra rede
							</button>
						</div>
					) : (
						<>
							<span className="icon-box mb-6">
								<Building2 size={21} />
							</span>
							<h2 className="text-3xl font-extrabold tracking-tight">Cadastre sua rede</h2>
							<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
								Preencha os dados da empresa e do responsável. A liberação acontece após
								aprovação da administração da Flashub.
							</p>

							<div className="mt-6 rounded-lg border border-border bg-secondary/40 p-4">
								<div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
									<Sparkles size={13} className="text-[#7a952b]" /> Comece a partir de uma rede de referência
								</div>
								<div className="flex flex-wrap gap-1.5">
									{MOBILITY_NETWORKS.map((n) => (
										<button
											key={n.name}
											type="button"
											onClick={() => setName(n.name)}
											className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${name === n.name ? 'border-[#d4ee88] bg-accent text-accent-foreground' : 'border-border bg-white hover:bg-secondary'}`}
											title={n.summary}
										>
											{n.name}
										</button>
									))}
								</div>
								<p className="mt-2 text-[9px] leading-relaxed text-muted-foreground">
									Lista informativa de redes do mercado. Não representa parceria ativa — o cadastro é da sua empresa.
								</p>
							</div>

							<form onSubmit={form.onSubmit} className="mt-6 grid gap-4">
								<input {...form.honeypotProps} />
								<label className="field">
									Nome da empresa / rede
									<input
										name="name"
										value={name}
										onChange={(e) => setName(e.target.value)}
										placeholder="Ex.: Tupi, Turbo Station, sua rede..."
										required
									/>
								</label>
								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<label className="field">
										CNPJ / documento
										<input name="document" placeholder="00.000.000/0001-00" />
									</label>
									<label className="field">
										E-mail de contato da empresa
										<input name="contact_email" type="email" placeholder="contato@empresa.com.br" />
									</label>
								</div>
								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<label className="field">
										Nome do responsável
										<input name="operator_name" autoComplete="name" placeholder="Quem vai gerenciar" required />
									</label>
									<label className="field">
										Telefone
										<input name="phone" autoComplete="tel" placeholder="(11) 99999-9999" />
									</label>
								</div>
								<label className="field">
									E-mail do responsável (será seu acesso)
									<input name="email" type="email" autoComplete="email" placeholder="voce@empresa.com.br" required />
								</label>
								<label className="field">
									Senha
									<input name="password" type="password" minLength={8} autoComplete="new-password" placeholder="Mínimo de 8 caracteres" required />
								</label>

								{Object.entries(form.fieldErrors).map(([key, text]) => (
									<p className="text-xs text-destructive" key={key}>{key}: {text}</p>
								))}
								{message && <div role="status" className="error-box">{message}</div>}

								<button className="btn btn-primary mt-2 !text-sm" disabled={form.isSubmitting}>
									{form.isSubmitting ? 'Enviando solicitação...' : 'Solicitar cadastro'}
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
						</>
					)}
				</div>
			</section>
		</div>
	);
}
