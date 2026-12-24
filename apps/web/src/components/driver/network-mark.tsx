import './network-mark.css';
import { useState, type CSSProperties } from 'react';
import { demoMark } from '@/lib/demo-mark';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';
import { ink } from './reward-cards';

/** Logo of a charging network, or its initials over the registered colour. */
export function NetworkMark({ name, color, id, logo }: { name: string; color: string; id?: string; logo?: string }) {
	const [broken, setBroken] = useState('');
	const url = id && logo ? POCKETBASE_API_URL + '/api/files/station_operators/' + id + '/' + encodeURIComponent(logo) : demoMark(name);
	return (
		<span className="network-mark" aria-hidden="true" style={{ '--network': color, '--on-network': /^#[a-f0-9]{6}$/i.test(color) ? ink(color) : '#fff' } as CSSProperties}>
			{url && broken !== url ? (
				<img src={url} alt="" onError={() => setBroken(url)} />
			) : (
				name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
			)}
		</span>
	);
}
