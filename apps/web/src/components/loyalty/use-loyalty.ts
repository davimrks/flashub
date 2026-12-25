import { useCallback, useEffect, useState } from 'react';
import { evAction } from '@/lib/ev';
import type { LoyaltyCard, LoyaltyPrize } from '@/lib/loyalty';

type Data = { cards: LoyaltyCard[]; prizes: LoyaltyPrize[] };
const none: Data = { cards: [], prizes: [] };

/** The driver's cards and prizes. A server without loyalty cards, or an account that is not a driver, simply has none. */
export function useLoyalty() {
	const [data, setData] = useState<Data>(none);
	const [busy, setBusy] = useState(true);
	const [failed, setFailed] = useState(false);
	const reload = useCallback(async () => {
		try {
			const result = (await evAction('loyalty_list')) as unknown as Data;
			setData(result);
			setFailed(false);
			return result;
		} catch (e) {
			const status = (e as { status?: number }).status;
			setFailed(status !== 400 && status !== 403);
		} finally {
			setBusy(false);
		}
	}, []);
	useEffect(() => { void reload(); }, [reload]);
	return { ...data, busy, failed, reload };
}
