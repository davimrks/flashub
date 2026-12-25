import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { number, type EvRecord } from '@/lib/ev';
import { benefitParams, energyFor, type Benefit } from '@/lib/benefits';
import { deadline, type Step } from '@/lib/home-step';
import type { Code } from './benefit-codes';
import { count, lacking, points, useWalletName, WalletMark } from './benefit-parts';

const to = (params: Record<string, string>) => '/motorista?' + new URLSearchParams(params);
const longDay = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
const companyOf = (program: EvRecord): string => (program.scope === 'operator' ? program.company : '');
/** The network already shows in the mark, so only the place is left. */
const spot = (place?: string) => place?.split(' · ').at(-1);
const LISTED = 3;
let entered = false;

function Go({ href, children, onClick }: { href: string; children: ReactNode; onClick?: () => void }) {
	return <Link className="home-go" to={href} onClick={onClick}>{children} <ArrowRight size={20} aria-hidden="true" /></Link>;
}

/** What to do now: one sentence and one button, with the proof beside it. */
export function HomeHero({ step, now, map, onVehicle, onRetry }: { step: Step<Code> | null; now: number; map: ReactNode; onVehicle: () => void; onRetry: () => void }) {
	const walletName = useWalletName();
	const [enter] = useState(() => !entered);
	useEffect(() => { if (step) entered = true; }, [step]);

	if (!step) return <section className="home-hero on-dark" data-kind="wait" aria-busy="true"><p role="status">Vendo o que você pode fazer agora…</p></section>;

	const hero = (say: ReactNode, proof?: ReactNode) => (
		<section className={step.kind === 'code' || step.kind === 'prize' ? 'home-hero' : 'home-hero on-dark'} data-kind={step.kind === 'prize' ? 'code' : step.kind} data-enter={enter || undefined}>
			<div className="home-say">{say}</div>
			{proof}
		</section>
	);
	const voucher = (b: Benefit) => <Goal b={b} wallet={walletName(b.company)} href={to(benefitParams(b))} />;
	const mapLink = to({ aba: 'mapa' });

	switch (step.kind) {
		case 'code': {
			const { code, more } = step;
			const end = code.until ? new Date(code.until + 'T12:00:00-03:00') : null;
			const last = deadline(end?.toISOString(), now);
			const soon = last === 'Termina hoje' || last === 'Termina amanhã';
			const place = code.shop ? spot(code.shop.place) : code.place;
			return hero(
				<>
					<h1 className="duo">Seu código <em>está pronto.</em></h1>
					<p>É só mostrar no balcão.</p>
					<Go href={to({ aba: 'beneficios', codigo: code.id })}>Mostrar código</Go>
					{more > 0 && <Link className="home-link" to={to({ aba: 'beneficios', codigo: 'list' })}>Ver mais {count(more, 'código pronto', 'códigos prontos')}</Link>}
				</>,
				<div className="home-stub">
					<header>
						<WalletMark company={code.company} />
						<div>
							<h2>{code.name}</h2>
							{code.shop && <p>{code.shop.name}</p>}
							{place && <p>{place}</p>}
						</div>
					</header>
					{end && <p className="home-until" data-soon={soon || undefined}>{soon ? last : 'Vale até ' + longDay.format(end)}</p>}
				</div>,
			);
		}
		case 'prize': {
			const { prize, more } = step;
			const last = deadline(prize.until + 'T12:00:00-03:00', now);
			const soon = last === 'Termina hoje' || last === 'Termina amanhã';
			return hero(
				<>
					<h1 className="duo">Cartão completo, <em>prêmio seu.</em></h1>
					<p>Você juntou os {prize.total} carimbos. O código sai quando você resgatar.</p>
					<Go href={to({ aba: 'beneficios' })}>Ver prêmio</Go>
					{more > 0 && <Link className="home-link" to={to({ aba: 'beneficios' })}>Ver mais {count(more, 'prêmio pronto', 'prêmios prontos')}</Link>}
				</>,
				<div className="home-stub">
					<header>
						{prize.company && <WalletMark company={prize.company} />}
						<div>
							<h2>{prize.prize.label}</h2>
							<p>{prize.name}</p>
							{prize.place && <p>{prize.place}</p>}
						</div>
					</header>
					<p className="home-until" data-soon={soon || undefined}>{soon ? last : 'Vale até ' + longDay.format(new Date(prize.until + 'T12:00:00-03:00'))}</p>
				</div>,
			);
		}
		case 'error':
			return hero(
				<>
					<h1 className="duo">Não deu para ver <em>seus benefícios.</em></h1>
					<p>Seus pontos continuam guardados. Confira a conexão e tente de novo.</p>
					<button className="home-go" onClick={onRetry}>Tentar de novo <ArrowRight size={20} aria-hidden="true" /></button>
				</>,
			);
		case 'fits': {
			const { benefit: b, more } = step;
			return hero(
				<>
					<h1 className="duo">Este benefício <em>já é seu.</em></h1>
					<p>{b.cost ? <>Seus pontos da {walletName(b.company)} já cobrem este benefício.</> : 'Ele é grátis para você.'} O código sai quando você resgatar.</p>
					<Go href={to(benefitParams(b))}>Ver benefício</Go>
					{more > 0 && <Link className="home-link" to={to({ aba: 'beneficios' })}>Ver mais {number(more)} que {more === 1 ? 'cabe' : 'cabem'} no saldo</Link>}
				</>,
				voucher(b),
			);
		}
		case 'unlock': {
			const { benefit: b, needs } = step;
			const garage = <Go href="/motorista?aba=perfil&veiculo=1" onClick={onVehicle}>Cadastrar carro</Go>;
			return hero(
				needs === 'both' ? (
					<>
						<h1 className="duo">Faltam <em>dois passos.</em></h1>
						<p>Seu saldo já cobre este benefício.</p>
						<ol className="home-steps"><li>Cadastrar o carro</li><li>Confirmar o e-mail</li></ol>
						{garage}
					</>
				) : needs === 'car' ? (
					<>
						<h1 className="duo">Falta só <em>cadastrar o carro.</em></h1>
						<p>Seu saldo já cobre este benefício. Com o carro na Garagem, você pode resgatar.</p>
						{garage}
					</>
				) : (
					<>
						<h1 className="duo">Falta só <em>confirmar o e-mail.</em></h1>
						<p>Seu saldo já cobre este benefício. Abra o link que enviamos para liberar o resgate.</p>
						<Go href={to(benefitParams(b))}>Ver benefício</Go>
					</>
				),
				voucher(b),
			);
		}
		case 'close': {
			const b = step.benefit;
			const energy = energyFor(b.missing, b.program);
			return hero(
				<>
					<h1 className="duo">{lacking(b.missing)} <em>para o próximo.</em></h1>
					<p>{energy > 0 && <>São uns <b>{number(energy)} kWh</b> </>}{energy > 0 ? 'em' : 'Recarregue em'} {b.company ? <>qualquer eletroposto da <b>{walletName(b.company)}</b>.</> : <>eletropostos das redes participantes.</>}</p>
					<Go href={mapLink}>Ver onde recarregar</Go>
				</>,
				voucher(b),
			);
		}
		case 'far': {
			const b = step.benefit;
			return hero(
				<>
					<h1 className="duo">Você já tem {points(b.balance)}. <em>Continue juntando.</em></h1>
					<p>Cada recarga {b.company ? <>na <b>{walletName(b.company)}</b></> : 'nas redes participantes'} aproxima você deste benefício.</p>
					<Go href={mapLink}>Ver onde recarregar</Go>
				</>,
				voucher(b),
			);
		}
		case 'kept':
			return hero(
				<>
					<h1 className="duo">Seus pontos <em>estão guardados.</em></h1>
					<p>Não há benefício para trocar agora. Quando houver, ele aparece aqui.</p>
					<Go href={to({ aba: 'programas' })}>Ver programas</Go>
				</>,
				<Programs rows={step.balances.map(({ program, balance }) => ({ program, text: points(balance) }))} />,
			);
		case 'join':
			return hero(
				<>
					<h1 className="duo">Escolha onde <em>juntar pontos.</em></h1>
					<p>Você já recarrega. Entre em um programa para as próximas recargas renderem.</p>
					<Go href={to({ aba: 'programas' })}>Ver programas</Go>
				</>,
				<Programs rows={step.programs.map(program => ({ program, text: points(program.points_per_kwh) + ' por kWh' }))} />,
			);
		case 'zero': {
			const [only, other] = step.programs;
			const company = other ? '' : companyOf(only);
			return hero(
				<>
					<h1 className="duo">Hora de <em>juntar pontos.</em></h1>
					<p>Você está com 0 pontos. A próxima recarga {company ? <>na <b>{walletName(company)}</b></> : 'em uma rede participante'} já soma.</p>
					<Go href={mapLink}>Explorar mapa</Go>
				</>,
				map,
			);
		}
		case 'first': {
			const [only, other] = step.programs;
			const company = only && companyOf(only);
			return hero(
				<>
					<h1 className="duo">Sua primeira recarga <em>começa aqui.</em></h1>
					{!only ? <p>Escolha um eletroposto perto de você. Nas redes participantes, a recarga vira pontos.</p>
					: other ? <p>Você já está em <b>{number(step.programs.length)} programas</b>. A primeira recarga em uma dessas redes já soma pontos.</p>
					: <p>Você já está no {company ? <>programa da <b>{walletName(company)}</b></> : <b>Flashub Rewards</b>}. Cada kWh vale {points(only.points_per_kwh)}.</p>}
					<Go href={mapLink}>Encontrar eletroposto</Go>
				</>,
				map,
			);
		}
		case 'charge':
			return hero(
				<>
					<h1 className="duo">Onde vai ser <em>a próxima recarga?</em></h1>
					<p>Veja os eletropostos perto de você.</p>
					<Go href={mapLink}>Explorar mapa</Go>
				</>,
				map,
			);
	}
}

/** A few programs on the voucher side. The full list lives in Programas. */
function Programs({ rows }: { rows: { program: EvRecord; text: string }[] }) {
	const walletName = useWalletName();
	return (
		<ul className="home-goal home-few on-cream">
			{rows.slice(0, LISTED).map(({ program, text }) => (
				<li key={program.id}><WalletMark company={companyOf(program)} /><span><b>{walletName(companyOf(program))}</b><small>{text}</small></span></li>
			))}
		</ul>
	);
}

/** The benefit as a voucher: what it is, where, how much, and what is left. */
function Goal({ b, wallet, href }: { b: Benefit; wallet: string; href: string }) {
	const close = b.missing > 0;
	const place = spot(b.shop?.place);
	return (
		<div className="home-goal on-cream">
			<header>
				<WalletMark company={b.company} />
				<div>
					<h2>{close ? <Link to={href}>{b.name}</Link> : b.name}</h2>
					<p>{b.shop ? b.shop.name : b.company ? 'Vale na rede toda' : 'Vale no Flashub'}</p>
					{place && <p>{place}</p>}
				</div>
			</header>
			<div className="home-price"><strong>{b.cost ? <>{number(b.cost)} <small>{b.cost === 1 ? 'ponto' : 'pontos'}</small></> : 'Grátis'}</strong><span>{wallet}</span></div>
			{b.cost > 0 && (
				<>
					<div className="home-meter" aria-hidden="true"><i style={{ width: 100 * (close ? b.balance / b.cost : b.cost / b.balance) + '%' }} /></div>
					<p className="home-ends">
						<span>Você tem <b>{number(b.balance)}</b></span>
						<span>{close ? (b.missing === 1 ? 'Falta' : 'Faltam') : b.left === 1 ? 'Sobra' : 'Sobram'} <b>{number(close ? b.missing : b.left)}</b></span>
					</p>
				</>
			)}
		</div>
	);
}
