import type { Route } from './+types/admin';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { AdminView } from '@/components/admin/admin-view';
import { LoadingState } from '@/components/empty-state';
import { loadAdmin } from '@/lib/admin-data';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Administração — FlashMob',description:'Gestão de operadores, acessos, programa geral de fidelidade e auditoria da plataforma FlashMob.',image:BRAND_IMAGE,noindex:true});}
export const clientLoader=()=>loadAdmin();
clientLoader.hydrate=true as const;
export function HydrateFallback(){return <LoadingState/>;}
export default function AdminPage({loaderData}:Route.ComponentProps){return <AdminView data={loaderData}/>;}
