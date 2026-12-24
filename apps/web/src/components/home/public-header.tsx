import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { useAuth } from '@/hooks/use-auth';

export function usePublicDestination() {
	const { user } = useAuth();
	const destination =
		user?.role === 'merchant'
			? '/comercio'
			: user?.role === 'admin'
				? '/admin'
				: user?.role === 'operator'
					? '/app/dashboard'
					: '/motorista';
	return { user, destination };
}
export function PublicHeader() {
	const { user, destination } = usePublicDestination();
	return (
		<header className="public-header">
			<Link to="/#conteudo" aria-label="Flashub — início">
				<Brand />
			</Link>
			<details className="compact-links">
				<summary>Menu</summary>
				<div onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}>
					<a href="#energia">Simular</a>
					<a href="#motoristas">Motoristas</a>
					<a href="#garagem">Garagem</a>
					<a href="#operadoras">Operadoras</a>
					<a href="#duvidas">Dúvidas</a>
				</div>
			</details>
			<nav className="public-links" aria-label="Navegação principal">
				<a href="#energia" className="public-section-link">
					Simular
				</a>
				<a href="#motoristas" className="public-section-link">
					Motoristas
				</a>
				<a href="#garagem" className="public-section-link">
					Garagem
				</a>
				<a href="#operadoras" className="public-section-link">
					Operadoras
				</a>
				<Link className="header-ghost" to={user ? destination : '/login'}>
					{user ? 'Meu ambiente' : 'Entrar'}
				</Link>
				{!user && (
					<Link className="join-now" to="/cadastro-motorista">
						Criar conta
					</Link>
				)}
			</nav>
		</header>
	);
}
