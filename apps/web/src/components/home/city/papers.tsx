import type { Ref } from 'react';
import { example, plural, recharge } from './story';

export type Wallet = 'general' | 'network';

const widths = [2.6, 1.4, 2, 3];
const bars = (from: number, to: number) => {
	let d = '';
	for (let i = from; i < to; i++) d += `M${i * 4} 0h${widths[i % 4]}v40h-${widths[i % 4]}z`;
	return d;
};

/** `spent` adds the café to the statement, for the screens that come after the voucher left the receipt. */
export const walletLines = (kwh: number, wallet: Wallet, spent = false) => {
	const r = recharge(kwh);
	return wallet === 'general'
		? {
				name: 'Flashub Rewards',
				lines: [
					['Saldo anterior', String(example.general)],
					['Recarga em Alameda', '+' + r.general],
					['Medalha Frequente', '+' + example.medal],
					...(spent ? [['Vale do Café da Alameda', '-' + example.coffee]] : []),
				],
				balance: spent ? r.afterCoffee : r.generalBalance,
			}
		: {
				name: example.network,
				lines: [
					['Saldo anterior', String(example.wallet)],
					['Recarga em Alameda', '+' + r.network],
				],
				balance: r.networkBalance,
			};
};

/** Printed by the totem. One bar of the code for each kWh; the back of the sheet is the other wallet. */
export function Receipt({ ref, kwh, wallet, hidden }: { ref?: Ref<HTMLDivElement>; kwh: number; wallet: Wallet; hidden: boolean }) {
	return (
		<div className="city-receipt" ref={ref} aria-hidden="true" data-wallet={wallet}>
			<div className="city-receipt-feed">
				<div className="city-receipt-turn">
					{(['general', 'network'] as const).map((side) => {
						const { name, lines, balance } = walletLines(kwh, side);
						return (
							<div className="city-sheet" key={side} data-side={side}>
								<p className="city-sheet-head">
									<svg viewBox="44 10 330 376">
										<path d="M258 20Q271 10 268 30L239 152L357 146Q385 146 365 169L163 371Q148 384 153 362L190 234L68 240Q44 240 58 220Z" />
									</svg>
									<span>
										Estação {example.station}
										<br />
										120 kW, CCS2
									</span>
								</p>
								<p className="city-sheet-kwh">
									{kwh} <span>kWh</span>
								</p>
								<svg className="city-sheet-bars" viewBox="0 0 400 40" preserveAspectRatio="none">
									<path d={bars(0, kwh)} />
									<path d={bars(kwh, 100)} opacity=".14" />
								</svg>
								<p className="city-sheet-name">{name}</p>
								<dl>
									{lines.map(([label, value]) => (
										<div key={label}>
											<dt>{label}</dt>
											<dd>{hidden ? '•••' : value}</dd>
										</div>
									))}
								</dl>
								<p className="city-sheet-total">
									Saldo <b>{hidden ? '•••' : balance}</b>
								</p>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

export function Voucher({ ref, torn }: { ref?: Ref<HTMLDivElement>; torn: boolean }) {
	return (
		<div className="city-voucher" ref={ref} aria-hidden="true" data-torn={torn || undefined}>
			<div className="city-stub">
				<p className="city-stub-what">
					Vale um café <span>{plural(example.coffee, 'ponto', 'pontos')}</span>
				</p>
				<p className="city-stub-code">{example.code}</p>
				<p className="city-stub-where">
					<span>
						Café da Alameda
						<br />
						Só no ponto {example.station}
					</span>
					<span>
						Válido até o<br />
						{example.expires}
					</span>
				</p>
			</div>
		</div>
	);
}
