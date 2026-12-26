import { useState } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, Plug, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { errorText, date } from '@/lib/ev';
import type { EvRecord } from '@/lib/ev';
import { EmptyState } from '@/components/empty-state';

type Connection = EvRecord & {
	name: string;
	provider?: string;
	base_url?: string;
	token?: string;
	version?: string;
	status?: string;
	auto_sync?: boolean;
	last_sync?: string;
	last_error?: string;
	last_sync_summary?: Record<string, unknown>;
};

const EMPTY: Partial<Connection> = { name: '', provider: '', base_url: '', token: '', version: '2.2.1', status: 'not_configured', auto_sync: false };

const STATUS_META: Record<string, { label: string; icon: typeof CheckCircle2; cls: string }> = {
	not_configured: { label: 'Não configurada', icon: AlertTriangle, cls: 'badge-orange' },
	connected: { label: 'Conectada', icon: CheckCircle2, cls: 'badge-green' },
	error: { label: 'Com erro', icon: XCircle, cls: 'badge-red' },
	disabled: { label: 'Desativada', icon: XCircle, cls: 'badge-gray' },
};

export function AdminOcpi({ connections, onReload }: { connections: EvRecord[]; onReload: () => void }) {
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState<Connection | null>(null);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [syncing, setSyncing] = useState<string | null>(null);
	const [syncReport, setSyncReport] = useState<{ name: string; data: unknown } | null>(null);
	const [confirmDel, setConfirmDel] = useState<Connection | null>(null);

	function startCreate() { setEditing(null); setError(''); setOpen(true); }
	function startEdit(c: Connection) { setEditing(c); setError(''); setOpen(true); }

	async function save(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true); setError('');
		try {
			const fd = new FormData(e.currentTarget);
			if (!fd.get('version')) fd.set('version', '2.2.1');
			if (!fd.get('status')) fd.set('status', 'not_configured');
			fd.set('auto_sync', fd.get('auto_sync') ? 'true' : 'false');
			if (editing && !fd.get('token') && fd.get('base_url') === editing.base_url) fd.delete('token');
			if (editing) await pb.collection('ocpi_connections').update(editing.id, fd);
			else await pb.collection('ocpi_connections').create(fd);
			setOpen(false); onReload();
		} catch (err) { setError(errorText(err)); } finally { setBusy(false); }
	}

	async function sync(c: Connection) {
		setSyncing(c.id); setError('');
		try {
			const data = await pb.send<Record<string, unknown>>('/api/ev/ocpi-sync', { method: 'POST', body: { id: c.id }, requestKey: null });
			setSyncReport({ name: c.name, data });
			onReload();
		} catch (err) { setError(errorText(err)); } finally { setSyncing(null); }
	}

	async function remove(c: Connection) {
		setBusy(true);
		try { await pb.collection('ocpi_connections').delete(c.id); setConfirmDel(null); onReload(); }
		catch (err) { setError(errorText(err)); } finally { setBusy(false); }
	}

	const list = connections as Connection[];

	return (
		<section className="panel">
			<div className="panel-head">
				<div>
					<h2 className="section-title">Eletropostos do mapa</h2>
					<p className="mt-1 text-[10px] text-muted-foreground">Busca automática dos pontos de recarga de cada rede. Não traz recargas.</p>
				</div>
				<button className="btn btn-primary" onClick={startCreate}><Plus size={14} /> Nova conexão</button>
			</div>
			{error && <div className="error-box m-5">{error} <button className="underline" onClick={() => setError('')}>Fechar</button></div>}

			{list.length ? (
				<div className="table-wrap">
					<table className="data-table">
						<thead><tr><th>Operadora</th><th>Versão</th><th>Auto</th><th>Última sincronização</th><th>Status</th><th /></tr></thead>
						<tbody>
							{list.map((c) => {
								const meta = STATUS_META[c.status || 'not_configured'] || STATUS_META.not_configured;
								return (
									<tr key={c.id}>
										<td>
											<strong>{c.name}</strong>
											{c.provider && <p className="mt-0.5 text-[10px] text-muted-foreground">{c.provider}</p>}
										</td>
										<td className="text-[11px]">{c.version || '—'}</td>
										<td>{c.auto_sync ? <span className="badge badge-green">Ativa</span> : <span className="badge badge-gray">Manual</span>}</td>
										<td className="text-[11px]">{c.last_sync ? date(c.last_sync) : 'Nunca'}</td>
										<td><span className={`badge ${meta.cls}`}><meta.icon size={11} /> {meta.label}</span></td>
										<td className="flex gap-1">
											<button className="btn-quiet !p-1.5" onClick={() => sync(c)} disabled={syncing === c.id} title="Sincronizar agora">
												{syncing === c.id ? <RefreshCw size={13} className="animate-spin" /> : <RefreshCw size={13} />}
											</button>
											<button className="btn-quiet !p-1.5" onClick={() => startEdit(c)} title="Editar"><Pencil size={13} /></button>
											<button className="btn-quiet !p-1.5 !text-destructive" onClick={() => setConfirmDel(c)} title="Excluir"><Trash2 size={13} /></button>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			) : (
				<EmptyState title="Nenhuma conexão OCPI configurada" description="Cadastre uma operadora com endpoint OCPI (base URL e token) para importar automaticamente seus eletropostos. Sem credenciais, a sincronização retorna um estado de não configurado — nenhum dado é inventado." />
			)}

			<p className="border-t border-border p-5 text-[10px] leading-relaxed text-muted-foreground">
				<Plug size={11} className="mb-0.5 mr-1 inline" />
				A sincronização importa Locations, EVSEs, Connectors, Status e Tariffs via OCPI. Pontos integrados coexistem com os cadastrados manualmente na mesma base. Edições manuais em pontos integrados são protegidas e não são sobrescritas pela próxima sincronização. A sincronização automática roda a cada 6 horas quando há conexões com auto-sync ativo.
			</p>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="max-h-[90dvh] max-w-[520px] overflow-y-auto rounded-xl border-border bg-card p-6">
					<DialogHeader>
						<DialogTitle className="text-xl font-extrabold tracking-tight">{editing ? 'Editar conexão OCPI' : 'Nova conexão OCPI'}</DialogTitle>
						<DialogDescription className="text-xs">Configure o endpoint da operadora. As credenciais ficam armazenadas com segurança e são usadas apenas para sincronização.</DialogDescription>
					</DialogHeader>
					<form onSubmit={save} className="mt-3 grid grid-cols-1 gap-4">
						<label className="field">Nome da operadora<input name="name" defaultValue={editing?.name || ''} required /></label>
						<label className="field">Provider / identificador OCPI<input name="provider" defaultValue={editing?.provider || ''} placeholder="Ex.: BR-TUPI" /></label>
						<label className="field">Base URL do endpoint OCPI<input name="base_url" type="url" defaultValue={editing?.base_url || ''} placeholder="https://ocpi.operadora.com.br/2.2.1" /></label>
						<label className="field">Token de acesso<input name="token" type="password" autoComplete="new-password" placeholder={editing?"Deixe em branco para manter no mesmo endereço":"Token da operadora"} /></label>
						<div className="grid grid-cols-2 gap-4">
							<label className="field">Versão OCPI
								<select name="version" defaultValue={editing?.version || '2.2.1'}>
									<option value="2.1.1">2.1.1</option>
									<option value="2.2">2.2</option>
									<option value="2.2.1">2.2.1</option>
								</select>
							</label>
							<label className="field">Situação
								<select name="status" defaultValue={editing?.status || 'not_configured'}>
									<option value="not_configured">Não configurada</option>
									<option value="connected">Conectada</option>
									<option value="disabled">Desativada</option>
								</select>
							</label>
						</div>
						<label className="field-check"><input type="checkbox" name="auto_sync" defaultChecked={editing?.auto_sync ?? true} /> Sincronização automática (a cada 6 horas)</label>
						{error && <p role="alert" className="error-box">{error}</p>}
						<div className="flex justify-end gap-2 border-t border-border pt-4">
							<button type="button" className="btn" onClick={() => setOpen(false)}>Cancelar</button>
							<button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar conexão'}</button>
						</div>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
				<DialogContent className="max-w-sm rounded-xl bg-card p-6">
					<DialogHeader>
						<DialogTitle>Excluir conexão?</DialogTitle>
						<DialogDescription className="text-xs">A conexão <strong>{confirmDel?.name}</strong> será removida. Os eletropostos já importados permanecem na base.</DialogDescription>
					</DialogHeader>
					<div className="mt-4 flex justify-end gap-2">
						<button className="btn" onClick={() => setConfirmDel(null)}>Cancelar</button>
						<button className="btn btn-dark" disabled={busy} onClick={() => confirmDel && remove(confirmDel)}>{busy ? 'Excluindo...' : 'Excluir'}</button>
					</div>
				</DialogContent>
			</Dialog>

			<Dialog open={!!syncReport} onOpenChange={(v) => !v && setSyncReport(null)}>
				<DialogContent className="max-w-md rounded-xl bg-card p-6">
					<DialogHeader>
						<DialogTitle>Resultado da sincronização</DialogTitle>
						<DialogDescription className="text-xs">{syncReport?.name}</DialogDescription>
					</DialogHeader>
					{syncReport && <SyncReport data={syncReport.data as Record<string, unknown>} />}
					<div className="mt-4 flex justify-end"><button className="btn btn-primary" onClick={() => setSyncReport(null)}>Fechar</button></div>
				</DialogContent>
			</Dialog>
		</section>
	);
}

function SyncReport({ data }: { data: Record<string, unknown> }) {
	if (data.configured === false) {
		return <div className="mt-3 rounded-lg border border-border bg-secondary p-4 text-xs">
			<p className="font-bold">Conexão não configurada</p>
			<p className="mt-1 text-muted-foreground">Informe a Base URL e o token da operadora para habilitar a sincronização OCPI.</p>
		</div>;
	}
	const rows: { label: string; value: string }[] = [
		{ label: 'Importados', value: String(data.imported ?? 0) },
		{ label: 'Atualizados', value: String(data.updated ?? 0) },
		{ label: 'Inalterados', value: String(data.unchanged ?? 0) },
		{ label: 'Removidos na origem', value: String(data.removed ?? 0) },
		{ label: 'Erros', value: String(data.errors ?? 0) },
	];
	if (data.error) rows.push({ label: 'Erro', value: String(data.error) });
	return <dl className="mt-3">
		{rows.map(r => <div key={r.label} className="flex justify-between border-b border-border py-2 text-xs"><dt className="text-muted-foreground">{r.label}</dt><dd className="font-bold">{r.value}</dd></div>)}
	</dl>;
}
