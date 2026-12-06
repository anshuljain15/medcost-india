"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { focusRouteFor } from "@/lib/nav";

const LINK = "inline-flex min-h-9 items-center hover:text-inverse-fg hover:underline underline-offset-4";

/**
 * The thin deep-teal bar above the header (design-handoff Main.dc.html): the
 * emergency numbers on every page, plus "How we get prices" and "Share your
 * bill" from 640px. Not sticky (only the header is), and left out on focus
 * routes, which keep their slim chrome.
 */
export default function UtilityBar() {
  const pathname = usePathname();
  const { t } = useTranslation();
  if (focusRouteFor(pathname)) return null;
  return (
    <div id="site-utility" className="on-inverse text-footnote">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-1.5 md:px-6">
        <p className="flex items-center gap-2 py-1.5">
          <Icon name="phone" className="size-4 shrink-0" />
          <span>{t("footer.emergency")}</span>
        </p>
        <nav aria-label={t("nav.utilityLabel")} className="hidden items-center gap-5 sm:flex">
          <Link href="/methodology" prefetch={false} className={LINK}>
            {t("nav.methodology")}
          </Link>
          <Link href="/share-bill" prefetch={false} className={LINK}>
            {t("nav.shareBill")}
          </Link>
        </nav>
      </div>
    </div>
  );
}
