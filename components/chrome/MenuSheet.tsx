"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { Sheet } from "@/components/ui/Sheet";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { SECTIONS, ariaCurrent } from "@/lib/nav";

const TOOLS: { href: string; labelKey: string; icon: IconName }[] = [
  { href: "/check-quote", labelKey: "nav.checkQuote", icon: "receipt" },
  { href: "/check-bill", labelKey: "nav.checkBill", icon: "pill" },
  { href: "/kendras", labelKey: "nav.kendras", icon: "store" },
  { href: "/share-bill", labelKey: "nav.shareBill", icon: "share" },
  { href: "/methodology", labelKey: "nav.methodology", icon: "source" },
];

const ROW =
  "flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-label transition-colors duration-150 hover:bg-surface-2 data-active:bg-accent-soft data-active:text-accent-strong";

/**
 * The phone and tablet menu (below 1024px, where the header has no room for
 * the section nav): the four sections with a line each, the check and share
 * tools, then language and appearance. A native <dialog> through Sheet, so
 * focus is trapped and Escape closes it. Any navigation closes it (the header
 * keeps it open only for the path it was opened on).
 */
export default function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  return (
    <Sheet open={open} onClose={onClose} label={t("menu.title")}>
      <nav aria-label={t("nav.mainLabel")} className="space-y-6 pt-1">
        <div>
          <h3 className="px-3 pb-1 text-footnote font-semibold text-label-2">{t("menu.sectionsHeading")}</h3>
          <ul>
            {SECTIONS.map((s) => {
              const current = ariaCurrent(pathname, s.href, s.match);
              return (
                <li key={s.key}>
                  <Link href={s.href} aria-current={current} data-active={current ? "" : undefined} className={ROW} onClick={onClose}>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
                      <Icon name={s.icon} className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-title3">{t(s.navKey)}</span>
                      <span className="block text-footnote text-label-2">{t(s.descKey)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <h3 className="px-3 pb-1 text-footnote font-semibold text-label-2">{t("menu.toolsHeading")}</h3>
          <ul>
            {TOOLS.map((tool) => {
              const current = ariaCurrent(pathname, tool.href, []);
              return (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    prefetch={false}
                    aria-current={current}
                    data-active={current ? "" : undefined}
                    className={ROW}
                    onClick={onClose}
                  >
                    <Icon name={tool.icon} className="size-5 shrink-0 text-label-2" />
                    <span className="text-body">{t(tool.labelKey)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-hairline px-3 pt-5">
          <h3 className="pb-3 text-footnote font-semibold text-label-2">{t("menu.settingsHeading")}</h3>
          <div className="flex flex-wrap items-end gap-4">
            <LanguageSwitch />
            <div className="min-w-56 flex-1">
              <ThemeSwitch />
            </div>
          </div>
        </div>
      </nav>
    </Sheet>
  );
}
