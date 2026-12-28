ALTER TABLE "tema" ADD COLUMN "descrizione" text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Ambito delle Ricerche con 7 macro-temi chiusi e descritti (#72).
-- Solo in un database che ha già dei Temi: un database nuovo (i test) parte vuoto.
INSERT INTO "tema" ("nome", "descrizione", "monitorato")
SELECT v.nome, v.descrizione, true
FROM (VALUES
  ('Rendicontazione di sostenibilità', 'Comprende: gli obblighi delle imprese di pubblicare informazioni di sostenibilità (CSRD e recepimento italiano con il D.Lgs. 125/2024, ESRS e loro revisioni, modifiche alla direttiva contabile 2013/34/UE, assurance della rendicontazione, pacchetti Omnibus che ne cambiano perimetro e scadenze) e le linee guida e gli standard volontari di rendicontazione (VSME, guide applicative EFRAG, raccomandazioni della Commissione). Esclude: consultazioni e rapporti di enti.'),
  ('Finanza sostenibile', 'Comprende: la Tassonomia UE e i suoi atti delegati (criteri di vaglio tecnico, informativa dell''art. 8), l''SFDR e i suoi standard tecnici, lo standard europeo per i green bond, il regolamento sui rating ESG, i benchmark climatici e le norme che introducono i fattori ESG negli obblighi di banche, assicurazioni e consulenti finanziari. Esclude: la regolamentazione finanziaria generale (mercati, vigilanza), incentivi, fondi pubblici e bandi.'),
  ('Due diligence e catena del valore', 'Comprende: gli obblighi delle imprese di controllare gli impatti su ambiente e diritti umani lungo la catena di fornitura: CSDDD e recepimento italiano, regolamento sulla deforestazione (EUDR), regolamento sul lavoro forzato (2024/3015), minerali da zone di conflitto, due diligence sulle batterie. Esclude: politica commerciale, dazi, antidumping, accordi commerciali.'),
  ('Clima ed energia', 'Comprende: la Legge europea sul clima e l''obiettivo 2040, l''ETS in tutte le sue estensioni (aviazione, trasporto marittimo, ETS2 per edifici e trasporti), il CBAM, l''Effort Sharing, la certificazione degli assorbimenti di carbonio, l''adattamento, la legge quadro italiana sul clima; le rinnovabili (RED III e recepimento), l''efficienza energetica (EED), il Net-Zero Industry Act, l''idrogeno, il nucleare sostenibile, le comunità energetiche e i decreti italiani attuativi di portata generale (per esempio FER X, Conto termico). Esclude: regolamento sul metano, gas fluorurati, standard di CO₂ per i veicoli, prestazione energetica degli edifici (EPBD), singole assegnazioni di quote, atti di esecuzione su registri, aste o parametri tecnici, piani e strategie senza obblighi, tariffe e bollette, aiuti congiunturali, piani di sviluppo della rete, regole operative dei mercati dell''energia, autorizzazioni di singoli impianti.'),
  ('Economia circolare, prodotti e imballaggi', 'Comprende: l''ecodesign (ESPR) e il passaporto digitale dei prodotti, il regolamento imballaggi (PPWR), la direttiva quadro sui rifiuti e le sue revisioni (tessili, alimenti), batterie, RAEE, plastica monouso e pellet di plastica, responsabilità estesa del produttore (EPR), diritto alla riparazione, green claims (direttiva 2024/825 e asserzioni ambientali), prodotti da costruzione (CPR), materie prime critiche quando creano obblighi per le imprese, e i recepimenti italiani. Esclude: sicurezza dei prodotti non legata all''ambiente, tutela dei consumatori non legata alle asserzioni ambientali, atti di ecodesign su un singolo gruppo di prodotti.'),
  ('Ambiente e natura', 'Comprende: ripristino della natura, biodiversità e aree protette, suolo (direttiva 2025/2360), acque (direttiva quadro, acque reflue urbane), qualità dell''aria, emissioni industriali (IED 2.0, portale delle emissioni industriali), responsabilità ambientale e tutela penale dell''ambiente (direttiva 2024/1203), VIA e VAS, modifiche al Testo unico ambientale (D.Lgs. 152/2006) comprese le bonifiche. Esclude: atti su singoli siti, singole specie o ripopolamenti, piani regionali e piani di gestione.'),
  ('Agricoltura e silvicoltura', 'Comprende: gli obblighi ambientali delle imprese agricole, forestali e agroalimentari: condizionalità ed eco-schemi della PAC quando cambiano, monitoraggio delle foreste, riduzione dei pesticidi, nuove tecniche genomiche, emissioni degli allevamenti, benessere animale quando impone obblighi agli allevatori. Esclude: finanziamenti e programmi operativi di settore (OCM, aiuti), misure di mercato, norme sanitarie veterinarie o fitosanitarie, autorizzazioni di singoli prodotti.')
) AS v(nome, descrizione)
WHERE EXISTS (SELECT 1 FROM "tema")
ON CONFLICT ((lower("nome"))) DO UPDATE SET "descrizione" = EXCLUDED."descrizione", "monitorato" = true;
--> statement-breakpoint
-- Gli Atti dei Temi assorbiti passano al macro-tema; poi i Temi assorbiti spariscono.
WITH "assorbito"("vecchio", "nuovo") AS (VALUES
  ('rendicontazione', 'rendicontazione di sostenibilità'),
  ('investimenti sostenibili', 'finanza sostenibile'),
  ('mercati finanziari', 'finanza sostenibile'),
  ('catena del valore', 'due diligence e catena del valore'),
  ('diritti umani', 'due diligence e catena del valore'),
  ('clima', 'clima ed energia'),
  ('energia', 'clima ed energia'),
  ('tecnologie a zero emissioni nette', 'clima ed energia'),
  ('trasporti marittimi', 'clima ed energia'),
  ('economia circolare', 'economia circolare, prodotti e imballaggi'),
  ('rifiuti', 'economia circolare, prodotti e imballaggi'),
  ('prodotti da costruzione', 'economia circolare, prodotti e imballaggi'),
  ('materie prime critiche', 'economia circolare, prodotti e imballaggi'),
  ('biodiversità', 'ambiente e natura'),
  ('bonifiche ambientali', 'ambiente e natura'),
  ('valutazione ambientale', 'ambiente e natura'),
  ('sostenibilità ambientale', 'ambiente e natura'),
  ('emissioni industriali', 'ambiente e natura'),
  ('benessere animale', 'agricoltura e silvicoltura')
)
INSERT INTO "atto_tema" ("atto_id", "tema_id")
SELECT at."atto_id", n."id"
FROM "assorbito" m
JOIN "tema" v ON lower(v."nome") = m."vecchio"
JOIN "tema" n ON lower(n."nome") = m."nuovo"
JOIN "atto_tema" at ON at."tema_id" = v."id"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
DELETE FROM "tema" WHERE lower("nome") IN (
  'rendicontazione',
  'investimenti sostenibili',
  'mercati finanziari',
  'catena del valore',
  'diritti umani',
  'clima',
  'energia',
  'tecnologie a zero emissioni nette',
  'trasporti marittimi',
  'economia circolare',
  'rifiuti',
  'prodotti da costruzione',
  'materie prime critiche',
  'biodiversità',
  'bonifiche ambientali',
  'valutazione ambientale',
  'sostenibilità ambientale',
  'emissioni industriali',
  'benessere animale'
);
--> statement-breakpoint
-- Tutti gli altri Temi restano come etichette, ma escono dall'ambito.
UPDATE "tema" SET "monitorato" = false
WHERE lower("nome") NOT IN ('rendicontazione di sostenibilità', 'finanza sostenibile', 'due diligence e catena del valore', 'clima ed energia', 'economia circolare, prodotti e imballaggi', 'ambiente e natura', 'agricoltura e silvicoltura');
