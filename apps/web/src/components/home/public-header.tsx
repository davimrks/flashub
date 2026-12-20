import { Link } from 'react-router';
import { Brand } from '@/components/brand';
import { useAuth } from '@/hooks/use-auth';

/**
 * Transparent overlay header that sits on top of the dark landing hero.
 */
export function PublicHeader() {
	const { user } = useAuth();
	const destination = user?.role === 'admin' ? '/admin' : user?.role === 'operator' ? '/app/dashboard' : '/motorista';
	return (
		<header className="public-header">
			<Link to="/" aria-label="FlashMob — início"><Brand /></Link>
			<nav className="flex items-center gap-3 sm:gap-5" aria-label="Navegação principal">
				
				<Link className="header-ghost" to={user ? destination : '/login'}>{user ? 'Meu ambiente' : 'Entrar'}</Link>
			</nav>
		</header>
	);
}
