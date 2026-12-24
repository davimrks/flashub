import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Zap } from 'lucide-react';
import { PublicHeader, usePublicDestination } from './public-header';
import { LandingFooter } from './landing-footer';
import { CityStory } from './city/city-story';
import type { CityState } from './city/scene';
import './flashub-showcase.css';

import { ChargingCity } from './charging-city';
import { DriverFaq } from './driver-faq';
import './driver-guide.css';
import { DriverScreen } from './driver/driver-screen';
import { NetworkStory } from './network-story';

export function FlashubShowcase() {
	const { user, destination } = usePublicDestination();
	const [energy, setEnergy] = useState(36);
	const [torn, setTorn] = useState<CityState['torn']>(false);
	function driverLink(tab: string) {
		const path = '/motorista?aba=' + tab;
		return user ? path : '/login?next=' + encodeURIComponent(path);
	}
	return (
		<div className="flashub-showcase">
			<PublicHeader />
			<main id="conteudo">
				<CityStory energy={energy} onEnergy={setEnergy} torn={torn} onTear={setTorn} driverLink={driverLink} />
				<DriverScreen kwh={energy} spent={!!torn} driverLink={driverLink} />
				<NetworkStory />
				<DriverFaq driverLink={driverLink} />
				<section id="rede" className="flashub-start">
					<ChargingCity />
					<span className="brand-mark">
						<Zap fill="currentColor" size={22} strokeWidth={1.6} />
					</span>
					<h2>
						Sua próxima recarga
						<br />
						<em>é só o começo.</em>
					</h2>
					<Link className="flashub-primary" to={user ? destination : '/cadastro-motorista'}>
						{user ? 'Meu ambiente' : 'Criar conta de motorista'} <ArrowUpRight size={20} />
					</Link>
				</section>
			</main>
			<LandingFooter />
		</div>
	);
}
