// Filtri dell'elenco Fonti: sono una decina, quindi si filtra in memoria.
import { TIPI_FONTE, type TipoFonte } from "./fonte";

export function tipoFonteDaParams(valore: string | string[] | undefined): TipoFonte | null {
  return typeof valore === "string" && (TIPI_FONTE as readonly string[]).includes(valore) ? (valore as TipoFonte) : null;
}

export function filtraFonti<F extends { nome: string; url: string; tipo: TipoFonte }>(
  fonti: readonly F[],
  { q, tipo }: { q: string | null; tipo: TipoFonte | null },
): F[] {
  const testo = q?.toLowerCase();
  return fonti.filter(
    (f) => (tipo === null || f.tipo === tipo) && (testo === undefined || `${f.nome} ${f.url}`.toLowerCase().includes(testo)),
  );
}
