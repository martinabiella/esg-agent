// Filtro dell'elenco Clienti: sono poche decine, quindi si filtra in memoria.

type ClienteFiltrabile = {
  ragioneSociale: string;
  attivitaSpecifica: string;
  note: string | null;
  settori: { id: number }[];
};

export function filtraClienti<C extends ClienteFiltrabile>(
  clienti: readonly C[],
  { q, settoreId }: { q: string | null; settoreId: number | null },
): C[] {
  const testo = q?.toLowerCase();
  return clienti.filter(
    (c) =>
      (settoreId === null || c.settori.some((s) => s.id === settoreId)) &&
      (testo === undefined || `${c.ragioneSociale} ${c.attivitaSpecifica} ${c.note ?? ""}`.toLowerCase().includes(testo)),
  );
}
