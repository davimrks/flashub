import './manager.css';
import { useEffect, useState, type FormEvent } from 'react';
import { BadgePercent, Coins, Minus, Plus, Wallet, Zap } from 'lucide-react';
import { errorText, evAction, money, number } from '@/lib/ev';
import { totals, type LoyaltyPrize, type Prize, type PrizeKind } from '@/lib/loyalty';
import { operatorColor } from '../driver/reward-cards';
import { StampCard } from './card';

type Rules = { total: number; kind: PrizeKind; value: number; name: string; days: number; cost: number };
type Managed = {
	card: (Rules & { id: string; active: boolean; prize: Prize }) | null;
	name: string;
	stats: { open: number; almost: number; waiting: number; used: number; cost: number };
};
export type ManagedPrize = Pick<LoyaltyPrize, 'id' | 'code' | 'until' | 'state' | 'finished'> & { label: string; driver: string };

const kinds = [
	{ kind: 'free', label: 'Recarga grátis', icon: Zap, field: 'Limite em kWh', hint: 'Deixe vazio para não ter limite.', short: () => 'Grátis' },
	{ kind: 'discount', label: 'Desconto na recarga', icon: BadgePercent, field: 'Desconto em %', hint: '', short: (v: number) => number(v) + '%' },
	{ kind: 'balance', label: 'Saldo na operadora', icon: Wallet, field: 'Valor em R$', hint: '', short: (v: number) => 'R$ ' + number(v) },
	{ kind: 'points', label: 'Pontos extras', icon: Coins, field: 'Quantidade de pontos', hint: 'Caem direto na carteira da rede, sem código.', short: (v: number) => '+' + number(v) },
] as const;
const starting: Record<PrizeKind, number> = { free: 30, discount: 15, balance: 20, points: 200, product: 0 };

/** The prize as the driver will read it, while the form is still open. */
function draftPrize({ kind, value, name }: Rules): Prize {
	const label = {
		free: 'Recarga grátis' + (value ? ' de até ' + number(value) + ' kWh' : ''),
		discount: number(value) + '% de desconto na recarga',
		balance: 'R$ ' + number(value) + ' de saldo',
		points: number(value) + (value === 1 ? ' ponto extra' : ' pontos extras'),
		product: (name.trim() || 'seu produto') + ' grátis',
	}[kind];
	return { kind, value, name, label, short: kinds.find((k) => k.kind === kind)?.short(value) ?? 'Grátis' };
}

/** Where a network or a shop sets up its loyalty card. */
export function LoyaltyManager({ merchant, company, onSaved }: { merchant?: string; company?: string; onSaved?: () => void }) {
	const shop = !!merchant;
	const [data, setData] = useState<Managed>();
	const [rules, setRules] = useState<Rules>({ total: 10, kind: shop ? 'product' : 'free', value: shop ? 0 : starting.free, name: '', days: 30, cost: 0 });
	const [color, setColor] = useState<string>();
	const [busy, setBusy] = useState(true);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [revision, reload] = useState(0);
	const change = (next: Partial<Rules>) => { setRules((r) => ({ ...r, ...next })); setNotice(''); };

	useEffect(() => {
		let active = true;
		setBusy(true);
		evAction('loyalty_manage', shop ? { merchant } : {})
			.then((result) => {
				if (!active) return;
				const next = result as unknown as Managed;
				setData(next);
				if (next.card) {
					const { total, kind, value, name, days, cost } = next.card;
					setRules({ total, kind, value, name, days, cost });
				}
			})
			.catch((e) => { if (active) setError(/não reconhecida/.test(errorText(e)) ? 'O cartão fidelidade ainda não está ligado neste servidor.' : errorText(e)); })
			.finally(() => { if (active) setBusy(false); });
		return () => { active = false; };
	}, [merchant, shop, revision]);
	useEffect(() => {
		if (shop) return;
		let active = true;
		evAction('operator_brands')
			.then((result) => { if (active) setColor((result.brands as { company: string; color?: string }[]).find((b) => b.company === company)?.color); })
			.catch(() => {});
		return () => { active = false; };
	}, [shop, company]);

	async function save(active: boolean, done: string) {
		setBusy(true);
		setError('');
		setNotice('');
		try {
			// Pausing keeps what is published, not what is being typed.
			const { total, kind, value, name, days, cost } = active || !data?.card ? rules : data.card;
			await evAction('loyalty_save', { total, kind, value, name, days, cost, active, ...(shop && { merchant }) });
			setNotice(done);
			reload((n) => n + 1);
			onSaved?.();
		} catch (e) {
			setError(errorText(e));
			setBusy(false);
		}
	}
	const submit = (event: FormEvent) => {
		event.preventDefault();
		void save(true, data?.card?.active ? 'Mudanças salvas. Quem já começou um cartão termina com a regra antiga.' : 'Cartão publicado. Já dá para juntar carimbos.');
	};

	if (!data) return error ? <p className="error-box" role="alert">{error} <button className="btn" onClick={() => { setError(''); reload((n) => n + 1); }}>Tentar de novo</button></p> : <p role="status">Abrindo o cartão…</p>;
	const live = data.card?.active;
	const chosen = kinds.find((k) => k.kind === rules.kind);
	const unit = shop ? 'visitas' : 'recargas';
	const { stats } = data;
	return (
		<div className="loym">
			{error && <p className="error-box" role="alert">{error}</p>}
			<p role="status" className={notice ? 'success-box' : undefined}>{notice}</p>
			<div className="loym-main">
				<form className="loym-form" onSubmit={submit}>
					<fieldset disabled={busy}>
						<h2>{live ? 'Cartão publicado' : data.card ? 'Cartão pausado' : 'Crie o cartão'}</h2>
						<div className="loym-count" role="group" aria-label={'Número de ' + unit}>
							<span>{shop ? 'Visitas' : 'Recargas'} para ganhar</span>
							<button type="button" aria-label={'Menos ' + unit} disabled={rules.total <= totals.min} onClick={() => change({ total: rules.total - 1 })}><Minus size={20} aria-hidden="true" /></button>
							<strong aria-live="polite">{rules.total}</strong>
							<button type="button" aria-label={'Mais ' + unit} disabled={rules.total >= totals.max} onClick={() => change({ total: rules.total + 1 })}><Plus size={20} aria-hidden="true" /></button>
						</div>
						{shop ? (
							<label className="loym-field">Produto do prêmio
								<input required maxLength={60} value={rules.name} placeholder="Ex.: Café" onChange={(e) => change({ name: e.target.value })} />
							</label>
						) : (
							<fieldset className="loym-kinds">
								<legend>Prêmio</legend>
								{kinds.map(({ kind, label, icon: Icon }) => (
									<label key={kind}>
										<input type="radio" name="kind" checked={rules.kind === kind} onChange={() => change({ kind, value: data.card?.kind === kind ? data.card.value : starting[kind] })} />
										<Icon size={20} aria-hidden="true" /> {label}
									</label>
								))}
							</fieldset>
						)}
						<div className="loym-pair">
							{chosen && (
								<label className="loym-field">{chosen.field}
									<input type="number" inputMode="decimal" min={chosen.kind === 'free' ? 0 : chosen.kind === 'balance' ? 0.01 : 1} max={chosen.kind === 'discount' ? 100 : undefined} step={chosen.kind === 'points' ? 1 : 'any'} required={chosen.kind !== 'free'} value={rules.value || ''} onChange={(e) => change({ value: Number(e.target.value) })} />
									{chosen.hint && <small>{chosen.hint}</small>}
								</label>
							)}
							<label className="loym-field">Prazo para usar o prêmio, em dias
								<input type="number" inputMode="numeric" min={1} max={365} step={1} required value={rules.days || ''} onChange={(e) => change({ days: Number(e.target.value) })} />
							</label>
							<label className="loym-field">Custo de cada prêmio, em R$
								<input type="number" inputMode="decimal" min={0} step="any" value={rules.cost || ''} placeholder="0" onChange={(e) => change({ cost: Number(e.target.value) })} />
								<small>Só você vê. Serve para somar o gasto.</small>
							</label>
						</div>
						<div className="loym-actions">
							<button className="btn btn-primary">{busy ? 'Salvando…' : live ? 'Salvar mudanças' : 'Publicar cartão'}</button>
							{live && <button type="button" className="btn" onClick={() => void save(false, 'Cartão pausado. Os carimbos e os prêmios já ganhos continuam guardados.')}>Pausar cartão</button>}
						</div>
					</fieldset>
				</form>
				<aside className="loym-side">
					<h3>O motorista vê assim</h3>
					<StampCard card={{ owner: shop ? 'shop' : 'network', name: data.name, total: rules.total, done: Math.min(3, rules.total - 1), prize: draftPrize(rules), stamps: [] }} color={shop ? undefined : operatorColor(color, data.name)} />
					<p>{shop
						? 'O caixa digita o código do cliente no Balcão depois do consumo. Vale um carimbo por dia.'
						: rules.kind === 'points'
							? 'O carimbo entra quando a recarga é confirmada. Se a recarga for cancelada, o carimbo sai.'
							: 'O carimbo entra quando a recarga é confirmada. No prêmio, você confere o código em Resgates e aplica no seu sistema. O Flashub não inicia nem paga recargas.'}</p>
				</aside>
			</div>
			<dl className="loym-stats">
				<div><dt>Cartões em andamento</dt><dd>{number(stats.open)}</dd></div>
				<div><dt>Falta um carimbo</dt><dd>{number(stats.almost)}</dd></div>
				<div><dt>Prêmios esperando uso</dt><dd>{number(stats.waiting)}</dd></div>
				<div><dt>Prêmios usados em 30 dias</dt><dd>{number(stats.used)}</dd></div>
				<div><dt>Custo em 30 dias</dt><dd>{money(stats.cost)}</dd></div>
			</dl>
		</div>
	);
}
