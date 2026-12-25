import { NbaPage } from "@/components/NbaPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "Mi quinteto ideal · Marcador" };
export default function Page({
  params,
}: {
  params: Promise<{ season: string }>;
}) {
  return (
    <NbaPage
      params={params}
      section="seguimiento"
      title="Mi quinteto ideal"
      lineup
    />
  );
}
