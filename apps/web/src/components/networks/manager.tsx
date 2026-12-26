import './networks.css';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowLeft, Check, ChevronRight, CircleAlert, FileUp, RefreshCw, X } from 'lucide-react';
import { errorText, evAction, money } from '@/lib/ev';
import { energy, readClients, whenText } from '@/lib/network-format';
import { networkCall, type NetworkPanel, type Received } from '@/lib/networks';

type Report = { created: number; updated: number; refused: number; problems: { line: number; name: string; why: string }[] };
type Overview = { companies: { id: string; name: string; stage: string; trouble: boolean; signal: string }[]; wishes: { id: string; name: string; total: number }[] };
const steps = ['Endereço e chave', 'Troca de chaves', 'Recarga de teste', 'No ar'];
const count = (n: number, one: string, many: string) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? one : many);

function downloadModel() {
	const url = URL.createObjectURL(new Blob(['\ufeffnome;email;cpf;telefone;codigo\n'], { type: 'text/csv;charset=utf-8' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = 'modelo-clientes-da-rede.csv';
	link.click();
	URL.revokeObjectURL(url);
}

/** Connects the network. Who it is and which version it speaks come from the network itself, so there is little to type. */
function Wizard({ panel, busy, run, act, admin }: { panel: NetworkPanel; busy: string; run: Run; act: Act; admin: boolean }) {
	const { link, test } = panel;
	const [editing, setEditing] = useState(false);
	const at = !link || link.stage === 'keys' || editing ? (link && !editing ? 1 : 0) : link.tested ? 3 : 2;
	const save = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		void run('save', async () => {
			await act('network_save', { url: form.get('url'), key: form.get('key'), agreement: form.get('agreement') === 'on' });
			setEditing(false);
			const result = await networkCall<{ ok: boolean; message?: string }>('handshake', { company: panel.company.id });
			return result.ok ? 'Chaves trocadas. Falta a recarga de teste.' : '';
		});
	};
	const shake = () => run('shake', async () => {
		const result = await networkCall<{ ok: boolean; message?: string }>('handshake', { company: panel.company.id });
		return result.ok ? 'Chaves trocadas. Falta a recarga de teste.' : '';
	});
	const look = () => run('test', async () => {
		const result = await networkCall<{ ok: boolean; total: number; message?: string }>('pull', { company: panel.company.id });
		if (!result.ok) throw new Error(result.message);
		return result.total ? '' : 'A rede ainda não tem uma recarga para enviar. Faça uma recarga curta em um posto dela e confira de novo.';
	});
	if (!panel.company.identity) return (
		<section className="nm-card">
			<h2>Falta a identidade da rede</h2>
			<p>{admin ? 'Em Empresas, escolha qual rede do mapa é esta empresa. É com esse nome e essa cor que o motorista a encontra. Depois, volte aqui para ligar.' : 'A administração do Flashub precisa dizer qual rede do mapa é a sua. É com esse nome e essa cor que o motorista a encontra. Assim que isso for feito, você liga por aqui.'}</p>
		</section>
	);
	return (
		<section className="nm-card nm-wizard">
			<h2>{link?.stage === 'off' ? 'Ligação parada' : 'Ligar a rede'}</h2>
			<ol className="nm-steps">{steps.map((s, i) => <li key={s} data-done={i < at || undefined} aria-current={i === at ? 'step' : undefined}><span>{i < at ? <Check size={17} aria-hidden="true" /> : i + 1}</span>{s}</li>)}</ol>
			{at === 0 && (
				<form onSubmit={save} className="nm-form">
					<p>A rede entrega um endereço e uma chave de uso único, no padrão OCPI. O Flashub descobre a versão e confirma quem ela é.</p>
					<label>Endereço das versões<input name="url" type="url" required defaultValue={link?.url} placeholder="https://ocpi.suarede.com.br/versions" /></label>
					<label>Chave da rede<input name="key" type="password" autoComplete="off" required={!link} placeholder={link ? 'Deixe em branco para manter a mesma' : ''} /><small>Ela fica guardada em código e não aparece de novo para ninguém.</small></label>
					<label className="nm-check"><input name="agreement" type="checkbox" required defaultChecked={!!link?.agreement} />Existe um acordo assinado para a rede enviar recargas e dados dos clientes.</label>
					<div className="nm-acts"><button className="nm-go" disabled={!!busy}>{busy === 'save' ? 'Falando com a rede...' : 'Ligar'}</button>{editing && <button type="button" className="nm-plain" onClick={() => setEditing(false)}>Voltar</button>}</div>
				</form>
			)}
			{at === 1 && (
				<>
					<p>{link?.problem ? 'A troca de chaves não terminou.' : 'Endereço guardado. Falta trocar as chaves com a rede.'}</p>
					{link?.problem && <p className="nm-bad" role="alert">{link.problem}</p>}
					<div className="nm-acts"><button className="nm-go" disabled={!!busy} onClick={() => void shake()}>{busy === 'shake' ? 'Falando com a rede...' : 'Tentar de novo'}</button><button className="nm-plain" onClick={() => setEditing(true)}>Trocar endereço ou chave</button></div>
				</>
			)}
			{at >= 2 && (
				<>
					<p>{link?.stage === 'off' ? (link.problem || 'Nada entra enquanto ela estiver parada.') + ' O que faltar é buscado quando você ligar de novo.' : at === 3 ? 'A recarga de teste passou. Quando você colocar no ar, as próximas recargas já valem pontos.' : 'Peça à rede para enviar uma recarga, ou busque a última. Ela é só um teste e não gera pontos.'}</p>
					<p className="nm-who">Rede {link?.code}, versão {link?.version}</p>
					{test && <ul className="nm-checks">{test.checks.map(c => <li key={c.label} data-bad={!c.ok || undefined}>{c.ok ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}<span><b>{c.label}</b>{c.ok ? 'Certo' : c.why}</span></li>)}</ul>}
					<div className="nm-acts">
						{at === 3 && <button className="nm-go" disabled={!!busy} onClick={() => void run('live', async () => { await act('network_start_live'); return 'A rede está no ar.'; })}>{busy === 'live' ? 'Ligando...' : link?.stage === 'off' ? 'Ligar de novo' : 'Colocar no ar'}</button>}
						{at === 2 && <button className="nm-go" disabled={!!busy} onClick={() => void look()}>{busy === 'test' ? 'Conferindo...' : 'Conferir recarga de teste'}</button>}
						<button className="nm-plain" onClick={() => setEditing(true)}>Trocar endereço ou chave</button>
					</div>
				</>
			)}
		</section>
	);
}

type Run = (id: string, task: () => Promise<string>) => Promise<void>;
type Act = (action: string, data?: Record<string, unknown>) => Promise<Record<string, unknown>>;

function Clients({ panel, busy, run, act }: { panel: NetworkPanel; busy: string; run: Run; act: Act }) {
	const input = useRef<HTMLInputElement>(null);
	const [report, setReport] = useState<Report | null>(null);
	const { total, connected, coded, missing } = panel.clients;
	const send = (file: File) => run('clients', async () => {
		setReport(null);
		if (file.size > 5 * 1024 * 1024) throw new Error('O arquivo passa de 5 MB. Divida em partes.');
		const rows = readClients(await file.text());
		const sum: Report = { created: 0, updated: 0, refused: 0, problems: [] };
		for (let i = 0; i < rows.length; i += 500) {
			const part = (await act('network_clients_save', { rows: rows.slice(i, i + 500) })) as unknown as Report;
			sum.created += part.created;
			sum.updated += part.updated;
			sum.refused += part.refused;
			sum.problems.push(...part.problems);
			setReport({ ...sum });
		}
		return '';
	});
	return (
		<section className="nm-card">
			<h2>Clientes da rede</h2>
			<p>É por esta lista que o motorista acha a conta dele sem digitar nada. O código do cliente precisa ser o mesmo que a rede envia em cada recarga.</p>
			<dl className="nm-counts"><div><dt>Na lista</dt><dd>{total}</dd></div><div><dt>Já conectaram</dt><dd>{connected}</dd></div><div data-warn={coded < total || undefined}><dt>Sem código</dt><dd>{total - coded}</dd></div></dl>
			{missing.length > 0 && <p className="nm-hint">Sem código, a recarga não encontra a pessoa: {missing.join(', ')}{total - coded > missing.length ? ' e mais ' + (total - coded - missing.length) : ''}.</p>}
			<div className="nm-acts">
				<button className="nm-go" disabled={!!busy} onClick={() => input.current?.click()}><FileUp size={18} aria-hidden="true" />{busy === 'clients' ? 'Enviando...' : 'Enviar lista'}</button>
				<button className="nm-plain" onClick={downloadModel}><ArrowDownToLine size={18} aria-hidden="true" />Baixar modelo</button>
				<input ref={input} type="file" accept=".csv,text/csv" hidden aria-label="Lista de clientes" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void send(file); }} />
			</div>
			{report && (
				<div className="nm-report" role="status">
					<p><b>{count(report.created, 'cliente novo', 'clientes novos')}, {count(report.updated, 'atualizado', 'atualizados')}{report.refused ? ' e ' + count(report.refused, 'linha com problema', 'linhas com problema') : ''}.</b></p>
					{report.problems.length > 0 && <ul>{report.problems.slice(0, 50).map(p => <li key={p.line}><b>Linha {p.line}{p.name && ', ' + p.name}</b>{p.why}</li>)}</ul>}
				</div>
			)}
			<p className="nm-hint">Colunas: nome, e-mail, CPF, telefone e código. O CPF é embaralhado antes de ser guardado.</p>
		</section>
	);
}

function Row({ r, children }: { r: Received; children?: React.ReactNode }) {
	return (
		<li className="nm-row">
			<div><b>{r.place || 'Sem eletroposto'}</b><small>{whenText(r.ended)}. Cliente {r.code || 'sem código'}</small>{r.reason && <p>{r.reason}</p>}</div>
			<div className="nm-values"><b>{energy(r.kwh)} kWh</b><small>{money(r.amount)}</small></div>
			{children}
		</li>
	);
}

export function NetworkManager({ company, onBack }: { company?: string; onBack?: () => void }) {
	const [panel, setPanel] = useState<NetworkPanel | null>(null);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [busy, setBusy] = useState('');
	const act: Act = useCallback((action, data = {}) => evAction(action, { company, ...data }), [company]);
	const load = useCallback(async () => {
		try {
			setPanel((await act('network_panel')) as unknown as NetworkPanel);
			return true;
		} catch (e) {
			setError(errorText(e));
			return false;
		}
	}, [act]);
	useEffect(() => {
		void load();
		const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 20000);
		return () => clearInterval(timer);
	}, [load]);
	const run: Run = async (id, task) => {
		setBusy(id);
		setError('');
		setNotice('');
		try { setNotice(await task()); } catch (e) { setError(errorText(e)); } finally { await load(); setBusy(''); }
	};
	const decide = (r: Received, approve: boolean) => {
		if (!approve && !window.confirm('Recusar esta recarga de ' + energy(r.kwh) + ' kWh? Ela não gera pontos.')) return;
		void run(r.id, async () => {
			const { status } = await act('network_review', { id: r.id, approve });
			return !approve ? 'Recarga recusada.' : status === 'done' ? 'Recarga aprovada. Os pontos já entraram.' : 'Recarga aprovada, mas falta um motorista conectado com esse código.';
		});
	};
	const link = panel?.link;
	return (
		<div className="nm">
			{onBack && <button className="nm-plain nm-back" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Todas as redes</button>}
			<div role="status">{notice && <p className="nm-good">{notice}</p>}</div>
			{error && <div className="nm-bad nm-fail" role="alert"><CircleAlert size={20} aria-hidden="true" /><p>{error}</p><button className="nm-small" onClick={() => { setError(''); void load(); }}>{panel ? 'Fechar' : 'Tentar de novo'}</button></div>}
			{!panel && !error && <p className="nm-hint" role="status">Carregando a conexão...</p>}
			{panel && (
				<>
					{onBack && <h2 className="nm-name">{panel.company.name}</h2>}
					{link?.stage === 'live' ? (
						<section className="nm-health on-dark" data-bad={link.trouble || undefined}>
							<div>
								<h2>{link.trouble ? 'Com problema' : link.failing ? 'Tentando de novo' : 'No ar'}</h2>
								<p>{link.failing ? link.problem + ' Próxima tentativa: ' + whenText(link.next) + '. As recargas desse período entram quando ela voltar.' : 'Rede ' + link.code + '. ' + (link.pushes ? 'Ela envia cada recarga na hora.' : 'O Flashub busca as novas a cada 5 minutos.')}</p>
							</div>
							<dl><div><dt>Último sinal</dt><dd>{link.signal ? whenText(link.signal) : 'nenhum'}</dd></div><div><dt>Recargas hoje</dt><dd>{panel.today}</dd></div></dl>
							<div className="nm-acts">
								<button className="nm-lime" disabled={!!busy} onClick={() => void run('pull', async () => { const r = await networkCall<{ ok: boolean; fresh: number; message?: string }>('pull', { company: panel.company.id }); if (!r.ok) throw new Error(r.message); return r.fresh ? count(r.fresh, 'registro novo chegou.', 'registros novos chegaram.') : 'Nada novo por enquanto.'; })}><RefreshCw size={18} aria-hidden="true" />{busy === 'pull' ? 'Buscando...' : 'Buscar agora'}</button>
								<button className="nm-plain" disabled={!!busy} onClick={() => { if (window.confirm('Parar a ligação? Nenhuma recarga entra até você ligar de novo.')) void run('stop', async () => { await act('network_stop'); return 'Ligação parada.'; }); }}>Parar</button>
							</div>
						</section>
					) : <Wizard panel={panel} busy={busy} run={run} act={act} admin={!!onBack} />}
					{panel.totals.review > 0 && (
						<section className="nm-card">
							<h2>Em conferência <span>{panel.totals.review}</span></h2>
							<p>Estas recargas têm algo estranho e ainda não geraram pontos.</p>
							<ul>{panel.review.map(r => <Row key={r.id} r={r}><div className="nm-acts"><button className="nm-small" disabled={!!busy || !(r.kwh > 0)} onClick={() => decide(r, true)}>Aprovar</button><button className="nm-small" disabled={!!busy} onClick={() => decide(r, false)}>Recusar</button></div></Row>)}</ul>
						</section>
					)}
					<div className="nm-two">
						<Clients panel={panel} busy={busy} run={run} act={act} />
						<div className="nm-side">
							<section className="nm-card">
								<h2>Sem motorista <span>{panel.totals.unmatched}</span></h2>
								{panel.unmatched.length ? <><p>Ficam guardadas, sem pontos. O motorista pode achar a dele pelo recibo por 30 dias.</p><ul>{panel.unmatched.map(r => <Row key={r.id} r={r} />)}</ul></> : <p>Nenhuma. Toda recarga encontrou a pessoa.</p>}
							</section>
							<section className="nm-card">
								<h2>Últimas recargas</h2>
								{panel.recent.length ? <ul>{panel.recent.map(r => <Row key={r.id} r={r} />)}</ul> : <p>Nenhuma recarga automática ainda.</p>}
							</section>
						</div>
					</div>
				</>
			)}
		</div>
	);
}

const stageName: Record<string, string> = { '': 'Não ligada', keys: 'Falta trocar as chaves', test: 'Falta o teste', live: 'No ar', off: 'Parada' };
/** Every network, for Flashub. */
export function NetworkOverview() {
	const [data, setData] = useState<Overview | null>(null);
	const [error, setError] = useState('');
	const [open, setOpen] = useState('');
	const load = useCallback(() => evAction('network_overview').then(r => { setData(r as unknown as Overview); setError(''); }, e => setError(errorText(e))), []);
	useEffect(() => { void load(); }, [load]);
	if (open) return <NetworkManager key={open} company={open} onBack={() => { setOpen(''); void load(); }} />;
	return (
		<div className="nm">
			<section className="nm-card">
				<h2>Recargas automáticas</h2>
				<p>Escolha a rede para ligar, enviar os clientes ou ver o que ficou em conferência.</p>
				{error && <div className="nm-bad nm-fail" role="alert"><CircleAlert size={20} aria-hidden="true" /><p>{error}</p><button className="nm-small" onClick={() => void load()}>Tentar de novo</button></div>}
				{!data && !error && <p className="nm-hint" role="status">Carregando as redes...</p>}
				{data?.companies.map(c => (
					<button className="nm-pick" key={c.id} onClick={() => setOpen(c.id)}><b>{c.name}</b><span data-kind={c.trouble ? 'warn' : c.stage === 'live' ? 'ok' : undefined}>{c.trouble ? 'Com problema' : stageName[c.stage]}</span><ChevronRight size={18} aria-hidden="true" /></button>
				))}
				{data && !data.companies.length && <p>Nenhuma empresa aprovada ainda.</p>}
			</section>
			{!!data?.wishes.length && <section className="nm-card"><h2>Redes que os motoristas querem</h2><ul>{data.wishes.map(w => <li className="nm-wish" key={w.id}><b>{w.name}</b>{count(w.total, 'pedido', 'pedidos')}</li>)}</ul></section>}
		</div>
	);
}
