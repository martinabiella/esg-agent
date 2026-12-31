import { Suspense } from "react";
import Link from "next/link";
import { Caricamento } from "@/app/caricamento";
import { IntestazioneElenco } from "@/app/elenco/intestazione-elenco";
import { Button } from "@/components/ui/button";
import { proposteDiPulizia } from "@/db/pulizia";
import type { MotivoPulizia } from "@/lib/pulizia";
import { GruppoPulizia } from "./gruppo-pulizia";

export const metadata = { title: "Pulizia · Monitoraggio ESG" };

const MOTIVI: Record<MotivoPulizia, { titolo: string; descrizione: string }> = {
  nessun_tema: {
    titolo: "Nessun Tema monitorato",
    descrizione: "Fuori dai Temi che l'agente cerca: senza Temi o con soli Temi non monitorati.",
  },
  per_citazione: {
    titolo: "Nati per citazione",
    descrizione:
      "Collegati solo a Notizie che non ne parlano come oggetto: per esempio decreti vecchi citati da un D.L. Le Notizie precedenti alla #75 non dicono se parlano dell'Atto: controlla i titoli.",
  },
  nessun_cliente: {
    titolo: "Nessun Cliente a cui si applicano",
    descrizione: "Non si applicano né sono da verificare per nessun Cliente.",
  },
};

export default function PuliziaPage() {
  return (
    <Suspense fallback={<Caricamento />}>
      <Proposte />
    </Suspense>
  );
}

async function Proposte() {
  const gruppi = await proposteDiPulizia();
  return (
    <>
      <IntestazioneElenco
        titolo="Pulizia"
        sottotitolo="Atti creati dall'agente che nessuno ha mai confermato né modificato. Niente viene cancellato: gli Atti segnati vanno in Non rilevanti e si ripristinano da lì."
        azione={
          <Button variant="outline" className="h-10 rounded-full px-5" render={<Link href="/non-rilevanti" />}>
            Vai ai Non rilevanti
          </Button>
        }
      />
      <div className="mx-auto flex max-w-7xl flex-col gap-6 py-6">
        {gruppi.map((g) => (
          <GruppoPulizia
            key={g.motivo}
            {...MOTIVI[g.motivo]}
            atti={g.atti.map(({ id, titolo, temi, notizie }) => ({
              id,
              titolo,
              temi,
              notizie: notizie.map(({ id, titolo }) => ({ id, titolo })),
            }))}
          />
        ))}
      </div>
    </>
  );
}
