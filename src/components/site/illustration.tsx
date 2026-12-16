import clsx from "clsx";

/**
 * Brand illustration used where no photo has been uploaded yet
 * (Admin → Homepage lets the owner upload real shop photography).
 */
export function LaundryIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 420" className={clsx("h-auto w-full", className)} role="img" aria-label="Illustration of a washing machine and folded laundry">
      <defs>
        <linearGradient id="il-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E0F2FE" />
          <stop offset="1" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id="il-machine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F1F5F9" />
        </linearGradient>
        <linearGradient id="il-water" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7DD3FC" />
          <stop offset="1" stopColor="#0284C7" />
        </linearGradient>
        <clipPath id="il-drum">
          <circle cx="210" cy="232" r="62" />
        </clipPath>
      </defs>
      <circle cx="240" cy="210" r="196" fill="url(#il-bg)" />
      {/* bubbles */}
      <g fill="#fff" opacity=".85">
        <circle cx="88" cy="120" r="14" />
        <circle cx="118" cy="86" r="7" />
        <circle cx="398" cy="96" r="10" />
        <circle cx="420" cy="140" r="5" />
        <circle cx="70" cy="300" r="6" />
      </g>
      {/* machine */}
      <rect x="110" y="104" width="200" height="250" rx="26" fill="url(#il-machine)" stroke="#CBD5E1" strokeWidth="2" />
      <rect x="110" y="104" width="200" height="52" rx="26" fill="#0C4A6E" />
      <rect x="110" y="130" width="200" height="26" fill="#0C4A6E" />
      <circle cx="140" cy="130" r="8" fill="#38BDF8" />
      <circle cx="166" cy="130" r="8" fill="#7DD3FC" />
      <rect x="226" y="122" width="62" height="16" rx="8" fill="#082F49" />
      <rect x="232" y="127" width="30" height="6" rx="3" fill="#38BDF8" />
      <circle cx="210" cy="232" r="78" fill="#E2E8F0" />
      <circle cx="210" cy="232" r="68" fill="#fff" stroke="#94A3B8" strokeWidth="3" />
      <g clipPath="url(#il-drum)">
        <rect x="140" y="160" width="140" height="150" fill="#F0F9FF" />
        <path d="M140 240c22-14 44 14 70 0s48-14 70 0v80H140z" fill="url(#il-water)" opacity=".9" />
        <circle cx="186" cy="214" r="8" fill="#fff" opacity=".9" />
        <circle cx="232" cy="206" r="5" fill="#fff" opacity=".9" />
        <circle cx="214" cy="224" r="3.5" fill="#fff" opacity=".9" />
      </g>
      <path d="M168 190a60 60 0 0 1 32-22" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".9" />
      {/* folded stack */}
      <g>
        <rect x="292" y="300" width="128" height="26" rx="8" fill="#0C4A6E" />
        <rect x="300" y="276" width="114" height="26" rx="8" fill="#38BDF8" />
        <rect x="306" y="252" width="104" height="26" rx="8" fill="#fff" stroke="#BAE6FD" strokeWidth="2" />
        <rect x="312" y="228" width="92" height="26" rx="8" fill="#7DD3FC" />
        <path d="M300 289h114M292 313h128" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      </g>
      {/* sparkle */}
      <g fill="#38BDF8">
        <path d="M392 196l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" />
        <path d="M86 218l3.5 8 8 3.5-8 3.5-3.5 8-3.5-8-8-3.5 8-3.5z" opacity=".8" />
      </g>
      <rect x="96" y="352" width="340" height="10" rx="5" fill="#0C4A6E" opacity=".08" />
    </svg>
  );
}
