import { Suspense } from "react";
import { Caricamento } from "./caricamento";
import { Panoramica } from "./panoramica/panoramica";

export const metadata = { title: "Panoramica · Monitoraggio ESG" };

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Panoramica searchParams={props.searchParams} />
    </Suspense>
  );
}
