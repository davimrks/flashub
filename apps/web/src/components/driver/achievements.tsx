import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Check, Lock, MapPin, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ACHIEVEMENT_CATEGORIES, CATEGORY_ORDER, TIER_LABEL, tierClass, type AchievementEntry } from '@/lib/achievements';
import { amountOf, closest, missingText, reach } from '@/lib/medal-step';
import { whenText } from '@/lib/network-format';
import { pointsText } from '@/lib/invite-text';
import { Failed, Waiting } from './referrals';
import { calm, Gone, useArrival, type Medals } from './use-profile';

const finishes=[
 ['#ffad77','#793d28'],['#b8d6ee','#455f78'],['#ffd563','#925314'],
 ['#65e8ff','#175aa3'],['#cd9aff','#6429b7'],['#cbff49','#297f52']
];
export function Crest({entry}:{entry:Pick<AchievementEntry,'category'|'level'|'unlocked'>}){
 const id=useId().replace(/:/g,'');
 const n=Math.min(6,Math.max(1,entry.level));
 const [light,dark]=finishes[n-1];
 const Icon=ACHIEVEMENT_CATEGORIES[entry.category].icon;
 const shield='M60 14 98 27 94 65 Q91 86 60 104 Q29 86 26 65 L22 27Z';
 const metal='url(#m'+id+')';
 return <span className={'crest '+(entry.unlocked?'earned':'waiting')} style={{'--metal':light} as CSSProperties}>
 <svg viewBox="0 0 120 116" aria-hidden="true">
 <defs>
 <linearGradient id={'m'+id} x2=".38" y2="1"><stop stopColor="white"/><stop offset=".22" stopColor={light}/><stop offset=".5" stopColor={dark}/><stop offset=".77" stopColor={light}/><stop offset="1" stopColor="#fff"/></linearGradient>
 <radialGradient id={'g'+id} cy=".23" r=".86"><stop stopColor={dark}/><stop offset="1" stopColor="#09141b"/></radialGradient>
 </defs>
 {[1,-1].map(side=><g key={side} transform={side===-1?'translate(120 0) scale(-1 1)':''} fill={metal}>
 {n>=3&&<path d="M32 50 8 37 13 56 36 73Z"/>}
 {n>=4&&<path d="M28 36 3 17 9 34 31 49Z"/>}
 {n>=5&&<path d="M31 72 12 61 24 81 46 93Z"/>}
 {n===6&&<path d="M37 23 24 5 52 17 60 0 61 34Z"/>}
 </g>)}
 <path d={shield} fill={'url(#g'+id+')'} stroke={metal} strokeLinejoin="round" strokeWidth={3+n*.72}/>
 {n>=2&&<path d={shield} transform="translate(9 9) scale(.85)" stroke={light} strokeWidth="1.4" fill="none"/>}
 <path d="M60 22 90 32 88 52 60 43 32 52 30 32Z" fill="#fff" opacity=".075"/>
 {n>=4&&<path d="M60 9 68 18 60 27 52 18Z" fill={light} stroke="#fff"/>}
 <Icon x={42} y={32} width={36} height={36} color={light} strokeWidth={2.1}/>
 <path d="M39 71H81L76 85H44Z" fill={metal}/>
 <text x="60" y="82" textAnchor="middle" fill="#09130f" fontSize="11" fontWeight="950">{['I','II','III','IV','V','VI'][n-1]}</text>
 </svg>
 <span>{entry.unlocked?<Check size={13}/>:<Lock size={12}/>}</span></span>
}

/** A badge on its way from the unlock screen to its place in the track. */
export type Landing = { id: string; from: { x: number; y: number; width: number } };

const trackName = { charges: 'Recargas', energy: 'Energia', explorer: 'Explorador' };
const prize = (a: AchievementEntry) => '+' + a.xp.toLocaleString('pt-BR') + ' XP' + (a.points_reward > 0 ? ' e +' + pointsText(a.points_reward) + ' Flashub' : '');

function Next({ entry }: { entry: AchievementEntry }) {
	const part = Math.min(1, entry.current / entry.threshold);
	return (
		<section className="pf-card pf-next on-dark">
			<div className="pf-ring">
				<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="46" pathLength={100} strokeDasharray={part * 100 + ' 100'} /></svg>
				<Crest entry={entry} />
			</div>
			<div>
				<p>Mais perto de sair</p>
				<h2>{entry.name}</h2>
				<p><b>{entry.current.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} de {amountOf(entry.category, entry.threshold)}.</b></p>
				<p>Vale {prize(entry)}.</p>
				<Link className="pf-btn pf-main" to="/motorista?aba=mapa"><MapPin size={18} aria-hidden="true" />Onde recarregar</Link>
			</div>
		</section>
	);
}

function Track({ entries, total, landing, onOpen }: { entries: AchievementEntry[]; total: number; landing: string; onOpen: (a: AchievementEntry) => void }) {
	const category = entries[0].category;
	const Icon = ACHIEVEMENT_CATEGORIES[category].icon;
	const row = useRef<HTMLOListElement>(null);
	const last = entries.filter(a => a.unlocked).length;
	// A long track opens where the person is, not at its beginning.
	useLayoutEffect(() => {
		const list = row.current, step = list?.children[Math.max(0, last - 1)] as HTMLElement | undefined;
		if (list && step) list.scrollLeft = step.offsetLeft - list.offsetLeft - 8;
	}, [last]);
	return (
		<section className="pf-card pf-trail">
			<header><h2><Icon size={20} aria-hidden="true" />{trackName[category]}</h2><p>{amountOf(category, total)}, {last} de {entries.length}</p></header>
			<ol ref={row} className="pf-nodes">
				{entries.map((a, i) => (
					<li key={a.id} data-on={a.unlocked || undefined} style={{ '--reach': reach(entries, i) } as CSSProperties}>
						<button data-item={a.id} data-landing={landing === a.id || undefined} onClick={() => onOpen(a)} aria-label={a.name + ', ' + (a.unlocked ? 'conquistada' : missingText(a).toLowerCase())}>
							<Crest entry={a} /><b>{a.name}</b><small>{a.unlocked ? 'Conquistada' : amountOf(category, a.threshold)}</small>
						</button>
					</li>
				))}
			</ol>
		</section>
	);
}

export function DriverAchievements({ medals: { status, error, reload }, landing, onLanded, onReplay }: { medals: Medals; landing: Landing | null; onLanded: () => void; onReplay: (entry: AchievementEntry) => void }) {
	const [selected, setSelected] = useState<AchievementEntry | null>(null);
	const gone = useArrival(!!status);
	const land = useRef(onLanded);
	land.current = onLanded;
	const ready = !!status;
	useEffect(() => {
		if (!landing || !ready) return;
		const timer = setTimeout(() => {
			const button = [...document.querySelectorAll<HTMLElement>('.pf-nodes [data-item]')].find(e => e.dataset.item === landing.id);
			const shape = button?.querySelector<HTMLElement>('.crest');
			button?.scrollIntoView({ block: 'center', inline: 'center' });
			button?.focus({ preventScroll: true });
			land.current();
			if (!shape || calm()) return;
			const to = shape.getBoundingClientRect();
			shape.animate([
				{ transform: `translate(${landing.from.x - to.x - to.width / 2}px,${landing.from.y - to.y - to.height / 2}px) scale(${landing.from.width / to.width})` }, { transform: 'none' },
			], { duration: 700, easing: 'cubic-bezier(.77,0,.175,1)' });
		}, document.querySelector('[data-moving]') ? 780 : 60);
		return () => clearTimeout(timer);
	}, [landing, ready]);

	if (error && !status) return <Failed what="suas conquistas" error={error} onRetry={reload} />;
	if (!status) return <Waiting what="suas conquistas" />;
	const next = closest(status.achievements);
	const totals = { charges: status.stats.charges, energy: status.stats.kwh, explorer: status.stats.stations };
	const tracks = CATEGORY_ORDER.map(c => status.achievements.filter(a => a.category === c)).filter(list => list.length);
	return (
		<>
			{gone && <Gone>Esta conquista não está mais disponível. Veja abaixo as que valem hoje.</Gone>}
			{next && <Next entry={next} />}
			{tracks.map(entries => <Track key={entries[0].category} entries={entries} total={totals[entries[0].category]} landing={landing?.id ?? ''} onOpen={setSelected} />)}
			{!tracks.length && <section className="pf-card"><h2>Nenhuma conquista ainda</h2><p className="pf-none">Os brasões aparecem aqui assim que a administração criar o primeiro.</p></section>}
			<Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null); }}>
				<DialogContent className="pf-sheet pf-medal">
					{selected && (
						<>
							<Crest entry={selected} />
							<DialogTitle>{selected.name}</DialogTitle>
							<DialogDescription>{trackName[selected.category]}, {TIER_LABEL[tierClass(selected.level)].toLowerCase()}. {selected.description}</DialogDescription>
							<dl className="pf-facts">
								<div><dt>Meta</dt><dd>{amountOf(selected.category, selected.threshold)}</dd></div>
								<div><dt>Recompensa</dt><dd>{prize(selected)}</dd></div>
								<div><dt>{selected.unlocked ? 'Conquistada' : 'Seu caminho'}</dt><dd>{selected.unlocked ? (selected.unlocked_at ? whenText(selected.unlocked_at) : 'Já é sua') : missingText(selected)}</dd></div>
							</dl>
							{selected.unlocked
								? <button className="pf-btn pf-dark" onClick={() => { onReplay(selected); setSelected(null); }}><Sparkles size={18} aria-hidden="true" />Rever desbloqueio</button>
								: <Link className="pf-btn pf-dark" to="/motorista?aba=mapa"><MapPin size={18} aria-hidden="true" />Onde recarregar</Link>}
						</>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
