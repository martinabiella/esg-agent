import { Suspense } from "react";
import { Caricamento } from "@/app/caricamento";
import { TabFiltro } from "@/app/elenco/tab-filtro";
import { riepilogoAgente } from "@/app/panoramica/riepilogo-agente";
import { RiquadroAgente } from "@/app/panoramica/riquadro-agente";
import { elencoFonti, trovaFonte } from "@/db/fonti";
import { ultimaEsecuzione } from "@/db/ricerche";
import { indirizzoElenco } from "@/lib/elenco";
import { esitoEsecuzione } from "@/lib/esecuzione";
import { filtraFonti, tipoFonteDaParams } from "@/lib/filtri-fonti";
import { fonteIdDaParams, TIPI_FONTE } from "@/lib/fonte";
import { pulisciRicerca } from "@/lib/ricerca";
import { TabellaFonti } from "./tabella-fonti";

export const metadata = { title: "Fonti · Monitoraggio ESG" };

export default function FontiPage(props: PageProps<"/fonti">) {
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
  const params = await searchParams;
  const id = fonteIdDaParams(params);
  const q = pulisciRicerca(params.q);
  const tipo = tipoFonteDaParams(params.tipo);
  const [tutte, fonteAperta, ultima, ultimaGlobale] = await Promise.all([
    elencoFonti(),
    id === null ? Promise.resolve(null) : trovaFonte(id),
    ultimaEsecuzione({ soloFonti: true }),
    ultimaEsecuzione(),
  ]);
  const fonti = filtraFonti(tutte, { q, tipo });
  // I conteggi dei tab tengono conto della ricerca, ma non del tab scelto.
  const conRicerca = filtraFonti(tutte, { q, tipo: null });

  const href = (cambia: Record<string, string | number | null | undefined> = {}) =>
    indirizzoElenco("/fonti", { tipo, q, ...cambia });

  return (
    <TabellaFonti
      fonti={fonti}
      fonteAperta={fonteAperta}
      sottotitolo={`${fonti.length} ${fonti.length === 1 ? "Fonte" : "Fonti"}${q ? " con la ricerca scelta" : ""}`}
      ricerca={{ valore: q, segnaposto: "Cerca una Fonte", nascosti: tipo ? { tipo } : {} }}
      filtrata={q !== null || tipo !== null}
      hrefElenco={href()}
      tab={
        <TabFiltro
          etichetta="Filtra per tipo"
          voci={[
            { chiave: "tutte", etichetta: "Tutte", href: href({ tipo: null }), conteggio: conRicerca.length, attiva: tipo === null },
            ...TIPI_FONTE.map((t) => ({
              chiave: t,
              etichetta: t === "ufficiale" ? "Ufficiali" : "Editoriali",
              href: href({ tipo: t }),
              conteggio: conRicerca.filter((f) => f.tipo === t).length,
              attiva: tipo === t,
            })),
          ]}
        />
      }
      laterale={<RiquadroAgente
          riepilogo={riepilogoAgente(ultima, new Date())}
          inCorso={ultimaGlobale !== null && esitoEsecuzione(ultimaGlobale, new Date()).stato === "in_corso"}
        />}
    />
  );
}
