import './networks.css';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useRevalidator, useSearchParams } from 'react-router';
import { BatteryCharging, Check, ChevronRight, CircleAlert, Coins, Plug, RefreshCw, ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { errorText, evAction } from '@/lib/ev';
import { cpfMask, energy, localTime, receiptTime, whenText } from '@/lib/network-format';
import { loadConnections, networkCall, type Connections, type Live, type Network, type Recharge } from '@/lib/networks';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './network-mark';
import { Gone, useArrival } from './use-profile';

const points = (n: number) => n.toLocaleString('pt-BR') + (n === 1 ? ' ponto' : ' pontos');

/** Walks from the number on the screen to the new one. */
function useCount(value: number) {
	const [shown, setShown] = useState(value);
	const from = useRef(value);
	useEffect(() => {
		const start = from.current, began = performance.now();
		if (start === value || matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return; }
		let frame = requestAnimationFrame(function step(now) {
			const t = Math.min(1, (now - began) / 600);
			from.current = start + (value - start) * (1 - (1 - t) ** 3);
			setShown(from.current);
			if (t < 1) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [value]);
	return shown;
}

const stages = [['Começou', Plug], ['Energia', BatteryCharging], ['Conferida', ShieldCheck], ['Pontos', Coins]] as const;
function LiveCard({ live, network }: { live: Live; network: string }) {
	const kwh = useCount(live.kwh);
	const reached = { charging: live.kwh > 0 ? 2 : 1, ended: 2, review: 2, done: 4, undone: 0 }[live.state];
	const title = { charging: 'Recarregando agora', ended: 'Esperando o registro final', review: 'Recarga em conferência', done: 'Recarga confirmada', undone: 'Recarga cancelada pela rede' }[live.state];
	const note = {
		charging: 'Os pontos entram quando a rede enviar o registro final.',
		ended: 'A recarga terminou. Falta a rede enviar o registro final.',
		review: 'Um dado do registro precisa ser conferido pela rede. Você não precisa fazer nada.',
		done: live.points || live.general ? '+' + points(live.points || live.general) + (live.points ? ' na ' + network : ' no Flashub Rewards') + (live.points && live.general ? ' e +' + points(live.general) + ' no Flashub Rewards' : '') + '.' : 'Ela já está na sua lista.',
		undone: 'Os pontos dela foram devolvidos.',
	}[live.state];
	return (
		<section className="nw-live on-dark" data-state={live.state} aria-label="Recarga ao vivo">
			<div className="nw-meter">
				<p role="status">{title}</p>
				<strong><span className="sr-only">{energy(live.kwh, 1)}</span><span aria-hidden="true">{kwh.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span> <small>kWh</small></strong>
			</div>
			<div className="nw-place"><h2>{live.place || network}</h2><p>{live.place ? network + '. ' : ''}{note}</p></div>
			{live.state !== 'undone' && (
				<ol className="nw-cable" style={{ '--reach': Math.max(0, reached - 1) / 3 } as CSSProperties}>
					{stages.map(([label, Icon], i) => (
						<li key={label} data-on={i < reached || undefined} style={{ '--i': i } as CSSProperties}><span><Icon size={20} aria-hidden="true" /></span>{label}<span className="sr-only">{i < reached ? ': feito' : ': falta'}</span></li>
					))}
				</ol>
			)}
		</section>
	);
}

type Step = { kind: 'doc' | 'code' | 'receipt' | 'detail'; network: Network };
const permission = (name: string) => 'Ao conectar, você autoriza a ' + name + ' a enviar suas recargas ao Flashub. Dá para desligar quando quiser.';

function Sheet({ step, recharge, onStep, onDone }: { step: Step; recharge?: Recharge; onStep: (s: Step | null) => void; onDone: (message: string) => void }) {
	const { kind, network } = step;
	const [opener] = useState(() => document.activeElement as HTMLElement | null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [note, setNote] = useState('');
	const [doc, setDoc] = useState('');
	const [places, setPlaces] = useState<string[] | null>(null);
	const [leaving, setLeaving] = useState(false);
	useEffect(() => { setError(''); setNote(''); setLeaving(false); }, [kind]);
	useEffect(() => {
		if (kind !== 'receipt') return;
		let open = true;
		evAction('network_places', { company: network.company }).then(r => open && setPlaces(r.places as string[]), e => open && setError(errorText(e)));
		return () => { open = false; };
	}, [kind, network.company]);

	async function run(task: () => Promise<void>) {
		setBusy(true);
		setError('');
		try { await task(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
	}
	const ask = () => run(async () => {
		const { left } = await networkCall<{ left: number }>('start', { company: network.company, doc });
		setNote(left ? '' : 'Este foi o último código de hoje.');
		if (kind === 'code') setNote('Pedimos outro código. Vale só o mais novo.');
		onStep({ kind: 'code', network });
	});
	const submit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		if (kind === 'doc') return void ask();
		void run(async () => {
			const result = kind === 'code'
				? await evAction('network_confirm', { company: network.company, code: form.get('code') })
				: await evAction('network_receipt', { company: network.company, place: form.get('place'), at: receiptTime(String(form.get('at'))), kwh: form.get('kwh') });
			if (!result.ok) {
				setError(String(result.message) + (typeof result.left === 'number' ? (result.left ? ' Restam ' + result.left + ' de 3 buscas hoje.' : ' Você já usou as 3 buscas de hoje.') : ''));
				return;
			}
			const charge = result.charge as { place: string; kwh: number } | undefined;
			onDone(charge ? 'Achamos: ' + energy(charge.kwh) + ' kWh em ' + charge.place + '. ' + (network.since ? 'A recarga já está na sua conta.' : 'Sua conta na ' + network.name + ' está conectada.') : 'Sua conta na ' + network.name + ' está conectada.');
		});
	};
	const title = { doc: ['Falta', 'um passo'], code: ['Digite o código', 'do e-mail'], receipt: ['Achar uma recarga', 'pelo recibo'], detail: ['Sua conta na', network.name] }[kind];
	return (
		<Dialog open onOpenChange={open => { if (!open && !busy) onStep(null); }}>
			<DialogContent className="nw-sheet" data-kind={kind} onCloseAutoFocus={event => { event.preventDefault(); opener?.focus(); }}>
				<div className="nw-sheet-head"><NetworkMark name={network.name} color={network.color} id={network.id} logo={network.logo} /><DialogTitle>{title[0]} <em>{title[1]}{kind === 'detail' ? '.' : ''}</em></DialogTitle></div>
				<DialogDescription>
					{kind === 'doc' && 'Seu e-mail do Flashub não está na lista da ' + network.name + '. Informe o CPF do seu cadastro lá, e um código chega no e-mail que a rede tem.'}
					{kind === 'code' && 'Se este CPF estiver no cadastro da ' + network.name + ', o código chega em instantes no e-mail que a rede tem. Ele vale por 10 minutos.'}
					{kind === 'receipt' && 'Informe três dados do recibo. Se baterem com uma única recarga dos últimos 30 dias, ela entra na sua conta' + (network.since ? '.' : ', e as próximas também.')}
					{kind === 'detail' && (network.trouble ? 'A rede está sem responder. O Flashub tenta de novo sozinho, e as recargas desse período entram quando ela voltar.' : network.state === 'code' ? 'Falta a rede enviar o seu código de cliente. Enquanto isso, você pode achar uma recarga pelo recibo.' : 'Suas recargas entram sozinhas e viram pontos.')}
				</DialogDescription>
				{kind === 'detail' ? (
					<>
						<dl className="nw-facts">
							{network.since && <div><dt>Conectada</dt><dd>{whenText(network.since)}</dd></div>}
							<div><dt>Última recarga</dt><dd>{recharge ? energy(recharge.kwh) + ' kWh, ' + whenText(recharge.at) : 'Nenhuma ainda'}</dd></div>
						</dl>
						{error && <p className="nw-error" role="alert">{error}</p>}
						{leaving ? (
							<div className="nw-leave"><p>Desligar a {network.name}? As próximas recargas não entram mais. Os pontos que você já ganhou ficam.</p>
								<div><button className="nw-go" disabled={busy} onClick={() => void run(async () => { await evAction('network_disconnect', { company: network.company }); onDone(network.name + ' desligada. Seus pontos continuam com você.'); })}>{busy ? 'Desligando...' : 'Desligar'}</button><button className="nw-plain" disabled={busy} onClick={() => setLeaving(false)}>Manter conectada</button></div></div>
						) : (
							<div className="nw-stack"><button className="nw-go" onClick={() => onStep({ kind: 'receipt', network })}>Falta uma recarga?</button><button className="nw-plain" onClick={() => setLeaving(true)}>Desligar esta rede</button></div>
						)}
					</>
				) : (
					<form onSubmit={submit} key={kind}>
						{kind === 'doc' && <label>CPF<input name="doc" inputMode="numeric" autoComplete="off" required value={doc} placeholder="000.000.000-00" onChange={e => setDoc(cpfMask(e.target.value))} /></label>}
						{kind === 'code' && <label>Código de 6 números<input className="nw-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="000000" /></label>}
						{kind === 'receipt' && (
							<>
								<label>Eletroposto<select name="place" required defaultValue="" disabled={!places}><option value="" disabled>{places ? 'Escolha' : 'Carregando...'}</option>{places?.map(p => <option key={p}>{p}</option>)}</select></label>
								<div className="nw-pair">
									<label>Quando terminou<input name="at" type="datetime-local" required min={localTime(Date.now() - 30 * 864e5)} max={localTime(Date.now())} /></label>
									<label>Energia, em kWh<input name="kwh" inputMode="decimal" required pattern="\d+([.,]\d+)?" placeholder="18,72" autoComplete="off" /></label>
								</div>
							</>
						)}
						{note && <p className="nw-note" role="status">{note}</p>}
						{error && <p className="nw-error" role="alert">{error}</p>}
						<button className="nw-go" disabled={busy}>{busy ? 'Um instante...' : { doc: 'Enviar código', code: 'Conectar', receipt: network.since ? 'Procurar' : 'Procurar e conectar', detail: '' }[kind]}</button>
						{(kind === 'code' || (kind === 'receipt' && !network.since)) && <p className="nw-fine">{permission(network.name)}</p>}
						{kind === 'doc' && <button type="button" className="nw-plain" onClick={() => onStep({ kind: 'receipt', network })}>Prefiro usar o recibo de uma recarga</button>}
						{kind === 'code' && <div className="nw-stack"><button type="button" className="nw-plain" disabled={busy || !doc} onClick={() => void ask()}>Pedir outro código</button><button type="button" className="nw-plain" onClick={() => onStep({ kind: 'receipt', network })}>Não chegou? Use o recibo</button></div>}
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}

export function DriverNetworks({ workspace }: { workspace: WorkspaceData }) {
	const [data, setData] = useState<Connections | null>(null);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [busy, setBusy] = useState('');
	const [step, setStep] = useState<Step | null>(null);
	const [all, setAll] = useState(false);
	const revalidator = useRevalidator();
	const [params] = useSearchParams();
	const wanted = params.get('foco');
	// A notice can point at a recharge that is after the first five.
	const hidden = !!wanted && !all && !!data?.recharges.slice(5).some(r => r.id === wanted);
	useEffect(() => { if (hidden) setAll(true); }, [hidden]);
	const gone = useArrival(!!data && !hidden);
	const message = useRef<HTMLDivElement>(null);
	const refresh = useRef(revalidator.revalidate);
	refresh.current = revalidator.revalidate;

	const load = useCallback(async () => {
		try {
			setData(await loadConnections());
			setError('');
		} catch (e) {
			setError(errorText(e));
		}
	}, []);
	useEffect(() => { void load(); }, [load]);
	// On a phone the button can be far from the answer.
	useEffect(() => { if (error || notice) message.current?.scrollIntoView({ block: 'nearest' }); }, [error, notice]);

	const installed = data?.installed;
	useEffect(() => {
		if (!installed) return;
		let open = true;
		const stop: (() => void)[] = [];
		const keep = (promise: Promise<() => Promise<void>>) => void promise.then(off => { const end = () => void off().catch(() => {}); if (open) stop.push(end); else end(); }).catch(() => {});
		// The energy goes straight to the screen. Points and lists are asked again when the record is final.
		keep(pb.collection('network_live').subscribe('*', ({ action, record }) => {
			if (action === 'delete') return;
			setData(d => d && { ...d, live: [record as unknown as Live, ...d.live.filter(l => l.id !== record.id)] });
			if (['done', 'undone', 'review'].includes(record.state)) { void load(); void refresh.current(); }
		}));
		keep(pb.collection('sessions').subscribe('*', () => void load()));
		// Whatever happened while the phone was locked.
		const back = () => { if (document.visibilityState === 'visible') void load(); };
		document.addEventListener('visibilitychange', back);
		addEventListener('online', back);
		return () => { open = false; stop.forEach(end => end()); document.removeEventListener('visibilitychange', back); removeEventListener('online', back); };
	}, [installed, load]);

	const nameOf = (company: string) => data?.networks.find(n => n.company === company)?.name || 'sua rede';
	const done = (message: string) => { setStep(null); setNotice(message); void load(); void revalidator.revalidate(); };
	async function run(id: string, task: () => Promise<unknown>, message: string) {
		setBusy(id);
		setError('');
		setNotice('');
		try { await task(); done(message); } catch (e) { setError(errorText(e)); } finally { setBusy(''); }
	}
	const connect = (n: Network) => run(n.id, () => evAction('network_connect', { company: n.company }), 'Pronto. Sua conta na ' + n.name + ' está conectada e as próximas recargas entram sozinhas.');
	const wish = (n: Network) => run(n.id, () => evAction('network_wish', { operator: n.id }), '');
	const verify = () => run('mail', () => pb.collection('users').requestVerification(workspace.user!.email), 'Link enviado para ' + workspace.user!.email + '.');

	const pick = (...states: Network['state'][]) => data?.networks.filter(n => states.includes(n.state)) ?? [];
	const mine = pick('on', 'code'), found = pick('found'), ready = pick('ready'), waiting = pick('waiting');
	const live = data?.live[0];
	const recharges = all ? data?.recharges : data?.recharges.slice(0, 5);
	const last = (n: Network) => data?.recharges.find(r => r.network === n.id && !r.cancelled);
	const mark = (n: Network) => <NetworkMark name={n.name} color={n.color} id={n.id} logo={n.logo} />;

	return (
		<div className="nw">
			{gone && <Gone>Este item não está mais aqui. As recargas mais antigas continuam no extrato, em Programas.</Gone>}
			<div ref={message} className="nw-says">
			<div role="status">{notice && <p className="nw-notice"><Check size={18} aria-hidden="true" />{notice}</p>}</div>
			{error && <div className="nw-fail" role="alert"><CircleAlert size={22} aria-hidden="true" /><p><b>{data ? 'Não deu certo.' : 'Não conseguimos carregar suas conexões.'}</b> {error}</p>{data ? <button className="btn" onClick={() => setError('')}>Fechar</button> : <button className="btn" onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />Tentar de novo</button>}</div>}
			</div>
			{!data && !error && <div className="nw-wait" role="status"><span className="sr-only">Carregando suas conexões</span><i /><i /><i /></div>}
			{data && (
				<>
					{live ? <LiveCard key={live.id} live={live} network={nameOf(live.company)} /> : mine.length > 0 && (
						<section className="nw-live nw-idle on-dark"><Plug size={26} aria-hidden="true" /><div><h2>Nenhuma recarga agora</h2><p>Quando você plugar o carro em uma rede conectada, ela aparece aqui.</p></div></section>
					)}
					{!data.verified && <section className="nw-found"><div><h2>Confirme <em>seu e-mail</em></h2><p>É por ele que achamos suas contas nas redes.</p></div><button className="nw-go" disabled={busy === 'mail'} onClick={() => void verify()}>Enviar link de confirmação</button></section>}
					{found.map(n => (
						<section className="nw-found" key={n.id}>
							{mark(n)}
							<div><h2>Encontramos sua conta <em>na {n.name}.</em></h2><p>{permission(n.name)}</p></div>
							<button className="nw-go" disabled={!!busy} onClick={() => void connect(n)}>{busy === n.id ? 'Conectando...' : 'Conectar'}</button>
						</section>
					))}
					<div className="nw-two">
						<section className="nw-card">
							<h2>Suas redes</h2>
							{!mine.length && <p className="nw-none">{found.length ? 'Toque em Conectar para começar.' : ready.length ? 'Escolha uma rede abaixo para começar.' : 'Nenhuma rede está ligada ao Flashub ainda.'}</p>}
							{mine.map(n => {
								const charge = last(n);
								return (
									<button className="nw-row" key={n.id} data-item={n.company} onClick={() => setStep({ kind: 'detail', network: n })}>
										{mark(n)}
										<span><b>{n.name}</b><small>{n.trouble ? 'Tentamos de novo sozinhos' : n.state === 'code' ? 'A rede não enviou seu código' : charge ? 'Última recarga ' + whenText(charge.at) : 'Esperando a primeira recarga'}</small></span>
										<span className="nw-tag" data-kind={n.trouble || n.state === 'code' ? 'warn' : 'ok'}>{n.trouble ? 'Com problema' : n.state === 'code' ? 'Falta um passo' : 'Conectada'}</span>
										<ChevronRight size={18} aria-hidden="true" />
									</button>
								);
							})}
							{ready.length > 0 && <h3>Prontas para conectar</h3>}
							{ready.map(n => <div className="nw-row" key={n.id} data-item={n.company}>{mark(n)}<span><b>{n.name}</b><small>Não achamos seu e-mail na lista dela</small></span><button className="nw-small" disabled={!data.verified} onClick={() => setStep({ kind: 'doc', network: n })}>Conectar</button></div>)}
							{waiting.length > 0 && <h3>Aguardando a rede</h3>}
							{waiting.length > 0 && <p className="nw-none">Elas ainda não enviam recargas ao Flashub.</p>}
							{waiting.map(n => (
								<div className="nw-row" key={n.id}>{mark(n)}<span><b>{n.name}</b></span>
									{data.installed && (n.wished ? <span className="nw-tag"><Check size={15} aria-hidden="true" />Pedido anotado</span> : <button className="nw-small" disabled={!!busy} onClick={() => void wish(n)}>Quero esta rede</button>)}</div>
							))}
						</section>
						<section className="nw-card">
							<h2>Recargas que chegaram</h2>
							{!recharges?.length && <p className="nw-none">{mine.length ? 'A próxima recarga já aparece aqui.' : 'Conecte uma rede para elas aparecerem aqui.'}</p>}
							{recharges?.map(r => (
								<div className="nw-charge" key={r.id} data-item={r.id} data-off={r.cancelled || undefined}>
									<span><b>{r.place}</b><small>{r.place === r.name ? '' : r.name + ', '}{whenText(r.at)}</small></span>
									<span><b>{energy(r.kwh)} kWh</b><small>{r.cancelled ? 'Cancelada' : r.points ? '+' + points(r.points) : r.general ? '+' + points(r.general) + ' Flashub' : 'Sem pontos'}</small></span>
								</div>
							))}
							{data.recharges.length > 5 && <button className="nw-plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : 'Ver as ' + data.recharges.length + ' últimas'}</button>}
							{mine.length === 1 && <button className="nw-plain" onClick={() => setStep({ kind: 'receipt', network: mine[0] })}>Falta uma recarga?</button>}
							{mine.length > 1 && <p className="nw-none">Falta uma recarga? Toque na rede dela.</p>}
						</section>
					</div>
				</>
			)}
			{step && <Sheet step={step} recharge={last(step.network)} onStep={setStep} onDone={done} />}
		</div>
	);
}
