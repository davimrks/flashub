const catalog = {
  'BYD Dolphin Mini': 'ev',
  'BYD Dolphin': 'ev',
  'BYD Seal': 'ev',
  'BYD Atto 2': 'hybrid',
  'BYD King': 'hybrid',
  'BYD Song Plus': 'hybrid',
  'BYD Song Pro': 'hybrid',
  'GWM Ora 03': 'ev',
  'GWM Ora 5': 'ev',
  'GWM Haval H6': 'hybrid',
};

function vehicleName(car) {
  if (!car) return '';
  const key = (car.getString('brand') + ' ' + car.getString('model')).toLowerCase();
  return Object.keys(catalog).find(name => name.toLowerCase() === key) || '';
}

function signupVehicle(key, color) {
  if (!Object.prototype.hasOwnProperty.call(catalog, key) || !/^#[0-9a-f]{6}$/i.test(color)) return null;
  const [brand, ...parts] = key.split(' ');
  const model = parts.join(' ');
  const hatch = ['Dolphin Mini', 'Dolphin', 'Ora 03'].includes(model);
  const sedan = ['Seal', 'King'].includes(model);
  return { brand, model, color, body: hatch ? 'hatch' : sedan ? 'sedan' : 'suv' };
}

function medalXP(level) {
  return [500, 1200, 3000, 7500, 18000, 42000][level - 1] || 0;
}

function experience(charges, kwh, stations, medals) {
  const bonus = medals.reduce((sum, medal) => sum + (medal.unlocked ? medal.xp : 0), 0);
  const energy = Math.floor(Number(kwh.toFixed(9)));
  const total = charges * 20 + energy + stations * 40 + bonus;
  // n completed levels cost 200n + 25n(n-1). One confirmed charge per level.
  const completed = Math.min(charges, Math.floor((Math.sqrt(49 + 4 * total / 25) - 7) / 2));
  const earned = total - 25 * completed * (completed + 7);
  const required = 200 + 50 * completed;
  return { level: completed + 1, total, earned, required, bonus, energy,
    needsCharge: charges === completed, remaining: Math.max(0, required - earned) };
}

module.exports = { signupVehicle, catalog, vehicleName, medalXP, experience };
