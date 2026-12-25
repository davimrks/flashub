import { Zap } from 'lucide-react';
import type { EvRecord } from '@/lib/ev';
import { NetworkMark } from './network-mark';
import { ink, operatorColor } from './reward-cards';

export type Face = { name: string; color: string; general: boolean; id?: string; logo?: string };

/** Name, colour and logo of a program, the same wherever it shows up. */
export function faceOf(records: Record<string, EvRecord[]>, program?: EvRecord, wallet?: EvRecord): Face {
	const general = (program ?? wallet)?.scope === 'general';
	const brand = records.brands?.find(b => b.company === (program ?? wallet)?.company);
	const name = general ? 'Flashub Rewards' : program?.name || brand?.name || 'Carteira da operadora';
	return { name, general, color: general ? '#d4ee88' : operatorColor(brand?.color, name), id: brand?.id, logo: brand?.logo };
}

/** Text over the program's colour. */
export const faceInk = (face: Face) => (face.general ? '#12201d' : ink(face.color));

export function FaceMark({ face }: { face: Face }) {
	return face.general ? (
		<span className="network-mark face-bolt" aria-hidden="true"><Zap size={19} fill="currentColor" strokeWidth={0} /></span>
	) : (
		<NetworkMark name={face.name} id={face.id} logo={face.logo} color={face.color} />
	);
}
