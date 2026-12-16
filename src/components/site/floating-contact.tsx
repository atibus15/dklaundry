import { Phone } from "lucide-react";

function MessengerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78a.8.8 0 0 0 1.12.71l1.98-.87c.17-.08.36-.09.53-.04.91.25 1.88.38 2.91.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2Zm6 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75c.21.16.51.16.72 0l3.16-2.4c.42-.32.97.18.69.63Z" />
    </svg>
  );
}

/** Floating call + Messenger buttons (bottom-right on all public pages). */
export function FloatingContact({ phoneHref, messengerHref }: { phoneHref: string; messengerHref: string }) {
  return (
    <div className="no-print fixed right-4 bottom-4 z-40 flex flex-col gap-3 sm:right-6 sm:bottom-6">
      <a
        href={messengerHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-[#00B2FF] to-[#006AFF] text-white shadow-lift transition hover:scale-105"
        aria-label="Message us on Facebook Messenger"
        title="Message us on Messenger"
      >
        <MessengerIcon className="size-6" />
      </a>
      <a
        href={phoneHref}
        className="flex size-13 items-center justify-center rounded-full bg-navy-700 text-white shadow-lift transition hover:scale-105"
        aria-label="Call us"
        title="Call us"
      >
        <Phone className="size-5" aria-hidden="true" />
      </a>
    </div>
  );
}

export { MessengerIcon };
