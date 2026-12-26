import { ArrowRight, Copy } from 'lucide-react';
import { inviteMessage, pointsText } from '@/lib/invite-text';
import { inviteUrl } from '@/lib/invites';
import type { WorkspaceData } from '@/lib/workspace-data';
import { send } from './referrals';
import { useInvites, useToast } from './use-profile';

/** The invitation, with the real rule: one link, how much for each one and when. */
export function HomeInvite({ workspace, onList, onPrograms }: { workspace: WorkspaceData; onList: () => void; onPrograms: () => void }) {
	const { data } = useInvites(workspace);
	const { say, node } = useToast();
	const best = data?.networks[0];
	const url = data?.code ? inviteUrl(data.code) : '';
	return (
		<section className="home-invite" aria-labelledby="home-invite-title">
			<Cable />
			<h2 id="home-invite-title">{best ? <>Chame um motorista. <span>Os dois ganham.</span></> : 'Convide um motorista'}</h2>
			{data && !url ? (
				<>
					<p>Entre em um programa de operadora para receber o seu código de convite.</p>
					<button className="home-go" onClick={onPrograms}>Ver programas <ArrowRight size={20} aria-hidden="true" /></button>
				</>
			) : (
				<>
					<p>{best ? <><b>{data!.networks.length > 1 ? 'Até ' : ''}{pointsText(Math.max(...data!.networks.map(n => n.points)))} para cada um</b>, {data!.installed ? 'na primeira recarga do seu amigo em até ' + data!.days + ' dias.' : 'depois da primeira recarga do convidado.'}</> : 'Ele cria a conta pelo seu link, e o convite fica no seu nome.'}</p>
					{url && (
						<div className="home-code">
							<span><small>Seu convite</small><b>{url.replace(/^https?:\/\//, '')}</b></span>
							<button onClick={() => navigator.clipboard.writeText(url).then(() => say('Link copiado.'), () => say('Não deu para copiar agora.'))}><Copy size={17} aria-hidden="true" /> Copiar</button>
						</div>
					)}
					<div className="home-invite-go">
						{url && <button className="home-go" onClick={() => void send(inviteMessage(url), say)}>Convidar <ArrowRight size={20} aria-hidden="true" /></button>}
						<button className="home-link" onClick={onList}>{data?.guests.length ? 'Ver ' + data.guests.length + (data.guests.length === 1 ? ' convidado' : ' convidados') : 'Como funciona'}</button>
					</div>
				</>
			)}
			{node}
		</section>
	);
}

function Car() {
	return (
		<g transform="translate(14 58)">
			<path d="M2 34c0-9 4-13 14-14l12-13C31 3 35 2 40 2h24c6 0 10 2 13 6l9 12c12 1 16 6 16 14v6H2z" fill="var(--ink)" />
			<path d="M34 19l8-9c1-1 3-2 5-2h4v11zM57 8h6c3 0 5 1 7 3l6 8H57z" fill="var(--lime)" />
			<circle cx="26" cy="41" r="10" fill="var(--ink)" stroke="var(--lime)" strokeWidth="4" />
			<circle cx="80" cy="41" r="10" fill="var(--ink)" stroke="var(--lime)" strokeWidth="4" />
		</g>
	);
}
function Cable() {
	return (
		<svg className="home-cable" viewBox="0 0 380 118" aria-hidden="true">
			<Car />
			<g transform="translate(380 0) scale(-1 1)"><Car /></g>
			<path d="M116 90c40 0 34-40 74-40s34 40 74 40" fill="none" stroke="#3f6b1f" strokeWidth="5" strokeLinecap="round" />
			<circle cx="190" cy="50" r="19" fill="var(--ink)" />
			<path d="M192 38l-10 14h7l-1 10 11-14h-8z" fill="var(--lime)" />
		</svg>
	);
}
