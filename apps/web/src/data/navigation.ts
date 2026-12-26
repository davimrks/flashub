import { LayoutDashboard, UsersRound, ListFilter, Megaphone, QrCode, Gift, UserRoundPlus, MapPin, FileUp, Sparkles, Settings2, ShieldCheck, Bell, Trophy, Plug, House, WalletCards, CircleUserRound } from 'lucide-react';
export const navigation = [
 { label:'Dashboard', path:'dashboard', icon:LayoutDashboard, group:'PRINCIPAL' },
 { label:'CRM de motoristas', path:'crm', icon:UsersRound },
 { label:'Segmentação', path:'segmentos', icon:ListFilter },
 { label:'Campanhas', path:'campanhas', icon:Megaphone, group:'CRESCIMENTO' },
 { label:'Cupons e QR Codes', path:'cupons', icon:QrCode },
 { label:'Fidelidade e recompensas', path:'fidelidade', icon:Gift },
 { label:'Disputas', path:'disputas', icon:Trophy },
 { label:'Indicações', path:'indicacoes', icon:UserRoundPlus },
 { label:'Unidades', path:'unidades', icon:MapPin, group:'GESTÃO' },
 { label:'Conexão da rede', path:'conexao', icon:Plug },
 { label:'Importar recargas', path:'importacao', icon:FileUp },
 { label:'Flashub Copilot', path:'copilot', icon:Sparkles, badge:'IA' },
 { label:'Configurações', path:'configuracoes', icon:Settings2 },
];
export const driverNavigation=[{label:'Início',icon:House,id:'inicio'},{label:'Mapa',icon:MapPin,id:'mapa'},{label:'Programas',icon:WalletCards,id:'programas'},{label:'Benefícios',icon:Gift,id:'beneficios'},{label:'Rankings',icon:Trophy,id:'rankings'},{label:'Perfil',icon:CircleUserRound,id:'perfil'}];
export const adminNavigation=[{label:'Administração',path:'admin',icon:ShieldCheck},{label:'Notificações',path:'notificacoes',icon:Bell}];
