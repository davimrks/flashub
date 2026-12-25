import { useState } from 'react';
import { ArrowRight, Copy } from 'lucide-react';
import type { WorkspaceData } from '@/lib/workspace-data';
import { count, points } from './benefit-parts';
import { listInvites, useInvite } from './use-invite';

/** The invitation, with the real rule: which network, how much for each one and when. */
export function HomeInvite({ workspace, onList, onPrograms }: { workspace: WorkspaceData; onList: () => void; onPrograms: () => void }) {
	const invites = listInvites(workspace).filter(i => i.code);
	const [picked, pick] = useState('');
	const { message, share, copy } = useInvite();
	const invite = invites.find(i => i.id === picked) ?? invites[0];
	const mine = new Set(listInvites(workspace).map(i => i.id));
	const sent = workspace.records.referrals.filter(r => mine.has(r.referrer)).length;
	return (
		<section className="home-invite" aria-labelledby="home-invite-title">
			<Cable />
			<h2 id="home-invite-title">{invite?.points ? <>Chame um motorista. <span>Os dois ganham.</span></> : 'Convide um motorista'}</h2>
			{!invite && mine.size > 0 ? (
				<>
					<p>As redes em que você está ainda não liberaram o seu código. Quando houver um, ele aparece aqui.</p>
					<button className="home-go" onClick={onList}>Como funciona <ArrowRight size={20} aria-hidden="true" /></button>
				</>
			) : !invite ? (
				<>
					<p>Entre em um programa de operadora para receber o seu código de convite.</p>
					<button className="home-go" onClick={onPrograms}>Ver programas <ArrowRight size={20} aria-hidden="true" /></button>
				</>
			) : (
				<>
					{invites.length > 1 && (
						<label>
							<span>Convidar para</span>
							<select value={invite.id} onChange={e => pick(e.target.value)}>
								{invites.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
							</select>
						</label>
					)}
					<p>
						{invite.points > 0 && <><b>{points(invite.points)} para cada um</b>, depois da primeira recarga do convidado. </>}
						O código vale {invites.length > 1 ? 'só nessa rede' : <>no <b>{invite.name}</b></>}, antes da primeira recarga.
					</p>
					<div className="home-code">
						<span><small>Seu código</small><b>{invite.code}</b></span>
						<button onClick={() => copy(invite.code)}><Copy size={17} aria-hidden="true" /> Copiar</button>
					</div>
					<div className="home-invite-go">
						<button className="home-go" onClick={() => share(invite.code)}>Convidar <ArrowRight size={20} aria-hidden="true" /></button>
						<button className="home-link" onClick={onList}>{sent ? 'Ver ' + count(sent, 'indicação', 'indicações') : 'Como funciona'}</button>
					</div>
				</>
			)}
			<p role="status">{message}</p>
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
