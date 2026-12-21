import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/dialog';
import { useState } from 'react';
import type { Vehicle } from './vehicle';
type Reference = readonly [id: string, title: string, author: string];
const previews: Record<string, Reference> = {
	'BYD Song Plus': ['e3a2ef09dcc547ccafe1687328ec05f0', 'Seal U DM-i 2024', 'Ddiaz Design'],
	'BYD Atto 2': ['2e04b67017ed49e982a1f0737eb7f0ae', 'Atto 2 2024', 'Ddiaz Design'],
	'BYD King': ['c3bdefa332384e95a9fd249d0abb25c3', 'Seal 5 DM-i 2025', 'Ddiaz Design'],
	'BYD Dolphin': ['e8f3cf54c0e545b1b290d7a55ca77fca', 'Dolphin 2024', 'Ddiaz Design'],
	'BYD Seal': ['2e82d2aaaa3d47debf39b1160d3fe376', 'Seal 2024', 'Ddiaz Design'],
};
const references: Record<string, Reference> = {
	'BYD Dolphin Mini': ['c4a97baaadda487faa7ed90ecd1b057d', 'Dolphin Mini 2024', 'tonielpro520'],
	'BYD Dolphin': ['8d30880667524cf3abb9e3e66c5299b5', 'Dolphin Premium Long Range 2024', 'Nazh Design'],
	'BYD Seal': ['96ec5c34852f4c3090a755d4445f5e98', 'Seal Performance AWD 2024', 'Nazh Design'],
	'BYD Song Plus': ['46546075cf4a40d4b75f010685168b9f', 'Song Plus 2023', 'Nazh Design'],
	'BYD Song Pro': ['6cf3e9a4c5b0421ba98777973395f2c2', 'Song Pro', 'MattDoesBlender'],
	'GWM Ora 03': ['97956f36470c4ec4aa5a85164d2e22f3', 'Ora Good Cat 03 ES11', 'Nieve5677'],
	'GWM Haval H6': ['5f4841ba0ea344b0b78f1938c6f3dd37', 'Haval H6 HEV 2024', 'GARAGISTA (vinishows-1753d1)'],
};

export function VehicleReference({ vehicle }: { vehicle: Vehicle }) {
	const [open, show] = useState(false);
	const name = vehicle.brand + ' ' + vehicle.model;
	const row =
		(import.meta.env.DEV &&
		typeof window !== 'undefined' &&
		['127.0.0.1', 'localhost'].includes(window.location.hostname)
			? previews[name]
			: undefined) ?? references[name];
	if (!row) return null;
	const [id, title, author] = row;
	return (
		<div>
			<button type="button" className="btn w-full" aria-expanded={open} onClick={() => show(!open)}>
				{open ? 'Fechar' : 'Ver'} referência 3D · Sketchfab
			</button>
			{open && (
				<div className="mt-3 grid gap-2 text-sm">
					<iframe
						{...{ credentialless: '' }}
						className="w-full rounded-xl"
						height="295"
						allowFullScreen
						title={title}
						src={'https://sketchfab.com/models/' + id + '/embed?autostart=1'}
						allow="autoplay; fullscreen; xr-spatial-tracking"
					/>
					<a href={'https://sketchfab.com/models/' + id} rel="noreferrer" target="_blank">
						{title} · {author} no Sketchfab ↗
					</a>
					<p>A cor e a versão da referência externa podem variar.</p>
				</div>
			)}
		</div>
	);
}
export function GarageReference({
	vehicle,
	installed,
	preview,
}: {
	vehicle: Vehicle;
	installed: boolean;
	preview: boolean;
}) {
	const name = vehicle.brand + ' ' + vehicle.model;
	if (!preview && !installed) return null;
	const row = preview ? previews[name] : references[name];
	if (!row) return null;
	const [id, title, author] = row;
	const url = 'https://sketchfab.com/models/' + id;
	return (
		<Dialog>
			<DialogTrigger asChild>
				<button
					type="button"
					aria-label={installed ? 'Créditos e modelo original no Sketchfab' : 'Ver no Sketchfab'}
					className="btn"
				>
					{installed ? 'Créditos' : 'Ver 3D'}
				</button>
			</DialogTrigger>
			<DialogContent className="w-[94vw] max-w-5xl max-h-[92dvh] overflow-y-auto">
				<DialogTitle>{vehicle.brand} {title}</DialogTitle>
				<DialogDescription>
					{installed
						? 'Na garagem, adaptamos a geometria, os vidros e a pintura.'
						: 'Gire e aproxime o carro no Sketchfab.'}{' '}
					A garagem usa uma versão simplificada com pintura personalizada.
					{name === 'BYD Song Pro' && ' O autor publicou esta referência com o título Byd Song Plus.'}
				</DialogDescription>
				<iframe
					{...{ credentialless: '' }}
					className="w-full h-[min(56dvh,58vw)] rounded-xl"
					title={vehicle.brand + ' ' + title}
					src={url + '/embed?autostart=1'}
					allowFullScreen
					allow="autoplay; fullscreen"
				/>
				<div className="flex flex-wrap gap-3 text-sm underline">
					<a href={url} rel="noreferrer" target="_blank">
						{title} por {author} · Sketchfab ↗
					</a>
					<a
						href={
							preview
								? 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
								: 'https://creativecommons.org/licenses/by/4.0/'
						}
						rel="noreferrer"
						target="_blank"
					>
						{preview ? 'Adaptação não comercial · CC BY-NC-SA 4.0' : 'CC BY 4.0'}
					</a>
				</div>
			</DialogContent>
		</Dialog>
	);
}
