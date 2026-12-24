import { useState } from 'react';
import { ink } from '@/components/driver/reward-cards';
import { Plus, Pencil, Trash2, Upload, Building2, Star, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { pocketbaseClient as pb, POCKETBASE_API_URL } from '@/lib/pocketbase-client';
import { errorText } from '@/lib/ev';
import type { EvRecord } from '@/lib/ev';
import { EmptyState } from '@/components/empty-state';

const fileUrl = (collection: string, id: string, filename: string) =>
	`${POCKETBASE_API_URL}/api/files/${collection}/${id}/${filename}`;

type Operator = EvRecord & { name: string; color?: string; logo?: string; status?: string; website?: string; phone?: string; description?: string };

export function AdminOperators({ operators, stations, onReload }: { operators: EvRecord[]; stations: EvRecord[]; onReload: () => void }) {
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState<Operator | null>(null);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [logoFile, setLogoFile] = useState<File | null>(null);
	const [confirmDel, setConfirmDel] = useState<Operator | null>(null);

	function startCreate() {
		setEditing(null);
		setLogoFile(null);
		setError('');
		setOpen(true);
	}

	function startEdit(op: Operator) {
		setEditing(op);
		setLogoFile(null);
		setError('');
		setOpen(true);
	}

	async function save(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setBusy(true);
		setError('');
		try {
			const fd = new FormData(e.currentTarget);
			// ensure status default
			if (!fd.get('status')) fd.set('status', 'active');
			if (!fd.get('color')) fd.set('color', '#8caa28');
			if (logoFile) fd.set('logo', logoFile);
			if (editing) {
				await pb.collection('station_operators').update(editing.id, fd);
			} else {
				await pb.collection('station_operators').create(fd);
			}
			setOpen(false);
			onReload();
		} catch (err) {
			setError(errorText(err));
		} finally {
			setBusy(false);
		}
	}

	async function remove(op: Operator) {
		setBusy(true);
		try {
			await pb.collection('station_operators').delete(op.id);
			setConfirmDel(null);
			onReload();
		} catch (err) {
			setError(errorText(err));
		} finally {
			setBusy(false);
		}
	}

	const list = operators as Operator[];

	return (
		<section className="panel">
			<div className="panel-head">
				<h2 className="section-title">Operadoras de eletropostos</h2>
				<button className="btn btn-primary" onClick={startCreate}><Plus size={14} /> Cadastrar operadora</button>
			</div>
			{error && <div className="error-box m-5">{error}</div>}
			{list.length ? (
				<div className="table-wrap">
					<table className="data-table">
						<thead>
							<tr><th>Operadora</th><th>Cor</th><th>Contato</th><th>Eletropostos</th><th>Status</th><th /></tr>
						</thead>
						<tbody>
							{list.map((op) => (
								<tr key={op.id}>
									<td>
										<div className="flex items-center gap-3">
											{op.logo ? (
												<img src={fileUrl('station_operators', op.id, op.logo)} alt={op.name} className="h-9 w-9 rounded-lg border border-border bg-card object-contain p-0.5" />
											) : (
												<span className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-extrabold" style={{ background: op.color || '#8caa28', color: ink(op.color || '#8caa28') }}>{op.name.charAt(0).toUpperCase()}</span>
											)}
											<div>
												<strong>{op.name}</strong>
												{op.description && <p className="mt-0.5 max-w-[280px] truncate text-[10px] text-muted-foreground">{op.description}</p>}
											</div>
										</div>
									</td>
									<td><span className="inline-block h-5 w-5 rounded-full border border-border" style={{ background: op.color || '#8caa28' }} /></td>
									<td className="text-[11px]">
										{op.website && <a href={op.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary"><ExternalLink size={11} /> Site</a>}
										{op.phone && <span className="text-muted-foreground">{op.phone}</span>}
										{!op.website && !op.phone && <span className="text-muted-foreground">—</span>}
									</td>
									<td>{stations.filter((s) => s.station_operator === op.id).length}</td>
									<td><span className={`badge ${op.status === 'inactive' ? 'badge-gray' : 'badge-green'}`}>{op.status === 'inactive' ? 'Inativa' : 'Ativa'}</span></td>
									<td className="flex gap-1">
										<button className="btn-quiet" onClick={() => startEdit(op)}><Pencil size={13} /> Editar</button>
										<button className="btn-quiet !text-destructive" onClick={() => setConfirmDel(op)}><Trash2 size={13} /></button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<EmptyState title="Cadastre a primeira operadora" description="As operadoras cadastradas aqui fornecem a logomarca exibida nos marcadores do mapa. Faça upload da logo oficial de cada rede." />
			)}
			<p className="border-t border-border p-5 text-[10px] leading-relaxed text-muted-foreground">
				<Star size={11} className="mb-0.5 mr-1 inline" />
				A logo cadastrada é usada automaticamente como ícone de todos os eletropostos vinculados. Alterar a logo aqui atualiza todos os marcadores do mapa público.
			</p>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="max-h-[90dvh] max-w-[560px] overflow-y-auto rounded-xl border-border bg-card p-6">
					<DialogHeader>
						<DialogTitle className="text-xl font-extrabold tracking-tight">{editing ? 'Editar operadora' : 'Cadastrar operadora'}</DialogTitle>
						<DialogDescription className="text-xs">A logomarca será exibida nos marcadores do mapa. Use PNG, WebP ou SVG com fundo transparente quando possível.</DialogDescription>
					</DialogHeader>
					<form onSubmit={save} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
						<label className="field sm:col-span-2">Nome da operadora<input name="name" defaultValue={editing?.name || ''} required /></label>
						<label className="field">Cor oficial<input name="color" type="color" defaultValue={editing?.color || '#8caa28'} className="!h-11 !p-1" /></label>
						<label className="field">Situação
							<select name="status" defaultValue={editing?.status || 'active'}>
								<option value="active">Ativa</option>
								<option value="inactive">Inativa</option>
							</select>
						</label>
						<label className="field">Site (URL)<input name="website" type="url" defaultValue={editing?.website || ''} placeholder="https://" /></label>
						<label className="field">Telefone<input name="phone" defaultValue={editing?.phone || ''} /></label>
						<label className="field sm:col-span-2">Descrição / informações institucionais<textarea name="description" defaultValue={editing?.description || ''} /></label>
						<div className="field sm:col-span-2">
							<span className="mb-2 block">Logomarca</span>
							<div className="flex items-center gap-4">
								<div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary">
									{logoFile ? (
										<img src={URL.createObjectURL(logoFile)} alt="prévia" className="h-full w-full object-contain p-1" />
									) : editing?.logo ? (
										<img src={fileUrl('station_operators', editing.id, editing.logo)} alt={editing.name} className="h-full w-full object-contain p-1" />
									) : (
										<Building2 size={22} className="text-muted-foreground" />
									)}
								</div>
								<label className="btn cursor-pointer">
									<Upload size={14} /> {editing?.logo ? 'Substituir logo' : 'Enviar logo'}
									<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} />
								</label>
							</div>
						</div>
						{error && <p role="alert" className="error-box sm:col-span-2">{error}</p>}
						<div className="flex justify-end gap-2 sm:col-span-2">
							<button type="button" className="btn" onClick={() => setOpen(false)}>Cancelar</button>
							<button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar operadora'}</button>
						</div>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
				<DialogContent className="max-w-sm rounded-xl bg-card p-6">
					<DialogHeader>
						<DialogTitle>Excluir operadora?</DialogTitle>
						<DialogDescription className="text-xs">A operadora <strong>{confirmDel?.name}</strong> será removida. Os eletropostos vinculados permanecem, mas passam a exibir o marcador padrão.</DialogDescription>
					</DialogHeader>
					<div className="mt-4 flex justify-end gap-2">
						<button className="btn" onClick={() => setConfirmDel(null)}>Cancelar</button>
						<button className="btn btn-dark" disabled={busy} onClick={() => confirmDel && remove(confirmDel)}>{busy ? 'Excluindo...' : 'Excluir'}</button>
					</div>
				</DialogContent>
			</Dialog>
		</section>
	);
}
