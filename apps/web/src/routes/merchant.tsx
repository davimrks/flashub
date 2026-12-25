import { Link, redirect } from 'react-router';
import { Brand } from '@/components/brand';
import { MerchantDesk } from '@/components/merchant-desk';
import { LoadingState } from '@/components/empty-state';
import { useAuth } from '@/hooks/use-auth';
import { requireAuth } from '@/lib/require-auth';

export const meta=()=>[{title:'Balcão do comércio — Flashub'},{name:'robots',content:'noindex'}];
export function clientLoader(){
  const user=requireAuth();
  if(user.role!=='merchant')throw redirect(user.role==='admin'?'/admin':user.role==='operator'?'/app/dashboard':'/motorista');
  return null;
}
clientLoader.hydrate=true as const;
export function HydrateFallback(){return <LoadingState/>;}
export default function MerchantPage(){
  const {logout}=useAuth();
  return <main className="merchant-shell">
    <header><Link to="/" aria-label="Flashub"><Brand animated/></Link><nav className="flex gap-2" aria-label="Ajuda e conta"><Link className="btn" to="/duvidas#lojas">Dúvidas</Link><Link className="btn" to="/login" onClick={logout}>Sair</Link></nav></header>
    <h1 className="page-title">Balcão do comércio</h1>
    <MerchantDesk/>
  </main>;
}
