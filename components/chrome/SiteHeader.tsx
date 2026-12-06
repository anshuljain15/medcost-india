"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { SECTIONS, ariaCurrent, focusRouteFor, hasHeroSearch } from "@/lib/nav";
import type { MedicinesMeta } from "@/lib/types";
import { loadHospitalIndex, loadProcedureIndex } from "@/lib/staticData";
import Logo from "./Logo";
import UtilityBar from "./UtilityBar";

// The search sheet and its index code load on first open only; so does the menu.
const SearchSheet = dynamic(() => import("./SearchSheet"), { ssr: false });
const MenuSheet = dynamic(() => import("./MenuSheet"), { ssr: false });

/** Warm the sheet chunk and the two indexes on pointerenter / focus of a search button. */
function prefetchSearch() {
  void import("./SearchSheet");
  void loadProcedureIndex();
  void loadHospitalIndex();
}

// Plain text links. The active section is semibold, in the label colour and
// underlined in accent (never colour alone). Text decoration is remapped, not
// removed, in forced-colors mode.
const NAV_LINK =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-control px-3 text-callout font-medium text-label transition-colors duration-150 hover:text-accent data-active:font-semibold data-active:text-label data-active:underline data-active:decoration-accent data-active:decoration-2 data-active:underline-offset-[10px]";

/**
 * Site header (§2.3–2.5, §7), under the deep-teal UtilityBar. White, no blur, with a hairline under it. From
 * 1024px: logo, the four sections, search (an icon until 1280px, then a
 * pill-shaped button), language and the "Check a bill" pill (from 768px). Below 1024px: logo,
 * search, language (from 640px) and a Menu button that opens MenuSheet with
 * the sections, the tools, language and appearance. Focus routes get the service name, the
 * language switch and a Close (X) back to the section hub, with no nav or
 * search. The header search is left out on pages that open with their own
 * search field (lib/nav.ts HERO_SEARCH_ROUTES).
 *
 * `medicinesDate` (the Jan Aushadhi list date) and `medicinesBrands` (the
 * brand MRP source and its licence), both from a server component, are passed
 * to the search sheet for its medicines footnotes.
 */
export default function SiteHeader({
  medicinesDate,
  medicinesBrands,
}: {
  medicinesDate?: string | null;
  medicinesBrands?: MedicinesMeta["brands"] | null;
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const focus = focusRouteFor(pathname);
  // The sheet is open for the path it was opened on, so any navigation closes it.
  const [sheetPath, setSheetPath] = useState<string | null>(null);
  const [sheetLoaded, setSheetLoaded] = useState(false);
  const sheetOpen = sheetPath !== null && sheetPath === pathname;

  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [menuLoaded, setMenuLoaded] = useState(false);
  const menuOpen = menuPath !== null && menuPath === pathname;

  function openSheet() {
    prefetchSearch();
    setSheetLoaded(true);
    setSheetPath(pathname);
  }

  return (
    <>
      <UtilityBar />
      <header id="site-header" className="sticky top-0 z-40 border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-page items-center gap-2 px-4 md:px-6 lg:h-18">
          {focus ? (
            <>
              <Logo compact />
              <span aria-hidden="true" className="mx-2 h-6 w-px shrink-0 bg-hairline" />
              <span className="min-w-0 truncate text-headline text-label">
                <span className="md:hidden">{t(focus.phoneKey)}</span>
                <span className="hidden md:inline">{t(focus.serviceKey)}</span>
              </span>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <LanguageSwitch />
                <IconButton
                  icon="x"
                  href={focus.closeHref}
                  label={t("nav.close", { section: t(focus.closeLabelKey) })}
                />
              </div>
            </>
          ) : (
            <>
              <Logo />
              <nav aria-label={t("nav.mainLabel")} className="ml-6 hidden lg:flex lg:gap-1">
                {SECTIONS.map((section) => {
                  const current = ariaCurrent(pathname, section.href, section.match);
                  return (
                    <Link
                      key={section.key}
                      href={section.href}
                      aria-current={current}
                      data-active={current ? "" : undefined}
                      className={NAV_LINK}
                    >
                      {t(section.navKey)}
                    </Link>
                  );
                })}
              </nav>
              <div className="ml-auto flex items-center gap-1">
                {!hasHeroSearch(pathname) && (
                  <span className="contents" onPointerEnter={prefetchSearch} onFocus={prefetchSearch}>
                    <IconButton icon="search" label={t("nav.search")} className="xl:hidden" onClick={openSheet} />
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={openSheet}
                      className="hidden h-11 w-60 items-center gap-2 rounded-full border border-hairline bg-surface-2 px-4 text-callout text-label-2 transition-colors duration-150 hover:border-accent xl:inline-flex"
                    >
                      <Icon name="search" className="size-5 shrink-0" />
                      <span className="truncate">{t("nav.searchButton")}</span>
                    </button>
                  </span>
                )}
                <span className="hidden sm:contents">
                  <LanguageSwitch />
                </span>
                {/* The design's header CTA: the hospital quote and bill checker. */}
                <Link
                  href="/check-quote"
                  prefetch={false}
                  className="mc-press ml-1 hidden min-h-11 items-center whitespace-nowrap rounded-full bg-accent px-5 text-callout font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover md:inline-flex"
                >
                  {t("nav.ctaCheck")}
                </Link>
                <IconButton
                  icon="menu"
                  label={t("menu.open")}
                  className="lg:hidden"
                  onClick={() => {
                    setMenuLoaded(true);
                    setMenuPath(pathname);
                  }}
                />
              </div>
            </>
          )}
        </div>
      </header>
      {menuLoaded && <MenuSheet open={menuOpen} onClose={() => setMenuPath(null)} />}
      {sheetLoaded && (
        <SearchSheet
          open={sheetOpen}
          onClose={() => setSheetPath(null)}
          medicinesDate={medicinesDate}
          medicinesBrands={medicinesBrands}
        />
      )}
    </>
  );
}
