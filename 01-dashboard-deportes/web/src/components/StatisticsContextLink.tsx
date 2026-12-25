"use client";
import Link from "@/components/Link";
import {useSyncExternalStore} from "react";
import type {ComponentProps} from "react";
export function StatisticsContextLink({href,...props}:Omit<ComponentProps<typeof Link>,"href">&{href:string}){
 const search=useSyncExternalStore(subscribe,()=>window.location.search,()=>"");
 const query=new URLSearchParams(search);query.delete('team');
 return <Link {...props} href={`${href}?${query}`} />;
}
function subscribe(notify:()=>void){
 window.addEventListener('popstate',notify);window.addEventListener('marcador-statistics-change',notify);
 return()=>{window.removeEventListener('popstate',notify);window.removeEventListener('marcador-statistics-change',notify);};
}
