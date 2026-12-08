import { Suspense } from "react";
import { Caricamento } from "@/app/caricamento";
import { novitaDelPeriodo } from "@/db/novita";
import { giorniNovita } from "@/lib/periodo-novita";
import { ElencoNovita } from "./elenco-novita";

export const metadata = { title: "Novità · Monitoraggio ESG" };

export default function NovitaPage(props: PageProps<"/novita">) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Novità</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Storico di quello che l&apos;agente ha rilevato: nuovi Atti, cambi di Stato e Notizie collegate, anche già
        controllati. Quelli da controllare sono nell&apos;avviso della pagina iniziale.
      </p>
      <Suspense fallback={<Caricamento />}>
        <Contenuto searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenuto({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const giorni = giorniNovita((await searchParams).giorni);
  const novita = await novitaDelPeriodo(giorni, new Date());
  return <ElencoNovita novita={novita} giorni={giorni} />;
}
