import './profile.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, Medal, Plug, UserRound, UsersRound } from 'lucide-react';
import { closest, missingText } from '@/lib/medal-step';
import { loadConnections, type Connections } from '@/lib/networks';
import { completion } from '@/lib/profile-fields';
import type { WorkspaceData } from '@/lib/workspace-data';
import { DriverAchievements, type Landing } from './achievements';
import { DriverConnections } from './connections';
import { avatarUrl } from './driver-photo';
import { Garage, photoSpots } from './garage';
import type { AchievementEntry } from '@/lib/achievements';
import { crest } from '@/lib/crest';
import { useInventory } from '../garage-items';
import { shopUrl, type ShopMode } from './garage-shop';
import { ProfileLevel } from './profile-level';
import { DriverNetworks } from './networks';
import { ProfileData } from './profile-data';
import { DriverReferrals } from './referrals';
import { useInvites, type Medals } from './use-profile';

export type ProfileArea = 'connections' | 'referrals' | 'data' | 'achievements';
/** The name of each part in the address. */
export const areaPath: Record<ProfileArea, string> = { connections: 'conexoes', referrals: 'indicacoes', data: 'dados', achievements: 'conquistas' };
export const areaFrom = (value: string | null) => (Object.keys(areaPath) as ProfileArea[]).find(a => areaPath[a] === value) ?? null;
export const areaUrl = (area: ProfileArea | null) => '/motorista?aba=perfil' + (area ? '&area=' + areaPath[area] : '');

const rail = [['connections', 'Conexões', Plug], ['referrals', 'Indicações', UsersRound], ['data', 'Meu perfil', UserRound], ['achievements', 'Conquistas', Medal]] as const;
const count = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

export function DriverProfile({ workspace, medals, signal, onArea, landing, onLanded, onReplay }: {
	workspace: WorkspaceData;
	medals: Medals;
	/** Changes when a friend moves forward, so the list is asked again. */
	signal: string;
	onArea: (area: ProfileArea | null) => void;
	landing: Landing | null;
	onLanded: () => void;
	onReplay: (entry: AchievementEntry) => void;
}) {
	const [params, change] = useSearchParams();
	// The editor of the car opens in the garage.
	const area = params.get('veiculo') === '1' ? null : areaFrom(params.get('area'));
	const open = params.get('garagem');
	const shop = area || params.get('veiculo') === '1' || (open !== 'loja' && open !== 'colecao') ? null : open;
	const setShop = (mode: ShopMode | null) => change(new URLSearchParams((mode ? shopUrl(mode) : areaUrl(null)).split('?')[1]), { replace: !!(shop && mode), preventScrollReset: !!(shop && mode) });
	const inventory = useInventory();
	const user = workspace.user;
	const invites = useInvites(workspace, signal);
	const [connections, setConnections] = useState<Connections>();
	const space = useRef<HTMLDivElement>(null);
	const thumb = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		let open = true;
		// Only the labels of the garage depend on this: without it they show the name alone.
		if (!area) loadConnections().then(c => { if (open) setConnections(c); }, () => {});
		return () => { open = false; };
	}, [area]);

	const status = medals.status;
	const next = status && closest(status.achievements);
	const filled = completion(user ?? {});
	const on = connections?.networks.filter(n => n.state === 'on' || n.state === 'code').length ?? 0;
	const waiting = invites.data?.guests.filter(g => g.stage === 'waiting').length ?? 0;
	const paid = invites.data?.guests.filter(g => g.stage === 'done').length ?? 0;
	const news: Partial<Record<ProfileArea, string>> = {
		connections: connections && (connections.live.some(l => l.state === 'charging') ? 'Recarregando agora' : on ? count(on, 'rede ligada', 'redes ligadas') : connections.networks.some(n => n.state === 'found') ? 'Achamos sua conta' : 'Nenhuma rede ligada'),
		referrals: invites.data && (waiting ? count(waiting, 'amigo a caminho', 'amigos a caminho') : paid ? count(paid, 'amigo pontuou', 'amigos pontuaram') : 'Convide um amigo'),
		data: filled.missing ? (filled.missing === 1 ? 'Falta 1 dado' : 'Faltam ' + filled.missing + ' dados') : 'Tudo preenchido',
		achievements: next ? missingText(next) : status && (status.totalAvailable ? 'Tudo conquistado' : undefined),
	};

	const [first, ...rest] = (user?.name || 'Motorista').trim().split(/\s+/);
	const named = rest.length ? <>{first} <em>{rest.join(' ')}.</em></> : <em>{first}.</em>;
	const say: Record<ProfileArea, [ReactNode, ReactNode]> = {
		connections: [<>Suas recargas <em>chegam sozinhas.</em></>, 'Conecte sua conta em cada rede uma vez. Depois, é só recarregar.'],
		referrals: [<>Convide <em>um amigo.</em></>, 'Os pontos caem quando ele fizer a primeira recarga.'],
		data: [named, status ? 'Nível ' + status.xp.level + ', brasão de ' + crest(status.xp.level).name + '. Seus dados, do seu jeito.' : 'Seus dados, do seu jeito.'],
		achievements: [next ? <>{missingText(next)} <em>para {next.name}.</em></> : status?.totalAvailable ? <>Todos os brasões <em>são seus.</em></> : <>Sua estante de <em>conquistas.</em></>, status && !status.totalUnlocked ? 'Sua estante espera o primeiro brasão.' : status?.totalAvailable ? status.totalUnlocked + ' de ' + status.totalAvailable + (status.totalUnlocked === 1 ? ' brasões já está na sua estante.' : ' brasões já estão na sua estante.') : 'Cada recarga confirmada conta.'],
	};

	return (
		<>
			<Garage photo={avatarUrl(user)} name={user?.name || 'Motorista Flashub'} area={area} onNavigate={onArea} title={area && say[area][0]} lead={area && say[area][1]} news={news} medals={medals} space={space} thumb={thumb} inventory={inventory} shop={shop} onShop={setShop} />
			<div className="pf-space" ref={space} data-open={!!area || undefined}>
				{area && (
					<>
						<nav className="pf-rail" aria-label="Objetos da garagem">
							<Link className="pf-mini" to={areaUrl(null)}>
								<img src="/garagem.webp" alt="" />
								<canvas ref={thumb} width={312} height={160} hidden aria-hidden="true" />
								<i style={{ left: photoSpots[area].x * 100 + '%', top: { connections: 44, referrals: 34, data: 44, achievements: 34 }[area] + '%' }} />
								<span><ChevronLeft size={15} aria-hidden="true" /><span className="sr-only">Voltar para a </span>Garagem</span>
							</Link>
							{rail.map(([key, name, Icon]) => <Link className="pf-go" key={key} to={areaUrl(key)} aria-current={area === key ? 'page' : undefined}><Icon size={19} aria-hidden="true" /><span>{name}</span></Link>)}
						</nav>
						<div className="pf-body" key={area}>
							{/* Administrators still open the credentials of the map from here. */}
							{area === 'connections' && (user?.role === 'admin' ? <div className="account-space"><DriverConnections workspace={workspace} onBack={() => onArea(null)} /></div> : <DriverNetworks workspace={workspace} />)}
							{area === 'referrals' && <DriverReferrals invites={invites} />}
							{area === 'data' && <><ProfileLevel medals={medals} items={inventory.items} name={user?.name || 'Motorista'} photo={avatarUrl(user)} /><ProfileData workspace={workspace} /></>}
							{area === 'achievements' && <DriverAchievements medals={medals} landing={landing} onLanded={onLanded} onReplay={onReplay} />}
						</div>
					</>
				)}
			</div>
		</>
	);
}
