import { useContext, useState } from 'react';
import { ChevronRight, Ticket } from 'lucide-react';
import { date, number, type EvRecord } from '@/lib/ev';
import type { MapStation } from '@/lib/map-stations';
import type { LoyaltyPrize } from '@/lib/loyalty';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { untilLabel, type Merchant } from '../hub';
import { Back, CodeTicket, count, Networks, routeTo } from './benefit-parts';

export type Code = {
	id: string;
	name: string;
	/** Company that owns the wallet, empty for Flashub Rewards. */
	company: string;
	code: string;
	shop?: Merchant;
	/** Station, address and shop as they were on the day of the redemption. */
	place: string;
	station: string;
	until: string;
	terms: string;
	created: string;
	cost: number;
	/** Prize of a loyalty card. No points were spent on it. */
	loyalty?: 'network' | 'shop';
	state: 'ready' | 'used' | 'reversed' | 'expired';
};
const labels: Record<Code['state'], string> = { ready: 'Pronto', used: 'Usado', reversed: 'Estornado', expired: 'Vencido' };

function walletCompany(records: Record<string, EvRecord[]>, id: string) {
	const program = records.programs.find(p => p.id === records.wallets.find(w => w.id === id)?.program);
	return program?.scope === 'operator' ? program.company : '';
}

export function listCodes(records: Record<string, EvRecord[]>, merchants: Merchant[], user: string | undefined, now: number): Code[] {
	const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
	return records.redemptions
		.filter(c => c.user === user || records.wallets.some(w => w.id === c.wallet && w.user === user))
		.map(c => ({
			id: c.id,
			name: records.rewards.find(x => x.id === c.reward)?.name || 'Benefício',
			company: walletCompany(records, c.wallet),
			code: c.code,
			shop: merchants.find(m => m.id === c.merchant_id),
			place: (c.offer_place || '').replaceAll(' · ', ', '),
			station: c.station_id || '',
			until: (c.offer_until || '').slice(0, 10),
			terms: c.offer_terms || '',
			created: c.created,
			cost: Number(c.points_cost) || 0,
			state: c.status !== 'available' ? (c.status === 'used' ? 'used' : 'reversed') : c.offer_until && c.offer_until.slice(0, 10) < today ? 'expired' : 'ready',
		}));
}

/** Prizes of loyalty cards that already have a code, in the same list as the other codes. */
export function loyaltyCodes(prizes: LoyaltyPrize[], merchants: Merchant[]): Code[] {
	return prizes.filter(p => p.code).map(p => ({
		id: p.id,
		name: p.prize.label,
		company: p.company,
		code: p.code,
		shop: merchants.find(m => m.id === p.merchant),
		place: p.owner === 'shop' ? p.name + ', ' + p.place : 'Rede ' + p.name,
		station: p.station,
		until: p.until,
		terms: '',
		created: p.finished,
		cost: 0,
		loyalty: p.owner,
		state: p.state === 'redeemed' ? 'ready' : p.state === 'expired' ? 'expired' : 'used',
	}));
}

export function CodesDrawer({ open, onOpenChange, codes, campaigns, stations, initial }: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	codes: Code[];
	campaigns: { id: string; code: string; done: boolean }[];
	stations: MapStation[] | null;
	/** Code to open right away. */
	initial?: string;
}) {
	const { at } = useContext(Networks);
	const [chosen, choose] = useState<string | undefined>();
	const current = codes.find(c => c.id === (chosen ?? initial));
	const ready = codes.filter(c => c.state === 'ready');
	const past = codes.filter(c => c.state !== 'ready');
	const station = stations?.find(s => s.id === current?.station);
	return (
		<Sheet open={open} onOpenChange={next => { if (!next) choose(undefined); onOpenChange(next); }}>
			<SheetContent
				className="bn-drawer"
				data-code={!!current}
				onCloseAutoFocus={event => {
					event.preventDefault();
					document.querySelector<HTMLElement>('.bn-codes')?.focus();
				}}
			>
				{current ? (
					<>
						<SheetTitle className="sr-only">Código de {current.name}</SheetTitle>
						<SheetDescription className="sr-only">Mostre este código no balcão.</SheetDescription>
						<Back onClick={() => choose('')}>Meus códigos</Back>
						<CodeTicket
							name={current.name}
							code={current.code}
							place={current.shop ? <><b>{current.shop.name}</b><br />{current.shop.address}. {at(current.station, current.shop.place)}.</> : current.place}
							note={(current.loyalty === 'network' ? 'Informe este código à operadora. Ela aplica o prêmio na sua próxima recarga.' : 'Mostre este código no balcão.') + (current.until ? ' Vale até ' + untilLabel(current.until) + '.' : ' Ele vale uma vez.')}
							route={station && routeTo(station)}
						/>
						{current.terms && <p className="bn-terms">{current.terms}</p>}
					</>
				) : (
					<>
						<SheetTitle className={codes.length || campaigns.length ? undefined : 'duo'}>{codes.length || campaigns.length ? 'Meus códigos' : <>Seu primeiro código <em>aparece aqui.</em></>}</SheetTitle>
						<SheetDescription>{ready.length ? count(ready.length, 'pronto para usar', 'prontos para usar') : codes.length ? 'Nenhum código pronto agora.' : 'Depois do resgate, ele fica guardado nesta lista.'}</SheetDescription>
						{!!initial && initial !== 'list' && chosen === undefined && <p className="pf-gone" role="status">Este vale não está mais aqui. Os seus códigos estão abaixo.</p>}
						{ready.map(c => (
							<button className="bn-code" key={c.id} onClick={() => choose(c.id)}>
								<Ticket size={22} aria-hidden="true" />
								<span>
									<b>{c.name}</b>
									<small>{[c.station && at(c.station, c.place), c.until && 'até ' + untilLabel(c.until)].filter(Boolean).join(', ') || 'Resgatado em ' + date(c.created)}</small>
								</span>
								<ChevronRight size={20} aria-hidden="true" />
							</button>
						))}
						{campaigns.length > 0 && (
							<section>
								<h3>De campanhas</h3>
								{campaigns.map(c => (
									<p className="bn-past" key={c.id}><b>{c.code}</b><span>{c.done ? 'Convertido' : 'Aguardando recarga'}</span></p>
								))}
							</section>
						)}
						{past.length > 0 && (
							<details>
								<summary>Usados, vencidos e estornados ({past.length})</summary>
								{past.map(c => (
									<p className="bn-past" key={c.id}>
										<b>{c.name}<small>{c.code}, {date(c.created)}, {c.loyalty ? 'cartão fidelidade' : number(c.cost) + ' pontos'}</small></b>
										<span>{labels[c.state]}</span>
									</p>
								))}
							</details>
						)}
					</>
				)}
			</SheetContent>
		</Sheet>
	);
}
