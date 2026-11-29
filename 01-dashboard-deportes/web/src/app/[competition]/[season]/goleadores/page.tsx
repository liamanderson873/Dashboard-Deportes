import {notFound,redirect} from "next/navigation";
import {resolveRoute} from "@/lib/route-params";
export default async function Page({params}:{params:Promise<{competition:string;season:string}>}) {
 const {competition,season}=await params,route=resolveRoute(competition,season);if(!route)notFound();
 redirect(`/${route.competition.slug}/${route.season}/estadisticas?metric=goals`);
}
