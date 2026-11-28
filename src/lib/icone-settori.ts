// Un'icona per riconoscere il Settore a colpo d'occhio. I Settori li crea chi usa l'app
// (non c'è un elenco chiuso), quindi l'icona si sceglie dal nome: la prima parola chiave che
// compare vince; se nessuna compare c'è un'icona generica. Così un Settore nuovo ha
// comunque un'icona sensata e non serve una colonna in più nel database.

export type NomeIconaSettore =
  | "energia" | "petrolio" | "chimica" | "metallurgia" | "costruzioni" | "trasporti" | "logistica"
  | "agroalimentare" | "agricoltura" | "moda" | "retail" | "tecnologia" | "finanza" | "assicurazioni"
  | "servizi" | "sanita" | "turismo" | "rifiuti" | "media" | "generico";

// L'ordine conta: «Cemento e materiali da costruzione» deve dare costruzioni, non chimica.
const REGOLE: [NomeIconaSettore, RegExp][] = [
  ["petrolio", /petrol|gas\b|idrocarbur|carburant/],
  ["energia", /energi|utilit|elettric|rinnovabil/],
  ["rifiuti", /rifiut|acqua|idric|riciclo|ambient/],
  ["chimica", /chimic|plastic|fertilizz/],
  ["metallurgia", /metall|siderurg|acciai|miner/],
  ["costruzioni", /cement|costruzion|edil|immobil|material|architett/],
  ["logistica", /logistic|spedizion|corrier|magazzin/],
  ["trasporti", /automotive|trasport|veicol|ferrov|aere|maritt|navig/],
  ["agroalimentare", /agroaliment|aliment|bevand|food|ristoraz/],
  ["agricoltura", /agricol|silvicolt|pesca|allevament|forest/],
  ["moda", /tessil|moda|abbigliament|calzatur/],
  ["retail", /retail|consumo|commercio|distribuzion|e-?commerce/],
  ["tecnologia", /elettronic|tecnolog|software|informatic|\bit\b|digital/],
  ["assicurazioni", /assicur|pension/],
  ["finanza", /finanz|banc|invest|credit/],
  ["sanita", /sanit|farmac|medic|salute/],
  ["turismo", /turism|ospital|alberg|viagg/],
  ["media", /media|telecom|editori|televis|radio|comunicazion/],
  ["servizi", /servizi|consulen|professional|legal/],
];

export function iconaDelSettore(nome: string): NomeIconaSettore {
  const n = nome.toLowerCase();
  return REGOLE.find(([, regola]) => regola.test(n))?.[0] ?? "generico";
}
