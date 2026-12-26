import { useEffect, useState } from 'react';
import { googleReady, signInWithGoogle } from '@/lib/supabase';

/** Leaves for Google and comes back to this same page with a code, which the form receives. */
export function GoogleAccess({ signup, disabled, failed, onBusy }: { signup: boolean; disabled: boolean; failed: boolean; onBusy: (busy: boolean) => void }) {
	const [available, setAvailable] = useState<boolean>();
	const [notice, setNotice] = useState('');
	useEffect(() => {
		let active = true;
		googleReady().then((ready) => { if (active) setAvailable(ready); }, () => { if (active) setAvailable(false); });
		return () => { active = false; };
	}, []);
	useEffect(() => { if (failed) setNotice('A conexão com o Google não foi concluída. Tente novamente ou use seu e-mail.'); }, [failed]);
	async function connect() {
		setNotice('');
		onBusy(true);
		const back = new URL(window.location.pathname, window.location.origin);
		const next = new URLSearchParams(window.location.search).get('next');
		back.searchParams.set('google', '1');
		if (next) back.searchParams.set('next', next);
		try {
			await signInWithGoogle(back.href);
		} catch {
			setNotice('A conexão com o Google não foi concluída. Tente novamente ou use seu e-mail.');
			onBusy(false);
		}
	}
	return (
		<div className="google-choice">
			<button
				type="button"
				disabled={disabled || !available}
				onClick={connect}
				aria-describedby="google-info"
			>
				<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
					<path
						fill="#4285f4"
						d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
					/>
					<path
						fill="#34a853"
						d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76A6.63 6.63 0 0 1 12 18.64c-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
					/>
					<path fill="#fbbc05" d="M5.84 14.11a6.63 6.63 0 0 1 0-4.22V7.05H2.15a11 11 0 0 0 0 9.9Z" />
					<path
						fill="#ea4335"
						d="M12 5.36c1.62 0 3.08.56 4.22 1.65l3.16-3.16A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.85 6.05l3.69 2.84A6.57 6.57 0 0 1 12 5.36Z"
					/>
				</svg>
				{signup ? 'Cadastrar-se com o Google' : 'Entrar com o Google'}
			</button>
			<small id="google-info" role="status">
				{notice ||
					(available === false
						? 'Google indisponível neste ambiente. Use seu e-mail.'
						: available
							? 'Use sua conta Google para continuar'
							: 'Verificando disponibilidade…')}
			</small>
		</div>
	);
}
