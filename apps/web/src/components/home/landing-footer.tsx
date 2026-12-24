import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { openCookiePreferences } from '@/lib/cookie-consent';

export function LandingFooter() {
	return (
		<footer className="landing-footer">
			<div className="footer-type" aria-hidden="true">
				Flashub<span>.</span>
			</div>
			<nav aria-label="Seções do rodapé">
				<a href="#energia">Simulador</a>
				<a href="#motoristas">Motoristas</a>
				<a href="#garagem">Garagem</a>
				<a href="#operadoras">Operadoras</a>
				<a href="#duvidas">Dúvidas</a>
			</nav>
			<Link to="/#conteudo" aria-label="Flashub — início">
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
