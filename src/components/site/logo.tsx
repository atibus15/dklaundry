import Image from "next/image";
import clsx from "clsx";

/** The DoubleK Laundry badge shipped with the site. Admin → Business info can replace it. */
export const DEFAULT_LOGO_URL = "/images/logo.png";

/**
 * Brand logo: circular badge + wordmark. Uses the uploaded logo when one is
 * set in Admin → Business info, otherwise the official DoubleK badge.
 */
export function Logo({
  logoUrl,
  name = "DoubleK Laundry Shop",
  inverted = false,
  showWordmark = true,
  size = 48,
  className,
  priority = false,
}: {
  logoUrl?: string;
  name?: string;
  inverted?: boolean;
  showWordmark?: boolean;
  size?: number;
  className?: string;
  priority?: boolean;
}) {
  const src = logoUrl || DEFAULT_LOGO_URL;
  return (
    <span className={clsx("flex items-center gap-2.5", className)}>
      <Image
        src={src}
        alt={showWordmark ? "" : name}
        width={size}
        height={size}
        priority={priority}
        className={clsx("shrink-0 rounded-full object-contain", inverted && "bg-white p-0.5")}
        style={{ width: size, height: size }}
      />
      {showWordmark && (
        <span className="leading-none">
          <span className={clsx("block font-display text-lg font-bold", inverted ? "text-white" : "text-navy-700")}>Double K</span>
          <span className={clsx("block text-[11px] font-semibold tracking-[0.18em] uppercase", inverted ? "text-brand-200" : "text-brand-600")}>
            Laundry Shop
          </span>
          <span className="sr-only">{name}</span>
        </span>
      )}
    </span>
  );
}
