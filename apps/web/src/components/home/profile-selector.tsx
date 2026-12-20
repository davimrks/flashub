import { Link } from 'react-router';
import { ArrowRight, Building2, MapPin } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

export function ProfileSelector() {
	const { user } = useAuth();
	return <main className="night-hero">
		<div className="night-copy">
			<span className="night-label"><MapPin size={17}/> Mapa de recarga</span>
			<h1>Encontre um<br/><em>eletroposto.</em></h1>
			<p>Compare potência, conectores e preços. Escolha onde recarregar e veja como chegar.</p>
			<Link className="btn btn-primary" to={user ? '/motorista?aba=mapa' : '/login?next=/motorista%3Faba%3Dmapa'}>{user ? 'Explorar o mapa' : 'Entrar para ver o mapa'} <ArrowRight size={19}/></Link>
			<div className="night-business"><Building2 size={22}/><div>Opera uma rede de recarga?<Link to="/cadastro-empresa">Cadastrar minha empresa <ArrowRight size={16}/></Link></div></div>
		</div>
		<figure><img src="/recarga.svg" alt="Ilustração de um carro elétrico carregando ao luar"/></figure>
	</main>;
}
