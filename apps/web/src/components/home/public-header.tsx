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
			<Link to="/" aria-label="Flashub — início">
				<Brand animated plain />
			</Link>
			<nav className="public-links" aria-label="Navegação principal">
				<Link to="#motoristas" className="public-section-link">
					Motoristas
				</Link>
				<Link to="#operadoras" className="public-section-link">
					Operadoras
				</Link>
				<Link className="header-ghost" to={user ? destination : '/login'}>
					{user ? 'Meu ambiente' : 'Entrar'}
				</Link>
			</nav>
		</header>
	);
}
