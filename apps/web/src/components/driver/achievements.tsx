import { useEffect, useState, useId, type CSSProperties } from 'react';
import { Lock, Check, Sparkles, Trophy } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { date } from '@/lib/ev';
import {
	ACHIEVEMENT_CATEGORIES,
	CATEGORY_ORDER,
	TIER_LABEL,
	fetchAchievements,
	formatStat,
	tierClass,
	type AchievementEntry,
	type AchievementStatus,
} from '@/lib/achievements';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

function achievementValue(category: AchievementEntry['category'], value: number) {
 const formatted = formatStat(category, value);
 if (category === 'energy') return formatted;
 const unit = ACHIEVEMENT_CATEGORIES[category].unit;
 return formatted + ' ' + (value === 1 ? unit.slice(0, -1) : unit);
}

const numberForCard=(value:number)=>value.toLocaleString('pt-BR',{maximumFractionDigits:1});
const finishes=[
 ['#ffad77','#793d28'],['#b8d6ee','#455f78'],['#ffd563','#925314'],
 ['#65e8ff','#175aa3'],['#cd9aff','#6429b7'],['#cbff49','#297f52']
];
function Crest({entry}:{entry:AchievementEntry}){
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

function Medal({entry,onClick}:{entry:AchievementEntry;onClick:()=>void}){
 const tier=TIER_LABEL[tierClass(entry.level)];
 return <button type="button" className="badge-step" onClick={onClick} aria-label={entry.name+' · '+tier+(entry.unlocked?' · desbloqueada':' · bloqueada')} style={{'--metal':finishes[Math.min(5,Math.max(0,entry.level-1))][0]} as CSSProperties}>
 <Crest entry={entry}/>
 <small>{tier} · +{entry.xp} XP</small><b>{entry.name}</b>
 <progress value={Math.min(entry.current,entry.threshold)} max={entry.threshold} aria-label="Progresso"/>
 <span>{entry.unlocked?'Conquistada':numberForCard(entry.current)+' / '+achievementValue(entry.category,entry.threshold)}</span>
 </button>
}

export function DriverAchievements() {
	const [tierFilter, setTierFilter] = useState('');
  const [status, setStatus] = useState<AchievementStatus | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [selected, setSelected] = useState<AchievementEntry | null>(null);
	const [celebrate, setCelebrate] = useState<AchievementEntry | null>(null);

	const load = async () => {
		try {
			setError('');
			const res = await fetchAchievements();
			setStatus(res);
			const first = res.newlyUnlocked?.[0];
			if (first) {
				const entry = res.achievements.find((a) => a.id === first.id);
				if (entry) setCelebrate(entry);
			}
		} catch (e) {
			setError((e as { message?: string })?.message || 'Não foi possível carregar suas conquistas.');
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		void load();
		// Live update: when a new achievement is unlocked server-side (e.g. after an
		// operator imports recargas), recompute the collection without a manual refresh.
		void pb
			.collection('user_achievements')
			.subscribe('*', () => {
				void load();
			})
			.catch(() => {});
		return () => {
			void pb
				.collection('user_achievements')
				.unsubscribe('*')
				.catch(() => {});
		};
	}, []);

	if (loading) {
		return (
			<div className="grid gap-4 sm:grid-cols-2">
				{[0, 1, 2].map((i) => (
					<Skeleton key={i} className="h-40 w-full rounded-xl" />
				))}
			</div>
		);
	}

	if (error) return <div className="error-box">{error}</div>;
	if (!status) return null;

	const progress = status.totalAvailable ? Math.round((status.totalUnlocked / status.totalAvailable) * 100) : 0;

	return (
		<>
			<section className="panel achievements-panel">
				<div className="achievements-head">
					<div className="flex items-center gap-3">
						<span className="icon-box !bg-[#1c242e] !text-[#c2ef32]">
							<Trophy size={20} />
						</span>
						<div>
							<h2 className="section-title">Progresso geral</h2>
							<p className="text-[10px] text-muted-foreground">Toque em um brasão para ver a meta e os pontos. XP aumenta seu nível. Pontos Flashub servem para resgates.</p>
						</div>
					</div>
					<div className="achievements-counter">
						<span className="text-2xl font-extrabold tracking-tight">{status.totalUnlocked}</span>
						<span className="text-xs text-muted-foreground">/ {status.totalAvailable}</span>
					</div>
				</div>
				<div className="achievements-progress">
					<div className="achievements-progress-bar" style={{ width: `${progress}%` }} />
				</div>

				<div className="drive-options medal-options" role="group" aria-label="Filtrar conquistas por nível">
          {Object.entries({ '': 'Todas', ...TIER_LABEL }).map(([id,label]) =>
            <button key={id} aria-pressed={id===tierFilter} onClick={()=>setTierFilter(id)}>{label}</button>
          )}
        </div>
        {CATEGORY_ORDER.map((catKey) => {
					const cat = ACHIEVEMENT_CATEGORIES[catKey];
					const Icon = cat.icon;
					const items = status.achievements.filter((a) => a.category === catKey && (!tierFilter || tierClass(a.level)===tierFilter));
          if (!items.length) return null;
					const stat = catKey === 'charges' ? status.stats.charges : catKey === 'energy' ? status.stats.kwh : status.stats.stations;
					const unlockedCount = items.filter((a) => a.unlocked).length;
					return (
						<div className="achievements-category" key={catKey}>
							<div className="achievements-category-head">
								<span className="achievements-cat-icon" style={{ color: cat.color }}>
									<Icon size={16} />
								</span>
								<div>
									<h3 className="text-xs font-extrabold tracking-tight">{cat.label}</h3>
									<p className="text-[10px] text-muted-foreground">
										{achievementValue(catKey, stat)} · {unlockedCount}/{items.length} conquistas
									</p>
								</div>
							</div>
							<div className="crest-grid">
								{items.map((entry) => (
									<Medal key={entry.id} entry={entry} onClick={() => setSelected(entry)} />
								))}
							</div>
						</div>
					);
				})}

				{status.achievements.length === 0 && (
					<EmptyState title="Nenhuma conquista configurada" description="As medalhas aparecerão aqui assim que forem configuradas pela administração." />
				)}
			</section>

			{/* Detail panel */}
			<Dialog open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
				<DialogContent className="max-h-[88dvh] overflow-y-auto max-w-md rounded-xl">
					<DialogHeader>
						{selected && (
							<div className="flex flex-col items-center gap-3 text-center">
								<Crest entry={selected}/>
         <DialogTitle className="text-center">{selected.name} · +{selected.xp} XP</DialogTitle>
								<DialogDescription className="text-center">
									{ACHIEVEMENT_CATEGORIES[selected.category].label} · {TIER_LABEL[tierClass(selected.level)]}
								</DialogDescription>
							</div>
						)}
					</DialogHeader>
					{selected && (
						<div className="medal-detail-body">
							<p className="text-xs leading-relaxed text-muted-foreground">{selected.description}</p>
							<div className="medal-detail-row">
								<dt>Meta</dt>
								<dd>{achievementValue(selected.category, selected.threshold)}</dd>
							</div>
							<div className="medal-detail-row">
								<dt>Seu progresso</dt>
								<dd className={selected.unlocked ? 'text-[#c2ef32]' : ''}>
									{formatStat(selected.category, Math.min(selected.current, selected.threshold))} / {formatStat(selected.category, selected.threshold)}
								</dd>
							</div>
							{selected.points_reward > 0 && (
								<div className="medal-detail-row">
									<dt>Recompensa</dt>
									<dd>+{selected.points_reward} pontos na carteira Flashub Rewards</dd>
								</div>
							)}
							<div className="medal-detail-row">
								<dt>Situação</dt>
								<dd>{selected.unlocked ? 'Desbloqueada' : 'Bloqueada'}</dd>
							</div>
							{selected.unlocked && selected.unlocked_at && (
								<div className="medal-detail-row">
									<dt>Desbloqueada em</dt>
									<dd>{date(selected.unlocked_at)}</dd>
								</div>
							)}
							{!selected.unlocked && (
								<div className="medal-progress grayscale">
									<div
										className="medal-progress-bar"
										style={{ width: `${Math.min(100, (selected.current / selected.threshold) * 100)}%` }}
									/>
								</div>
							)}
						</div>
					)}
				</DialogContent>
			</Dialog>

			{/* Unlock celebration */}
			<Dialog open={!!celebrate} onOpenChange={(v) => !v && setCelebrate(null)}>
				<DialogContent className="max-h-[88dvh] overflow-y-auto max-w-sm rounded-xl">
					{celebrate && (
						<div className="flex flex-col items-center gap-4 py-4 text-center">
							<div className="celebrate-burst">
								<Crest entry={celebrate}/>
							</div>
							<div>
								<p className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#8caa28]">
									<Sparkles size={13} /> Conquista desbloqueada
								</p>
								<h3 className="mt-2 text-lg font-extrabold tracking-tight">{celebrate.name}</h3>
								<p className="mt-1 text-xs text-muted-foreground">{celebrate.description}</p>
								{celebrate.points_reward > 0 && (
									<p className="mt-3 inline-flex rounded-lg bg-[#eff8d8] px-3 py-1.5 text-xs font-bold text-[#426713]">
										+{celebrate.points_reward} pontos na carteira Flashub Rewards
									</p>
								)}
							</div>
							<button className="btn btn-primary w-full" onClick={() => setCelebrate(null)}>
								Continuar
							</button>
						</div>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
