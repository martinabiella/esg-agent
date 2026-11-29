-- Mantenere le stesse regole di src/lib/atto-citato.ts.
CREATE FUNCTION chiave_identificativo(identificativo text, ambito giurisdizione)
RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT CASE
    WHEN ambito = 'italia' THEN regexp_replace(esatta,
      '^(?:DECRETO-*LEGISLATIVO|DECRETO-*LEGGE|LEGGE|D[.]?LGS[.]?|D[.]?L[.]?|L[.]?)(?:N(?:R|UMERO)?[.]?)?(?=[0-9])', '')
    WHEN ambito = 'ue' AND esatta ~ '^COM[(][0-9]{4}[)][0-9]+' THEN
      regexp_replace(esatta, '(?:FINAL|DEFINITIVO|DEF[.]?)$', '')
    ELSE esatta
  END
  FROM (SELECT upper(regexp_replace(identificativo,
    U&'[\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+', '', 'g')) AS esatta) AS chiave;
$$;--> statement-breakpoint
ALTER TABLE "atto_normativo" DROP CONSTRAINT "atto_normativo_identificativo_ufficiale_unique";--> statement-breakpoint
DROP INDEX "atto_normativo_identificativo_normalizzato_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "atto_normativo_identificativo_normalizzato_idx" ON "atto_normativo" USING btree ("giurisdizione",chiave_identificativo("identificativo_ufficiale", "giurisdizione"));