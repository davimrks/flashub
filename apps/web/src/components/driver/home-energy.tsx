import { useState, type ReactNode } from 'react';
import { ArrowRight, Gift, Trophy, Zap } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { money, number, type EvRecord } from '@/lib/ev';
import { energyFacts, priceOf, weekdayOf } from '@/lib/energy';

const zone = 'America/Sao_Paulo';
const short = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: zone });
const tick = (v: string) => short.format(new Date(v)).replace(' de ', ' ').replace('.', '');
const stamp = (v: string) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: zone });
const SHOWN = 12;
const week = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const ahead = [
	[Zap, 'Seus kWh aparecem aqui', 'Data, energia e valor de cada recarga'],
	[Gift, 'Os pontos viram benefícios', 'Você troca por ofertas nos comércios parceiros'],
	[Trophy, 'Você entra no ranking', 'Compare suas recargas com as de outros motoristas'],
] as const;

/** From the smallest to the largest, with a dot on the average and another on the bar in use. */
function Range({ range, average, now, show }: { range: { min: number; max: number }; average: number; now?: number | null; show: (n: number) => ReactNode }) {
	const min = show(range.min);
	const max = show(range.max);
	if (min === max) return <p className="charge-mark">Sempre igual</p>;
	const at = (n: number) => ({ left: (100 * (n - range.min)) / (range.max - range.min) + '%' });
	return (
		<div className="charge-mark">
			<div className="charge-range" aria-hidden="true"><i style={at(average)} />{now != null && <i data-now style={at(now)} />}</div>
			<p><span><span className="sr-only">De </span>{min}</span><span><span className="sr-only">a </span>{max}</span></p>
		</div>
	);
}

export function HomeEnergy({ programs, charges }: { programs: EvRecord[]; charges: EvRecord[] }) {
	const [selected, setSelected] = useState('');
	const [hover, setHover] = useState('');
	if (!charges.length)
		return (
			<section className="home-energy">
				<header><h2>Depois da primeira recarga</h2></header>
				{ahead.map(([Icon, title, text]) => (
					<div className="home-row" key={title}>
						<span className="network-mark home-ahead" aria-hidden="true"><Icon size={19} /></span>
						<span><b>{title}</b><small>{text}</small></span>
					</div>
				))}
			</section>
		);

	const latest = [...charges].sort((a, b) => Date.parse(b.occurred) - Date.parse(a.occurred));
	const recent = latest.slice(0, SHOWN).reverse();
	const facts = energyFacts(latest as unknown as Parameters<typeof energyFacts>[0]);
	const active = recent.find((s) => s.id === (hover || selected));
	const max = Math.max(1, ...recent.map((s) => s.kwh));
	const day = facts.day ?? 'Ainda sem um dia fixo';
	const clear = () => { setHover(''); setSelected(''); };
	const name = (s: EvRecord) => programs.find((p) => p.company === s.company && p.scope === 'operator')?.name || 'Operadora';
	return (
		<section className="home-energy charge-summary">
			<header>
				<h2>Sua energia</h2>
				<Dialog>
					<DialogTrigger className="home-link">Ver histórico <ArrowRight size={18} aria-hidden="true" /></DialogTrigger>
					<DialogContent className="charge-detail">
						<DialogTitle>Recargas confirmadas</DialogTitle>
						<DialogDescription>{latest.length} {latest.length === 1 ? 'recarga' : 'recargas'} · {number(facts.kwh)} kWh · {money(facts.amount)}</DialogDescription>
						<dl className="charge-averages">
							<div><dt>Média por recarga</dt><dd>{number(facts.averageKwh)} kWh</dd></div>
							<div><dt>Gasto médio</dt><dd>{money(facts.averageAmount)}</dd></div>
							<div><dt>Dia em que mais recarrega</dt><dd>{day}</dd></div>
						</dl>
						<ol>
							{latest.map((s) => (
								<li key={s.id}>
									<span>{name(s)}<small>{stamp(s.occurred)}</small></span>
									<strong>{number(s.kwh)} kWh<small>{money(s.amount)}</small></strong>
								</li>
							))}
						</ol>
					</DialogContent>
				</Dialog>
			</header>
			<div className="charge-now" aria-live="polite">
				<strong>{number(active ? active.kwh : facts.kwh)} <small>kWh</small></strong>
				<p>
					<b>{active ? (active.id === latest[0].id ? 'Última recarga' : 'Recarga') : facts.count === 1 ? 'Total em 1 recarga' : 'Total em ' + facts.count + ' recargas'}</b>
					{active ? <><span>{stamp(active.occurred)}</span><span>{money(active.amount)} em {name(active)}</span></> : <span>{money(facts.amount)} no total</span>}
				</p>
			</div>
			<div className="charge-bars" role="group" aria-label={'Energia por recarga, ' + recent.length + ' mais recentes'} data-many={recent.length > 6 || undefined} onPointerLeave={clear}>
				{recent.map((s) => (
					<button
						key={s.id}
						aria-label={stamp(s.occurred) + ' · ' + number(s.kwh) + ' kWh · ' + money(s.amount)}
						aria-current={s.id === latest[0].id ? 'true' : undefined}
						aria-pressed={s.id === active?.id}
						onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(s.id); }}
						onClick={() => setSelected(selected === s.id ? '' : s.id)}
						onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setHover(s.id); }}
						onBlur={clear}
					>
						<span style={{ height: Math.max(3, (100 * s.kwh) / max) + '%' }} />
						<small aria-hidden="true">{s.id === latest[0].id ? 'Última' : tick(s.occurred)}</small>
					</button>
				))}
			</div>
			{latest.length > SHOWN && <p className="charge-note">Últimas {SHOWN} recargas</p>}
			{facts.count > 1 && (
				<dl className="charge-facts">
					<div>
						<dt>Média por recarga</dt>
						<dd>{number(facts.averageKwh)} kWh</dd>
						{facts.kwhRange && <dd><Range range={facts.kwhRange} average={facts.averageKwh} now={active && Number(active.kwh)} show={(n) => number(n) + ' kWh'} /></dd>}
					</div>
					<div>
						<dt>Dia em que mais recarrega</dt>
						<dd data-none={!facts.day || undefined}>{day}</dd>
						<dd>
							<div className="charge-mark">
								<div className="charge-week" aria-hidden="true">
									{week.map((letter, i) => <i key={i} data-most={i === facts.dayIndex || undefined} data-now={(active && weekdayOf(active.occurred) === i) || undefined}>{letter}</i>)}
								</div>
								{facts.day && <p>{facts.dayCount} de {facts.count} recargas</p>}
							</div>
						</dd>
					</div>
					{facts.pricePerKwh !== null && facts.priceRange && (
						<div>
							<dt>Preço médio do kWh</dt>
							<dd>{money(facts.pricePerKwh)}</dd>
							<dd><Range range={facts.priceRange} average={facts.pricePerKwh} now={active && priceOf(active as unknown as Parameters<typeof priceOf>[0])} show={money} /></dd>
						</div>
					)}
				</dl>
			)}
		</section>
	);
}
