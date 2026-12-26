import { useEffect, useMemo, useState } from 'react';
import type { Row } from '@/lib/rows';
import { session, signIn, signOut, signUp } from '@/lib/supabase';

/**
 * Who is signed in: user, isAuthed, isLoading, login, signup, logout. No provider to mount: every caller reads the same `session`.
 *
 * The session is kept in localStorage, which the server cannot read, so it is filled in after hydration. Render on `isLoading`
 * instead of the signed-out state, or a signed-in visitor sees a "Sign in" button flash on every page load.
 */
export function useAuth() {
	const [user, setUser] = useState<Row | null>(null);
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		setUser(session.user);
		setIsLoading(false);

		return session.onChange(setUser);
	}, []);

	return useMemo(() => ({ user, isAuthed: Boolean(user), isLoading, login: signIn, signup: signUp, logout: () => void signOut() }), [user, isLoading]);
}
