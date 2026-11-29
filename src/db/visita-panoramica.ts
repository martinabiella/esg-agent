import { eq } from "drizzle-orm";
import { db } from "./index";
import { visitaPanoramica } from "./schema";

export async function ultimaVisitaPanoramica(utenteId: string): Promise<Date | null> {
  const [riga] = await db
    .select({ ultimaVisitaIl: visitaPanoramica.ultimaVisitaIl })
    .from(visitaPanoramica)
    .where(eq(visitaPanoramica.utenteId, utenteId));
  return riga?.ultimaVisitaIl ?? null;
}

export async function registraVisitaPanoramica(utenteId: string, visitataIl = new Date()): Promise<void> {
  await db
    .insert(visitaPanoramica)
    .values({ utenteId, ultimaVisitaIl: visitataIl })
    .onConflictDoUpdate({
      target: visitaPanoramica.utenteId,
      set: { ultimaVisitaIl: visitataIl },
    });
}
