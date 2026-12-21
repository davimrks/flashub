import { NetworkMark } from './benefit-stations';
import { useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_MAP_FILTERS, type MapFilters } from '@/lib/map-catalogue';

type Option = { id: string; label: string; color: string; network: string; logo: string };

function countActive(filters: MapFilters) {
	return filters.connectors.length + filters.operators.length +
		[filters.power, filters.free, filters.fullDay].filter(Boolean).length;
}

export function mapFiltersActive(filters: MapFilters) {
	return countActive(filters) > 0;
}

export function MapFiltersPanel({ filters, onChange, operators }: {
	filters: MapFilters;
	onChange: (value: MapFilters) => void;
	operators: Option[];
}) {
	const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth > 650);
	const count = countActive(filters);
	const change = (patch: Partial<MapFilters>) => onChange({ ...filters, ...patch });
	function toggle(group: 'connectors' | 'operators', id: string) {
		const values = filters[group];
		change({ [group]: values.includes(id) ? values.filter(value => value !== id) : [...values, id] });
	}
	return <section className="map-options" aria-label="Filtros do mapa">
		<div className="map-options-head">
			<button className="map-options-toggle" aria-controls="station-options" aria-expanded={open} onClick={() => setOpen(!open)}>
				<SlidersHorizontal size={16} /> Filtros {count > 0 && <b>{count}</b>} <ChevronDown size={16} />
			</button>
			{count > 0 && <button className="reset-options" onClick={() => onChange(DEFAULT_MAP_FILTERS)}>Limpar filtros</button>}
		</div>
		<div hidden={!open} id="station-options">
			<fieldset>
				<legend>Potência <span>kW</span></legend>
				<div className="map-minimum">
					{([0, 'under60', 60, 80, 120] as const).map(kw => <label key={kw}>
						<input type="radio" name="power" value={kw} checked={filters.power === kw}
							onChange={() => change({ power: kw })} />
						<span>{kw === 'under60' ? '< 60' : kw ? kw + '+' : 'Todas'}</span>
					</label>)}
				</div>
				<small>Maior potência individual ou, se ausente, o total da estação.</small>
			</fieldset>
			<fieldset>
				<legend>Conector</legend>
				<div className="map-pills">
					{['CCS2', 'Tipo 2'].map(label => <button key={label} aria-pressed={filters.connectors.includes(label.toLowerCase())}
						onClick={() => toggle('connectors', label.toLowerCase())}>{label}</button>)}
				</div>
			</fieldset>
			<fieldset>
				<legend>Recarga por potência</legend>
				<div className="map-pills">
					<button aria-pressed={filters.power === 60}
						onClick={() => change({ power: filters.power === 60 ? 0 : 60 })}>Rápida · 60+ kW</button>
					<button aria-pressed={filters.power === 'under60'}
						onClick={() => change({ power: filters.power === 'under60' ? 0 : 'under60' })}>Lenta · &lt; 60 kW</button>
				</div>
			</fieldset>
			<fieldset>
				<legend>Preço e horário</legend>
				<div className="map-pills">
					<button aria-pressed={filters.free} onClick={() => change({ free: !filters.free })}>Grátis</button>
					<button aria-pressed={filters.fullDay} onClick={() => change({ fullDay: !filters.fullDay })}>Aberto 24 horas</button>
				</div>
			</fieldset>
			<details className="network-list">
				<summary>Rede ou operadora {filters.operators.length > 0 && <b>({filters.operators.length})</b>}<ChevronDown size={16}/></summary>
				{operators.map(({ id, label, color, network, logo }) => <label key={id}>
					<input type="checkbox" checked={filters.operators.includes(id)} onChange={() => toggle('operators', id)} />
					<span className="filter-mark" style={{borderColor: color}}><NetworkMark name={label} color={color} id={network} logo={logo} /></span>
					<span>{label}</span>
				</label>)}
				{!operators.length && <p>Nenhuma operadora cadastrada.</p>}
			</details>
		</div>
	</section>;
}
