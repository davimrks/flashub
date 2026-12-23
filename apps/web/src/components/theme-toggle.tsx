import { useLayoutEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import './workspace-theme.css';

const key = 'flashub.workspace-theme';
export function ThemeToggle() {
	const [dark, setDark] = useState(() => {
		try {
			return localStorage.getItem(key) === 'dark';
		} catch {
			return false;
		}
	});
	useLayoutEffect(() => {
		const root = document.documentElement;
		root.dataset.workspace = dark ? 'dark' : 'light';
		const meta = document.querySelector('meta[name="theme-color"]');
		meta?.setAttribute('content', dark ? '#12201d' : '#d4ee88');
		return () => {
			delete root.dataset.workspace;
			meta?.setAttribute('content', '#0b1514');
		};
	}, [dark]);
	const label = dark ? 'Ativar modo claro' : 'Ativar modo escuro';
	const Icon = dark ? Sun : Moon;
	return (
		<button
			type="button"
			className="theme-switch"
			title={label}
			aria-label={label}
			onClick={() => {
				setDark(!dark);
				try {
					localStorage.setItem(key, dark ? 'light' : 'dark');
				} catch {
					/* Browsing with storage disabled. */
				}
			}}
		>
			<Icon size={18} />
		</button>
	);
}
