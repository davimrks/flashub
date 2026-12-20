import type { Route } from './+types/driver';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { DriverView } from '@/components/driver/driver-view';
import { LoadingState } from '@/components/empty-state';
import { loadDriver } from '@/lib/workspace-data';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Meus benefícios — FlashMob',description:'Acompanhe recargas, carteiras, pontos e recompensas no ambiente do motorista FlashMob.',image:BRAND_IMAGE,noindex:true});}
export const clientLoader=()=>loadDriver();
clientLoader.hydrate=true as const;
export function HydrateFallback(){return <LoadingState/>;}
export default function DriverPage({loaderData}:Route.ComponentProps){return <DriverView workspace={loaderData}/>;}
