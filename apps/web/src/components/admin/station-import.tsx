import { ImportSteps } from '../import-steps';
import { useState } from 'react';
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, Download, Loader2, History } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { evAction, errorText, date, number } from '@/lib/ev';
import type { EvRecord } from '@/lib/ev';
import { previewStations, downloadStationTemplate, type StationRow } from '@/lib/station-csv';
import { EmptyState } from '@/components/empty-state';

type ImportResult = { imported: number; duplicates: number; errors: number; total: number };

export function AdminStationImport({ imports, existingKeys, onReload }: { imports: EvRecord[]; existingKeys: Set<string>; onReload: () => void }) {
	const [rows, setRows] = useState<StationRow[] | null>(null);
	const [filename, setFilename] = useState('');
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [result, setResult] = useState<ImportResult | null>(null);
	const [showHistory, setShowHistory] = useState(false);

	function handleFile(file: File) {
		setError(''); setResult(null);
		if (!file.name.match(/\.(csv|txt)$/i)) { setError('Selecione um arquivo CSV.'); return; }
		if (file.size > 5 * 1024 * 1024) { setError('O arquivo excede 5 MB.'); return; }
		setFilename(file.name);
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const preview = previewStations(String(reader.result || ''), existingKeys);
				setRows(preview);
			} catch (err) {
				setError(err instanceof Error ? err.message : 'Não foi possível ler o CSV.');
				setRows(null);
			}
		};
		reader.onerror = () => setError('Falha ao ler o arquivo.');
		reader.readAsText(file);
	}

	async function confirmImport() {
		if (!rows) return;
		const valid = rows.filter((r) => r.errors.length === 0 && !r.duplicate);
		if (!valid.length) { setError('Nenhuma linha válida para importar.'); return; }
		setBusy(true); setError('');
		try {
			const res = await evAction('station_import', { rows: valid, filename });
			setResult(res as unknown as ImportResult);
			setRows(null);
			onReload();
		} catch (err) {
			setError(errorText(err));
		} finally {
			setBusy(false);
		}
	}

	const validCount = rows?.filter((r) => r.errors.length === 0 && !r.duplicate).length || 0;
	const dupCount = rows?.filter((r) => r.duplicate).length || 0;
	const errCount = rows?.filter((r) => r.errors.length > 0).length || 0;

	return (
		<section className="panel"><ImportSteps step={result?2:rows?1:0}/>
			<div className="panel-head">
				<div>
					<h2 className="section-title">Importação em massa</h2>
					<p className="mt-1 text-[10px] text-muted-foreground">Cadastre milhares de eletropostos via CSV, com pré-visualização, validação e detecção de duplicidades.</p>
				</div>
				<div className="flex gap-2">
					<button className="btn" onClick={downloadStationTemplate}><Download size={14} /> Modelo CSV</button>
					{imports.length > 0 && <button className="btn" onClick={() => setShowHistory(true)}><History size={14} /> Histórico</button>}
				</div>
			</div>
			{error && <div className="error-box m-5">{error} <button className="underline" onClick={() => setError('')}>Fechar</button></div>}

			{result ? (
				<div className="m-5 rounded-xl border border-primary/30 bg-accent p-6">
					<div className="flex items-center gap-3"><CheckCircle2 className="text-primary" size={24} /><h3 className="text-base font-extrabold">Importação concluída</h3></div>
					<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
						<Stat label="Total" value={result.total} icon={FileSpreadsheet} />
						<Stat label="Importados" value={result.imported} icon={CheckCircle2} tone="green" />
						<Stat label="Duplicados" value={result.duplicates} icon={AlertTriangle} tone="orange" />
						<Stat label="Erros" value={result.errors} icon={XCircle} tone="red" />
					</div>
					<button className="btn btn-primary mt-5" onClick={() => setResult(null)}>Nova importação</button>
				</div>
			) : !rows ? (
				<div className="p-8">
					<label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border py-14 text-center transition hover:border-primary hover:bg-accent/40">
						<span className="icon-box"><Upload size={22} /></span>
						<span className="text-sm font-bold">Selecione um arquivo CSV</span>
						<span className="text-[11px] text-muted-foreground">Colunas obrigatórias: name, latitude, longitude. Até 5.000 linhas por arquivo.</span>
						<input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
					</label>
				</div>
			) : (
				<div className="p-5">
					<div className="mb-4 flex flex-wrap items-center gap-3">
						<span className="text-xs font-bold">{filename}</span>
						<span className="badge badge-gray">{rows.length} linhas</span>
						<span className="badge badge-green">{validCount} válidas</span>
						{dupCount > 0 && <span className="badge badge-orange">{dupCount} duplicadas</span>}
						{errCount > 0 && <span className="badge badge-red">{errCount} com erro</span>}
						<button className="btn-quiet ml-auto" onClick={() => { setRows(null); setFilename(''); }}>Cancelar</button>
						<button className="btn btn-primary" disabled={busy || validCount === 0} onClick={confirmImport}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {busy ? 'Importando...' : `Importar ${validCount} eletropostos`}</button>
					</div>
					<p className="mb-3 text-[10px] leading-relaxed text-muted-foreground">Linhas duplicadas (mesmo source_id ou nome + coordenadas) são ignoradas para preservar dados válidos. Linhas com erro não são importadas. Revise antes de confirmar.</p>
					<div className="table-wrap max-h-[420px] overflow-y-auto rounded-lg border border-border">
						<table className="data-table">
							<thead><tr><th>Linha</th><th>Nome</th><th>Cidade/UF</th><th>Coords</th><th>Status</th></tr></thead>
							<tbody>
								{rows.map((r, i) => (
									<tr key={i} className={r.errors.length ? 'opacity-60' : r.duplicate ? 'opacity-50' : ''}>
										<td className="text-[10px] text-muted-foreground">{i + 2}</td>
										<td><strong className="text-[11px]">{r.name || '—'}</strong>{r.operator_name && <p className="text-[9px] text-muted-foreground">{r.operator_name}</p>}</td>
										<td className="text-[10px]">{[r.city, r.state].filter(Boolean).join('/') || '—'}</td>
										<td className="text-[10px] font-mono">{r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}</td>
										<td>{r.errors.length > 0 ? <span className="badge badge-red">{r.errors[0]}</span> : r.duplicate ? <span className="badge badge-orange">Duplicado</span> : <span className="badge badge-green">OK</span>}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			)}

			<Dialog open={showHistory} onOpenChange={setShowHistory}>
				<DialogContent className="max-h-[80dvh] max-w-2xl overflow-y-auto rounded-xl bg-card p-6">
					<DialogHeader><DialogTitle>Histórico de importações</DialogTitle>
						<DialogDescription className="text-xs">Cada importação é registrada para auditoria. Dados válidos nunca são sobrescritos silenciosamente.</DialogDescription>
					</DialogHeader>
					{imports.length ? (
						<table className="data-table mt-3">
							<thead><tr><th>Data</th><th>Arquivo</th><th>Importados</th><th>Duplicados</th><th>Erros</th><th>Status</th></tr></thead>
							<tbody>
								{imports.slice(0, 50).map((imp) => (
									<tr key={imp.id}>
										<td className="text-[11px]">{date(imp.created)}</td>
										<td className="text-[11px] font-bold">{imp.filename || '—'}</td>
										<td className="font-bold text-primary">{number(imp.imported || 0)}</td>
										<td className="text-[11px]">{number(imp.duplicates || 0)}</td>
										<td className="text-[11px]">{number(imp.errors || 0)}</td>
										<td><span className={`badge ${imp.status === 'completed' ? 'badge-green' : 'badge-orange'}`}>{imp.status === 'completed' ? 'Concluída' : 'Pendente'}</span></td>
									</tr>
								))}
							</tbody>
						</table>
					) : <EmptyState title="Nenhuma importação registrada" description="As importações em massa aparecerão aqui com o resumo de cada operação." />}
				</DialogContent>
			</Dialog>
		</section>
	);
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof CheckCircle2; tone?: 'green' | 'orange' | 'red' }) {
	const cls = tone === 'green' ? 'text-primary' : tone === 'orange' ? 'text-[color:var(--warn)]' : tone === 'red' ? 'text-destructive' : 'text-muted-foreground';
	return <div className="rounded-lg border border-border bg-card p-3">
		<div className="flex items-center justify-between"><span className="text-[9px] font-extrabold uppercase tracking-wider text-muted-foreground">{label}</span><Icon size={14} className={cls} /></div>
		<p className="mt-1 text-xl font-extrabold">{number(value)}</p>
	</div>;
}
