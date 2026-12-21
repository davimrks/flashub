import { useState } from 'react';
import { CarFront } from 'lucide-react';
import { cars, modelLabel } from '../driver/vehicle';
import { paints } from '@/lib/vehicle-colors';

export function SignupVehicle() {
  const [model, setModel] = useState('');
  const brands = [...new Set(cars.map(([brand]) => brand))];
  const palette = paints[model];
  return (
    <details className="signup-vehicle">
      <summary><CarFront size={19} aria-hidden="true"/> Meu carro <span>Opcional</span></summary>
      <div className="signup-vehicle-fields">
        <p>Escolha agora ou cadastre na Garagem para participar de programas e resgatar benefícios.</p>
        <label className="field">
          Marca e modelo
          <select name="signup_vehicle" value={model} onChange={e=>setModel(e.target.value)}>
            <option value="">Escolher depois</option>
            {brands.map(brand=><optgroup key={brand} label={brand}>
              {cars.filter(([maker])=>maker===brand).map(([maker,name])=>
                <option key={name} value={maker+' '+name}>{modelLabel(maker,name)}</option>)}
            </optgroup>)}
          </select>
        </label>
        {palette && <label className="field">
          Cor
          <select name="signup_color" key={model}>
            {Object.entries(palette.colors).map(([name,color])=><option key={color} value={color}>{name}</option>)}
          </select>
        </label>}
      </div>
    </details>
  );
}
