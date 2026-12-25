import { ink } from './reward-cards';
import { useEffect, useState } from 'react';
import {
	ArrowLeft,
	Cable,
	CheckCircle2,
	ExternalLink,
	Loader2,
	Lock,
	Plug,
	PlugZap,
	RefreshCw,
	Settings2,
	ShieldAlert,
	Unplug,
	XCircle,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/empty-state';
import { date, errorText } from '@/lib/ev';
import {
	configureConnection,
	disconnectConnection,
	fetchConnections,
	INTEGRATION_LABEL,
	STATUS_META,
	syncConnection,
	testConnection,
	type ConnectionStatus,
	type OperatorConnection,
} from '@/lib/connections';
import type { WorkspaceData } from '@/lib/workspace-data';

const moduleNames: Record<string, string> = {
 locations: 'Eletropostos', sessions: 'Sessões', cdrs: 'Registros de recarga',
 tariffs: 'Tarifas', tokens: 'Identificadores', chargingprofiles: 'Perfis de recarga', commands: 'Comandos',
};
const OCPI_MODULES = ['locations', 'sessions', 'cdrs', 'tariffs', 'tokens', 'chargingprofiles', 'commands'];

function OperatorLogo({ oc, size = 48 }: { oc: OperatorConnection; size?: number }) {
	const op = oc.operator;
	if (op.logo) {
		return <img src={op.logo} alt={op.name} className="conn-logo-img" style={{ width: size, height: size }} />;
	}
	return (
		<span
			className="conn-logo-fallback"
			style={{ width: size, height: size, background: op.color || '#8caa28', color: ink(op.color || '#8caa28') }}
		>
			{op.name.charAt(0).toUpperCase()}
		</span>
	);
}

function StatusBadge({ status }: { status: ConnectionStatus }) {
	const meta = STATUS_META[status];
	return (
		<span className={`conn-status ${meta.cls}`}>
			<i style={{ background: meta.dot }} />
			{meta.label}
		</span>
	);
}

export function DriverConnections({ workspace, onBack }: { workspace: WorkspaceData; onBack: () => void }) {
	const isAdmin = workspace.user?.role === 'admin';
	const [items, setItems] = useState<OperatorConnection[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [detail, setDetail] = useState<OperatorConnection | null>(null);
	const [configuring, setConfiguring] = useState<OperatorConnection | null>(null);
	const [busy, setBusy] = useState(false);
	const [notice, setNotice] = useState('');

	const reload = async () => {
		try {
			setError('');
			const data = await fetchConnections();
			setItems(data);
		} catch (e) {
			setError(errorText(e));
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		void reload();
	}, []);

	const connected = items?.filter((i) => i.connection?.status === 'connected').length ?? 0;
	const available = items?.length ?? 0;

	async function run(fn: () => Promise<unknown>, okMsg: string): Promise<boolean> {
		setBusy(true);
		setError('');
		setNotice('');
		try {
			await fn();
			setNotice(okMsg);
			await reload();
			return true;
		} catch (e) {
			setError(errorText(e));
			return false;
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="profile-center conn-page">
			<button className="profile-back" onClick={onBack}>
				<ArrowLeft size={16} /> Voltar ao perfil
			</button>
			<h1 className="page-title">Minhas conexões</h1>
			<p className="page-subtitle mb-6">
				Escolha uma operadora para conectar sua conta e acompanhar as recargas.
			</p>

			{!isAdmin && (
				<div className="conn-notice">
					<ShieldAlert size={16} />
					<span>
						Visualização de status. A configuração e a sincronização de credenciais são restritas à administração da plataforma.
					</span>
				</div>
			)}

			<div className="conn-summary">
				<div className="conn-summary-card conn-summary-ok">
					<CheckCircle2 size={18} />
					<div>
						<strong>{connected}</strong>
						<span>conectadas</span>
					</div>
				</div>
				<div className="conn-summary-card">
					<Plug size={18} />
					<div>
						<strong>{available}</strong>
						<span>disponíveis</span>
					</div>
				</div>
			</div>

			{error && <div className="error-box mb-4">{error}</div>}
			{notice && <div className="success-box mb-4" role="status">{notice}</div>}

			{loading ? (
				<div className="conn-grid">
					{[0, 1, 2, 3].map((i) => (
						<Skeleton key={i} className="h-44 w-full rounded-xl" />
					))}
				</div>
			) : items && items.length ? (
				<div className="conn-grid">
					{items.map((oc) => {
						const conn = oc.connection;
						const status = conn?.status ?? 'disconnected';
						return (
							<article key={oc.operator.id} className="panel conn-card">
								<div className="conn-card-head">
									<OperatorLogo oc={oc} />
									<div className="min-w-0 flex-1">
										<h3 className="conn-card-name">{oc.operator.name}</h3>
										<p className="conn-card-type">
											{conn ? INTEGRATION_LABEL[conn.integration_type || 'ocpi'] : 'Integração disponível'}
										</p>
									</div>
									<StatusBadge status={status} />
								</div>
								{oc.operator.description && <p className="conn-card-desc">{oc.operator.description}</p>}
								<div className="conn-card-foot">
									<span className="conn-card-meta">
										{conn?.last_sync ? `Última sync: ${date(conn.last_sync)}` : 'Sem sincronização registrada'}
									</span>
									<button
										className="btn btn-primary"
										onClick={() => (conn ? setDetail(oc) : setConfiguring(oc))}
									>
										{conn ? <><Settings2 size={14} /> Gerenciar</> : <><PlugZap size={14} /> Conectar</>}
									</button>
								</div>
							</article>
						);
					})}
				</div>
			) : (
				<EmptyState
					title="Nenhuma operadora disponível"
					description="As operadoras cadastradas na administração aparecerão aqui para conexão."
				/>
			)}

			{/* Detail dialog */}
			<Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
				<DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-xl p-6">
					{detail && (
						<ConnectionDetail
							oc={detail}
							isAdmin={isAdmin}
							busy={busy}
							error={error}
							onSync={() => detail.connection && run(() => syncConnection(detail.connection!.id), 'Sincronização concluída.')}
							onTest={() => detail.connection && run(() => testConnection({ base_url: detail.connection!.base_url, token: undefined, id: detail.connection!.id }), 'Teste de conexão finalizado.')}
							onEdit={() => {
								setConfiguring(detail);
								setDetail(null);
							}}
							onDisconnect={() => detail.connection && run(() => disconnectConnection(detail.connection!.id), 'Conexão desconectada.')}
						/>
					)}
				</DialogContent>
			</Dialog>

			{/* Config dialog */}
			<Dialog open={!!configuring} onOpenChange={(v) => !v && setConfiguring(null)}>
				<DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto rounded-xl p-6">
					{configuring && (
						<ConnectionConfig
							oc={configuring}
							busy={busy}
							error={error}
							onCancel={() => setConfiguring(null)}
							onSave={async (payload) => {
								const ok = await run(() => configureConnection(payload), 'Configuração salva.');
								if (ok) setConfiguring(null);
							}}
						/>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}

function ConnectionDetail({
	oc,
	isAdmin,
	busy,
	error,
	onSync,
	onTest,
	onEdit,
	onDisconnect,
}: {
	oc: OperatorConnection;
	isAdmin: boolean;
	busy: boolean;
	error: string;
	onSync: () => void;
	onTest: () => void;
	onEdit: () => void;
	onDisconnect: () => void;
}) {
	const conn = oc.connection!;
	const summary = conn.last_sync_summary as Record<string, unknown> | undefined;
	return (
		<>
			<DialogHeader>
				<div className="conn-detail-head">
					<OperatorLogo oc={oc} size={56} />
					<div>
						<DialogTitle className="text-lg font-extrabold tracking-tight">{oc.operator.name}</DialogTitle>
						<DialogDescription className="text-xs">
							{INTEGRATION_LABEL[conn.integration_type || 'ocpi']}
							{oc.operator.website && (
								<a href={oc.operator.website} target="_blank" rel="noopener noreferrer" className="conn-detail-link">
									<ExternalLink size={11} /> site
								</a>
							)}
						</DialogDescription>
					</div>
				</div>
			</DialogHeader>

			<div className="conn-detail-body">
				<div className="conn-detail-row">
					<dt>Status</dt>
					<dd><StatusBadge status={conn.status} /></dd>
				</div>
				<div className="conn-detail-row">
					<dt>Tipo de integração</dt>
					<dd>{INTEGRATION_LABEL[conn.integration_type || 'ocpi']}</dd>
				</div>
				{conn.version && (
					<div className="conn-detail-row">
						<dt>Versão OCPI</dt>
						<dd>{conn.version}</dd>
					</div>
				)}
				{conn.base_url && (
					<div className="conn-detail-row">
						<dt>Endpoint</dt>
						<dd className="truncate">{conn.base_url}</dd>
					</div>
				)}
				{conn.party_id && (
					<div className="conn-detail-row">
						<dt>Party ID</dt>
						<dd>{conn.party_id} {conn.country_code ? `· ${conn.country_code}` : ''}</dd>
					</div>
				)}
				<div className="conn-detail-row">
					<dt>Sincronização automática</dt>
					<dd>{conn.auto_sync ? 'Ativa (a cada 6h)' : 'Manual'}</dd>
				</div>
				<div className="conn-detail-row">
					<dt>Última sincronização</dt>
					<dd>{conn.last_sync ? date(conn.last_sync) : 'Nunca'}</dd>
				</div>
				{conn.last_error && (
					<div className="conn-detail-row conn-detail-error">
						<dt><XCircle size={12} /> Último erro</dt>
						<dd>{conn.last_error}</dd>
					</div>
				)}
				{conn.modules.length > 0 && (
					<div className="conn-detail-modules">
						<span className="conn-detail-modules-label">Módulos e recursos</span>
						<div className="conn-modules-list">
							{conn.modules.map((m) => (
								<span key={m} className="conn-module-chip" title={m}>{moduleNames[m] ?? m}</span>
							))}
						</div>
					</div>
				)}
				{summary && Object.keys(summary).length > 0 && (
					<div className="conn-detail-summary">
						<span className="conn-detail-modules-label">Resumo da última sincronização</span>
						<dl>
							{Object.entries(summary).slice(0, 6).map(([k, v]) => (
								<div key={k} className="conn-detail-row">
									<dt>{k}</dt>
									<dd>{String(v)}</dd>
								</div>
							))}
						</dl>
					</div>
				)}
				<p className="conn-detail-secure">
					<Lock size={11} /> Credenciais armazenadas com segurança no backend. Tokens e chaves não são exibidos.
				</p>
			</div>

			{error && <div className="error-box mt-3">{error}</div>}

			{isAdmin && (
				<div className="conn-detail-actions"><p className="w-full text-sm text-muted-foreground">Editar configura o acesso. Testar verifica a resposta. Sincronizar importa os eletropostos.</p>
					<button className="btn" onClick={onTest} disabled={busy}>
						{busy ? <Loader2 size={14} className="animate-spin" /> : <Cable size={14} />} Testar
					</button>
					<button className="btn" onClick={onSync} disabled={busy}>
						{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Sincronizar
					</button>
					<button className="btn" onClick={onEdit} disabled={busy}>
						<Settings2 size={14} /> Editar
					</button>
					<button className="btn !text-destructive" onClick={onDisconnect} disabled={busy}>
						<Unplug size={14} /> Desconectar
					</button>
				</div>
			)}
			{conn.integration_type !== 'ocpi' && (
				<p className="conn-detail-note">
					Use o endereço HTTPS da lista de estações com X-API-Key ou Bearer. Cada item deve ter id, latitude e longitude.
				</p>
			)}
		</>
	);
}

function ConnectionConfig({
	oc,
	busy,
	error,
	onCancel,
	onSave,
}: {
	oc: OperatorConnection;
	busy: boolean;
	error: string;
	onCancel: () => void;
	onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
	const conn = oc.connection;
	const [type, setType] = useState<'ocpi' | 'api'>(conn?.integration_type || 'ocpi');
	const [modules, setModules] = useState<string[]>(conn?.modules || []);

	function toggleModule(m: string) {
		setModules((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
	}

	async function submit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const fd = new FormData(e.currentTarget);
		const payload: Record<string, unknown> = {
			id: conn?.id,
			name: oc.operator.name,
			provider: oc.operator.slug || oc.operator.name,
			integration_type: type,
			modules,
			auto_sync: fd.get('auto_sync') === 'on',
			status: conn?.status === 'connected' ? 'connected' : 'not_configured',
		};
		if (type === 'ocpi') {
			payload.version = fd.get('version') || '2.2.1';
			payload.base_url = fd.get('base_url') || '';
			payload.token = fd.get('token') || '';
			payload.party_id = fd.get('party_id') || '';
			payload.country_code = fd.get('country_code') || '';
		} else {
			payload.base_url = fd.get('base_url') || '';
			payload.auth_method = fd.get('auth_method') || 'api_key';
			payload.api_key = fd.get('api_key') || '';
			payload.client_id = fd.get('client_id') || '';
			payload.client_secret = fd.get('client_secret') || '';
			payload.access_token = fd.get('access_token') || '';
			payload.refresh_token = fd.get('refresh_token') || '';
		}
		await onSave(payload);
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle className="text-lg font-extrabold tracking-tight">
					{conn ? 'Editar conexão' : 'Conectar operadora'}
				</DialogTitle>
				<DialogDescription className="text-xs">
					{oc.operator.name} · Use os dados de integração fornecidos pela operadora. Se não os tiver, solicite-os ao suporte da rede.
				</DialogDescription>
			</DialogHeader>
			<form onSubmit={submit} className="connection-setup mt-3 grid gap-4">
				<div className="conn-type-toggle">
					<button type="button" aria-pressed={type==='ocpi'} className={type === 'ocpi' ? 'active' : ''} onClick={() => setType('ocpi')}>
						<Plug size={14} /> OCPI
					</button>
					<button type="button" aria-pressed={type==='api'} className={type === 'api' ? 'active' : ''} onClick={() => setType('api')}>
						<Cable size={14} /> API própria
					</button>
				</div>

				<label className="field">Endereço da integração (URL)
					<input name="base_url" type="url" defaultValue={conn?.base_url || ''} placeholder={type==="ocpi"?"https://ocpi.operadora.com.br/2.2.1":"https://api.operadora.com.br"} />
				</label>

				{type === 'ocpi' ? (
					<>
						<div className="grid grid-cols-2 gap-4">
							<label className="field">Versão OCPI
								<select name="version" defaultValue={conn?.version || '2.2.1'}>
									<option value="2.1.1">2.1.1</option>
									<option value="2.2">2.2</option>
									<option value="2.2.1">2.2.1</option>
								</select>
							</label>
							<label className="field">Token de acesso
								<input name="token" type="password" defaultValue="" placeholder="Token CREDENTIALS" />
							</label>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<label className="field">Operadora (Party ID)<input name="party_id" defaultValue={conn?.party_id || ''} placeholder="Ex.: BRW" /></label>
							<label className="field">País (código)<input name="country_code" defaultValue={conn?.country_code || ''} placeholder="Ex.: BR" /></label>
						</div>
						<div className="conn-modules">
							<span className="conn-modules-label">Selecione os módulos OCPI compatíveis</span>
							<div className="conn-modules-list">
								{OCPI_MODULES.map((m) => (
									<button type="button" key={m} title={m} aria-pressed={modules.includes(m)} className={`conn-module-chip ${modules.includes(m) ? 'active' : ''}`} onClick={() => toggleModule(m)}>
										{moduleNames[m] ?? m}
									</button>
								))}
							</div>
						</div>
					</>
				) : (
					<>
						<p className="text-xs">Use o endereço HTTPS que fornece as estações em JSON. Cada estação precisa de id, latitude e longitude. Informe a potência em kW no campo individual_power. Para autenticar, use API Key (X-API-Key) ou Bearer.</p>
						<label className="field">Método de autenticação
							<select name="auth_method" defaultValue={conn?.auth_method || 'api_key'}>
								<option value="api_key">API Key</option>
								<option value="oauth2">OAuth 2 (Client ID/Secret)</option>
								<option value="bearer">Bearer Token</option>
								<option value="basic">Basic Auth</option>
							</select>
						</label>
						<label className="field">API Key
							<input name="api_key" type="password" defaultValue="" placeholder="Chave da API da operadora" />
						</label>
						<div className="grid grid-cols-2 gap-4">
							<label className="field">Client ID<input name="client_id" defaultValue="" /></label>
							<label className="field">Client Secret<input name="client_secret" type="password" defaultValue="" /></label>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<label className="field">Access Token<input name="access_token" type="password" defaultValue="" /></label>
							<label className="field">Refresh Token<input name="refresh_token" type="password" defaultValue="" /></label>
						</div>
					</>
				)}

				<label className="field-check"><input type="checkbox" name="auto_sync" defaultChecked={conn?.auto_sync ?? true} /> Sincronização automática (a cada 6h)</label>

				{error && <p role="alert" className="error-box">{error}</p>}
				<div className="flex justify-end gap-2 border-t border-border pt-4">
					<button type="button" className="btn" onClick={onCancel}>Cancelar</button>
					<button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar configuração'}</button>
				</div>
			</form>
		</>
	);
}
