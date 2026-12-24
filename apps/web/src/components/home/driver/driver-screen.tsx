import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router';
import { Awards, Garage, Map, Offers, Programs, Ranking, Visits, type PanelProps } from './panels';
import './driver-screen.css';

/** `id` is also the address of the subject: opening /#mapa shows the map. */
const subjects = [
	{ id: 'minhas-recargas', label: 'Minhas recargas', Panel: Visits },
	{ id: 'mapa', label: 'Mapa', Panel: Map },
	{ id: 'programas', label: 'Programas', Panel: Programs },
	{ id: 'ofertas', label: 'Benefícios', Panel: Offers },
	{ id: 'garagem', label: 'Garagem', Panel: Garage },
	{ id: 'conquistas', label: 'Conquistas', Panel: Awards },
	{ id: 'rankings', label: 'Ranking', Panel: Ranking },
];
const pictures = ['mapa', 'loja', 'garagem', 'garagem-cor', 'brasao-prata', 'brasao-bronze', 'torre-branca', 'torre-lima'];

export function DriverScreen({ driverLink, ...example }: Omit<PanelProps, 'link'> & { driverLink: (tab: string) => string }) {
	const { hash, key } = useLocation();
	const [active, setActive] = useState(0);
	/** Only a pointer gets the crossfade. The keyboard changes subject at once. */
	const [fade, setFade] = useState(false);
	const root = useRef<HTMLElement>(null);
	const strip = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const i = subjects.findIndex((s) => '#' + s.id === hash);
		if (i >= 0) open(i);
	}, [hash, key]);

	useEffect(() => {
		const node = root.current!;
		// The pictures of the closed subjects load as the screen gets close, so no tab opens empty.
		const near = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				near.disconnect();
				for (const name of pictures) {
					const picture = new Image();
					picture.src = `/cidade/${name}.webp`;
					// Decoded now, so the first tap on a tab does not wait for it.
					picture.decode().catch(() => {});
				}
			},
			{ rootMargin: '100% 0px' },
		);
		near.observe(node);

		// The ten strips settle once. Someone already looking at them sees nothing move.
		const pile = node.querySelector<HTMLElement>('.driver-strips')!;
		if (pile.getBoundingClientRect().top < innerHeight) return () => near.disconnect();
		pile.dataset.loose = '';
		const seen = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting && entry.boundingClientRect.height) return;
				seen.disconnect();
				pile.dataset.settle = '';
				delete pile.dataset.loose;
				setTimeout(() => delete pile.dataset.settle, 800);
			},
			{ threshold: 0.35 },
		);
		seen.observe(pile);
		return () => {
			near.disconnect();
			seen.disconnect();
		};
	}, []);

	function open(i: number, focus = false) {
		setFade(!focus);
		setActive(i);
		const list = strip.current!;
		const tab = list.children[i] as HTMLElement;
		// Sideways only: the page itself never moves.
		list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: focus ? 'instant' : 'smooth' });
		if (focus) tab.focus({ preventScroll: true });
	}
	function onKeyDown(e: KeyboardEvent) {
		const last = subjects.length - 1;
		const next = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active ? active - 1 : last, Home: 0, End: last }[e.key];
		if (next === undefined) return;
		e.preventDefault();
		open(next, true);
	}

	return (
		<section className="driver" aria-labelledby="motorista-title" ref={root}>
			<div className="driver-frame">
				<header className="driver-head">
					<h2 id="motorista-title">
						Cada recarga <em>conta.</em>
					</h2>
					<p>O app guarda tudo o que a sua recarga rendeu. Escolha um assunto e experimente.</p>
				</header>
				<div className="driver-screen" data-subject={subjects[active].id}>
					<div className="driver-tabs" role="tablist" aria-label="Área do motorista" ref={strip} onKeyDown={onKeyDown}>
						{subjects.map(({ id, label }, i) => (
							<button
								key={id}
								id={id}
								type="button"
								role="tab"
								aria-selected={i === active}
								aria-controls={id + '-tela'}
								tabIndex={i === active ? 0 : -1}
								onClick={() => open(i)}
							>
								{label}
							</button>
						))}
					</div>
					{subjects.map(({ id, Panel }, i) => (
						<div
							key={id}
							id={id + '-tela'}
							className={'driver-panel driver-' + id}
							role="tabpanel"
							aria-labelledby={id}
							data-fade={fade || undefined}
							hidden={i !== active}
						>
							<Panel {...example} link={driverLink} />
						</div>
					))}
				</div>
				<small className="driver-note">Dados de demonstração.</small>
			</div>
		</section>
	);
}
