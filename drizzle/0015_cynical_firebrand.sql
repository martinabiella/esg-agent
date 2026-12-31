ALTER TYPE "public"."tipo_ricerca" ADD VALUE 'per_iter';--> statement-breakpoint
ALTER TABLE "esecuzione_ricerca" DROP CONSTRAINT "esecuzione_ricerca_riferimento_check";--> statement-breakpoint
ALTER TABLE "esecuzione_ricerca" ADD COLUMN "giurisdizione" "giurisdizione";--> statement-breakpoint
ALTER TABLE "esecuzione_ricerca" ADD COLUMN "gruppo" integer;--> statement-breakpoint
ALTER TABLE "esecuzione_ricerca" ADD CONSTRAINT "esecuzione_ricerca_riferimento_check" CHECK (("esecuzione_ricerca"."tipo"::text = 'per_fonte' AND "esecuzione_ricerca"."tema_id" IS NULL AND "esecuzione_ricerca"."giurisdizione" IS NULL AND "esecuzione_ricerca"."gruppo" IS NULL)
        OR ("esecuzione_ricerca"."tipo"::text = 'per_tema' AND "esecuzione_ricerca"."fonte_id" IS NULL AND "esecuzione_ricerca"."giurisdizione" IS NULL AND "esecuzione_ricerca"."gruppo" IS NULL)
        OR ("esecuzione_ricerca"."tipo"::text = 'per_iter' AND "esecuzione_ricerca"."fonte_id" IS NULL AND "esecuzione_ricerca"."tema_id" IS NULL AND "esecuzione_ricerca"."giurisdizione" IS NOT NULL AND "esecuzione_ricerca"."gruppo" IS NOT NULL));