"use server";

import { revalidatePath } from "next/cache";
import { utenteRichiesto } from "@/lib/auth";
import { NonAutenticatoError } from "@/lib/utente-richiesto";
import { ripristinaAtto } from "@/db/non-rilevanti";
import { idIntero } from "@/lib/id";

export type StatoRipristino = { errore?: string } | undefined;

export async function ripristinaAttoAzione(_stato: StatoRipristino, formData: FormData): Promise<StatoRipristino> {
  try {
    await utenteRichiesto();
  } catch (e) {
    if (e instanceof NonAutenticatoError) return { errore: "Sessione scaduta: accedi di nuovo per ripristinare." };
    throw e;
  }
  const id = idIntero(formData.get("id"));
  if (id === null) return { errore: "Richiesta non valida: aggiorna la pagina." };
  if (!(await ripristinaAtto(id))) {
    return { errore: "L'Atto non è più tra i Non rilevanti: aggiorna la pagina." };
  }
  // L'Atto torna in Normative, Panoramica, Settori e Clienti: si rinnova tutto il sito.
  revalidatePath("/", "layout");
  return undefined;
}
