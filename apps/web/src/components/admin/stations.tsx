import { freeCharging, isOpenAllDay, validLocation } from '@/lib/map-stations';
import { useState } from 'react';
import { Plus, Pencil, Trash2, Copy, Eye, EyeOff, History, X, Upload, Zap, RotateCcw } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { pocketbaseClient as pb, POCKETBASE_API_URL } from '@/lib/pocketbase-client';
import { evAction, errorText, money, number, date } from '@/lib/ev';
import type { EvRecord } from '@/lib/ev';
import { MapPicker } from '@/components/admin/map-picker';
import { EmptyState } from '@/components/empty-state';

const fileUrl = (collection: string, id: string, filename: string) => `${POCKETBASE_API_URL}/api/files/${collection}/${id}/${filename}`;

type Station = EvRecord & {
	name: string; station_operator?: string; operator_name?: string; operator_color?: string;
	address?: string; city?: string; state?: string; cep?: string; description?: string; phone?: string;
	latitude: number; longitude: number; power_kw?: number; individual_power?: number;
	connector?: string; technology?: string; num_chargers?: number; num_connectors?: number;
	available_connectors?: number; occupied_connectors?: number; unavailable_connectors?: number;
	price_per_kwh?: number; parking_fee?: string; activation_fee?: string; other_fees?: string;
	currency?: string; is_free?: boolean; price_source?: string; price_updated?: string; price_notes?: string;
	status?: string; hours?: string; website?: string; navigation_url?: string; observations?: string;
	photos?: string[]; sponsored?: boolean; featured?: boolean; published?: boolean; source?: string; source_id?: string;
};

const EMPTY: Partial<Station> = {
	name: '', station_operator: '', description: '', address: '', city: '', state: '', cep: '', phone: '',
	latitude: undefined, longitude: undefined, power_kw: undefined, individual_power: undefined,
	connector: '', technology: '', num_chargers: undefined, num_connectors: undefined,
	available_connectors: undefined, occupied_connectors: undefined, unavailable_connectors: undefined,
	price_per_kwh: undefined, parking_fee: '', activation_fee: '', other_fees: '', currency: 'BRL',
	is_free: false, price_source: 'manual', price_notes: '', status: 'available', hours: '',
	website: '', navigation_url: '', observations: '', sponsored: false, featured: false, published: true,
};

const NUM_FIELDS: string[] = ['power_kw', 'individual_power', 'num_chargers', 'num_connectors', 'available_connectors', 'occupied_connectors', 'unavailable_connectors', 'price_per_kwh'];

export function AdminStations({ stations, operators, priceHistory, onReload }: { stations: EvRecord[]; operators: EvRecord[]; priceHistory: EvRecord[]; onReload: () => void }) {
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState<Station | null>(null);
	const [confirmDel, setConfirmDel] = useState<Station | null>(null);
	const [historyOf, setHistoryOf] = useState<Station | null>(null);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [fOperator, setFOperator] = useState('');
	const [fCity, setFCity] = useState('');
	const [fStatus, setFStatus] = useState('');
	const [fDeleted, setFDeleted] = useState(false);

	const list = (stations as Station[]).filter((s) => {
		if (Boolean(s.deleted) !== fDeleted) return false;
		if (fOperator && s.station_operator !== fOperator) return false;
		if (fCity && !(s.city || '').toLowerCase().includes(fCity.toLowerCase())) return false;
		if (fStatus && s.status !== fStatus) return false;
		return true;
	});

	function startCreate() { setEditing(null); setError(''); setOpen(true); }
	function startEdit(s: Station) { setEditing(s); setError(''); setOpen(true); }

	async function quickToggle(s: Station, field: 'published') {
		try { await pb.collection('map_stations').update(s.id, { [field]: !s[field] }); onReload(); }
		catch (e) { setError(errorText(e)); }
	}

	async function quickStatus(s: Station, status: string) {
		try { await pb.collection('map_stations').update(s.id, { status }); onReload(); }
		catch (e) { setError(errorText(e)); }
	}

	async function duplicate(s: Station) {
		try { await evAction('station_duplicate', { id: s.id }); onReload(); }
		catch (e) { setError(errorText(e)); }
	}

	async function remove(s: Station) {
		setBusy(true);
		try { await pb.collection('map_stations').update(s.id, { deleted: true }); setConfirmDel(null); onReload(); }
		catch (e) { setError(errorText(e)); }
		finally { setBusy(false); }
	}

	async function restore(s: Station) {
		try { await pb.collection('map_stations').update(s.id, { deleted: false }); onReload(); }
		catch (e) { setError(errorText(e)); }
	}

	const opName = (id?: string) => operators.find((o) => o.id === id)?.name || '—';

	return (
		<section className="panel">
			<div className="panel-head">
				<h2 className="section-title">Eletropostos cadastrados</h2>
				<button className="btn btn-primary" onClick={startCreate}><Plus size={14} /> Cadastrar eletroposto</button>
			</div>
			{error && <div className="error-box m-5">{error} <button className="underline" onClick={() => setError('')}>Fechar</button></div>}

			<div className="flex flex-wrap gap-3 border-b border-border px-5 py-3">
				<label className="field !flex-row items-center gap-2">
					<span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Operadora</span>
					<select value={fOperator} onChange={(e) => setFOperator(e.target.value)} className="!w-auto">
						<option value="">Todas</option>
						{operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
					</select>
				</label>
				<label className="field !flex-row items-center gap-2">
					<span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Cidade</span>
					<input value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="Filtrar..." className="!w-40" />
				</label>
				<label className="field !flex-row items-center gap-2">
					<span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Status</span>
					<select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="!w-auto">
						<option value="">Qualquer</option>
						<option value="available">Disponível</option>
						<option value="occupied">Ocupado</option>
						<option value="offline">Fora de operação</option>
						<option value="maintenance">Em manutenção</option>
						<option value="unknown">Desconhecido</option>
					</select>
				</label>
				<span className="ml-auto self-center text-[10px] text-muted-foreground">{list.length} de {stations.length}</span>
				<label className="field-check !ml-2"><input type="checkbox" checked={fDeleted} onChange={(e) => setFDeleted(e.target.checked)} /> Excluídos</label>
			</div>

			{list.length ? (
				<div className="table-wrap">
					<table className="data-table station-directory">
						<thead>
							<tr><th>Estação</th><th>Operadora</th><th>Local</th><th>Preço/kWh</th><th>Status</th><th>Publicado</th><th /></tr>
						</thead>
						<tbody>
							{list.map((s) => (
								<tr key={s.id} className={s.deleted ? 'opacity-50' : ''}>
									<td>
										<strong>{s.name}</strong>
										<div className="mt-1 flex flex-wrap items-center gap-1">
											{s.origin === 'integrated' ? <span className="badge badge-gray">Integrado OCPI</span> : s.origin === 'manual_integrated' ? <span className="badge badge-green">Manual + Integrado</span> : <span className="badge badge-gray">Manual</span>}
											{s.power_kw ? <span className="text-[10px] text-muted-foreground">{number(s.power_kw)} kW · {s.connector || '—'}</span> : null}
										</div>
									</td>
									<td>
										{s.station_operator ? (
											<span className="flex items-center gap-2">
												{(() => { const op = operators.find((o) => o.id === s.station_operator); return op?.logo ? <img src={fileUrl('station_operators', op.id, op.logo)} alt="" className="h-6 w-6 rounded border border-border bg-white object-contain p-0.5" /> : <span className="h-6 w-6 rounded" style={{ background: op?.color || '#8caa28' }} />; })()}
												{opName(s.station_operator)}
											</span>
										) : <span className="text-muted-foreground">{s.operator_name || '—'}</span>}
									</td>
									<td className="text-[11px]">{[s.city, s.state].filter(Boolean).join('/') || '—'}</td>
									<td className="text-[11px]">{freeCharging(s) ? 'Gratuito' : s.price_per_kwh ? money(s.price_per_kwh) : '—'}</td>
									<td>
										<select value={s.status || 'unknown'} onChange={(e) => quickStatus(s, e.target.value)} className="!h-8 !w-auto !py-1 text-[10px]">
											<option value="available">Disponível</option>
											<option value="occupied">Ocupado</option>
											<option value="offline">Fora de operação</option>
											<option value="maintenance">Manutenção</option>
											<option value="unknown">Desconhecido</option>
										</select>
									</td>
									<td>
										<button className="btn-quiet !p-1.5" onClick={() => quickToggle(s, 'published')} title={s.published ? 'Publicado' : 'Oculto'}>
											{s.published ? <Eye size={14} className="text-[#60830e]" /> : <EyeOff size={14} />}
										</button>
									</td>
									<td className="flex gap-0.5">
										{s.deleted ? <button className="btn-quiet !p-1.5 !text-[#60830e]" onClick={() => restore(s)} title="Restaurar"><RotateCcw size={13} /></button> : <>
											<button className="btn-quiet !p-1.5" onClick={() => startEdit(s)} title="Editar"><Pencil size={13} /></button>
											<button className="btn-quiet !p-1.5" onClick={() => setHistoryOf(s)} title="Histórico de preços"><History size={13} /></button>
											<button className="btn-quiet !p-1.5" onClick={() => duplicate(s)} title="Duplicar"><Copy size={13} /></button>
											<button className="btn-quiet !p-1.5 !text-destructive" onClick={() => setConfirmDel(s)} title="Excluir"><Trash2 size={13} /></button>
										</>}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<EmptyState title="Nenhum eletroposto cadastrado" description="Cadastre a primeira estação com localização no mapa, operadora, informações técnicas e comerciais. O ponto é publicado imediatamente no mapa público." />
			)}

			<StationForm key={editing?.id || 'new'} open={open} onOpenChange={setOpen} editing={editing} operators={operators} onSaved={onReload} />

			<Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
				<DialogContent className="max-w-sm rounded-xl bg-white p-6">
					<DialogHeader><DialogTitle>Excluir eletroposto?</DialogTitle>
						<DialogDescription className="text-xs"><strong>{confirmDel?.name}</strong> será ocultado do mapa (exclusão lógica). O registro é preservado para histórico e pode ser restaurado.</DialogDescription>
					</DialogHeader>
					<div className="mt-4 flex justify-end gap-2">
						<button className="btn" onClick={() => setConfirmDel(null)}>Cancelar</button>
						<button className="btn btn-dark" disabled={busy} onClick={() => confirmDel && remove(confirmDel)}>{busy ? 'Excluindo...' : 'Excluir'}</button>
					</div>
				</DialogContent>
			</Dialog>

			<Dialog open={!!historyOf} onOpenChange={(v) => !v && setHistoryOf(null)}>
				<DialogContent className="max-h-[80dvh] max-w-lg overflow-y-auto rounded-xl bg-white p-6">
					<DialogHeader><DialogTitle>Histórico de preços</DialogTitle>
						<DialogDescription className="text-xs">{historyOf?.name}</DialogDescription>
					</DialogHeader>
					{priceHistory.filter((h) => h.station === historyOf?.id).length ? (
						<table className="data-table mt-3">
							<thead><tr><th>Data</th><th>Preço/kWh</th><th>Fonte</th><th>Obs.</th></tr></thead>
							<tbody>
								{priceHistory.filter((h) => h.station === historyOf?.id).slice(0, 50).map((h) => (
									<tr key={h.id}>
										<td className="text-[11px]">{date(h.created)}</td>
										<td className="font-bold">{h.price_per_kwh ? money(h.price_per_kwh) : '—'}</td>
										<td className="text-[11px]">{h.source === 'automatic' ? 'Automática' : 'Manual'}</td>
										<td className="text-[11px] text-muted-foreground">{h.notes || '—'}</td>
									</tr>
								))}
							</tbody>
						</table>
					) : <p className="py-6 text-center text-xs text-muted-foreground">Nenhuma alteração de preço registrada.</p>}
				</DialogContent>
			</Dialog>
		</section>
	);
}

function StationForm({ open, onOpenChange, editing, operators, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; editing: Station | null; operators: EvRecord[]; onSaved: () => void }) {
	const [form, setForm] = useState<Partial<Station>>(() => editing ? { ...editing, is_free: freeCharging(editing) } : { ...EMPTY });
	const [photos, setPhotos] = useState<string[]>(editing?.photos || []);
	const [newFiles, setNewFiles] = useState<File[]>([]);
	const [lat, setLat] = useState<number>(editing?.latitude ?? NaN);
	const [lng, setLng] = useState<number>(editing?.longitude ?? NaN);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);

	// reset when opening a different record (handled by key remount, but keep safe)
	const set = (k: keyof Station, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

	async function save(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!form.name) { setError('Informe o nome da estação.'); return; }
		if (!validLocation(lat, lng)) { setError('Defina a localização no mapa.'); return; }
		setBusy(true);
		setError('');
		try {
			const fd = new FormData();
			fd.set('name', form.name || '');
			fd.set('station_operator', form.station_operator || '');
			fd.set('operator_name', operators.find((o) => o.id === form.station_operator)?.name || form.operator_name || '');
			fd.set('operator_color', operators.find((o) => o.id === form.station_operator)?.color || '');
			fd.set('description', form.description || '');
			fd.set('address', form.address || '');
			fd.set('city', form.city || '');
			fd.set('state', form.state || '');
			fd.set('cep', form.cep || '');
			fd.set('phone', form.phone || '');
			fd.set('latitude', String(lat));
			fd.set('longitude', String(lng));
			fd.set('connector', form.connector || '');
			fd.set('technology', form.technology || '');
			fd.set('hours', form.hours?.trim() || '');
			fd.set('parking_fee', form.parking_fee || '');
			fd.set('activation_fee', form.activation_fee || '');
			fd.set('other_fees', form.other_fees || '');
			fd.set('currency', form.currency || 'BRL');
			fd.set('price_source', form.price_source || 'manual');
			fd.set('price_notes', form.price_notes || '');
			fd.set('status', form.status || 'available');
			fd.set('website', form.website || '');
			fd.set('navigation_url', form.navigation_url || '');
			fd.set('observations', form.observations || '');
			fd.set('published', form.published ? 'true' : 'false');
			fd.set('is_free', form.is_free ? 'true' : 'false');
			fd.set('sponsored', form.sponsored ? 'true' : 'false');
			fd.set('featured', form.featured ? 'true' : 'false');
			if (!editing) fd.set('source', 'manual');
			fd.set('reliability', 'confirmed');
			fd.set('price_updated', new Date().toISOString().slice(0, 10));
			if (!editing) {
				fd.set('source_id', 'admin_' + Date.now());
				fd.set('origin', 'manual');
				fd.set('deleted', 'false');
			}
			NUM_FIELDS.forEach((k) => { const v = form[k]; if (v !== undefined && v !== null && v !== '') fd.set(k, String(v)); });
			// photos: kept filenames + new files
			photos.forEach((p) => fd.append('photos', p));
			newFiles.forEach((f) => fd.append('photos', f));

			const oldPrice = editing?.price_per_kwh;
			const newPrice = form.is_free ? 0 : Number(form.price_per_kwh || 0);
			fd.set('price_per_kwh', String(newPrice));
			let savedId = editing?.id;
			if (editing) {
				await pb.collection('map_stations').update(editing.id, fd);
			} else {
				const rec = await pb.collection('map_stations').create(fd);
				savedId = rec.id;
			}
			// log price history when the price changed or on create
			if (savedId && (oldPrice !== newPrice || !editing || editing.is_free !== form.is_free)) {
				await evAction('station_price_log', { station: savedId, notes: '' }).catch(() => {});
			}
			onOpenChange(false);
			onSaved();
		} catch (err) {
			setError(errorText(err));
		} finally {
			setBusy(false);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[92dvh] max-w-[760px] overflow-y-auto rounded-xl border-border bg-white p-6">
				<DialogHeader>
					<DialogTitle className="text-xl font-extrabold tracking-tight">{editing ? 'Editar eletroposto' : 'Cadastrar eletroposto'}</DialogTitle>
					<DialogDescription className="text-xs">Preencha as informações e defina a localização no mapa. Confira a opção de publicação antes de salvar.</DialogDescription>
				</DialogHeader>
				<form onSubmit={save} className="mt-3 space-y-6">
					{/* Identification */}
					<fieldset className="station-fieldset">
						<legend>Identificação</legend>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<label className="field sm:col-span-2">Nome da estação<input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required /></label>
							<label className="field sm:col-span-2">Operadora responsável
								<select value={form.station_operator || ''} onChange={(e) => set('station_operator', e.target.value)}>
									<option value="">Selecionar operadora</option>
									{operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
								</select>
							</label>
							<label className="field sm:col-span-2">Descrição<textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)} /></label>
							<label className="field sm:col-span-2">Endereço<input value={form.address || ''} onChange={(e) => set('address', e.target.value)} /></label>
							<label className="field">Cidade<input value={form.city || ''} onChange={(e) => set('city', e.target.value)} /></label>
							<label className="field">Estado<input value={form.state || ''} onChange={(e) => set('state', e.target.value)} /></label>
							<label className="field">CEP<input value={form.cep || ''} onChange={(e) => set('cep', e.target.value)} /></label>
						</div>
					</fieldset>

					{/* Location */}
					<fieldset className="station-fieldset">
						<legend>Localização</legend>
						<p className="night-summary">{editing?.origin==='integrated' || editing?.origin==='manual_integrated' ? 'Integrado à operadora. Ajustes manuais de posição são preservados.' : 'Posição manual. Confira o ponto antes de publicar.'}
						{editing?.ocpi_last_sync && ' Última sincronização em '+new Date(editing.ocpi_last_sync).toLocaleString('pt-BR')}</p>
						<MapPicker lat={lat} lng={lng} onChange={(la, ln) => { setLat(la); setLng(ln); }} />
					</fieldset>

					{/* Technical */}
					<fieldset className="station-fieldset">
						<legend>Informações técnicas</legend>
						<div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
							<label className="field">Potência total (kW)<input type="number" step="any" min={0} value={form.power_kw ?? ''} onChange={(e) => set('power_kw', e.target.value)} /></label>
							<label className="field">Potência por carregador (kW)<input type="number" step="any" min={0} value={form.individual_power ?? ''} onChange={(e) => set('individual_power', e.target.value)} /></label>
							<label className="field">Qtd. carregadores<input type="number" min={0} value={form.num_chargers ?? ''} onChange={(e) => set('num_chargers', e.target.value)} /></label>
							<label className="field">Qtd. conectores<input type="number" min={0} value={form.num_connectors ?? ''} onChange={(e) => set('num_connectors', e.target.value)} /></label>
							<label className="field">Disponíveis<input type="number" min={0} value={form.available_connectors ?? ''} onChange={(e) => set('available_connectors', e.target.value)} /></label>
							<label className="field">Ocupados<input type="number" min={0} value={form.occupied_connectors ?? ''} onChange={(e) => set('occupied_connectors', e.target.value)} /></label>
							<label className="field">Indisponíveis<input type="number" min={0} value={form.unavailable_connectors ?? ''} onChange={(e) => set('unavailable_connectors', e.target.value)} /></label>
							<label className="field sm:col-span-2">Tipo de conector<input value={form.connector || ''} onChange={(e) => set('connector', e.target.value)} placeholder="CCS2, Type 2, CHAdeMO..." /></label>
							<label className="field">Tecnologia
								<select value={form.technology || ''} onChange={(e) => set('technology', e.target.value)}>
									<option value="">Selecionar</option>
									<option value="AC">AC</option>
									<option value="DC">DC</option>
									<option value="AC/DC">AC/DC</option>
								</select>
							</label>
						</div>
					</fieldset>

					{/* Commercial */}
					<fieldset className="station-fieldset">
						<legend>Informações comerciais</legend>
						<div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
							<label className="field">Preço por kWh<input type="number" step="any" min={0} disabled={form.is_free} value={form.is_free ? 0 : form.price_per_kwh ?? ''} onChange={(e) => set('price_per_kwh', e.target.value)} /></label>
							<label className="field">Moeda<input value={form.currency || 'BRL'} onChange={(e) => set('currency', e.target.value)} /></label>
							<label className="field">Taxa de estacionamento<input value={form.parking_fee || ''} onChange={(e) => set('parking_fee', e.target.value)} /></label>
							<label className="field">Taxa de ativação<input value={form.activation_fee || ''} onChange={(e) => set('activation_fee', e.target.value)} /></label>
							<label className="field sm:col-span-2">Outras tarifas<input value={form.other_fees || ''} onChange={(e) => set('other_fees', e.target.value)} /></label>
							<label className="field-check">
								<input type="checkbox" checked={!!form.is_free} onChange={event => {
									const checked = event.target.checked;
									setForm(previous => ({
										...previous,
										is_free: checked,
										other_fees: !checked && freeCharging({ other_fees: previous.other_fees }) ? '' : previous.other_fees,
									}));
								}} /> Recarga grátis
							</label>
							<label className="field-check">
								<input type="checkbox" checked={isOpenAllDay(form.hours)} onChange={event => set('hours', event.target.checked ? '24 horas' : '')} />
								Aberto 24 horas
							</label>
							<label className="field sm:col-span-2">Horário de funcionamento
								<input value={form.hours || ''} placeholder="Ex. segunda a sábado, 8h às 20h" onChange={event => set('hours', event.target.value)} />
							</label>
							<label className="field-check"><input type="checkbox" checked={!!form.sponsored} onChange={(e) => set('sponsored', e.target.checked)} /> Patrocinada (destaque)</label>
						</div>
					</fieldset>

					{/* Price management */}
					<fieldset className="station-fieldset">
						<legend>Gestão de preços</legend>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<label className="field">Fonte do preço
								<select value={form.price_source || 'manual'} onChange={(e) => set('price_source', e.target.value)}>
									<option value="manual">Manual</option>
									<option value="automatic">Automática (integração)</option>
								</select>
							</label>
							<label className="field sm:col-span-2">Observações sobre o preço<input value={form.price_notes || ''} onChange={(e) => set('price_notes', e.target.value)} placeholder="Ex: tarifa promocional, validade..." /></label>
						</div>
						<p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">A data de atualização é registrada automaticamente a cada salvamento. Preços manuais nunca são sobrescritos por integrações automáticas sem política de prioridade configurada.</p>
					</fieldset>

					{/* Availability + additional */}
					<fieldset className="station-fieldset">
						<legend>Disponibilidade e informações adicionais</legend>
						<div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
							<label className="field">Status
								<select value={form.status || 'available'} onChange={(e) => set('status', e.target.value)}>
									<option value="available">Disponível</option>
									<option value="occupied">Ocupado</option>
									<option value="offline">Fora de operação</option>
									<option value="maintenance">Em manutenção</option>
									<option value="unknown">Desconhecido</option>
								</select>
							</label>
							<label className="field">Telefone<input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></label>
							<label className="field">Site (URL)<input type="url" value={form.website || ''} onChange={(e) => set('website', e.target.value)} /></label>
							<label className="field sm:col-span-2">Link de navegação<input type="url" value={form.navigation_url || ''} onChange={(e) => set('navigation_url', e.target.value)} /></label>
							<label className="field sm:col-span-3">Observações<textarea value={form.observations || ''} onChange={(e) => set('observations', e.target.value)} /></label>
							<label className="field-check"><input type="checkbox" checked={!!form.published} onChange={(e) => set('published', e.target.checked)} /> Publicado no mapa</label>
						</div>
					</fieldset>

					{/* Photos */}
					<fieldset className="station-fieldset">
						<legend>Fotos da estação</legend>
						<div className="flex flex-wrap gap-3">
							{photos.map((p) => (
								<div key={p} className="station-photo">
									<img src={fileUrl('map_stations', editing?.id || '', p)} alt="" />
									<button type="button" onClick={() => setPhotos((arr) => arr.filter((x) => x !== p))}><X size={12} /></button>
								</div>
							))}
							{newFiles.map((f, i) => (
								<div key={i} className="station-photo">
									<img src={URL.createObjectURL(f)} alt="" />
									<button type="button" onClick={() => setNewFiles((arr) => arr.filter((_, j) => j !== i))}><X size={12} /></button>
								</div>
							))}
							<label className="station-photo-upload">
								<Upload size={18} />
								<span>Adicionar fotos</span>
								<input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => setNewFiles((arr) => [...arr, ...Array.from(e.target.files || [])])} />
							</label>
						</div>
					</fieldset>

					{error && <p role="alert" className="error-box">{error}</p>}
					<div className="flex justify-end gap-2 border-t border-border pt-4">
						<button type="button" className="btn" onClick={() => onOpenChange(false)}>Cancelar</button>
						<button className="btn btn-primary" disabled={busy}><Zap size={14} /> {busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Publicar eletroposto'}</button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}
