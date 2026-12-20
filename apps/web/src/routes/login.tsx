import type { Route } from './+types/login';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { AuthForm } from '@/components/auth/auth-form';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Acesse sua conta — FlashMob',description:'Acesse o ambiente do operador, motorista ou administração da FlashMob.',image:BRAND_IMAGE});}
export default function LoginPage(){return <AuthForm/>;}
