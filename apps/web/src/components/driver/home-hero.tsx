import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CalendarClock, Store } from 'lucide-react';
import { number } from '@/lib/ev';
import { benefitParams, energyFor, type Benefit } from '@/lib/benefits';
import type { Step } from '@/lib/home-step';
import type { Code } from './benefit-codes';
import { count, lacking, Networks, points, useWalletName, WalletMark } from './benefit-parts';

const to = (params: Record<string, string>) => '/motorista?' + new URLSearchParams(params);
const longDay = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
const PINS = 30;
let entered = false;

function Go({ href, children }: { href: string; children: ReactNode }) {
	return <Link className="home-go" to={href}>{children} <ArrowRight size={20} aria-hidden="true" /></Link>;
}

/** What to do now: one sentence and one button. */
export function HomeHero({ step, map, onVehicle }: { step: Step<Code> | null; map: ReactNode; onVehicle: () => void }) {
	const walletName = useWalletName();
	const { at } = useContext(Networks);
	const [enter] = useState(() => !entered);
	useEffect(() => { if (step) entered = true; }, [step]);

	if (!step) return <section className="home-hero on-dark" data-kind="wait" aria-busy="true"><p role="status">Vendo o que você pode fazer agora…</p></section>;

	if (step.kind === 'code') {
		const { code, more } = step;
		const place = [code.shop?.name, at(code.station, code.shop?.place || code.place)].filter(Boolean).join(', ');
		return (
			<section className="home-hero" data-kind="code" data-enter={enter || undefined}>
				<div className="home-say">
					<h1 className="duo">Seu código <em>está pronto.</em></h1>
					<p>É só mostrar no balcão.</p>
					<Go href={to({ aba: 'beneficios', codigo: code.id })}>Mostrar código</Go>
					{more > 0 && <Link className="home-link" to={to({ aba: 'beneficios', codigo: 'list' })}>Ver mais {count(more, 'código pronto', 'códigos prontos')}</Link>}
				</div>
				<div className="home-stub">
					<h2>{code.name}</h2>
					{place && <p><Store size={19} aria-hidden="true" /> {place}</p>}
					{code.until && <p><CalendarClock size={19} aria-hidden="true" /> Até {longDay.format(new Date(code.until + 'T12:00:00-03:00'))}</p>}
				</div>
			</section>
		);
	}

	if (step.kind === 'charge' || step.kind === 'first')
		return (
			<section className="home-hero on-dark" data-kind="map" data-enter={enter || undefined}>
				<div className="home-say">
					{step.kind === 'first' ? (
						<>
							<h1 className="duo">Sua primeira recarga <em>começa aqui.</em></h1>
							<p>Escolha um eletroposto perto de você. Nas redes participantes, a recarga vira pontos.</p>
						</>
					) : (
						<>
							<h1 className="duo">Sua próxima recarga <em>vale pontos.</em></h1>
							<p>Recarregue em uma rede participante e junte pontos para trocar por benefícios.</p>
						</>
					)}
					<Go href={to({ aba: 'mapa' })}>{step.kind === 'first' ? 'Encontrar eletroposto' : 'Explorar mapa'}</Go>
				</div>
				{map}
			</section>
		);

	const b = step.benefit;
	const href = to(benefitParams(b));
	const wallet = walletName(b.company);
	const energy = energyFor(b.missing, b.program);
	return (
		<section className="home-hero on-dark" data-kind={step.kind} data-enter={enter || undefined}>
			<div className="home-say">
				{step.kind === 'close' ? (
					<>
						<h1 className="duo">{lacking(b.missing)} <em>para o próximo.</em></h1>
						<p>{energy > 0 && <>São uns <b>{number(energy)} kWh</b> </>}{energy > 0 ? 'em' : 'Recarregue em'} {b.company ? <>qualquer eletroposto da <b>{wallet}</b>.</> : <>eletropostos das redes participantes.</>}</p>
						<Go href={to({ aba: 'mapa' })}>Ver onde recarregar</Go>
					</>
				) : step.kind === 'fits' ? (
					<>
						<h1 className="duo">Este benefício <em>já é seu.</em></h1>
						<p>{b.cost ? <>Seus pontos da {wallet} já cobrem este benefício.</> : 'Ele é grátis para você.'} O código sai quando você resgatar.</p>
						<Go href={href}>Ver benefício</Go>
					</>
				) : b.situation === 'car' ? (
					<>
						<h1 className="duo">Falta só <em>cadastrar o carro.</em></h1>
						<p>Seu saldo já cobre este benefício. Com o carro na Garagem, você pode resgatar.</p>
						<Link className="home-go" to="/motorista?aba=perfil&veiculo=1" onClick={onVehicle}>Cadastrar carro <ArrowRight size={20} aria-hidden="true" /></Link>
					</>
				) : (
					<>
						<h1 className="duo">Falta só <em>confirmar o e-mail.</em></h1>
						<p>Seu saldo já cobre este benefício. Abra o link que enviamos para liberar o resgate.</p>
						<Go href={href}>Ver benefício</Go>
					</>
				)}
			</div>
			<Goal b={b} wallet={wallet} close={step.kind === 'close'} href={href} />
		</section>
	);
}

function Goal({ b, wallet, close, href }: { b: Benefit; wallet: string; close: boolean; href: string }) {
	const { at } = useContext(Networks);
	const full = Math.min(PINS - 1, Math.floor((b.balance / b.cost) * PINS));
	return (
		<div className="home-goal">
			<div>
				<WalletMark company={b.company} />
				<h2>{close ? <Link to={href}>{b.name}</Link> : b.name}<small>{b.shop ? b.shop.name + ', ' + at(b.shop.station, b.shop.place) : wallet}</small></h2>
			</div>
			{close && (
				<div className="home-pins" role="img" aria-label={number(b.balance) + ' de ' + points(b.cost)}>
					{Array.from({ length: PINS }, (_, i) => <i key={i} data-on={i < full || undefined} />)}
				</div>
			)}
			<p>
				<span>{b.cost ? <>Custa <b>{points(b.cost)}</b></> : <b>Grátis</b>}</span>
				<span>{close ? 'Pontos da ' + wallet : b.cost > 0 && <>{b.left === 1 ? 'Sobra' : 'Sobram'} <b>{number(b.left)}</b> na {wallet}</>}</span>
			</p>
		</div>
	);
}
