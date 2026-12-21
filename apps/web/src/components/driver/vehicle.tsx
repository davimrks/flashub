import { paints } from '@/lib/vehicle-colors';
import './vehicle-colors.css';
import { VehicleReference } from './vehicle-reference';
import { drives, type Drive } from '@/lib/rankings';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { errorText, evAction } from '@/lib/ev';

export const bodies = { hatch: 'Hatch', sedan: 'Sedã', suv: 'SUV', pickup: 'Picape' };
export type Vehicle = { drive?: Drive; brand: string; model: string; body: keyof typeof bodies; color: string };
export const modelLabel = (brand: string, model: string) =>
  brand === 'BYD' && model === 'Atto 2' ? 'Atto 2 DM-i Flex' : model;
export const fallbackCar: Vehicle = { brand: '', model: '', body: 'sedan', color: '#c1d4de' };
// Stylized silhouettes. Multipliers are relative to the base mesh.
export const cars = [
	['BYD', 'Dolphin Mini', 'hatch', 0.76, 0.84, 0.97, 0.27, 0.12],
	['BYD', 'Dolphin', 'hatch', 0.85, 0.9, 1, 0.18, 0.04],
	['BYD', 'King', 'sedan', 1, 0.96, 0.94, 0, -0.1],
	['BYD', 'Atto 2', 'suv', 0.85, 0.93, 1.06, 0.21, 0.08],
	['BYD', 'Seal', 'sedan', 1, 0.96, 0.91, 0, -0.12],
	['BYD', 'Song Pro', 'suv', 0.97, 0.99, 1.1, 0.11, -0.05],
	['BYD', 'Song Plus', 'suv', 0.97, 0.99, 1.1, 0.11, -0.05],

	['GWM', 'Ora 03', 'hatch', 0.84, 0.91, 1, 0.19, 0.02],
	['GWM', 'Ora 5', 'suv', 0.91, 0.93, 1.04, 0.17, 0.025],
	['GWM', 'Haval H6', 'suv', 0.96, 0.98, 1.1, 0.12, 0.06],
] as const;
export const variant = (v: Vehicle) => cars.find((c) => c[0] === v.brand && c[1] === v.model);
export const retiredVehicle = (v: Vehicle) =>
	['renault', 'volvo', 'tesla'].includes(v.brand.trim().toLowerCase()) ||
	(v.brand.trim().toLowerCase() === 'byd' &&
		['shark', 'yuan plus', 'yuan pro'].includes(v.model.trim().toLowerCase()));

export function VehicleEditor({
	initial,
  required = false,
	onClose,
	onSave,
	actual,
	bundled,
}: {
	required?: boolean;
  bundled: boolean;
	actual: boolean;
	initial: Vehicle;
	onClose: () => void;
	onSave: (v: Vehicle) => void;
}) {
	const [catalog, setCatalog] = useState<Record<string, Drive>>({});
  useEffect(() => {
    evAction('vehicle_get').then(r => setCatalog(r.catalog as Record<string, Drive>))
      .catch(() => fail('Não foi possível consultar as categorias. Recarregue a página.'));
  }, []);
  const retired = retiredVehicle(initial);
	const [v, set] = useState(retired ? fallbackCar : initial),
		[manual, custom] = useState(!retired && !!initial.brand && !variant(initial));
	const [busy, wait] = useState(false),
		[error, fail] = useState('');
	const key = (v.brand.trim() + ' ' + v.model.trim()).toLowerCase();
	const palette = paints[Object.keys(paints).find((name) => name.toLowerCase() === key) || ''];
	const selectedPaint =
		palette && Object.entries(palette.colors).find(([, hex]) => hex === v.color.toLowerCase());
	const drive = catalog[v.brand + ' ' + v.model];
  const valid = palette ? !!selectedPaint && !!drive : manual && !retiredVehicle(v) && !!v.brand.trim() && !!v.model.trim();
	const input = (k: keyof Vehicle, value: string) => set({ ...v, [k]: value });
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !busy && !required) onClose();
			}}
		>
			<DialogContent className={required ? "car-dialog [&>button]:hidden" : "car-dialog"}>
				<DialogTitle>{required ? 'Escolha seu primeiro carro' : 'Meu carro'}</DialogTitle>
				<DialogDescription>
					{required ? 'O carro define em qual categoria suas recargas vão competir.' : retired
						? 'Seu ' +
							initial.brand +
							' ' +
							initial.model +
							' saiu do catálogo. O cadastro atual será mantido até você salvar outro carro.'
						: actual && v.model === initial.model && v.brand === initial.brand
							? 'Modelo 3D do catálogo da garagem.'
							: bundled && v.model === initial.model && v.brand === initial.brand
								? 'Modelo 3D local com proporções aproximadas e pintura personalizada.'
								: 'A garagem usa uma miniatura aproximada quando não há modelo instalado.'}
				</DialogDescription>
				<form
					className="car-form"
					onSubmit={async (e) => {
						e.preventDefault();
						if (!valid) return;
						wait(true);
						try {
							const result = await evAction('vehicle_save', v);
							onSave(result.vehicle as Vehicle);
						} catch (err) {
							fail(errorText(err));
						} finally {
							wait(false);
						}
					}}
				>
					<label>
						Marca
						<select
							required
							value={manual ? 'other' : v.brand}
							onChange={(e) => {
								const other = e.target.value === 'other';
								custom(other);
								set({ ...v, brand: other ? '' : e.target.value, model: '', color: '#171a20' });
							}}
						>
							<option value="">Escolha a marca</option>
							{[...new Set(cars.map((c) => c[0]))].map((b) => (
								<option key={b}>{b}</option>
							))}
							<option value="other">Outra marca ou modelo</option>
						</select>
					</label>
					{manual ? (
						<>
							<label>
								Fabricante
								<input
									required
									maxLength={40}
									value={v.brand}
									onChange={(e) => input('brand', e.target.value)}
								/>
							</label>
							<label>
								Modelo
								<input
									required
									maxLength={60}
									value={v.model}
									onChange={(e) => input('model', e.target.value)}
								/>
							</label>
							<label>
								Carroceria aproximada
								<select value={v.body} onChange={(e) => input('body', e.target.value)}>
									{Object.entries(bodies).map(([k, n]) => (
										<option key={k} value={k}>
											{n}
										</option>
									))}
								</select>
							</label>
						</>
					) : (
						<label>
							Modelo
							<select
								required
								disabled={!v.brand}
								value={v.model}
								onChange={(e) => {
									const model = e.target.value;
									set({
										...v,
										model,
										color: Object.values(paints[v.brand + ' ' + model]?.colors || {})[0] || '',
										body: variant({ ...v, model })?.[2] || 'sedan',
									});
								}}
							>
								<option value="">Escolha o modelo</option>
								{cars
									.filter((c) => c[0] === v.brand)
									.map((c) => (
										<option key={c[1]} value={c[1]}>
											{c[1] === 'King'
												? 'King (Seal 5 DM-i)'
												: c[1] === 'Song Plus'
													? 'Song Plus (Seal U DM-i)'
													: modelLabel(c[0], c[1])}{' '}
											· {drives[catalog[c[0] + ' ' + c[1]]] || bodies[c[2]]}
										</option>
									))}
							</select>
						</label>
					)}
					<VehicleReference vehicle={v} key={v.brand + v.model} />
					{palette ? (
						<fieldset className="factory-paints">
							<legend>Pintura · {selectedPaint?.[0] || 'Escolha uma cor'}</legend>
							<p>
								{palette.version} · Tons aproximados.{' '}
								<a href={palette.source} target="_blank" rel="noreferrer">
									Ver catálogo ↗
								</a>
							</p>
							<div>
								{Object.entries(palette.colors).map(([label, color]) => (
									<button
										key={label}
										type="button"
										aria-pressed={selectedPaint?.[0] === label}
										onClick={() => input('color', color)}
									>
										<i style={{ backgroundColor: color }} />
										{label}
									</button>
								))}
							</div>
							{!selectedPaint && <p>Selecione uma pintura deste catálogo para salvar.</p>}
						</fieldset>
					) : manual ? (
						<label>
							Pintura personalizada
							<input type="color" value={v.color} onChange={(e) => input('color', e.target.value)} />
						</label>
					) : null}
					{v.model && <p className="col-span-full text-sm" role="status">{drive ? 'Categoria · ' + (v.brand === 'BYD' && v.model === 'Atto 2' ? 'Híbrido plug-in flex' : drives[drive]) : manual ? 'Modelo fora do catálogo. Suas recargas entram apenas na comparação geral, sem prêmios.' : 'Consultando categoria…'}</p>}
          {manual && retiredVehicle(v) && (
						<p role="status">Este modelo saiu do catálogo. Escolha outro veículo.</p>
					)}
					{error && <p role="alert">{error}</p>}
					<button disabled={busy || !valid} className="btn btn-primary">
						{busy ? 'Salvando…' : 'Salvar na garagem'}
					</button>
				  {required && <button type="button" disabled={busy} className="btn" onClick={onClose}>Sair da conta</button>}
        </form>
			</DialogContent>
		</Dialog>
	);
}
