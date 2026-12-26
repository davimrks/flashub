import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Lock } from 'lucide-react';
import type { AchievementEntry } from '@/lib/achievements';
import { mainUnlock, reasonText } from '@/lib/medal-step';
import { Crest, type Landing } from './achievements';
import type { Medals } from './use-profile';

/** Nobody loses what they are typing, and one window never covers another. */
const free = () =>
	!document.hidden
	&& !document.activeElement?.matches('input:not([type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable=true]')
	&& !document.querySelector('[role=dialog][data-state=open], [role=alertdialog][data-state=open], [data-moving]');

type Shown = { entry: AchievementEntry; more: number };

/** The moment a badge comes out, over any screen of the driver. Each badge shows it once. */
export function Unlock({ medals, replay, onReplayed, onShelf }: { medals: Medals; replay: AchievementEntry | null; onReplayed: () => void; onShelf: (landing: Landing) => void }) {
	const [shown, setShown] = useState<Shown | null>(null);
	const badge = useRef<HTMLDivElement>(null);
	const save = useRef<HTMLButtonElement>(null);
	const { status, seen } = medals;
	useEffect(() => {
		if (replay) setShown({ entry: replay, more: 0 });
	}, [replay]);
	useEffect(() => {
		if (!status || shown) return;
		const ids = status.fresh ?? status.newlyUnlocked.map(a => a.id);
		const main = mainUnlock(status.achievements.filter(a => ids.includes(a.id)));
		if (!main) return;
		const look = () => {
			if (!free()) return;
			setShown({ entry: main, more: ids.length - 1 });
			seen(ids);
		};
		const timer = setInterval(look, 600);
		return () => clearInterval(timer);
	}, [status, shown, seen]);

	const close = () => { setShown(null); if (replay) onReplayed(); };
	const shelf = () => {
		const at = badge.current?.getBoundingClientRect();
		if (shown && at) onShelf({ id: shown.entry.id, from: { x: at.x + at.width / 2, y: at.y + at.height / 2, width: at.width } });
		close();
	};
	const a = shown?.entry;
	return (
		<Dialog.Root open={!!shown} onOpenChange={open => { if (!open) close(); }}>
			<Dialog.Portal>
				{a && (
					<Dialog.Content className="pf-moment on-dark" onOpenAutoFocus={event => { event.preventDefault(); save.current?.focus(); }}>
						<div className="pf-mk" ref={badge} aria-hidden="true">
							<i className="pf-wire" />
							<Crest entry={{ ...a, unlocked: false }} />
							<div className="pf-full"><Crest entry={{ ...a, unlocked: true }} /></div>
							<span className="pf-lock"><Lock size={24} /></span>
							<i className="pf-halo" />
							{Array.from({ length: 12 }, (_, i) => <i key={i} className="pf-spark" style={{ '--a': i * 30 + 'deg' } as CSSProperties} />)}
						</div>
						<div className="pf-words">
							<Dialog.Title>{a.name} <em>é sua.</em></Dialog.Title>
							<Dialog.Description>{reasonText(a)}</Dialog.Description>
							<div className="pf-gain">
								<span><b>+{a.xp.toLocaleString('pt-BR')}</b>XP</span>
								{a.points_reward > 0 && <span><b>+{a.points_reward.toLocaleString('pt-BR')}</b>pontos Flashub</span>}
							</div>
							{!!shown?.more && <p>e mais {shown.more} {shown.more === 1 ? 'desbloqueada' : 'desbloqueadas'}</p>}
						</div>
						<button ref={save} className="pf-btn pf-main" onClick={shelf}>Guardar na estante</button>
					</Dialog.Content>
				)}
			</Dialog.Portal>
		</Dialog.Root>
	);
}
