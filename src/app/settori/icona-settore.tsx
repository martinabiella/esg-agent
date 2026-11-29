import {
  Apple, Briefcase, Cpu, Factory, FlaskConical, Fuel, HardHat, HeartPulse, Landmark, Package,
  Plane, RadioTower, Recycle, Shapes, ShieldCheck, ShoppingBag, Shirt, Sprout, Truck, Zap,
  type LucideIcon,
} from "lucide-react";
import { iconaDelSettore, type NomeIconaSettore } from "@/lib/icone-settori";
import { cn } from "@/lib/utils";

const ICONE: Record<NomeIconaSettore, LucideIcon> = {
  energia: Zap,
  petrolio: Fuel,
  chimica: FlaskConical,
  metallurgia: Factory,
  costruzioni: HardHat,
  trasporti: Truck,
  logistica: Package,
  agroalimentare: Apple,
  agricoltura: Sprout,
  moda: Shirt,
  retail: ShoppingBag,
  tecnologia: Cpu,
  finanza: Landmark,
  assicurazioni: ShieldCheck,
  servizi: Briefcase,
  sanita: HeartPulse,
  turismo: Plane,
  rifiuti: Recycle,
  media: RadioTower,
  generico: Shapes,
};

// L'icona è decorativa: il nome del Settore c'è sempre accanto, quindi non va letta due volte.
export function IconaSettore({ nome, className }: { nome: string; className?: string }) {
  const Icona = ICONE[iconaDelSettore(nome)];
  return <Icona aria-hidden className={cn("size-4 shrink-0", className)} />;
}

// L'icona in un tondo colorato, per le card e per la scheda del Settore.
export function TondoSettore({ nome, className }: { nome: string; className?: string }) {
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl bg-cielo text-primary", className)}>
      <IconaSettore nome={nome} className="size-6" />
    </span>
  );
}
