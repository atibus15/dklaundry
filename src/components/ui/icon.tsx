import {
  BadgeCheck,
  Building2,
  CalendarCheck,
  Clock,
  Droplets,
  Hand,
  HeartHandshake,
  Hotel,
  Leaf,
  MapPin,
  Package,
  Shirt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  UtensilsCrossed,
  Wallet,
  WashingMachine,
  Wind,
  type LucideIcon,
} from "lucide-react";

/** Icons selectable from the admin dashboard for services and feature items. */
export const ICONS: Record<string, LucideIcon> = {
  "badge-check": BadgeCheck,
  building: Building2,
  calendar: CalendarCheck,
  clock: Clock,
  droplets: Droplets,
  hand: Hand,
  "heart-handshake": HeartHandshake,
  hotel: Hotel,
  leaf: Leaf,
  "map-pin": MapPin,
  package: Package,
  shirt: Shirt,
  shield: ShieldCheck,
  smartphone: Smartphone,
  sparkles: Sparkles,
  star: Star,
  truck: Truck,
  utensils: UtensilsCrossed,
  wallet: Wallet,
  "washing-machine": WashingMachine,
  wind: Wind,
};

export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICONS[name] ?? Sparkles;
  return <Cmp className={className} aria-hidden="true" />;
}
