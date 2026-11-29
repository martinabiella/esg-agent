import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { TableHead } from "@/components/ui/table";

// Intestazione di colonna che ordina cliccandola. aria-sort dice ai lettori di schermo quale
// colonna è ordinata e in che verso.
export function ThOrdinabile({
  etichetta,
  href,
  ordinata,
  discendente,
  className,
}: {
  etichetta: string;
  href: string;
  ordinata: boolean;
  discendente: boolean;
  className?: string;
}) {
  const Icona = !ordinata ? ChevronsUpDown : discendente ? ArrowDown : ArrowUp;
  return (
    <TableHead className={className} aria-sort={!ordinata ? "none" : discendente ? "descending" : "ascending"}>
      <Link href={href} className="inline-flex items-center gap-1 font-bold hover:underline">
        {etichetta}
        <Icona aria-hidden className={ordinata ? "size-3.5" : "size-3.5 text-muted-foreground"} />
      </Link>
    </TableHead>
  );
}
