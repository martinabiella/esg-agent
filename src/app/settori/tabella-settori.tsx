import Link from "next/link";
import { TondoSettore } from "./icona-settore";

export type SettoreCard = { id: number; nome: string; descrizione: string; atti: number; clienti: number };

// I Settori come card: l'icona li fa riconoscere prima ancora di leggere il nome.
export function GrigliaSettori({ settori, filtrati }: { settori: SettoreCard[]; filtrati: boolean }) {
  if (settori.length === 0) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
        {filtrati ? "Nessun Settore corrisponde alla ricerca." : "Nessun Settore presente."}
      </p>
    );
  }
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {settori.map((s) => (
        <li key={s.id} className="relative flex gap-4 rounded-2xl border bg-card p-5 shadow-xs transition-colors hover:bg-muted/40">
          <TondoSettore nome={s.nome} />
          <div className="min-w-0">
            <h2 className="font-serif-titolo text-lg leading-snug font-bold text-primary">
              {/* Il link copre tutta la card. */}
              <Link href={`/settori/${s.id}`} className="after:absolute after:inset-0 hover:underline focus-visible:underline">
                {s.nome}
              </Link>
            </h2>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground" title={s.descrizione || undefined}>
              {s.descrizione || "Nessuna descrizione."}
            </p>
            <p className="mt-3 text-sm font-semibold">
              {s.atti} {s.atti === 1 ? "Atto" : "Atti"}
              <span className="mx-2 text-muted-foreground">·</span>
              {s.clienti} {s.clienti === 1 ? "Cliente" : "Clienti"}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
