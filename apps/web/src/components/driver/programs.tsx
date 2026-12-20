import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { Zap, Building2, Check, ArrowRight, Plug, Sparkles, Info, Gift } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { Link } from 'react-router';
import { evAction, errorText, number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';


export function DriverPrograms({ workspace, onConnect }: { workspace: WorkspaceData; onConnect: () => void }) {
	const r = workspace.records;
	const revalidator = useRevalidator();
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');

	const general = r.programs.find((p) => p.scope === 'general' && p.status === 'active');
	const operatorPrograms = r.programs.filter((p) => p.scope === 'operator' && p.status === 'active');
	const generalWallet = r.wallets.find((w) => w.scope === 'general');
	const enrolled = !!generalWallet;
	const generalBalance = r.wallets.filter((w) => w.scope === 'general').reduce((t, w) => t + Number(w.balance || 0), 0);

	async function joinGeneral() {
		if (!general) return;
		setBusy('general');
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program: general.id });
			setNotice('Você está participando do FlashMob Rewards! Suas próximas recargas elegíveis pontuarão automaticamente.');
			revalidator.revalidate();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	async function joinOperator(programId: string) {
		setBusy(programId);
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program: programId });
			setNotice('Vínculo criado! Você agora participa deste programa do operador.');
			revalidator.revalidate();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	return (
		<>
			<h1 className="page-title">Programas</h1>
			<p className="page-subtitle mb-6">
				Escolha onde ganhar pontos a cada recarga.
			</p>

			{error && <p className="error-box mb-4">{error}</p>}
			{notice && <p className="success-box mb-4" role="status">{notice}</p>}

			<Link className="btn mb-4" to="/motorista?aba=beneficios"><Gift size={16}/>Explorar benefícios<ArrowRight size={16}/></Link>
					{/* ===== FlashMob Rewards (general) ===== */}
					{general && (
						<section className="rewards-balance program-pass">
							
							<div className="relative program-info">
								<div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-[#c2ef32]">
									<Zap size={15} /> FlashMob Rewards
								</div>
								<p className="mt-5 text-xs text-[#aebbc3]">Saldo geral</p>
								<p className="mt-2 text-[42px] font-extrabold tracking-[-.05em]">
									{number(generalBalance)} <span className="text-lg font-medium text-[#aebbc3]">pontos</span>
								</p>
								<div className="program-join mt-5 flex flex-wrap items-center justify-between gap-3">
									<p className="text-[11px] text-[#aebbc3]">
										{enrolled
											? 'Recargas em todas as redes geram pontos para o FlashMob Rewards.'
											: 'Participe para somar pontos de todas as operadoras.'}
									</p>
									{enrolled ? (
										<span className="badge badge-green"><Check size={13} /> Participando</span>
									) : (
										<button className="btn btn-primary" disabled={busy === 'general'} onClick={joinGeneral}>
											{busy === 'general' ? 'Participando...' : <>Participar <ArrowRight size={14} /></>}
										</button>
									)}
								</div>
								<div className="program-rules mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
									<div>
										<p className="text-[10px] text-[#aebbc3]">A cada kWh</p>
										<strong className="mt-1 block text-lg">{number(general.points_per_kwh)} {Number(general.points_per_kwh) === 1 ? 'ponto' : 'pontos'}</strong>
									</div>
									<div>
										<p className="text-[10px] text-[#aebbc3]">Validade dos pontos</p>
										<strong className="mt-1 block text-lg">{general.validity_days ? `${general.validity_days} dias` : 'Sem expiração'}</strong>
									</div>
								</div>
							</div>
						</section>
					)}

					{/* ===== Operator programs ===== */}
					<h3 className="prog-section-eyebrow"><Building2 size={14} /> Programas por operadora</h3>
					<p className="mb-5 flex items-start gap-2 text-[10px] leading-relaxed text-muted-foreground">
						<Info size={14} className="mt-0.5 shrink-0" />
						Conecte sua conta à operadora para ganhar pontos no programa dela.
					</p>

					{operatorPrograms.length ? (
						<div className="grid gap-4 sm:grid-cols-2">
							{operatorPrograms.map((p) => {
								const wallet = r.wallets.find((w) => w.program === p.id && w.user === workspace.user?.id);
								const linked = !!wallet;
								return (
									<article key={p.id} className="panel p-5">
										<div className="flex items-center justify-between">
											<span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-[#698a21]"><Building2 size={20} /></span>
											{linked ? (
												<span className="badge badge-green"><Check size={12} /> Participando</span>
											) : (
												<span className="badge badge-orange">Não vinculado</span>
											)}
										</div>
										<h3 className="mt-4 text-base font-extrabold tracking-tight">{p.name}</h3>
										<p className="mt-2 text-xs leading-relaxed text-muted-foreground">
											{p.tiers ? 'Programa do operador com níveis e recompensas próprios.' : 'Programa próprio do operador. Pontos exclusivos e benefícios financiados por ele.'}
										</p>
										<div className="mt-4 grid grid-cols-2 gap-3 text-[10px]">
											<div className="rounded-lg bg-secondary/50 p-2.5">
												<p className="text-muted-foreground">Pontuação</p>
												<strong className="mt-1 block text-sm">{number(p.points_per_kwh)} pts/kWh</strong>
											</div>
											<div className="rounded-lg bg-secondary/50 p-2.5">
												<p className="text-muted-foreground">Validade</p>
												<strong className="mt-1 block text-sm">{p.validity_days ? `${p.validity_days} dias` : 'Sem expiração'}</strong>
											</div>
										</div>

										{linked ? (
											<div className="mt-4 flex items-center justify-between rounded-lg border border-dashed border-border px-4 py-3">
												<span className="text-[10px] font-semibold text-muted-foreground">Seu saldo</span>
												<strong className="text-lg font-extrabold">{number(wallet!.balance)} pts</strong>
											</div>
										) : (
											<div className="mt-4 program-link-hint">Participe do programa ou conecte sua conta para começar a pontuar.</div>
										)}

										<div className="mt-4 flex gap-2">
											{linked ? (
												<button className="btn flex-1" onClick={onConnect}>
													<Plug size={14} /> Ver em conexões
												</button>
											) : (
												<>
													<button className="btn btn-primary flex-1" disabled={busy === p.id} onClick={() => joinOperator(p.id)}>
														{busy === p.id ? 'Vinculando...' : 'Participar'}
													</button>
													<button className="btn" onClick={onConnect}>
														Minhas conexões
													</button>
												</>
											)}
										</div>
									</article>
								);
							})}
						</div>
					) : (
						<section className="panel">
							<EmptyState
								title="Nenhum programa de operador disponível"
								description="Os programas dos operadores participantes aparecerão aqui quando estiverem ativos."
							/>
						</section>
					)}

					{/* ===== Campaigns reminder ===== */}
					{r.campaigns.filter((c) => c.status === 'active').length > 0 && (
						<section className="panel mt-6 p-5">
							<div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
								<Sparkles size={14} /> Campanhas ativas
							</div>
							<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
								Veja no Início as campanhas que oferecem pontos extras por tempo limitado.
							</p>
						</section>
					)}
		</>
	);
}
