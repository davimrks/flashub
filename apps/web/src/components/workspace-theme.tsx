import { useLayoutEffect } from 'react';
import './workspace-theme.css';

export function WorkspaceTheme() {
	useLayoutEffect(() => {
		const root = document.documentElement;
		root.dataset.workspace = 'dark';
		const meta = document.querySelector('meta[name="theme-color"]');
		meta?.setAttribute('content', '#12201d');
		return () => {
			delete root.dataset.workspace;
			meta?.setAttribute('content', '#0b1514');
		};
	}, []);
	return null;
}
