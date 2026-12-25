"use client";
import Link from "@/components/Link";
import {useSyncExternalStore} from "react";
import {safeStatisticsReturn} from "@/lib/statistics";
const subscribe=(notify:()=>void)=>{window.addEventListener('popstate',notify);return()=>window.removeEventListener('popstate',notify);};
export function StatisticsReturn(){
 const location=useSyncExternalStore(subscribe,()=>window.location.pathname+window.location.search,()=>"");
 const base=location.match(/^\/(pd|pl|bl1|sa|fl1)\/\d{4}(?=\/)/)?.[0];
 const target=base?safeStatisticsReturn(new URLSearchParams(location.split('?')[1]??'').get('from'),base):null;
 return target?<Link className="entity-link mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent" href={target}>Volver al ranking filtrado</Link>:null;
}
