import { useId, useState } from 'react';
import { boltPath } from '@/components/home/city/bolt-path';
import type { Demo } from '@/data/faq';

/** Small examples inside the answers. Networks, shops, people and values are fictitious, and each one says so. */
const CARD = 10;

function Points() {
	const id = useId();
	const [kwh, setKwh] = useState(36);
	return (
		<>
			<div className="demo-row">
				<label htmlFor={id}>Energia da recarga</label>
				<output className="demo-number">{kwh} kWh</output>
			</div>
			<input id={id} type="range" min={5} max={100} value={kwh} onChange={(e) => setKwh(Number(e.target.value))} />
			<div className="demo-row">
				<span>
					Flashub Rewards<small>1 ponto por kWh</small>
				</span>
				<b className="demo-number" data-green>+{kwh}</b>
			</div>
			<div className="demo-row">
				<span>
					Rede Violeta<small>2 pontos por kWh</small>
				</span>
				<b className="demo-number" data-violet>+{kwh * 2}</b>
			</div>
			<small>Redes e valores fictícios.</small>
		</>
	);
}

function Wallets() {
	const [picked, pick] = useState('');
	return (
		<>
			<p className="demo-lead">Um café custa 150 pontos da Rede Violeta. Qual carteira paga?</p>
			<div className="demo-wallets">
				{[['Flashub Rewards', 320], ['Rede Violeta', 180]].map(([name, points]) => (
					<button type="button" key={name} aria-pressed={picked === name} onClick={() => pick(String(name))}>
						<span>{name}</span>
						<b>{points}</b>
						<span>pontos</span>
					</button>
				))}
			</div>
			<p className="demo-say" role="status">
				{!picked ? 'Toque em uma carteira.' : picked === 'Rede Violeta' ? 'Paga, e sobram 30 pontos.' : 'Não paga. O saldo é maior, mas é de outro programa.'}
			</p>
			<small>Redes e valores fictícios.</small>
		</>
	);
}

const codeSteps = [
	{ text: 'Custa 150 pontos', action: 'Resgatar' },
	{ text: 'Mostre no balcão da loja', action: 'Validar no caixa' },
	{ text: 'Usado hoje. Este código não vale mais.', action: 'Ver de novo' },
];
function Code() {
	const [step, setStep] = useState(0);
	return (
		<>
			<div className="demo-ticket" data-used={step === 2 || undefined} role="status">
				<strong>Café da casa</strong>
				<span>{codeSteps[step].text}</span>
				{step > 0 && <span className="demo-code">{step === 2 ? <s>EV-7K2MQ9PA</s> : 'EV-7K2MQ9PA'}</span>}
			</div>
			<button type="button" className="demo-act" onClick={() => setStep((step + 1) % 3)}>
				{codeSteps[step].action}
			</button>
			<small>Loja e código fictícios.</small>
		</>
	);
}

function Card() {
	const [done, setDone] = useState(7);
	const left = CARD - done;
	return (
		<>
			<div className="demo-card">
				<div className="demo-row">
					<strong>Rede Violeta</strong>
					<span>{done} de {CARD}</span>
				</div>
				<div className="demo-stamps" aria-hidden="true">
					{Array.from({ length: CARD }, (_, i) => (
						<i key={i} data-on={i < done || undefined}>
							<svg viewBox="40 0 350 395">
								<path d={boltPath} />
							</svg>
						</i>
					))}
				</div>
			</div>
			<p className="demo-say" role="status">
				{left ? `Faltam ${left} ${left === 1 ? 'recarga' : 'recargas'} para uma recarga grátis.`.replace('Faltam 1', 'Falta 1') : 'Cartão completo. O prêmio está pronto: uma recarga grátis.'}
			</p>
			<button type="button" className="demo-act" onClick={() => setDone(left ? done + 1 : 0)}>
				{left ? 'Confirmar uma recarga' : 'Começar outro cartão'}
			</button>
			<small>Rede e prêmio fictícios.</small>
		</>
	);
}

function Level() {
	const [fresh, setFresh] = useState(true);
	const extra = fresh ? 40 : 0;
	const xp = 20 + 36 + extra;
	return (
		<>
			<p className="demo-lead">Uma recarga de 36 kWh</p>
			<dl className="demo-sum">
				<dt>Recarga confirmada</dt>
				<dd>20 XP</dd>
				<dt>Energia, 1 XP por kWh</dt>
				<dd>36 XP</dd>
				<dt>Eletroposto novo</dt>
				<dd>{extra} XP</dd>
			</dl>
			<button type="button" className="demo-switch" role="switch" aria-checked={fresh} onClick={() => setFresh(!fresh)}>
				<i />É a primeira vez neste eletroposto
			</button>
			<div className="demo-bar" aria-hidden="true">
				<i style={{ transform: `scaleX(${xp / 200})` }} />
			</div>
			<p className="demo-say" role="status">{xp} de 200 XP para sair do nível 1</p>
		</>
	);
}

function Profile() {
	const [open, setOpen] = useState(true);
	return (
		<>
			<button type="button" className="demo-switch" role="switch" aria-checked={open} onClick={() => setOpen(!open)}>
				<i />Perfil público no ranking
			</button>
			<div className="demo-rank" data-hidden={!open || undefined} role="status">
				<b>4º</b>
				<span className="demo-face" aria-hidden="true">{open ? 'LC' : '?'}</span>
				<span>
					<strong>{open ? 'Lia Campos' : 'Participante anônimo'}</strong>
					<small>{open ? 'BYD Dolphin' : '100% elétrico'}</small>
				</span>
				<span>212 kWh</span>
			</div>
			<small>Pessoa fictícia.</small>
		</>
	);
}

const demos: Record<Demo, () => React.ReactNode> = { points: Points, wallets: Wallets, code: Code, card: Card, level: Level, profile: Profile };

export function FaqDemo({ kind }: { kind: Demo }) {
	const View = demos[kind];
	return (
		<div className="faq-demo">
			<View />
		</div>
	);
}
