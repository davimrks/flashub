import './home.css';
import { useMemo, type ReactNode } from 'react';
import { ArrowRight, UserRoundPlus } from 'lucide-react';
import { useHub } from '../hub';
import { MapPreview } from './map-preview';
import { WalletDeck } from './wallet-deck';
import { HomeHero } from './home-hero';
import { HomeEnergy } from './home-energy';
import { HomeBonus } from './home-bonus';
import { listCodes } from './benefit-codes';
import { count, networkOf, Networks } from './benefit-parts';
import { listBenefits } from '@/lib/benefits';
import { nextStep } from '@/lib/home-step';
import type { WorkspaceData } from '@/lib/workspace-data';

export function DriverHome({ workspace, onTab, onJoin, onVehicle, busy, reminder }: {
	workspace: WorkspaceData;
	onTab: (v: string, wallet?: string) => void;
	onJoin: (id: string) => void;
	onVehicle: () => void;
	busy: boolean;
	/** Vehicle reminder. It gives way when the highlight already asks for the car. */
	reminder?: ReactNode;
}) {
	const { records, user, now, needsVehicle } = workspace;
	const hub = useHub();
	const mine = new Set(records.drivers.filter((d) => d.user === user?.id).map((d) => d.id));
	const charges = records.sessions.filter((s) => s.status === 'confirmed' && mine.has(s.driver));
	const wallets = records.wallets.filter((w) => w.user === user?.id);
	const referrals = records.referrals.filter((x) => mine.has(x.referrer)).length;
	const campaigns = records.campaigns.filter(
		(c) => c.status === 'active' && (!c.starts || new Date(c.starts).getTime() <= now) && (!c.ends || new Date(c.ends).getTime() >= now),
	);
	const step = useMemo(() => {
		const codes = listCodes(records, hub.merchants, user?.id, now);
		// A ready code is already here. Everything else needs the shops and their offers.
		if (hub.busy && !codes.some((c) => c.state === 'ready')) return null;
		const benefits = hub.error ? [] : listBenefits({ records, user, needsVehicle, operators: hub.operators, merchants: hub.merchants, offers: hub.offers });
		return nextStep({ codes, benefits, charges: charges.length, now });
	}, [records, user, needsVehicle, now, charges.length, hub.busy, hub.error, hub.operators, hub.merchants, hub.offers]);
	const mapped = step ? step.kind === 'charge' || step.kind === 'first' : !charges.length;
	const context = { of: (company: string) => networkOf(records, company, hub.operators), at: (_: string, fallback = '') => fallback.replaceAll(' · ', ', '), now };

	return (
		<Networks.Provider value={context}>
			<main className="home" data-new={!charges.length || undefined}>
				<p className="home-hello">Olá, <b>{user?.name?.trim().split(' ')[0] || 'motorista'}</b></p>
				<HomeHero step={step} onVehicle={onVehicle} map={<MapPreview onOpen={() => onTab('mapa')} />} />
				{hub.error && <p className="home-note" role="alert">Não deu para carregar seus benefícios. <button className="home-link" onClick={hub.reload}>Tentar de novo</button></p>}
				{!(step?.kind === 'unlock' && step.benefit.situation === 'car') && reminder}
				<div className="home-body">
					<div>
						<WalletDeck records={records} wallets={wallets} open={(wallet) => onTab('programas', wallet)} />
						<HomeBonus {...{ campaigns, charges, now, busy, onJoin }} missions={records.missions.filter((m) => m.status === 'active')} participations={records.participations} />
					</div>
					<div>
						{!mapped && (
							<section className="home-map">
								<header>
									<h2>Onde recarregar</h2>
									<button className="home-link" onClick={() => onTab('mapa')}>Abrir o mapa <ArrowRight size={18} aria-hidden="true" /></button>
								</header>
								{step ? <MapPreview onOpen={() => onTab('mapa')} /> : <div className="map-preview-stage" />}
							</section>
						)}
						<HomeEnergy programs={records.programs} charges={charges} />
						<button className="home-invite" onClick={() => onTab('indicacoes')}>
							<UserRoundPlus size={20} aria-hidden="true" />
							<span><b>Convide um motorista</b> {referrals ? 'Você já tem ' + count(referrals, 'indicação', 'indicações') + '.' : 'e acompanhe suas indicações.'}</span>
							<ArrowRight size={18} aria-hidden="true" />
						</button>
					</div>
				</div>
			</main>
		</Networks.Provider>
	);
}
