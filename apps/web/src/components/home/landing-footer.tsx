import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { openCookiePreferences } from '@/lib/cookie-consent';

export function LandingFooter() {
	return (
		<footer className="landing-footer">
			<div className="footer-type" aria-hidden="true">
				Flash<em>ub</em>
				<span>.</span>
			</div>
			<div className="footer-groups">
				<nav aria-label="Seções do rodapé">
					<b>Para motoristas</b>
					<a href="#energia">Simulador</a>
					<a href="#motoristas">Motoristas</a>
					<a href="#garagem">Garagem</a>
				</nav>
				<nav aria-label="Para redes">
					<b>Para operadoras</b>
					<a href="#operadoras">Operadoras</a>
					<Link to="/cadastro-empresa">Cadastrar empresa</Link>
					<a href="#rede">Ecossistema</a>
				</nav>
				<nav aria-label="Conta e ajuda">
					<b>Conta e ajuda</b>
					<Link to="/login">Entrar</Link>
					<Link to="/cadastro-motorista">Criar conta</Link>
					<a href="#duvidas">Dúvidas</a>
				</nav>
			</div>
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
