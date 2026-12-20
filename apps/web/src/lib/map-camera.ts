export const localCenter: [number,number] = [-46.634,-23.55];
let pending: {center:[number,number]; zoom:number; locate?:boolean; station?:import('./map-stations').MapStation} | undefined;
export function rememberCamera(view: NonNullable<typeof pending>) { pending=view; }
export function takeCamera(){const view=pending; pending=undefined; return view;}
