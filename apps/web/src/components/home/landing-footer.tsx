import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { openCookiePreferences } from '@/lib/cookie-consent';

export function LandingFooter() {
	return (
		<footer className="landing-footer">
			<div className="footer-type" aria-hidden="true">
				Flas<em>hub</em>
				<span>.</span>
			</div>
			<div className="footer-groups">
				<nav aria-label="Seções do rodapé">
					<b>Para motoristas</b>
					<Link to="#energia">Simulador</Link>
					<Link to="#motoristas">Motoristas</Link>
					<Link to="#garagem">Garagem</Link>
				</nav>
				<nav aria-label="Para redes">
					<b>Para operadoras</b>
					<Link to="#operadoras">Operadoras</Link>
					<Link to="/cadastro-empresa">Cadastrar empresa</Link>
					<Link to="#rede">Ecossistema</Link>
				</nav>
				<nav aria-label="Conta e ajuda">
					<b>Conta e ajuda</b>
					<Link to="/login">Entrar</Link>
					<Link to="/cadastro-motorista">Criar conta</Link>
					<Link to="/duvidas">Dúvidas</Link>
					<Link to="/duvidas#contato">Contato</Link>
					<Link to="/privacidade">Privacidade</Link>
					<Link to="/termos">Termos de uso</Link>
				</nav>
			</div>
			<Link to="/#conteudo" aria-label="Flashub — início">
				<Brand plain />
			</Link>
			<Link to="#conteudo" className="flashub-footer-top">
				Voltar ao topo ↑
			</Link>
			<div className="flex items-center gap-4">
				<button
					type="button"
					className="text-[10px] font-bold text-muted-foreground underline"
					onClick={openCookiePreferences}
				>
					Configurações de cookies
				</button>
				<span>© 2026 Flashub</span>
			</div>
		</footer>
	);
}
