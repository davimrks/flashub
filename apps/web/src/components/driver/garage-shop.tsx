import './garage-shop.css';
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { Link } from 'react-router';
import { Check, Zap } from 'lucide-react';
import { number } from '@/lib/ev';
import { categories, kinds, standard, Visual, type Inventory, type Item, type Kind } from '../garage-items';
import type { garageScene } from './garage-scene';

export type ShopMode = 'loja' | 'colecao';
export const shopUrl = (mode: ShopMode) => '/motorista?aba=perfil&garagem=' + mode;
export type Scene = ReturnType<typeof garageScene>;
export const sameItem = (a?: Item | null, b?: Item | null) => !!a && !!b && a.kind === b.kind && a.id === b.id;
const pts = (n: number) => number(n) + (n === 1 ? ' pt' : ' pts');
const keyOf = (item: Item) => item.kind + item.id;
const order: Kind[] = ['texture', 'gate', 'light', 'badge', 'cover'];

/** The driver's own garage wearing the item. Without 3D, only the sample of the material shows. */
function Look({ item }: { item: Item }) {
	const drawn = item.kind === 'texture' || item.kind === 'gate' || item.kind === 'light';
	return (
		<span className="gs-look" data-kind={item.kind}>
			{item.kind === 'cover' ? <span className="gs-cover" style={{ '--tint': item.color } as CSSProperties}><span className={'finish-' + item.design} /></span> : <Visual item={item} />}
			{drawn && <canvas data-look={keyOf(item)} width={360} height={216} aria-hidden="true" />}
		</span>
	);
}

/** The shop and the collection, beside the garage. Trying an item changes nothing until it is redeemed. */
export function GarageShop({ mode, onMode, inventory, worn, trying, category, onCategory, onPick, onDrop, onRedeem, busy, issue, done, scene, ready }: {
	mode: ShopMode;
	onMode: (mode: ShopMode) => void;
	inventory: Inventory & { loading: boolean; error: string; reload: () => Promise<void> };
	/** What the garage wears now, one item of each kind. */
	worn: Item[];
	trying: Item | null;
	category: Kind | 'all';
	onCategory: (category: Kind | 'all') => void;
	onPick: (item: Item) => void;
	onDrop: () => void;
	onRedeem: () => void;
	busy: boolean;
	issue: string;
	/** Name of the item that has just been redeemed. */
	done: string;
	scene: RefObject<Scene | null>;
	ready: boolean;
}) {
	const { items, balance, loading, error, reload } = inventory;
	const shop = mode === 'loja';
	const own = [...kinds.map(standard), ...items.filter((i) => i.owned)];
	const missing = items.filter((i) => i.active && !i.owned);
	const list = (shop ? missing : own).filter((i) => category === 'all' || i.kind === category).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
	const grid = useRef<HTMLDivElement>(null);
	const pay = useRef<HTMLDivElement>(null);
	const shots = useRef(new Map<string, HTMLCanvasElement>());
	const names = list.map(keyOf).join();

	// Each tile is a photo of this garage. They are taken one at a time, and kept while the shop is open.
	const latest = useRef({ list, worn });
	latest.current = { list, worn };
	useEffect(() => {
		if (!ready || loading) return;
		let open = true;
		void (async () => {
			for (const canvas of grid.current?.querySelectorAll('canvas') ?? []) {
				const { list, worn } = latest.current;
				const key = canvas.dataset.look!, item = list.find((i) => keyOf(i) === key);
				if (!item) continue;
				let shot = shots.current.get(key);
				if (!shot) {
					await new Promise(requestAnimationFrame);
					if (!open || !scene.current) return;
					const wall = item.kind === 'texture' ? item : worn.find((i) => i.kind === 'texture')!;
					const door = item.kind === 'gate' ? item : worn.find((i) => i.kind === 'gate')!;
					const light = item.kind === 'light' ? item : worn.find((i) => i.kind === 'light')!;
					const ok = await scene.current.thumb({ design: wall.design, tint: wall.color, door: door.design, coat: door.color, light: light.color }, item.kind === 'gate' ? 'gate' : item.kind === 'light' ? 'bay' : 'room', canvas);
					if (!open) return;
					if (!ok) continue;
					shot = document.createElement('canvas');
					shot.width = canvas.width;
					shot.height = canvas.height;
					shot.getContext('2d')?.drawImage(canvas, 0, 0);
					shots.current.set(key, shot);
				} else canvas.getContext('2d')?.drawImage(shot, 0, 0);
				canvas.dataset.on = '';
			}
		})();
		return () => { open = false; };
	}, [names, ready, loading, scene]);
	useLayoutEffect(() => { if (done || issue) pay.current?.focus({ preventScroll: true }); }, [done, issue]);

	const left = trying && !trying.owned ? balance - trying.cost : 0;
	return (
		<aside className="gs on-cream" aria-label={shop ? 'Loja da garagem' : 'Minha coleção'}>
			<div className="gs-seg" role="group" aria-label="O que mostrar">
				<button aria-pressed={shop} onClick={() => onMode('loja')}>Loja</button>
				<button aria-pressed={!shop} onClick={() => onMode('colecao')}>Minha coleção</button>
			</div>
			<p className="gs-fund on-dark"><i><Zap size={21} aria-hidden="true" /></i><span><b>Flashub Rewards</b><small>A loja usa só esta carteira</small></span><strong>{loading ? '…' : pts(balance)}</strong></p>
			<div className="gs-cats" role="group" aria-label="Categoria">
				<button aria-pressed={category === 'all'} onClick={() => onCategory('all')}>Tudo</button>
				{order.map((k) => <button key={k} aria-pressed={category === k} onClick={() => onCategory(k)}>{categories[k]}</button>)}
			</div>
			<div className="gs-tiles" ref={grid} aria-busy={loading}>
				{error ? <p role="alert">{error} <button className="home-link" onClick={() => void reload()}>Tentar de novo</button></p> : loading ? <p role="status">Carregando itens…</p> : list.map((item) => {
					const using = worn.some((w) => sameItem(w, item));
					return (
						<button className="gs-tile" key={keyOf(item)} aria-pressed={shop ? sameItem(trying, item) : using} disabled={busy} onClick={() => onPick(item)}>
							<Look item={item} />
							<span><b>{item.name}</b><small>{using ? <><Check size={16} aria-hidden="true" />Em uso</> : item.owned ? 'Usar' : item.cost ? pts(item.cost) : 'Grátis'}</small></span>
						</button>
					);
				})}
				{!loading && !error && !list.length && <p>{!shop ? 'Você ainda não tem itens aqui.' : items.some((i) => i.active) ? 'Você já tem tudo daqui.' : 'A loja ainda não tem itens publicados.'}</p>}
			</div>
			<div className="gs-pay" ref={pay} tabIndex={-1} aria-live="polite">
				{issue && <p className="gs-issue">{issue}</p>}
				{done ? <><b>{done} já está na sua garagem.</b><p>Está em Minha coleção. Saldo no Flashub Rewards: {pts(balance)}.</p></>
					: trying && !trying.owned ? (
						<>
							<b>{trying.name}</b>
							<p>{!trying.cost ? 'Grátis. Não gasta pontos.' : left < 0 ? (left === -1 ? 'Falta ' : 'Faltam ') + pts(-left) + ' no Flashub Rewards.' : 'Saldo no Flashub Rewards: ' + number(balance) + ' → ' + pts(left)}</p>
							<div>
								{left < 0 ? <Link className="pf-btn pf-main" to="/motorista?aba=mapa">Ver onde recarregar</Link>
									: <button className="pf-btn pf-main" disabled={busy} onClick={onRedeem}>{busy ? 'Resgatando…' : trying.cost ? 'Resgatar por ' + pts(trying.cost) : 'Pegar grátis'}</button>}
								<button className="pf-btn" disabled={busy} onClick={onDrop}>Tirar</button>
							</div>
						</>
					) : <><b>{shop ? 'Toque em um item para provar' : 'Toque em um item para usar'}</b><p>{shop ? 'Provar não gasta pontos.' : 'Trocar é grátis, quantas vezes quiser.'}</p></>}
			</div>
		</aside>
	);
}
