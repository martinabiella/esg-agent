CREATE TABLE "visita_panoramica" (
	"utente_id" text PRIMARY KEY NOT NULL,
	"ultima_visita_il" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stato_storico" ADD COLUMN "rilevato_il" timestamp DEFAULT now() NOT NULL;