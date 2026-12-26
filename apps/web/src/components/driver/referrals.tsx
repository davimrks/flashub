import { useEffect, useRef, useState } from 'react';
import { Coins, Copy, Plug, QrCode, Send, UserRound, UserRoundPlus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { guestSteps, guestText, inviteMessage, pointsText, reminder, type Guest } from '@/lib/invite-text';
import { inviteUrl, type Invites } from '@/lib/invites';
import { NetworkMark } from './network-mark';
import { calm, Gone, useArrival, useToast, type InviteState } from './use-profile';

/** Opens the share sheet of the phone, or copies the text. Sending is always up to the person. */
export async function send(text: string, say: (message: string) => void) {
	try {
		if (navigator.share) return await navigator.share({ title: 'Flashub', text });
		await navigator.clipboard.writeText(text);
		say('Mensagem copiada. Agora é só colar na conversa.');
	} catch (error) {
		// Closing the share sheet is a choice, not a failure.
		if (!(error instanceof DOMException && error.name === 'AbortError')) say('Não deu para abrir o envio. Copie o link e mande para o seu amigo.');
	}
}

function InviteCard({ code, say }: { code: string; say: (message: string) => void }) {
	const plane = useRef<HTMLSpanElement>(null);
	const [qr, setQr] = useState('');
	const url = inviteUrl(code);
	const fly = () => {
		const el = plane.current;
		if (!el || calm()) return;
		const wide = el.parentElement!.clientWidth;
		el.getAnimations().forEach(a => a.cancel());
		el.animate([
			{ transform: 'none' }, { transform: `translate(${wide * 0.42}px,-58px) rotate(18deg)`, offset: 0.5 },
			{ transform: `translate(${wide * 0.8}px,4px) rotate(64deg)`, opacity: 1, offset: 0.9 }, { transform: `translate(${wide * 0.8}px,12px) rotate(64deg)`, opacity: 0 },
		], { duration: 900, easing: 'cubic-bezier(.45,0,.3,1)' });
	};
	const copy = () => navigator.clipboard.writeText(url).then(() => say('Link copiado.'), () => say('Não deu para copiar. Toque no link e segure para selecionar.'));
	async function show() {
		try {
			const { toDataURL } = await import('qrcode');
			setQr(await toDataURL(url, { width: 720, margin: 2, color: { dark: '#12201d', light: '#ffffff' } }));
		} catch {
			say('Não deu para desenhar o QR agora. O link funciona do mesmo jeito.');
		}
	}
	return (
		<section className="pf-card pf-invite on-dark">
			<h2>Seu convite</h2>
			<div className="pf-fly" aria-hidden="true">
				<svg viewBox="0 0 400 150" preserveAspectRatio="none" fill="none"><path d="M45 100C120 -10 280 -10 355 100" stroke="#8fae9d" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
				<span><UserRound size={28} /></span><span><UserRound size={28} /></span><span ref={plane}><Send size={34} /></span>
			</div>
			<div className="pf-link"><span>{url.replace(/^https?:\/\//, '')}</span><button className="pf-btn" onClick={() => void copy()}><Copy size={18} aria-hidden="true" />Copiar</button></div>
			<div className="pf-acts">
				<button className="pf-btn pf-main" onClick={() => { fly(); void send(inviteMessage(url), say); }}><Send size={18} aria-hidden="true" />Enviar convite</button>
				<button className="pf-btn" onClick={() => void show()}><QrCode size={18} aria-hidden="true" />Mostrar QR</button>
			</div>
			<Dialog open={!!qr} onOpenChange={open => { if (!open) setQr(''); }}>
				<DialogContent className="pf-sheet">
					<DialogTitle>Mostre <em>para o seu amigo</em></DialogTitle>
					<DialogDescription>Ele aponta a câmera e cria a conta já com o seu convite.</DialogDescription>
					<img className="pf-qr" src={qr} alt={'QR do convite ' + code} />
				</DialogContent>
			</Dialog>
		</section>
	);
}

function How({ data }: { data: Invites }) {
	const { networks, days, installed } = data;
	return (
		<section className="pf-card">
			<h2>Como os dois ganham</h2>
			<ol className="pf-steps">
				<li><span><UserRoundPlus size={19} aria-hidden="true" /></span><div><b>{installed ? 'Seu amigo cria a conta pelo link' : 'Seu amigo usa o seu código'}</b><p>{installed ? 'O convite já fica no seu nome. Ninguém digita código.' : 'Ele informa o código ao entrar em uma campanha da mesma rede.'}</p></div></li>
				<li><span><Plug size={19} aria-hidden="true" /></span><div><b>Ele faz a primeira recarga</b><p>{installed ? 'Em qualquer rede da lista abaixo, em até ' + days + ' dias.' : 'Precisa ser a primeira dele nessa rede.'}</p></div></li>
				<li><span><Coins size={19} aria-hidden="true" /></span><div><b>Os pontos caem para os dois</b><p>Na carteira da rede dessa recarga.</p></div></li>
			</ol>
			{networks.length ? (
				<ul className="pf-pays">{networks.map(n => <li key={n.company}><NetworkMark name={n.name} color={n.color} id={n.id} logo={n.logo} /><b>{n.name}</b><span>{pointsText(n.points)} para cada um</span></li>)}</ul>
			) : <p className="pf-none">Nenhuma rede está pagando por convite agora. Seu link continua valendo para quando houver uma.</p>}
		</section>
	);
}

const steps = ['Entrou', 'Recarregou', 'Pontos'];
function GuestRow({ guest, url, say }: { guest: Guest; url: string; say: (message: string) => void }) {
	const done = guestSteps(guest);
	return (
		<li className="pf-guest" data-item={guest.id} data-off={guest.stage === 'late' || guest.stage === 'void' || undefined}>
			<span className="pf-face" aria-hidden="true">{guest.name[0]}</span>
			<div>
				<b>{guest.name}</b><p>{guestText(guest)}</p>
				{guest.stage !== 'void' && <ol className="pf-track">{steps.map((label, i) => <li key={label} data-on={i < done || undefined} style={{ transitionDelay: i * 160 + 'ms' }}>{label}<span className="sr-only">{i < done ? ': feito' : ': falta'}</span></li>)}</ol>}
			</div>
			{guest.stage === 'done' ? guest.points > 0 && <strong>+{pointsText(guest.points)} para cada um</strong> : guest.stage === 'waiting' && <button className="pf-btn" onClick={() => void send(reminder(guest, url), say)}>Lembrar</button>}
		</li>
	);
}

export function DriverReferrals({ invites: { data, error, reload } }: { invites: InviteState }) {
	const { say, node } = useToast();
	const gone = useArrival(!!data);
	const [all, setAll] = useState(false);
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => setNow(Date.now()), [data]);
	if (error && !data) return <Failed what="seus convites" error={error} onRetry={reload} />;
	if (!data) return <Waiting what="seus convites" />;
	const url = inviteUrl(data.code);
	const guests = all ? data.guests : data.guests.slice(0, 20);
	return (
		<>
			{gone && <Gone>Este convite não está mais na lista. Os que continuam valendo estão abaixo.</Gone>}
			{data.mine?.stage === 'waiting' && <section className="pf-card pf-mine"><UserRoundPlus size={24} aria-hidden="true" /><p><b>{data.mine.name} convidou você.</b> Faça sua primeira recarga em uma rede da lista e os dois ganham. {guestText(data.mine, now).split('. ')[1]}.</p></section>}
			<div className="pf-two">
				{data.code ? <InviteCard code={data.code} say={say} /> : <section className="pf-card pf-invite on-dark"><h2>Seu convite</h2><p>Entre no programa de uma rede para receber o seu código de convite.</p></section>}
				<How data={data} />
			</div>
			<section className="pf-card">
				<h2>Seus convidados</h2>
				{guests.length ? <ul className="pf-guests">{guests.map(g => <GuestRow key={g.id} guest={g} url={url} say={say} />)}</ul> : <p className="pf-none">Quando alguém criar a conta pelo seu link, você acompanha aqui.</p>}
				{data.guests.length > guests.length && <button className="pf-btn" onClick={() => setAll(true)}>Mostrar os {data.guests.length}</button>}
			</section>
			{node}
		</>
	);
}

export function Waiting({ what }: { what: string }) {
	return <div className="pf-wait" role="status"><span className="sr-only">Carregando {what}</span><i /><i /><i /></div>;
}
export function Failed({ what, error, onRetry }: { what: string; error: string; onRetry: () => void }) {
	return <div className="pf-failed" role="alert"><p><b>Não conseguimos carregar {what}.</b> {error}</p><button className="pf-btn" onClick={onRetry}>Tentar de novo</button></div>;
}
