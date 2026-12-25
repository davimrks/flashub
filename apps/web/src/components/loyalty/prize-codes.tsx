import './manager.css';
import { useEffect, useState } from 'react';
import { date, errorText, evAction } from '@/lib/ev';
import { untilLabel } from '../hub';
import type { ManagedPrize } from './manager';

const states: Record<ManagedPrize['state'], string> = { ready: 'Esperando o motorista resgatar', redeemed: 'Pronto para validar', used: 'Usado', credited: 'Pontos na carteira', expired: 'Vencido' };

/** Prizes of the network's loyalty card. The network checks the code and applies the prize in its own system. */
export function PrizeCodes() {
	const [prizes, setPrizes] = useState<ManagedPrize[]>([]);
	const [query, setQuery] = useState('');
	const [error, setError] = useState('');
	const [busy, setBusy] = useState('');
	const [revision, reload] = useState(0);
	useEffect(() => {
		let active = true;
		// Without loyalty cards on the server there is nothing to list here.
		evAction('loyalty_manage').then((result) => { if (active) setPrizes(result.prizes as ManagedPrize[]); }).catch(() => {});
		return () => { active = false; };
	}, [revision]);
	if (!prizes.length) return null;
	async function use(prize: ManagedPrize) {
		if (!window.confirm('Validar ' + prize.code + ': ' + prize.label + '? Aplique o prêmio no seu sistema antes de confirmar.')) return;
		setBusy(prize.id);
		setError('');
		try {
			await evAction('loyalty_use', { id: prize.id });
			reload((n) => n + 1);
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}
	const plain = (s: string) => s.toLowerCase().trim();
	const shown = prizes.filter((p) => plain(p.code + ' ' + p.driver + ' ' + p.label).includes(plain(query)));
	return (
		<section className="panel mb-5">
			<div className="panel-head"><h2 className="section-title">Prêmios do cartão fidelidade</h2>
				<label className="field"><span className="sr-only">Buscar prêmio por código ou motorista</span><input type="search" placeholder="Código ou motorista" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
			</div>
			{error && <p className="error-box m-4" role="alert">{error}</p>}
			<ul className="loym-list px-5">
				{shown.map((p) => (
					<li key={p.id}>
						<span><b>{p.code || p.label}</b><small>{[p.code && p.label, p.driver, 'completo em ' + date(p.finished), ['ready', 'redeemed'].includes(p.state) && 'vale até ' + untilLabel(p.until)].filter(Boolean).join(', ')}</small></span>
						{p.state === 'redeemed' ? <button className="btn btn-primary" disabled={!!busy} onClick={() => void use(p)}>{busy === p.id ? 'Validando…' : 'Validar prêmio'}</button> : <span className="badge badge-gray">{states[p.state]}</span>}
					</li>
				))}
				{!shown.length && <li>Nenhum prêmio com essa busca.</li>}
			</ul>
		</section>
	);
}
