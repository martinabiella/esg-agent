import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Caricamento } from "@/app/caricamento";
import { FiltriAttivi } from "@/app/elenco/filtri-attivi";
import { IntestazioneElenco } from "@/app/elenco/intestazione-elenco";
import { PaginazioneElenco } from "@/app/elenco/paginazione-elenco";
import { TabFiltro } from "@/app/elenco/tab-filtro";
import { listaNotizie } from "@/db/lista-notizie";
import { attiPerSelezione, trovaNotizia } from "@/db/notizie";
import { indirizzoElenco, ordineComeParametro, ordineSuccessivo } from "@/lib/elenco";
import {
  ORDINE_NOTIZIE_PREDEFINITO,
  VISTE_NOTIZIE,
  etichettaVistaNotizie,
  vistaNotizieDaParams,
} from "@/lib/filtri-notizie";
import { notiziaIdDaParams } from "@/lib/notizia";
import { TabellaNotizie } from "./tabella-notizie";

export const metadata = { title: "Notizie · Monitoraggio ESG" };

export default function NotiziePage(props: PageProps<"/notizie">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Contenuto searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenuto({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // La query «da controllare» dipende dall'ora attuale: va letta a ogni richiesta.
  await io();
  const params = await searchParams;
  const { filtri, pagina, ordine } = vistaNotizieDaParams(params);
  const id = notiziaIdDaParams(params);
  const [lista, notiziaAperta, atti] = await Promise.all([
    listaNotizie(filtri, pagina, ordine),
    id === null ? Promise.resolve(null) : trovaNotizia(id),
    attiPerSelezione(),
  ]);

  const href = (cambia: Record<string, string | number | null | undefined> = {}) =>
    indirizzoElenco(
      "/notizie",
      {
        vista: filtri.vista,
        q: filtri.q,
        ordine: ordineComeParametro(ordine),
        pagina: lista.paginazione.pagina,
        ...(Object.keys(cambia).some((k) => k !== "pagina") ? { pagina: 1 } : {}),
        ...cambia,
      },
      { vista: "tutte", pagina: "1", ordine: ordineComeParametro(ORDINE_NOTIZIE_PREDEFINITO) },
    );

  return (
    <>
      <IntestazioneElenco
        titolo="Notizie"
        sottotitolo={`${lista.totale} ${lista.totale === 1 ? "Notizia" : "Notizie"}${filtri.q ? " con la ricerca scelta" : ""}`}
        ricerca={{
          valore: filtri.q,
          segnaposto: "Cerca una Notizia",
          nascosti: filtri.vista === "tutte" ? {} : { vista: filtri.vista },
        }}
        azione={
          <Button className="h-10 rounded-full px-5" render={<Link href={href({ nuova: 1 })} scroll={false} />}>
            <Plus aria-hidden className="size-4" />
            Nuova Notizia
          </Button>
        }
      >
        <TabFiltro
          etichetta="Quali Notizie mostrare"
          voci={VISTE_NOTIZIE.map((v) => ({
            chiave: v,
            etichetta: etichettaVistaNotizie[v],
            href: href({ vista: v }),
            conteggio: lista.perVista[v],
            attiva: filtri.vista === v,
          }))}
        />
      </IntestazioneElenco>

      <div className="mx-auto max-w-7xl py-6">
        {filtri.q && (
          <div className="mb-4">
            <FiltriAttivi
              filtri={[{ chiave: "q", etichetta: "Ricerca", valore: filtri.q, togli: href({ q: null }) }]}
              azzera={href({ q: null })}
            />
          </div>
        )}
        <TabellaNotizie
          righe={lista.righe}
          notiziaAperta={notiziaAperta}
          nuovaAperta={params.nuova === "1"}
          atti={atti}
          hrefElenco={href()}
          ordine={ordine}
          hrefOrdine={{
            data: href({ ordine: ordineComeParametro(ordineSuccessivo(ordine, "data")) }),
            titolo: href({ ordine: ordineComeParametro(ordineSuccessivo(ordine, "titolo")) }),
          }}
          filtriAttivi={filtri.q !== null || filtri.vista !== "tutte"}
          piede={
            <PaginazioneElenco
              paginazione={lista.paginazione}
              totale={lista.totale}
              nome="Notizie"
              href={(p) => href({ pagina: p })}
            />
          }
        />
      </div>
    </>
  );
}
