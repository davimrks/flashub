import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/dialog';
import { useState } from 'react';
import type { Vehicle } from './vehicle';
const sealU = ['e3a2ef09dcc547ccafe1687328ec05f0', 'Seal U DM-i 2024', 'Ddiaz Design'] as const;
const references: Record<string, [string, string, string]> = {
	'BYD Atto 2': ['2e04b67017ed49e982a1f0737eb7f0ae', 'Atto 2 2024', 'Ddiaz Design'],
	'BYD King': ['c3bdefa332384e95a9fd249d0abb25c3', 'Seal 5 DM-i 2025', 'Ddiaz Design'],
	'BYD Dolphin Mini': ['c4a97baaadda487faa7ed90ecd1b057d', 'Dolphin Mini 2024', 'tonielpro520'],
	'BYD Dolphin': ['e8f3cf54c0e545b1b290d7a55ca77fca', 'Dolphin 2024', 'Ddiaz Design'],
	'BYD Seal': ['2e82d2aaaa3d47debf39b1160d3fe376', 'Seal 2024', 'Ddiaz Design'],
	'BYD Yuan Plus': ['4e7e1a4f4fcc4fc6b8c5fb4cd71db082', 'Yuan Plus EV', 'MattDoesBlender'],
	'BYD Yuan Pro': [
		'2e04b67017ed49e982a1f0737eb7f0ae',
		'Referência aproximada · Atto 2 2024',
		'Ddiaz Design',
	],
	'BYD Song Plus': ['46546075cf4a40d4b75f010685168b9f', 'Song Plus 2023', 'Nazh Design'],
	'GWM Ora 03': ['5ef24a419331433db323d2582696f287', 'Ora Good Cat · digitalização', 'GoodScan 3D'],
	'GWM Haval H6': ['c05fa878b58245b68f289c30625b54cc', 'Haval H6 2023', 'teenlin3'],
	'Volvo EX30': ['c5be588ea33d44cc8d2690ffdba389a4', 'EX30', 'LagzDesign'],
	'Tesla Model 3': ['7c5a77be87474a90bf4206d318dcf5a5', 'Model 3 2024', 'gamegenjason'],
	'Renault Kwid E-Tech': [
		'e063dedda830453483bb92288acd9033',
		'Referência aproximada · Kwid',
		'rmihir560',
	],
};

export function VehicleReference({ vehicle }: { vehicle: Vehicle }) {
	const [open, show] = useState(false);
	const name = vehicle.brand + ' ' + vehicle.model;
	const row =
		name === 'BYD Song Plus' &&
		import.meta.env.DEV &&
		typeof window !== 'undefined' &&
		['localhost', '127.0.0.1'].includes(window.location.hostname)
			? sealU
			: references[name];
	if (name === 'BYD Shark')
		return (
			<a
				className="btn"
				target="_blank"
				rel="noreferrer"
				href="https://dev.elipsestudio.com/project/byd-shark-6-configurator"
			>
				Ver referência externa · Shark 6 ↗
			</a>
		);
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
	if (!preview && name !== 'BYD Dolphin Mini' && name !== 'BYD Song Plus') return null;
	const [id, title, author] = preview && name === 'BYD Song Plus' ? sealU : references[name];
	const url = 'https://sketchfab.com/models/' + id;
	return (
		<Dialog>
			<DialogTrigger asChild>
				<button
					type="button"
					aria-label={installed ? 'Créditos e modelo original no Sketchfab' : 'Ver BYD no Sketchfab'}
					className="btn"
				>
					{installed ? 'Créditos' : 'Ver 3D'}
				</button>
			</DialogTrigger>
			<DialogContent className="w-[94vw] max-w-5xl max-h-[92dvh] overflow-y-auto">
				<DialogTitle>BYD {title}</DialogTitle>
				<DialogDescription>
					{installed
						? 'Na garagem, adaptamos a geometria, os vidros e a pintura.'
						: 'Gire e aproxime o carro no Sketchfab.'}{' '}
					A pintura original do modelo aparece apenas nesta visualização.
				</DialogDescription>
				<iframe
					{...{ credentialless: '' }}
					className="w-full h-[min(56dvh,58vw)] rounded-xl"
					title={'BYD ' + title}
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
