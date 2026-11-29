"use server";

import { registraVisitaPanoramica } from "@/db/visita-panoramica";
import { utenteRichiesto } from "@/lib/auth";

export async function registraVisita(): Promise<void> {
  const utente = await utenteRichiesto();
  await registraVisitaPanoramica(utente.id);
}
