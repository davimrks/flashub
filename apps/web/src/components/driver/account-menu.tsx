import { CircleHelp, FileText, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

const links = [
	['/motorista?aba=perfil&area=dados', 'Meus dados', UserRound],
	['/duvidas', 'Dúvidas', CircleHelp],
	['/privacidade', 'Privacidade', ShieldCheck],
	['/termos', 'Termos de uso', FileText],
] as const;

/** The account of the driver, in the header of every section. */
export function AccountMenu({ name, photo, onLeave }: { name: string; photo: string; onLeave: () => void }) {
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger className="account-open" aria-label="Conta">
				<span>{photo ? <img src={photo} alt="" /> : name.trim().slice(0, 1).toUpperCase() || <UserRound size={17} />}</span>
				<b>Conta</b>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" sideOffset={8} className="account-menu">
				{links.map(([to, label, Icon]) => <DropdownMenuItem key={to} asChild><Link to={to}><Icon aria-hidden="true" />{label}</Link></DropdownMenuItem>)}
				<DropdownMenuSeparator />
				<DropdownMenuItem asChild><Link to="/login" replace onClick={onLeave}><LogOut aria-hidden="true" />Sair</Link></DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
