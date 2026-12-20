import type { ReactNode } from 'react';
import {Link} from 'react-router';
import { Coins, ExternalLink, MapPin, Navigation2, Phone, PlugZap, Star, X, Zap } from 'lucide-react';
import { freeCharging, isOpenAllDay, individualPowers, chargingSpeed, STATUS_COLORS, STATUS_LABEL, type MapStation, distanceLabel } from '@/lib/map-stations';
import { money, number } from '@/lib/ev';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';

const fileUrl = (collection: string, id: string, filename: string) => `${POCKETBASE_API_URL}/api/files/${collection}/${id}/${filename}`;
const formatDate = (value: string) => {
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? 'Não informada' : parsed.toLocaleString('pt-BR', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' });
};

export function MapStationDetail({ station: s, distance, onClose, recenter }: { recenter: ReactNode; station: MapStation; distance?: number | null; onClose: () => void }) {
	const address = [s.address, s.city, s.state, s.cep].filter(Boolean).join(', ');
	const navigation = s.navigation_url || `https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}`;
	return <aside className="fm-station-detail" onKeyDown={event=>{if(event.key==="Escape") onClose()}} aria-label={`Detalhes de ${s.name}`}>
		<div className="fm-sheet-handle" />
		<div className="fm-detail-head"><div className="fm-detail-logo">{s.operator_logo && s.operator_id ? <img src={fileUrl('station_operators', s.operator_id, s.operator_logo)} alt="" /> : <span style={{ background: s.operator_color }}>{(s.operator_name || 'E').charAt(0).toUpperCase()}</span>}</div><div className="fm-detail-title"><span>{s.operator_name || 'ELETROPOSTO'}</span><h3>{s.name}</h3></div>{recenter}<button className="fm-icon-button" onClick={onClose} aria-label="Fechar detalhes"><X size={18} /></button></div>
		<div className="fm-detail-scroll">
    <Link className="btn" to={'/motorista?aba=beneficios&ponto='+encodeURIComponent(s.id)}>Benefícios deste ponto →</Link>
			<div className="fm-detail-badges"><span>ϟ {chargingSpeed(s)}</span>{distance!=null && <span>{distanceLabel(distance)}</span>}<span className="fm-detail-status"><i style={{ background: STATUS_COLORS[s.status] }} />{STATUS_LABEL[s.status]}</span>{s.technology && <span>{s.technology}</span>}{s.sponsored && <span><Star size={12} /> Patrocinado</span>}</div>
			{isOpenAllDay(s.hours) && <p className="fm-detail-note">Aberto 24 horas</p>}
			<p className="fm-detail-address"><MapPin size={16} />{address || 'Endereço não informado'}</p>
			<div className="fm-detail-highlights"><div><Zap size={16} /><small>{individualPowers(s).length ? 'Potência por carregador' : s.power_kw ? 'Potência total da estação' : 'Potência'}</small><strong>{individualPowers(s).length ? individualPowers(s).map(kw => number(kw) + ' kW').join(' · ') : s.power_kw ? number(s.power_kw) + ' kW' : 'Não informada'}</strong></div><div><PlugZap size={16} /><small>Conectores</small><strong>{s.connector || 'Não informado'}</strong></div><div><Coins size={16} /><small>Preço por kWh</small><strong>{freeCharging(s) ? "Gratuito" : s.price_per_kwh ? money(s.price_per_kwh) : "Não informado"}</strong></div></div>
			{s.source_id.startsWith("seed_") && <p className="fm-detail-note">Ponto de demonstração. Confirme a localização antes de ir.</p>}
			<a className="fm-primary-button fm-directions" href={navigation} target="_blank" rel="noopener noreferrer"><Navigation2 size={16} /> Como chegar <ExternalLink size={13} /></a>
			<details className="more-info"><summary>Horários, tarifas e contato</summary><p>{s.hours || "Horário não informado"}</p>{s.description && <p className="fm-detail-description">{s.description}</p>}<div className="fm-detail-links">{s.website && <a href={s.website} target="_blank" rel="noopener noreferrer">Site da estação <ExternalLink size={12} /></a>}{s.phone && <a href={`tel:${s.phone}`}><Phone size={13} /> Ligar</a>}</div>
			<h4>Informações da estação</h4>
			<dl className="fm-detail-list"><DetailRow label="Faixa de potência" value={chargingSpeed(s)} />
			{s.technology && <DetailRow label="Tecnologia" value={s.technology} />}
			<DetailRow label="Localização" value={s.source_id.startsWith('seed_') ? 'Demonstração · confirme antes de ir' : s.source === 'openstreetmap' ? 'OpenStreetMap · aproximada' : s.manual_overrides.includes('latitude') || s.origin === 'manual' ? 'Cadastro manual' : s.source === 'api' ? 'API da operadora' : 'Operadora · OCPI'} />
			</dl>
			<dl className="fm-detail-list">
				<DetailRow label="Categoria" value="Eletroposto" />
				{distance != null && <DetailRow label="Distância de você" value={distanceLabel(distance)} />}
				<DetailRow label="Preço por kWh" value={freeCharging(s) ? 'Gratuito' : s.price_per_kwh ? money(s.price_per_kwh) : 'Não informado'} />
				{s.power_kw && individualPowers(s).length && s.source !== "openstreetmap" && s.source !== "ocpi" ? <DetailRow label="Potência total da estação" value={number(s.power_kw) + " kW"} /> : null}
				{s.num_chargers ? <DetailRow label="Carregadores" value={String(s.num_chargers)} /> : null}
				{s.num_connectors ? <DetailRow label="Conectores" value={String(s.num_connectors)} /> : null}
				{s.num_connectors ? <DetailRow label="Disponíveis / ocupados / indisponíveis" value={`${s.available_connectors ?? '?'} / ${s.occupied_connectors ?? '?'} / ${s.unavailable_connectors ?? '?'}`} /> : (s.available || s.occupied) ? <DetailRow label="Disponíveis / ocupados" value={`${s.available ?? '?'} / ${s.occupied ?? '?'}`} /> : null}
				{s.parking_fee && <DetailRow label="Estacionamento" value={s.parking_fee} />}{s.activation_fee && <DetailRow label="Ativação" value={s.activation_fee} />}{s.other_fees && <DetailRow label="Outras tarifas" value={s.other_fees} />}
				{s.price_notes && <DetailRow label="Observações do preço" value={s.price_notes} />}
				{s.price_per_kwh ? <DetailRow label="Preço atualizado" value={s.price_updated ? formatDate(s.price_updated) : s.last_updated ? formatDate(s.last_updated) : 'Data não informada'} /> : null}
				{s.price_source && <DetailRow label="Fonte do preço" value={s.price_source === 'automatic' ? 'Integração automática' : 'Atualização manual'} />}
				<DetailRow label="Origem" value={s.source === 'openstreetmap' ? 'OpenStreetMap' : s.source === 'openchargemap' ? 'Open Charge Map' : s.source === 'ocpi' || s.source === 'api' ? 'Operadora' : 'Cadastro Flashub'} />
				<DetailRow label="Confiabilidade" value={s.reliability === 'confirmed' ? 'Confirmado' : 'Pendente'} />
				<DetailRow label="Última atualização" value={s.last_updated ? formatDate(s.last_updated) : 'Não informada'} />
				<DetailRow label="Coordenadas" value={`${s.latitude.toFixed(7)}, ${s.longitude.toFixed(7)}`} />
			</dl>
			{s.photos.length > 0 && <div className="fm-detail-photos">{s.photos.slice(0, 6).map(photo => <img key={photo} src={fileUrl('map_stations', s.id, photo)} alt={`Foto de ${s.name}`} loading="lazy" />)}</div>}
			{s.observations && <p className="fm-detail-description">{s.observations}</p>}
			<p className="fm-detail-note">Confira a última atualização. A disponibilidade pode mudar antes da sua chegada.</p></details>
		</div>
	</aside>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
	return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
