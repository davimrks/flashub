import './profile-level.css';
import { useState } from 'react';
import { Link } from 'react-router';
import { crest, crests } from '@/lib/crest';
import { number } from '@/lib/ev';
import { Identity, wornBy, type Item } from '../garage-items';
import { LevelCrest } from './level-crest';
import { shopUrl } from './garage-shop';
import type { Medals } from './use-profile';

const count = (n: number, one: string, many: string) => number(n) + ' ' + (n === 1 ? one : many);
/** XP of the example recharge: 30 kWh, plus 20 for the recharge itself. */
const EXAMPLE = 50;

/** Level, crests and where the XP came from, above the personal data. */
export function ProfileLevel({ medals, items, name, photo }: { medals: Medals; items: Item[]; name: string; photo: string }) {
	const { status, error, reload } = medals;
	const [seen, see] = useState(0);
	if (!status) return error ? <section className="pf-card"><h2>Seu nível</h2><p role="alert">{error} <button className="home-link" onClick={reload}>Tentar de novo</button></p></section> : null;
	const { xp, stats, totalUnlocked } = status;
	const own = crest(xp.level);
	const level = seen || xp.level;
	const shown = crest(level);
	const face = photo ? <img src={photo} alt="" /> : <span className="lv-face">{name.slice(0, 1).toUpperCase()}</span>;
	const missing = Math.max(0, xp.required - xp.earned);
	const left = (seen ? shown.from : own.next) - xp.level;
	const parts = [
		[count(totalUnlocked, 'conquista', 'conquistas'), xp.bonus],
		[number(xp.energy) + ' kWh carregados', xp.energy],
		[count(stats.charges, 'recarga', 'recargas'), stats.charges * 20],
		[count(stats.stations, 'eletroposto diferente', 'eletropostos diferentes'), stats.stations * 40],
	] as const;
	return (
		<section className="pf-card lv" aria-label="Seu nível">
			<div className="lv-medal on-dark" role="status">
				<div className="lv-big"><LevelCrest level={level}>{face}</LevelCrest></div>
				<strong>Nível {number(level)}</strong>
				<p>Brasão de <b>{shown.name}</b></p>
				<p>{left <= 0 ? 'Você já passou por este' : (left === 1 ? 'Falta 1 nível' : 'Faltam ' + number(left) + ' níveis') + (seen ? '' : ' para ' + crest(own.next).name)}</p>
			</div>
			<div className="lv-main">
				<div className="lv-next">
					<h2>{xp.needsCharge && !missing ? 'Falta uma recarga' : 'Faltam ' + number(missing) + ' XP'} <em>para o nível {number(xp.level + 1)}</em></h2>
					<span>{number(xp.earned)} de {number(xp.required)} XP</span>
				</div>
				<div className="lv-meter" role="img" aria-label={number(xp.earned) + ' de ' + number(xp.required) + ' XP'}><i style={{ transform: 'scaleX(' + Math.min(1, xp.earned / xp.required) + ')' }} /></div>
				<p>{xp.needsCharge && !missing ? 'Confirme mais uma recarga para liberar o próximo nível. O XP extra fica acumulado.' : 'Uma recarga de 30 kWh soma ' + EXAMPLE + ' XP. Nesse ritmo, ' + (missing <= EXAMPLE ? 'falta uma recarga.' : 'são cerca de ' + number(Math.ceil(missing / EXAMPLE)) + ' recargas.')}</p>
				<h3>Brasões por nível</h3>
				<p>Toque em um para ver de perto.</p>
				<ol className="lv-road">
					{crests.map(([label, from], i) => {
						const mine = i + 1 === own.tier;
						const at = mine ? xp.level : from;
						return (
							<li key={label}>
								<button aria-pressed={level === at} onClick={() => see(mine ? 0 : from)}>
									<span className="lv-crest"><LevelCrest level={at}><span className="lv-face">{number(at)}</span></LevelCrest></span>
									<b>{mine ? own.name : label}</b>
									<small>{crests[i + 1] ? from + ' a ' + (crests[i + 1][1] - 1) : from + ' ou mais'}</small>
								</button>
							</li>
						);
					})}
				</ol>
				<h3>De onde veio o seu XP</h3>
				{xp.total ? <div className="lv-bar" aria-hidden="true">{parts.map(([label, value], i) => value > 0 && <i key={label} data-part={i} style={{ flexGrow: value }} />)}</div> : <p>Sua primeira recarga confirmada começa esta conta.</p>}
				<ul className="lv-parts">{parts.map(([label, value], i) => <li key={label}><i data-part={i} aria-hidden="true" />{label}<b>{number(value)} XP</b></li>)}</ul>
			</div>
			<div className="lv-card">
				<div className="on-dark"><Identity items={wornBy(items)} name={name} photo={photo} xp={xp} /></div>
				<div><h3>Seu cartão de motorista</h3><p>A capa e o emblema que aparecem na garagem.</p></div>
				<Link className="pf-btn pf-dark" to={shopUrl('colecao')}>Trocar capa e emblema</Link>
			</div>
		</section>
	);
}
