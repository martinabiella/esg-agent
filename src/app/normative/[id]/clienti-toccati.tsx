import { clientiSoggetti } from "@/db/applicabilita";
import { attoCalcolabile } from "@/lib/applicabilita";
import { OverrideDialog } from "@/app/override/override-dialog";
import { StatoApplicabilita } from "@/app/override/stato-applicabilita";

type AttoScheda = {
  id: number;
  titolo: string;
  stato: string;
  nonRilevante: boolean;
  aggiornatoIl: Date;
  criteriSoglie: unknown;
  criteriTesto: string;
  criteriConfermati: boolean;
  tuttiISettori: boolean;
  settori: { id: number }[];
};

const ORDINE = { applicabile: 0, da_verificare: 1, non_applicabile: 2 } as const;

const nota = (testo: string) => <p className="mt-3 text-sm text-muted-foreground">{testo}</p>;

function Intestazione({ provvisorio }: { provvisorio: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="titolo-clienti" className="text-2xl font-bold text-primary">Clienti soggetti</h2>
      {provvisorio && (
        <p className="text-sm font-semibold text-arancio-testo">Esito provvisorio: i Criteri non sono confermati</p>
      )}
    </div>
  );
}

// Clienti soggetti all'Atto: applicabili e da verificare, con possibilità di Override. Restano
// visibili anche quelli esclusi a mano, per poter cambiare decisione.
// L'esito è provvisorio finché i Criteri non sono confermati.
export async function ClientiToccati({ atto }: { atto: AttoScheda }) {
  if (!attoCalcolabile(atto)) {
    return (
      <section aria-labelledby="titolo-clienti">
        <Intestazione provvisorio={false} />
        {nota(
          atto.nonRilevante
            ? "Atto non rilevante: l'Applicabilità non viene calcolata."
            : "Atto abrogato: l'Applicabilità non viene calcolata.",
        )}
      </section>
    );
  }

  const soggetti = (await clientiSoggetti(atto, { conEsclusiAMano: true })).sort(
    (a, b) =>
      ORDINE[a.valutazione.effettiva] - ORDINE[b.valutazione.effettiva] ||
      a.cliente.ragioneSociale.localeCompare(b.cliente.ragioneSociale, "it"),
  );
  const conta = (e: keyof typeof ORDINE) => soggetti.filter((s) => s.valutazione.effettiva === e).length;
  const applicabili = conta("applicabile");
  const daVerificare = conta("da_verificare");
  const esclusi = conta("non_applicabile");

  return (
    <section aria-labelledby="titolo-clienti">
      <Intestazione provvisorio={!atto.criteriConfermati} />
      {soggetti.length === 0 ? (
        nota("Nessun Cliente soggetto a questo Atto.")
      ) : (
        <>
          <div
            role="img"
            aria-label={`${applicabili} applicabili, ${daVerificare} da verificare, ${esclusi} esclusi a mano`}
            className="mt-4 flex gap-1"
          >
            {[
              { n: applicabili, colore: "bg-primary" },
              { n: daVerificare, colore: "bg-arancio" },
              { n: esclusi, colore: "bg-muted" },
            ]
              .filter((s) => s.n > 0)
              .map((s) => (
                <span key={s.colore} style={{ flexGrow: s.n }} className={`h-1.5 basis-0 rounded-full ${s.colore}`} />
              ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-5 text-sm font-semibold">
            <span className="text-primary">{applicabili} {applicabili === 1 ? "applicabile" : "applicabili"}</span>
            <span className="text-arancio-testo">{daVerificare} da verificare</span>
            {esclusi > 0 && <span className="text-muted-foreground">{esclusi} {esclusi === 1 ? "escluso" : "esclusi"} a mano</span>}
          </p>
          <ul className="mt-3 divide-y border-t-2 border-primary">
            {soggetti.map(({ cliente, valutazione }) => (
              <li key={cliente.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                <span className="font-bold">{cliente.ragioneSociale}</span>
                <div className="flex items-start gap-2">
                  <StatoApplicabilita valutazione={valutazione} provvisorio={!atto.criteriConfermati} />
                  <OverrideDialog
                    clienteId={cliente.id}
                    attoId={atto.id}
                    cliente={cliente.ragioneSociale}
                    atto={atto.titolo}
                    valutazione={valutazione}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
