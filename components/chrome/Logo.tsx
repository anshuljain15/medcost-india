"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/**
 * The logo mark (§5.2, Dec 2026): a 28px rounded accent square with the
 * accent-fg rupee sign and a small plus at its shoulder (price first, medical
 * second). Same geometry as app/icon.svg.
 */
function LogoMark() {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-control bg-accent text-accent-fg">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 32 32"
        width={28}
        height={28}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="size-7"
      >
        <g transform="translate(5 5.5) scale(.86)" strokeWidth={2.6}>
          <path d="M6 3h12" />
          <path d="M6 8h12" />
          <path d="m6 13 8.5 8" />
          <path d="M6 13h3" />
          <path d="M9 13c6.667 0 6.667-10 0-10" />
        </g>
        <path d="M25 4.5v5M22.5 7h5" strokeWidth={2} opacity={0.65} />
      </svg>
    </span>
  );
}

/**
 * Home link: mark + "MedCost India" (wordmark in the heading serif). The accessible name is nav.homeLink, so
 * the wordmark itself is aria-hidden. `compact` (focus mode) shows the
 * wordmark only from 768px.
 */
export default function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <Link
      href="/"
      aria-label={t("nav.homeLink")}
      className="-ml-1 flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-control px-1 text-label"
    >
      <LogoMark />
      <span aria-hidden="true" translate="no" className={compact ? "hidden font-display text-title3 md:inline" : "font-display text-title3"}>
        MedCost <span className="font-normal text-label-2">India</span>
      </span>
    </Link>
  );
}
