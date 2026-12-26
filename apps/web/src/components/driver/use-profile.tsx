import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import { fetchAchievements, type AchievementStatus } from '@/lib/achievements';
import { errorText, evAction } from '@/lib/ev';
import { loadInvites, type Invites } from '@/lib/invites';
import type { Notice } from '@/lib/notices';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { WorkspaceData } from '@/lib/workspace-data';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Keeps listening while the screen is open, even if the answer comes after it closed. */
export function listen(collection: string, on: (event: { action: string; record: Record<string, unknown> }) => void) {
	let open = true, stop: (() => void) | undefined;
	pb.collection(collection).subscribe('*', on).then(off => {
		const end = () => void off().catch(() => {});
		if (open) stop = end; else end();
	}).catch(() => {});
	return () => { open = false; stop?.(); };
}

export type Medals = { status?: AchievementStatus; error: string; reload: () => void; seen: (ids: string[]) => void };
export function useMedals(active: boolean): Medals {
	const [status, setStatus] = useState<AchievementStatus>();
	const [error, setError] = useState('');
	const load = useCallback(() => {
		fetchAchievements().then(s => { setStatus(s); setError(''); }, e => setError(errorText(e)));
	}, []);
	useEffect(() => {
		if (!active) return;
		load();
		let wait = 0;
		// Several badges can come out together: one question answers for all.
		const soon = () => { clearTimeout(wait); wait = window.setTimeout(load, 200); };
		const stops = [listen('user_achievements', ({ action }) => { if (action === 'create') soon(); }), listen('sessions', soon)];
		return () => { clearTimeout(wait); stops.forEach(stop => stop()); };
	}, [active, load]);
	const seen = useCallback((ids: string[]) => {
		setStatus(s => s && { ...s, fresh: [], newlyUnlocked: [] });
		void evAction('achievement_seen', { ids }).catch(() => {});
	}, []);
	return { status, error, reload: load, seen };
}

export type InviteState = { data?: Invites; error: string; reload: () => void };
export function useInvites(workspace: WorkspaceData, signal = ''): InviteState {
	const [data, setData] = useState<Invites>();
	const [error, setError] = useState('');
	const latest = useRef(workspace);
	latest.current = workspace;
	const load = useCallback(() => {
		loadInvites(latest.current).then(r => { setData(r); setError(''); }, e => setError(errorText(e)));
	}, []);
	useEffect(load, [load, signal]);
	return { data, error, reload: load };
}

export type Notices = { list: Notice[]; arrived: Set<string>; ring: number; mark: (ids: string[], read: boolean) => Promise<boolean> };
export function useNotices(records: Notice[] | undefined, onNew: () => void): Notices {
	const [list, setList] = useState<Notice[]>(records ?? []);
	const [arrived, setArrived] = useState(new Set<string>());
	const [ring, setRing] = useState(0);
	const known = useRef(new Set<string>());
	const told = useRef(onNew);
	told.current = onNew;
	useEffect(() => {
		setList(records ?? []);
		records?.forEach(n => known.current.add(n.id));
	}, [records]);
	useEffect(() => listen('notifications', ({ action, record }) => {
		const n = record as unknown as Notice;
		if (action === 'delete') return setList(l => l.filter(x => x.id !== n.id));
		setList(l => (l.some(x => x.id === n.id) ? l.map(x => (x.id === n.id ? n : x)) : [n, ...l]));
		if (action !== 'create' || known.current.has(n.id)) return;
		known.current.add(n.id);
		setArrived(a => new Set(a).add(n.id));
		setRing(r => r + 1);
		told.current();
	}), []);
	const mark = useCallback(async (ids: string[], read: boolean) => {
		const wanted = new Set(ids);
		const change = (value: boolean) => setList(l => l.map(n => (wanted.has(n.id) ? { ...n, read: value } : n)));
		change(read);
		try {
			await evAction('notices_mark', { ids, read });
			return true;
		} catch (error) {
			// Servers from before this screen only know how to mark everything.
			if (read && ids.length > 1 && /não reconhecida/i.test(errorText(error)) && await evAction('notifications_read').then(() => true, () => false)) return true;
			change(!read);
			return false;
		}
	}, []);
	return { list, arrived, ring, mark };
}

/** A short answer at the bottom, with a way back when there is one. */
export function useToast() {
	const [toast, setToast] = useState<{ text: string; undo?: () => void; key: number }>();
	const [held, hold] = useState(false);
	useEffect(() => {
		if (!toast || held) return;
		const timer = setTimeout(() => setToast(undefined), toast.undo ? 7000 : 4500);
		return () => clearTimeout(timer);
	}, [toast, held]);
	const say = useCallback((text: string, undo?: () => void) => { hold(false); setToast({ text, undo, key: Date.now() }); }, []);
	const node = typeof document === 'undefined' ? null : createPortal(
		<div className="pf-toast-place" role="status">
			{toast && (
				<div className="pf-toast on-dark" key={toast.key} onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}>
					<span>{toast.text}</span>
					{toast.undo && <button onClick={() => { setToast(undefined); toast.undo?.(); }}>Desfazer</button>}
				</div>
			)}
		</div>, document.body);
	return { say, node };
}

/** Lights the item a notice points at. Returns true when it is not there any more. */
export function useArrival(ready: boolean): boolean {
	const [params, setParams] = useSearchParams();
	const [missing, setMissing] = useState(false);
	const id = params.get('foco');
	useEffect(() => {
		if (!id || !ready) return;
		const moving = document.querySelector('[data-moving]');
		const timer = setTimeout(() => {
			const item = [...document.querySelectorAll<HTMLElement>('[data-item]')].find(e => e.dataset.item === id);
			setMissing(!item);
			if (item) {
				item.scrollIntoView({ block: 'center', inline: 'center', behavior: calm() ? 'auto' : 'smooth' });
				item.setAttribute('data-arrived', '');
				setTimeout(() => item.removeAttribute('data-arrived'), 2600);
				const target = item.matches('button, a') ? item : item.querySelector<HTMLElement>('button, a');
				target?.focus({ preventScroll: true });
			}
			setParams(now => { const next = new URLSearchParams(now); next.delete('foco'); return next; }, { replace: true, preventScrollReset: true });
		}, moving ? 780 : 60);
		return () => clearTimeout(timer);
	}, [id, ready, setParams]);
	return missing;
}
export const Gone = ({ children }: { children: string }) => <p className="pf-gone" role="status">{children}</p>;
