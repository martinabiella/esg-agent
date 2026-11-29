import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Caricamento } from "@/app/caricamento";
import { FiltriAttivi, type FiltroAttivo } from "@/app/elenco/filtri-attivi";
import { FiltroSelect } from "@/app/elenco/filtro-select";
import { IntestazioneElenco } from "@/app/elenco/intestazione-elenco";
import { PaginazioneElenco } from "@/app/elenco/paginazione-elenco";
import { TabFiltro, type VoceTab } from "@/app/elenco/tab-filtro";
import { elencoTemi } from "@/db/atti";
import { listaNormative } from "@/db/lista-normative";
import { elencoSettori } from "@/db/settori";
import { stato } from "@/db/schema";
import { indirizzoElenco, ordineComeParametro, ordineSuccessivo } from "@/lib/elenco";
import { etichettaStato } from "@/lib/etichette";
import { ORDINE_ATTI_PREDEFINITO, vistaAttiDaParams, type ColonnaAtti } from "@/lib/filtri-atti";
import { Esito } from "./esito";
import { TabellaNormative } from "./tabella-normative";

export const metadata = { title: "Normative · Monitoraggio ESG" };

type Params = Record<string, string | string[] | undefined>;

export default function NormativePage(props: PageProps<"/normative">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Contenuto searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenuto({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { filtri, pagina, ordine } = vistaAttiDaParams(params);
  const [lista, settori, temi] = await Promise.all([
    listaNormative(filtri, pagina, ordine),
    elencoSettori(),
    elencoTemi(),
  ]);

  // L'indirizzo di una vista: parte da quella attuale e cambia solo ciò che serve.
  const href = (cambia: Record<string, string | number | null | undefined> = {}) =>
    indirizzoElenco(
      "/normative",
      {
        stato: filtri.stato,
        settore: filtri.settoreId,
        tema: filtri.temaId,
        q: filtri.q,
        ordine: ordineComeParametro(ordine),
        pagina: lista.paginazione.pagina,
        // Cambiare un filtro o l'ordine riporta alla prima pagina.
        ...(Object.keys(cambia).some((k) => k !== "pagina") ? { pagina: 1 } : {}),
        ...cambia,
      },
      { pagina: "1", ordine: ordineComeParametro(ORDINE_ATTI_PREDEFINITO) },
    );

  const tab: VoceTab[] = [
    { chiave: "tutti", etichetta: "Tutti", href: href({ stato: null }), conteggio: lista.senzaAbrogati, attiva: !filtri.stato },
    ...stato.enumValues.map((s) => ({
      chiave: s,
      etichetta: etichettaStato[s],
      href: href({ stato: s }),
      conteggio: lista.perStato[s] ?? 0,
      attiva: filtri.stato === s,
    })),
  ];

  const nomeSettore = settori.find((s) => s.id === filtri.settoreId)?.nome;
  const nomeTema = temi.find((t) => t.id === filtri.temaId)?.nome;
  const attivi: FiltroAttivo[] = [
    ...(filtri.q ? [{ chiave: "q", etichetta: "Ricerca", valore: filtri.q, togli: href({ q: null }) }] : []),
    ...(nomeSettore ? [{ chiave: "settore", etichetta: "Settore", valore: nomeSettore, togli: href({ settore: null }) }] : []),
    ...(nomeTema ? [{ chiave: "tema", etichetta: "Tema", valore: nomeTema, togli: href({ tema: null }) }] : []),
  ];
  const filtriAttivi = attivi.length > 0 || filtri.stato !== undefined;

  return (
    <>
      <IntestazioneElenco
        titolo="Normative"
        sottotitolo={`${lista.totale} ${lista.totale === 1 ? "Atto" : "Atti"}${filtriAttivi ? " con i filtri scelti" : ""}`}
        azione={
          <Button className="h-10 rounded-full px-5" render={<Link href="/normative/nuovo" />}>
            <Plus aria-hidden className="size-4" />
            Nuovo Atto
          </Button>
        }
        ricerca={{
          valore: filtri.q ?? null,
          segnaposto: "Cerca un Atto",
          nascosti: {
            ...(filtri.stato ? { stato: filtri.stato } : {}),
            ...(filtri.settoreId ? { settore: String(filtri.settoreId) } : {}),
            ...(filtri.temaId ? { tema: String(filtri.temaId) } : {}),
          },
        }}
      >
        <TabFiltro etichetta="Filtra per Stato" voci={tab} />
      </IntestazioneElenco>

      <div className="mx-auto max-w-7xl py-6">
        <Esito esito={params.esito} />
        <div className="flex flex-wrap items-end gap-4">
          <FiltroSelect
            etichetta="Settore"
            valore={filtri.settoreId?.toString() ?? null}
            tutti={{ etichetta: "Tutti i Settori", href: href({ settore: null }) }}
            opzioni={settori.map((s) => ({ valore: String(s.id), etichetta: s.nome, href: href({ settore: s.id }) }))}
          />
          <FiltroSelect
            etichetta="Tema"
            valore={filtri.temaId?.toString() ?? null}
            tutti={{ etichetta: "Tutti i Temi", href: href({ tema: null }) }}
            opzioni={temi.map((t) => ({ valore: String(t.id), etichetta: t.nome, href: href({ tema: t.id }) }))}
          />
          <FiltriAttivi filtri={attivi} azzera={filtri.stato ? href({ q: null, settore: null, tema: null }) : "/normative"} />
        </div>

        <TabellaNormative
          righe={lista.righe}
          filtriAttivi={filtriAttivi}
          ordine={ordine}
          hrefOrdine={(colonna: ColonnaAtti) => {
            const prossimo = ordineSuccessivo(ordine, colonna);
            return href({ ordine: ordineComeParametro(prossimo) });
          }}
        />
        <PaginazioneElenco
          paginazione={lista.paginazione}
          totale={lista.totale}
          nome="Atti"
          href={(p) => href({ pagina: p })}
        />
      </div>
    </>
  );
}
