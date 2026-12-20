import type { Route } from './+types/workspace';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { WorkspaceView } from '@/components/workspace/workspace-view';
import { LoadingState } from '@/components/empty-state';
import { loadWorkspace } from '@/lib/workspace-data';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Painel do operador — FlashMob',description:'CRM, campanhas, fidelidade, unidades e dados comerciais para operadores de eletropostos.',image:BRAND_IMAGE,noindex:true});}
export const clientLoader=()=>loadWorkspace();
clientLoader.hydrate=true as const;
export function HydrateFallback(){return <LoadingState/>;}
export default function WorkspacePage({loaderData,params}:Route.ComponentProps){return <WorkspaceView module={params.module} workspace={loaderData}/>;}
