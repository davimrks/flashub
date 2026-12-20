import type { Route } from './+types/invite';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { InviteView } from '@/components/driver/invite-view';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Uma recarga, mais benefícios — FlashMob',description:'Participe de uma campanha de eletromobilidade e descubra seus benefícios FlashMob.',image:BRAND_IMAGE});}
export default function InvitePage({params}:Route.ComponentProps){return <InviteView code={params.code}/>;}
