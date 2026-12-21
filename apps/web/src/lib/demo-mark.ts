// Fictional test operators have no link to the real map networks.
export function demoMark(name: string) {
  if (/^Flash Hub Demo(?: Rewards)?$/i.test(name)) return '/demo-flash.svg';
  if (/^Voltz Sul Demo(?: Rewards)?$/i.test(name)) return '/demo-voltz.svg';
  return '';
}
