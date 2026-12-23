export function getTheme(): 'light' | 'dark' {
	return typeof document !== 'undefined' && document.documentElement.dataset.workspace === 'dark' ? 'dark' : 'light';
}
