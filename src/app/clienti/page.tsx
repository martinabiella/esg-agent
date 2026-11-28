import { Suspense } from "react";
import { Caricamento } from "@/app/caricamento";
import { FiltriAttivi } from "@/app/elenco/filtri-attivi";
import { FiltroSelect } from "@/app/elenco/filtro-select";
import { normativePerCliente } from "@/db/applicabilita";
import { elencoClienti } from "@/db/clienti";
import { elencoSettori } from "@/db/settori";
import { indirizzoElenco } from "@/lib/elenco";
import { idIntero } from "@/lib/id";
import { filtraClienti } from "@/lib/filtri-clienti";
import { pulisciRicerca } from "@/lib/ricerca";
import { TabellaClienti } from "./tabella-clienti";

export const metadata = { title: "Clienti · Monitoraggio ESG" };

export default function ClientiPage(props: PageProps<"/clienti">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Elenco searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Elenco({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [tutti, settori] = await Promise.all([elencoClienti(), elencoSettori()]);
  const q = pulisciRicerca(params.q);
  const settoreId = idIntero(params.settore);
  const clienti = filtraClienti(tutti, { q, settoreId });
  // Le normative servono solo ai Clienti mostrati.
  const normative = await normativePerCliente(clienti);

  const href = (cambia: Record<string, string | number | null | undefined> = {}) =>
    indirizzoElenco("/clienti", { q, settore: settoreId, ...cambia });
  const nomeSettore = settori.find((s) => s.id === settoreId)?.nome;
  const filtri = [
    ...(q ? [{ chiave: "q", etichetta: "Ricerca", valore: q, togli: href({ q: null }) }] : []),
    ...(nomeSettore ? [{ chiave: "settore", etichetta: "Settore", valore: nomeSettore, togli: href({ settore: null }) }] : []),
  ];

  return (
    <TabellaClienti
      clienti={clienti}
      normative={normative}
      settori={settori.map((s) => ({ id: s.id, nome: s.nome }))}
      sottotitolo={`${clienti.length} ${clienti.length === 1 ? "Cliente" : "Clienti"}${filtri.length > 0 ? " con i filtri scelti" : ""}`}
      ricerca={{
        valore: q,
        segnaposto: "Cerca un Cliente",
        nascosti: nomeSettore && settoreId ? { settore: String(settoreId) } : {},
      }}
      filtrati={filtri.length > 0}
      filtri={
        <div className="flex flex-wrap items-end gap-4">
          <FiltroSelect
            etichetta="Settore"
            valore={nomeSettore ? String(settoreId) : null}
            tutti={{ etichetta: "Tutti i Settori", href: href({ settore: null }) }}
            opzioni={settori.map((s) => ({ valore: String(s.id), etichetta: s.nome, href: href({ settore: s.id }) }))}
          />
          <FiltriAttivi filtri={filtri} azzera="/clienti" />
        </div>
      }
    />
  );
}
