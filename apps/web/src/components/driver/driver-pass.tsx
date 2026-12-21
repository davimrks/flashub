import { crest } from './level-crest';
import { useEffect, useState, type CSSProperties } from 'react';
import { fetchAchievements, type AchievementStatus } from '@/lib/achievements';
import { drives } from '@/lib/rankings';
import { Identity, type Item } from '../garage-items';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../ui/dialog';
import { modelLabel, type Vehicle } from './vehicle';
import type { ProfileView } from './profile-overview';
import './progression.css';

type Props = {
	items: Item[];
	name: string;
	photo: string;
	tone: string;
	car: Vehicle | null;
	navigate: (view: ProfileView) => void;
};

export function DriverPass({ items, name, photo, tone, car, navigate }: Props) {
	const [status, setStatus] = useState<AchievementStatus>();
	const [failed, setFailed] = useState(false);
	const [retry, reload] = useState(0);
	useEffect(() => {
		let active = true;
		fetchAchievements()
			.then((data) => {
				if (active) setStatus(data);
			})
			.catch(() => {
				if (active) setFailed(true);
			});
		return () => {
			active = false;
		};
	}, [retry]);

	const xp = status?.xp;
	const frame = xp && crest(xp.level);
	const identity = <Identity items={items} name={name} photo={photo} level={xp?.level} />;
	return (
		<Dialog>
			<div className="pass-launch">
				{identity}
				<DialogTrigger aria-label="Ampliar perfil e ver experiência" />
			</div>
			<DialogContent className="driver-pass" style={{ '--tone': tone } as CSSProperties}>
				<div className="pass-inner">
					<DialogTitle>Meu perfil</DialogTitle>
					<DialogDescription>
						{car &&
							[
								car.brand + ' ' + modelLabel(car.brand, car.model),
								car.drive === 'hybrid' && car.brand === 'BYD' && car.model === 'Atto 2'
									? 'Híbrido plug-in'
									: car.drive && drives[car.drive],
							]
								.filter(Boolean)
								.join(' · ')}
					</DialogDescription>
					{identity}
					{xp && status ? (
						<>
							{frame && (
								<p className="crest-info">
									Brasão de {frame.name} · Próxima evolução no nível {frame.next}
								</p>
							)}
							<div className="pass-level">
								<strong>Nível {xp.level}</strong>
								<span>{xp.total.toLocaleString('pt-BR')} XP no total</span>
							</div>
							<progress
								value={Math.min(xp.earned, xp.required)}
								max={xp.required}
								aria-label="Progresso do nível"
							/>
							<p>
								{xp.earned} / {xp.required} XP ·{' '}
								{xp.remaining ? 'Faltam ' + xp.remaining + ' XP' : 'XP atingido'} para o nível {xp.level + 1}
							</p>
							{xp.needsCharge && (
								<p>Confirme mais uma recarga para liberar o próximo nível. O XP extra fica acumulado.</p>
							)}
							<dl>
								<div>
									<dt>{status.stats.charges} recargas · 20 XP cada</dt>
									<dd>+{status.stats.charges * 20} XP</dd>
								</div>
								<div>
									<dt>{xp.energy} kWh completos · 1 XP cada</dt>
									<dd>+{xp.energy} XP</dd>
								</div>
								<div>
									<dt>{status.stats.stations} estações diferentes · 40 XP cada</dt>
									<dd>+{status.stats.stations * 40} XP</dd>
								</div>
								<div>
									<dt>{status.totalUnlocked} conquistas</dt>
									<dd>+{xp.bonus} XP</dd>
								</div>
							</dl>
						</>
					) : failed ? (
						<button
							className="btn"
							onClick={() => {
								setFailed(false);
								reload(retry + 1);
							}}
						>
							Tentar carregar XP novamente
						</button>
					) : (
						<p role="status">Calculando experiência…</p>
					)}
					<footer>
						<button className="btn btn-primary" onClick={() => navigate('achievements')}>
							Ver conquistas
						</button>
						<button className="btn" onClick={() => navigate('data')}>
							Editar foto e dados
						</button>
					</footer>
				</div>
			</DialogContent>
		</Dialog>
	);
}
