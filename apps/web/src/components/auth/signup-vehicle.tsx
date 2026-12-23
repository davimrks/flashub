import { useState } from 'react';
import { CarFront, Check, PlugZap, Fuel } from 'lucide-react';
import { cars, modelLabel } from '../driver/vehicle';
import { paints } from '@/lib/vehicle-colors';

export function SignupVehicle() {
	const [brand, setBrand] = useState('');
	const [model, setModel] = useState('');
	const [paint, setPaint] = useState('');
	const palette = paints[model];
	const swatches = Object.entries(palette?.colors || {});
	return (
		<details className="signup-vehicle">
			<summary>
				<CarFront size={19} /> Meu carro <span>Opcional</span>
			</summary>
			<div className="signup-vehicle-fields">
				<p>Escolha agora ou cadastre na Garagem antes de resgatar benefícios.</p>
				<div className="signup-brands">
					{[...new Set(cars.map(([maker]) => maker))].map((maker) => (
						<button
							type="button"
							key={maker}
							aria-pressed={brand === maker}
							onClick={() => {
								setBrand(maker);
								setModel('');
								setPaint('');
							}}
						>
							{maker}
						</button>
					))}
					<button
						type="button"
						aria-pressed={!brand}
						onClick={() => {
							setBrand('');
							setModel('');
							setPaint('');
						}}
					>
						Escolher depois
					</button>
				</div>
				<input type="hidden" name="signup_vehicle" value={model} />
				<input type="hidden" name="signup_color" value={paint} />
				{brand && (
					<div className="model-choices">
						{cars
							.filter(([maker]) => maker === brand)
							.map(([maker, name]) => {
								const key = maker + ' ' + name;
								const hybrid = ['King', 'Atto 2', 'Song Pro', 'Song Plus', 'Haval H6'].includes(name);
								const Icon = hybrid ? Fuel : PlugZap;
								return (
									<button
										type="button"
										key={key}
										aria-pressed={model === key}
										onClick={() => {
											setModel(key);
											setPaint(Object.values(paints[key].colors)[0]);
										}}
									>
										{model === key ? <Check size={17} /> : <Icon size={17} />}
										{modelLabel(maker, name)}
										<small>{hybrid ? 'Híbrido' : '100% elétrico'}</small>
									</button>
								);
							})}
					</div>
				)}
				{palette && (
					<div className="signup-paints">
						<p>
							Cor · <b>{swatches.find(([, value]) => value === paint)?.[0]}</b>
						</p>
						{swatches.map(([name, color]) => (
							<button
								key={name}
								aria-label={name}
								title={name}
								type="button"
								aria-pressed={paint === color}
								onClick={() => setPaint(color)}
							>
								<span style={{ background: color }} />
							</button>
						))}
					</div>
				)}
			</div>
		</details>
	);
}
