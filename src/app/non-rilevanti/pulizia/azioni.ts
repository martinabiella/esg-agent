"use server";

import { revalidatePath } from "next/cache";
import { utenteRichiesto } from "@/lib/auth";
import { NonAutenticatoError } from "@/lib/utente-richiesto";
import { segnaNonRilevanti } from "@/db/pulizia";
import { idIntero } from "@/lib/id";

export type StatoPulizia = { errore?: string; segnati?: number; richiesti?: number } | undefined;

export async function segnaNonRilevantiAzione(_stato: StatoPulizia, formData: FormData): Promise<StatoPulizia> {
  try {
    await utenteRichiesto();
  } catch (e) {
    if (e instanceof NonAutenticatoError) return { errore: "Sessione scaduta: accedi di nuovo per continuare." };
    throw e;
  }
  const ids = [...new Set(formData.getAll("id").map(idIntero))];
  if (ids.includes(null) || ids.length > 500) return { errore: "Richiesta non valida: aggiorna la pagina." };
  const validi = ids.filter((i): i is number => i !== null);
  if (validi.length === 0) return { errore: "Seleziona almeno un Atto." };
  const segnati = await segnaNonRilevanti(validi);
  // Gli Atti escono da Normative, Panoramica, Settori e Clienti: si rinnova tutto il sito.
  revalidatePath("/", "layout");
  return { segnati, richiesti: validi.length };
}
