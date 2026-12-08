-- Idempotente: la colonna è già stata applicata a mano a Neon con questo stesso timestamp.
ALTER TABLE "atto_normativo" ADD COLUMN IF NOT EXISTS "creato_dall_agente" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Recupero: gli Atti dell'agente non ancora controllati si riconoscono ancora; quelli già
-- controllati (provenienza_contenuti = 'persona') non sono più distinguibili da quelli scritti a mano.
UPDATE "atto_normativo" SET "creato_dall_agente" = true WHERE "provenienza_contenuti" = 'agente';
