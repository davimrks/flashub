import { Database } from 'lucide-react';
import type { ReactNode } from 'react';
export function EmptyState({title='Nenhum registro por enquanto',description='Os dados aparecerão aqui assim que você começar a utilizar a plataforma.',action}:{title?:string;description?:string;action?:ReactNode}) {return <div className="empty"><span className="icon-box"><Database size={20}/></span><h3>{title}</h3><p>{description}</p>{action}</div>;}
export function LoadingState(){return <div className="min-h-[60dvh] p-8"><div className="skeleton mb-6 h-8 w-48 rounded-lg"/><div className="grid grid-cols-2 gap-5 md:grid-cols-4">{[0,1,2,3].map(i=><div key={i} className="skeleton h-36 rounded-xl"/>)}</div><div className="skeleton mt-6 h-80 rounded-xl"/></div>;}
