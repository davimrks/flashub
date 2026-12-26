import './contests.css';
import './manager.css';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { dayOf, endOf, kinds, periods, pot, stage, when, worth, type Contest, type Period, type Reward, type Rules, type Sponsor } from '@/lib/contests';
import { date, errorText, evAction } from '@/lib/ev';
import { explain } from '@/lib/rank-step';
import { shortScore, type RankingMetric } from '@/lib/rankings';
import { PrizeManager } from '../admin/prize-manager';
import { ContestCard, sponsored } from './card';

type Managed = Contest & { own: boolean; pending: number };
type Data = { now: string; points: boolean; sponsor: Sponsor; contests: Managed[] };
type Winner = { id?: string; user: string; name: string; email: string; position: number; score: number; tied: boolean; pot?: number; amount: number | null; paid?: string };

const DAY = 86_400_000;
const blank: Rules = { title: '', drive: 'ev', start: '', end: '', metric: 'kwh', ties: ['charges', 'units'], cents: [0, 0, 0], reward: 'cash', period: 'month', repeat: true, note: '' };
const metrics: Record<RankingMetric, string> = { kwh: 'Energia carregada', charges: 'Número de recargas', units: 'Eletropostos diferentes', co2: 'CO₂ evitado, em estimativa', economy: 'Economia, em estimativa' };
/** Days are typed in Brasília time. The end is the last day that counts. */
const brazil = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
const toDay = (iso: string, last = false) => (iso ? brazil.format(new Date(Date.parse(iso) - (last ? 1 : 0))) : '');
const fromDay = (value: string, last = false) => (value ? new Date(Date.parse(value + 'T03:00:00.000Z') + (last ? DAY : 0)).toISOString() : '');
const typed = (reward: Reward, v: number) => (!v ? '' : reward === 'points' ? String(v) : (v / 100).toFixed(2).replace('.', ','));
const parse = (reward: Reward, text: string) => {
	const clean = text.trim().replace(/\.(?=\d{3}(\D|$))/g, '');
	return reward === 'points' ? (/^\d+$/.test(clean) ? Number(clean) : 0) : /^\d+([.,]\d{1,2})?$/.test(clean) ? Math.round(Number(clean.replace(',', '.')) * 100) : 0;
};

function Choice<T extends string>({ legend, value, options, onPick }: { legend: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
	return (
		<fieldset className="cm-choice">
			<legend>{legend}</legend>
			{options.map(([id, label]) => <button type="button" key={id} aria-pressed={value === id} onClick={() => onPick(id)}>{label}</button>)}
		</fieldset>
	);
}

function Editor({ initial, sponsor, points, now, onClose }: { initial?: Managed; sponsor: Sponsor; points: boolean; now: number; onClose: (notice?: string) => void }) {
	const [draft, setDraft] = useState<Rules>(() => (initial ? { ...initial, cents: initial.cents.length ? initial.cents : [0, 0, 0] } : { ...blank, start: fromDay(brazil.format(now + DAY)) }));
	const [amounts, setAmounts] = useState(() => draft.cents.map(v => typed(draft.reward, v)));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const set = (next: Partial<Rules>) => setDraft(d => ({ ...d, ...next }));
	const rules: Rules = { ...draft, cents: amounts.map(a => parse(draft.reward, a)), end: endOf(draft.start, draft.period, draft.end), repeat: draft.repeat && draft.period !== 'custom' };
	const main = ['co2', 'economy'].includes(rules.metric) ? 'kwh' : rules.metric;
	const breakers = (['kwh', 'charges', 'units'] as RankingMetric[]).filter(k => k !== main);
	const starts = Date.parse(rules.start);

	async function save(published: boolean) {
		setError('');
		if (amounts.some((a, i) => a.trim() && !rules.cents[i])) return setError(rules.reward === 'points' ? 'Use só números inteiros nos pontos.' : 'Confira os valores: use até duas casas depois da vírgula.');
		if (published) {
			const lock = starts <= Date.now() ? 'Ela começa agora e as regras não mudam mais.' : 'As regras podem mudar até o começo, em ' + dayOf(rules.start) + '.';
			if (!window.confirm('Publicar ' + (rules.title || 'a disputa') + ' com ' + worth(rules.reward, pot(rules)) + ' em prêmios? ' + lock)) return;
		} else if (initial?.published && !window.confirm('Tirar a disputa do ar? Quem já entrou é avisado.')) return;
		setBusy(true);
		try {
			await evAction('contest_save', { ...rules, id: initial?.id, version: initial?.version, published });
			onClose(published ? 'Disputa publicada.' : 'Rascunho salvo.');
		} catch (e) {
			setError(errorText(e));
			setBusy(false);
		}
	}
	async function remove() {
		if (!initial || !window.confirm('Apagar o rascunho ' + initial.title + '?')) return;
		setBusy(true);
		try {
			await evAction('contest_delete', { id: initial.id });
			onClose('Rascunho apagado.');
		} catch (e) {
			setError(errorText(e));
			setBusy(false);
		}
	}
	const submit = (event: FormEvent) => { event.preventDefault(); void save(true); };
	return (
		<>
			<button className="btn mb-4" disabled={busy} onClick={() => onClose()}><ArrowLeft size={17} aria-hidden="true" />Voltar às disputas</button>
			<div className="cm-editor">
				<form className="cm-form" onSubmit={submit}>
					<h2>{initial ? 'Editar disputa' : 'Nova disputa'}</h2>
					<label className="cm-field">Nome<input required maxLength={90} value={rules.title} placeholder="Ex.: Copa de janeiro" onChange={e => set({ title: e.target.value })} /></label>
					<Choice legend="Quem disputa" value={rules.drive} options={[['ev', kinds.ev], ['hybrid', kinds.hybrid]]} onPick={drive => set({ drive })} />
					<Choice legend="Quanto dura" value={rules.period} options={Object.entries(periods).map(([id, label]) => [id as Period, id === 'custom' ? 'Escolher datas' : label])} onPick={period => set({ period, end: period === 'custom' ? rules.end : '' })} />
					<div className="cm-pair">
						<label className="cm-field">Começa em<input type="date" required value={toDay(rules.start)} onChange={e => set({ start: fromDay(e.target.value) })} /></label>
						{rules.period === 'custom'
							? <label className="cm-field">Último dia<input type="date" required value={toDay(rules.end, true)} min={toDay(rules.start)} onChange={e => set({ end: fromDay(e.target.value, true) })} /></label>
							: rules.end && <p className="cm-end">Último dia<b>{date(new Date(Date.parse(rules.end) - 1).toISOString())}</b></p>}
					</div>
					{rules.period !== 'custom' && <Choice legend="Quando terminar" value={rules.repeat ? 'yes' : 'no'} options={[['yes', 'Começa outra igual'], ['no', 'Encerra']]} onPick={v => set({ repeat: v === 'yes' })} />}
					<Choice legend="O prêmio é" value={rules.reward} options={[['cash', 'Dinheiro'], ['credit', 'Saldo de recarga'], ...(points ? [['points', sponsor.company ? 'Pontos da rede' : 'Pontos Flashub'] as [Reward, string]] : [])]} onPick={reward => { set({ reward }); if ((reward === 'points') !== (rules.reward === 'points')) setAmounts(amounts.map(() => '')); }} />
					<fieldset className="cm-places">
						<legend>Quanto cada lugar ganha</legend>
						{amounts.map((value, i) => (
							<label key={i}>{i + 1}º lugar{rules.reward === 'points' ? ', em pontos' : ', em R$'}
								<span><input inputMode={rules.reward === 'points' ? 'numeric' : 'decimal'} value={value} placeholder={rules.reward === 'points' ? '500' : '100,00'} onChange={e => setAmounts(amounts.map((v, j) => (j === i ? e.target.value : v)))} />
									{i > 0 && i === amounts.length - 1 && <button type="button" aria-label={'Remover ' + (i + 1) + 'º lugar'} onClick={() => setAmounts(amounts.slice(0, -1))}><Trash2 size={18} aria-hidden="true" /></button>}</span>
							</label>
						))}
						{amounts.length < 50 && <button type="button" className="btn" onClick={() => setAmounts([...amounts, ''])}><Plus size={17} aria-hidden="true" />Mais um lugar</button>}
					</fieldset>
					<div className="cm-pair">
						<label className="cm-field">Vence quem tiver mais<select value={rules.metric} onChange={e => set({ metric: e.target.value as RankingMetric, ties: [] })}>{Object.entries(metrics).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
						{[0, 1].map(i => (
							<label className="cm-field" key={i}>{i ? 'Depois, por' : 'Desempate por'}
								<select value={rules.ties[i] ?? ''} disabled={i > rules.ties.length} onChange={e => set({ ties: e.target.value ? [...rules.ties.slice(0, i), e.target.value as RankingMetric] : rules.ties.slice(0, i) })}>
									<option value="">Nenhum critério</option>
									{breakers.filter(k => !rules.ties.slice(0, i).includes(k)).map(k => <option key={k} value={k}>{metrics[k]}</option>)}
								</select>
							</label>
						))}
					</div>
					<label className="cm-field">Como o prêmio é entregue<textarea rows={4} maxLength={1800} value={rules.note} placeholder="Ex.: falamos com você pelo e-mail da conta em até 5 dias úteis." onChange={e => set({ note: e.target.value })} /></label>
					<p className="cm-law">Disputa com prêmio pode precisar de autorização do governo. Confirme com um advogado antes de publicar.{rules.reward !== 'points' && ' O Flashub não movimenta dinheiro: você entrega o prêmio e marca como pago.'}</p>
					{error && <p className="error-box" role="alert">{error}</p>}
					<div className="cm-actions">
						<button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Publicar disputa'}</button>
						<button type="button" className="btn" disabled={busy} onClick={() => void save(false)}>{initial?.published ? 'Voltar para rascunho' : 'Salvar rascunho'}</button>
						{initial && !initial.published && <button type="button" className="btn" disabled={busy} onClick={() => void remove()}>Apagar</button>}
					</div>
				</form>
				<aside className="cm-preview">
					<h3>O motorista vê assim</h3>
					<ContestCard c={{ ...rules, title: rules.title || 'Nome da disputa', sponsor }}><b>{rules.start && rules.end ? when(rules, now) : 'Escolha as datas'}</b><span>{explain(rules.metric).rule} vence.</span></ContestCard>
				</aside>
			</div>
		</>
	);
}

function Results({ c, now, onClose }: { c: Managed; now: number; onClose: () => void }) {
	const [data, setData] = useState<{ closed: string; winners: Winner[] }>();
	const [amounts, setAmounts] = useState<Record<string, string>>({});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const load = useCallback(async () => {
		try {
			setData((await evAction('contest_results', { id: c.id })) as unknown as { closed: string; winners: Winner[] });
		} catch (e) {
			setError(errorText(e));
		}
	}, [c.id]);
	useEffect(() => { void load(); }, [load]);
	async function run(action: string, more: Record<string, unknown>) {
		setBusy(true);
		setError('');
		try {
			await evAction(action, { id: c.id, ...more });
		} catch (e) {
			setError(errorText(e));
		}
		await load();
		setBusy(false);
	}
	function confirm() {
		if (!data || !window.confirm('Confirmar o resultado? A tabela fica como está e os vencedores são avisados.')) return;
		void run('contest_close', { seen: data.winners.map(w => w.user), amounts: Object.fromEntries(data.winners.filter(w => w.tied).map(w => [w.user, parse(c.reward, amounts[w.user] ?? '')])) });
	}
	return (
		<>
			<button className="btn mb-4" onClick={onClose}><ArrowLeft size={17} aria-hidden="true" />Voltar às disputas</button>
			<section className="cm-results">
				<h2>Resultado: {c.title}</h2>
				<p>{when(c, now)}. {data?.closed ? 'Resultado confirmado em ' + date(data.closed) + '.' : 'Confira antes de confirmar. Uma recarga cancelada ainda muda esta lista.'}</p>
				{error && <p className="error-box" role="alert">{error}</p>}
				{!data ? !error && <p role="status">Carregando…</p> : !data.winners.length ? <p>Ninguém teve recarga válida nesta disputa.</p> : (
					<ol>
						{data.winners.map(w => (
							<li key={w.user}>
								<b>{w.position}º</b>
								<p><b>{w.name}</b><span>{w.email}</span></p>
								<span>{shortScore(c.metric, w.score)}{w.tied && ', empate'}</span>
								{w.tied && !data.closed
									? <label>Parte de {worth(c.reward, w.pot ?? 0)}<input inputMode="decimal" value={amounts[w.user] ?? ''} placeholder={typed(c.reward, Math.floor((w.pot ?? 0) / data.winners.filter(o => o.position === w.position).length))} onChange={e => setAmounts({ ...amounts, [w.user]: e.target.value })} /></label>
									: <strong>{worth(c.reward, w.amount ?? 0)}</strong>}
								{data.closed && (w.paid ? <em>{c.reward === 'points' ? 'Creditado' : 'Pago'} em {date(w.paid)}</em>
									: <button className="btn btn-primary" disabled={busy} onClick={() => { if (window.confirm(c.reward === 'points' ? 'Creditar ' + worth(c.reward, w.amount ?? 0) + ' para ' + w.name + '?' : 'Marcar como pago? Faça isso só depois de entregar o prêmio.')) void run('contest_pay', { result: w.id }); }}>{c.reward === 'points' ? 'Creditar pontos' : 'Marcar como pago'}</button>)}
							</li>
						))}
					</ol>
				)}
				{data && !data.closed && <button className="btn btn-primary" disabled={busy} onClick={confirm}>{busy ? 'Confirmando…' : 'Confirmar resultado'}</button>}
			</section>
		</>
	);
}

const groups = [['pay', 'Para conferir ou pagar'], ['open', 'Em disputa'], ['soon', 'Ainda não começaram'], ['draft', 'Rascunhos'], ['done', 'Terminadas']] as const;
function groupOf(c: Managed, now: number): (typeof groups)[number][0] {
	if (!c.published) return 'draft';
	const s = stage(c, now);
	return s === 'over' ? (c.own && (!c.closed || c.pending) ? 'pay' : 'done') : s;
}

/** Where a network and Flashub create their contests. The administration also watches the ones of the networks. */
export function ContestManager({ admin }: { admin?: boolean }) {
	const [data, setData] = useState<Data>();
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [busy, setBusy] = useState(false);
	const [open, setOpen] = useState<{ kind: 'edit'; c?: Managed } | { kind: 'results'; c: Managed } | null>(null);
	const load = useCallback(async () => {
		try {
			setData((await evAction('contests_manage')) as unknown as Data);
			setError('');
		} catch (e) {
			setError(errorText(e));
		}
	}, []);
	useEffect(() => { void load(); }, [load]);
	if (!data) {
		// A server without the new tables still has the old screen of the administration.
		if (/ainda não estão ligadas|não reconhecida/i.test(error)) return admin ? <PrizeManager /> : <p className="cm-empty">As disputas ainda não estão ligadas neste servidor.</p>;
		return error ? <p className="error-box" role="alert">{error} <button className="btn" onClick={() => void load()}>Tentar de novo</button></p> : <p role="status">Carregando as disputas…</p>;
	}
	const now = Math.max(Date.parse(data.now), Date.now());
	const close = (said = '') => { setOpen(null); setNotice(said); void load(); window.scrollTo(0, 0); };
	if (open?.kind === 'edit') return <Editor initial={open.c} sponsor={data.sponsor} points={data.points} now={now} onClose={close} />;
	if (open?.kind === 'results') return <Results c={open.c} now={now} onClose={() => close()} />;

	async function run(action: string, more: Record<string, unknown>, said: string) {
		setBusy(true);
		setNotice('');
		try {
			await evAction(action, more);
			setNotice(said);
			await load();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy(false);
		}
	}
	function pause(c: Managed) {
		if (c.paused) return void run('contest_pause', { id: c.id, paused: false }, 'Disputa retomada.');
		const why = window.prompt('Por que pausar ' + c.title + '? Os motoristas leem este motivo.');
		if (why?.trim()) void run('contest_pause', { id: c.id, paused: true, reason: why }, 'Disputa pausada. Ninguém novo entra até você retomar.');
	}
	return (
		<div className="cm">
			<div className="cm-top">
				<p>{admin ? 'As disputas do Flashub contam as recargas em todas as redes. Você também acompanha as das operadoras.' : 'A disputa leva a marca da sua rede e conta as recargas feitas nela. Só entra quem escolher entrar.'}</p>
				<button className="btn btn-primary" onClick={() => setOpen({ kind: 'edit' })}><Plus size={18} aria-hidden="true" />Nova disputa</button>
			</div>
			{error && <p className="error-box" role="alert">{error}</p>}
			<p role="status" className={notice ? 'success-box' : undefined}>{notice}</p>
			{!data.contests.length && <p className="cm-empty">Nenhuma disputa ainda. Crie a primeira: você vê como o motorista vai ver antes de publicar.</p>}
			{groups.map(([id, label]) => {
				const rows = data.contests.filter(c => groupOf(c, now) === id);
				return !!rows.length && (
					<section key={id} className="cm-group">
						<h2>{label}</h2>
						{rows.map(c => (
							<article key={c.id} className="cm-row">
								<div>
									<h3>{c.title}{c.edition > 1 && ', ' + c.edition + 'ª edição'}</h3>
									<p>{[admin && sponsored(c.sponsor), kinds[c.drive], periods[c.period].toLowerCase(), c.start && c.end ? when(c, now).toLowerCase() : 'sem datas'].filter(Boolean).join(', ')}</p>
									{c.paused && <p className="cm-paused">Pausada pelo Flashub: {c.paused}</p>}
									{id === 'pay' && <p className="cm-paused">{c.closed ? c.pending + (c.pending === 1 ? ' prêmio para pagar' : ' prêmios para pagar') : 'Resultado para conferir'}</p>}
								</div>
								<p><b>{c.cents.length ? worth(c.reward, pot(c)) : 'Sem valor'}</b><span>{c.published ? c.people + (c.people === 1 ? ' participante' : ' participantes') : 'só você vê'}</span></p>
								<div className="cm-buttons">
									{c.own && (id === 'draft' || id === 'soon') && c.edition === 1 && <button className="btn" disabled={busy} onClick={() => setOpen({ kind: 'edit', c })}>Editar</button>}
									{c.own && stage(c, now) === 'over' && c.published && <button className="btn" onClick={() => setOpen({ kind: 'results', c })}>{c.closed ? 'Ver resultado' : 'Conferir resultado'}</button>}
									{c.own && c.published && c.optin && c.period !== 'custom' && id !== 'done' && id !== 'pay' && <button className="btn" disabled={busy} onClick={() => void run('contest_repeat', { id: c.id, repeat: !c.repeat }, c.repeat ? 'Esta é a última edição.' : 'Quando terminar, começa outra igual.')}>{c.repeat ? 'Parar de repetir' : 'Repetir no fim'}</button>}
									{admin && c.published && stage(c, now) !== 'over' && <button className="btn" disabled={busy} onClick={() => pause(c)}>{c.paused ? 'Retomar' : 'Pausar'}</button>}
								</div>
							</article>
						))}
					</section>
				);
			})}
		</div>
	);
}
