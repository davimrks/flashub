import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router';
import { Crest } from '../../driver/achievements';
import { LevelCrest } from '../../driver/level-crest';
import { DemoAvatar } from '../../driver/demo-avatar';
import { RankHero } from '../../driver/rank-hero';
import { standing } from '@/lib/rank-step';
import '../../driver/rankings.css';
import { RankList, RankPodium } from '../../driver/rank-board';
import { paints } from '@/lib/vehicle-colors';
import type { garageScene } from '../../driver/garage-scene';
import { experience, measures, tenthMedal, type Measure } from './data';
import type { PanelProps } from './panels';
import './previews.css';

const colors = Object.entries(paints['BYD Dolphin Mini'].colors);
export function Garage({ link }: PanelProps) {
	const host = useRef<HTMLDivElement>(null);
	const scene = useRef<ReturnType<typeof garageScene> | null>(null);
	const [paint, choose] = useState(0),
		[blue, light] = useState(false),
		[ready, setReady] = useState(false),
		[failed, fail] = useState(false);
	useEffect(() => {
		const request = new AbortController();
		const car = { brand: 'BYD', model: 'Dolphin Mini', body: 'hatch' as const, color: colors[0][1] };
		async function start() {
			const [{ garageScene }, { loadCar }] = await Promise.all([
				import('../../driver/garage-scene'),
				import('../../driver/vehicle-asset'),
			]);
			const model = await loadCar(car, request.signal, true);
			if (!model) throw Error();
			if (!request.signal.aborted && host.current) {
				scene.current = garageScene(
					host.current,
					Array.from(host.current.querySelectorAll('button')),
					'#d4ee88',
					car,
					model,
				);
				setReady(true);
			}
		}
		start().catch(() => {
			if (!request.signal.aborted) fail(true);
		});
		return () => {
			request.abort();
			scene.current?.dispose();
			scene.current = null;
		};
	}, []);
	return (
		<div className="visitor bay-demo">
			<div>
				<div ref={host} className="bay-view" role="img" aria-label="Garagem 3D com BYD Dolphin Mini">
					{['Indicações', 'Conquistas', 'Meu perfil', 'Conexões'].map((label) => (
						<button key={label} disabled>
							{label}
						</button>
					))}
				</div>
				<div className="demo-tools">
					<button disabled={!ready} aria-label="Girar à esquerda" onClick={() => scene.current?.rotate(-0.25)}>
						←
					</button>
					<button disabled={!ready} aria-label="Girar à direita" onClick={() => scene.current?.rotate(0.25)}>
						→
					</button>
					<button disabled={!ready} onClick={() => scene.current?.zoom(0.88)} aria-label="Afastar">
						−
					</button>
					<button disabled={!ready} onClick={() => scene.current?.zoom(1.14)} aria-label="Aproximar">
						+
					</button>
					<button disabled={!ready} onClick={() => scene.current?.reset()}>
						Restaurar visão
					</button>
				</div>
				<small>
					Modelo adaptado ·{' '}
					<a href="https://sketchfab.com/3d-models/c4a97baaadda487faa7ed90ecd1b057d">Dolphin Mini por tonielpro520</a> ·{' '}
					<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
				</small>
			</div>
			<div>
				<small>Demonstração · Garagem</small>
				<h3>BYD Dolphin Mini</h3>
				<p>
					{failed
						? 'Prévia em imagem. O 3D está indisponível.'
						: ready
							? 'Arraste a cena para conhecer a vaga.'
							: 'Preparando a garagem…'}
				</p>
				<h4>Cor do carro · {colors[paint][0]}</h4>
				<div className="demo-tools">
					{colors.map(([name, color], i) => (
						<button
							disabled={!ready}
							key={name}
							style={{ background: color, borderRadius: '50%' }}
							aria-label={name}
							aria-pressed={paint === i}
							onClick={() => {
								choose(i);
								scene.current?.repaint(color);
							}}
						/>
					))}
				</div>
				<button
					disabled={!ready}
					aria-pressed={blue}
					onClick={() => {
						light(!blue);
						scene.current?.color(blue ? '#d4ee88' : '#76cfff');
					}}
				>
					Usar luz {blue ? 'verde' : 'azul'}
				</button>
				<Link to={link('perfil')}>Montar minha garagem ↗</Link>
			</div>
		</div>
	);
}
export function Awards({ link, kwh }: PanelProps) {
	const [done, unlock] = useState(false);
	const { from, to } = experience(kwh);
	const stage = done ? to : from;
	return (
		<div className="visitor award-demo">
			<div>
				<small>Demonstração · Conquistas</small>
				<h3>Recargas confirmadas</h3>
				<div className="medals">
					{['Iniciante', 'Frequente'].map((name, i) => (
						<div key={name}>
							<Crest entry={{ category: 'charges', level: i + 1, unlocked: i === 0 || done }} />
							<h4>{name}</h4>
							<p>{i ? 'Prata · 10 recargas' : 'Bronze · 1 recarga'}</p>
							<b>+{i ? tenthMedal : 500} XP</b>
							<p>{!i || done ? 'Conquistada' : '9 de 10 recargas'}</p>
						</div>
					))}
				</div>
			</div>
			<div aria-live="polite">
				<LevelCrest level={stage.level}>
					<DemoAvatar name="Você" />
				</LevelCrest>
				<small>Brasão de nível</small>
				<h3>Nível {stage.level}</h3>
				<progress value={stage.earned} max={stage.required} />
				<p>
					{stage.earned} de {stage.required} XP para o próximo nível
				</p>
				<p>
					{done ? 'Você desbloqueou Frequente.' : 'Falta uma recarga para a medalha de prata.'} O XP aumenta seu nível.
					Use pontos da carteira para resgatar benefícios.
				</p>
				<button onClick={() => unlock(!done)}>{done ? 'Repetir demonstração' : 'Simular desbloqueio'}</button>
				<Link to={link('perfil')}>Ver minhas conquistas ↗</Link>
			</div>
		</div>
	);
}
const drivers = [
	['Você', 'BYD Dolphin Mini', false, 136, 12, 4],
	['Lia', 'BYD Seal', false, 188, 9, 7],
	['Rui', 'BYD King', true, 125, 11, 5],
	['Bia', 'BYD Dolphin Mini', false, 112, 14, 6],
	['Caio', 'BYD Song Plus', true, 94, 8, 3],
	['Miguel', 'BYD Seal', false, 452, 16, 10],
	['Iara', 'GWM Haval H6', true, 120, 10, 8],
	['João', 'BYD Song Pro', true, 88, 7, 2],
	['Téo', 'GWM Ora 03', false, 115, 13, 9],
	['Luna', 'BYD Dolphin', false, 83, 6, 1],
	['Clara', 'BYD Song Plus', true, 105, 15, 11],
	['Nina', 'BYD King', true, 76, 5, 4],
] as const;
export function Ranking({ link }: PanelProps) {
	const [metric, set] = useState<Measure>('kwh'),
		[group, filter] = useState('Todos');
	const rows = drivers
		.map(([name, vehicle, hybrid, kwh, count, places]) => ({
			name,
			vehicle,
			category: hybrid ? 'Híbridos' : '100% elétricos',
			score: { kwh, count, places }[metric],
			key: 'preview:' + name,
			userId: name,
			avatar: '',
			prevPosition: null,
			trend: 'new' as const,
			isMe: name === 'Você',
		}))
		.filter((row) => group === 'Todos' || row.category === group)
		.sort((a, b) => b.score - a.score)
		.map((row, i) => ({ ...row, position: i + 1 }));
	const me = rows.find((row) => row.isMe);
	const value = metric === 'places' ? 'units' : metric === 'count' ? 'charges' : 'kwh';
	return (
		<div className="rank visitor contest-demo">
			<div>
				<small>Demonstração · Outubro de 2026</small>
				<h3>Ranking por {measures[metric].label.toLowerCase()}</h3>
				<div className="demo-tools">
					{(Object.keys(measures) as Measure[]).map((key) => (
						<button key={key} aria-pressed={key === metric} onClick={() => set(key)}>
							{measures[key].label}
						</button>
					))}
				</div>
				<div className="demo-tools">
					{['Todos', '100% elétricos', 'Híbridos'].map((name) => (
						<button key={name} aria-pressed={group === name} onClick={() => filter(name)}>
							{name}
						</button>
					))}
				</div>
				<details>
					<summary>Ver regras da premiação</summary>
					<p>
						Exemplo de 1 a 31 de outubro de 2026. Cadastre o veículo e participe com recargas confirmadas em redes
						participantes no período. A classificação considera{' '}
						{metric === 'kwh'
							? 'a energia acumulada'
							: metric === 'count'
								? 'a quantidade de recargas'
								: 'o número de estações distintas'}
						. Cada categoria disputa separadamente. Todos compara os resultados.
					</p>
					<p>
						Valores ilustrativos por categoria e modalidade. 1º R$ 300 · 2º R$ 150 · 3º R$ 75. Em caso de empate, vence
						quem acumulou mais {metric === 'kwh' ? 'recargas' : 'energia'}.
					</p>
				</details>
				<Link to={link('rankings')}>Abrir o ranking ↗</Link>
			</div>
			{me ? (
				<RankHero me={me} metric={value} state={standing(me, rows)} total={rows.length} cheer={null} />
			) : (
				<p>Seu Dolphin Mini compete entre os elétricos.</p>
			)}
			<div className="rank-two">
				<RankPodium entries={rows.slice(0, 3)} metric={value} />
				<RankList entries={rows} me={me ?? null} metric={value} total={rows.length} skip={3} joined refresh={null} />
			</div>
		</div>
	);
}
