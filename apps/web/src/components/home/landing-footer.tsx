import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { openCookiePreferences } from '@/lib/cookie-consent';

export function LandingFooter() {
	return (
		<footer className="landing-footer">
			<Link to="/" aria-label="Flashub — início">
				<Brand />
			</Link>
			<a href="#conteudo" className="flashub-footer-top">
				Voltar ao topo ↑
			</a>
			<div className="flex items-center gap-4">
				<button
					type="button"
					className="text-[10px] font-bold text-[#7d878d] underline"
					onClick={openCookiePreferences}
				>
					Configurações de cookies
				</button>
				<span>© 2026 Flashub</span>
			</div>
		</footer>
	);
}
