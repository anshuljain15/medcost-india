"use client";

import Link from "next/link";
import { DataText } from "@/components/ui/DataText";
import { Icon } from "@/components/ui/Icon";
import { Illustration } from "@/components/ui/Illustration";
import { Money, ShortMoney, ShortRange } from "@/components/ui/Money";
import { SourceNote } from "@/components/ui/SourceNote";
import { cx } from "@/components/ui/href";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import type { CheckRow, PriceCheck } from "@/lib/home";
import { ILLUSTRATION_BY_SLUG } from "@/lib/visuals";

// Literal keys, so the i18n check can see them.
const ROW_KEY: Record<CheckRow["label"], string> = {
  cghsGeneral: "home.pcCghsGeneral",
  cghsNabh: "home.pcCghsNabh",
  cghsNonNabh: "home.pcCghsNonNabh",
  typical: "home.pcTypical",
  labs: "home.pcLabs",
  market: "home.pcMarket",
};

function pct(v: number, axis: PriceCheck["axis"]) {
  return Math.max(0, Math.min(100, ((v - axis.min) / (axis.max - axis.min)) * 100));
}

/**
 * The hero "price check" receipt (design-handoff Main.dc.html): one procedure
 * or test with the govt rate as a dot and the typical / market ranges as bands
 * on one shared axis, the lowest price, a link to the full page and the
 * source. The bars are decoration (aria-hidden): every figure is in the text.
 * Re-mounted per item (key), so the bars grow in again on each switch.
 */
export function PriceCheckCard({
  check,
  dates,
  className,
}: {
  check: PriceCheck;
  dates: { hexahealth: string | null; labs: string | null };
  className?: string;
}) {
  const { t, cityName } = useTranslation();
  const illo = ILLUSTRATION_BY_SLUG[check.slug];
  const mid = (check.axis.min + check.axis.max) / 2;
  return (
    <article
      aria-label={t("home.pcAria", { name: check.name })}
      className={cx("relative rounded-[22px] border border-hairline bg-surface p-6 shadow-pop", className)}
    >
      <div className="flex items-center gap-3.5 pr-20">
        {illo && <Illustration eager name={illo} size={60} />}
        <div className="min-w-0">
          <p className="text-footnote font-semibold text-accent-strong">{t("home.pcLabel")}</p>
          <h3 className="font-display text-headline text-label">
            <DataText>{check.name}</DataText>
          </h3>
          <p className="text-footnote text-label-2">
            {check.kind === "surgery" ? t("procedure.meta", { n: check.n }) : t("home.pcScopeTest", { n: check.n })}
          </p>
        </div>
      </div>

      {/* The rubber stamp: decoration only (the source line below says it in words). */}
      <div
        aria-hidden="true"
        className="mc-stamp absolute top-5 right-5 grid size-[4.5rem] -rotate-[14deg] place-items-center rounded-full border-2 border-accent text-center text-[0.625rem] leading-tight font-extrabold text-accent"
      >
        <span className="flex flex-col items-center gap-0.5 px-1">
          <Icon name="check" className="size-4" />
          {t("home.pcStamp")}
        </span>
      </div>

      <dl className="mt-5 space-y-3.5 border-t-[1.5px] border-hairline pt-4">
        {check.rows.map((row) => (
          <div key={row.label} className="space-y-1.5">
            <div className="flex items-baseline gap-2 text-footnote">
              <dt className="whitespace-nowrap text-label-2">{t(ROW_KEY[row.label], { n: row.kind === "band" ? row.n : 0 })}</dt>
              <span aria-hidden="true" className="flex-1 -translate-y-1 border-b-2 border-dotted border-hairline" />
              <dd className="font-semibold text-label">
                {row.kind === "dot" ? <Money value={row.value} /> : <ShortRange low={row.low} high={row.high} />}
              </dd>
            </div>
            <div aria-hidden="true" className="relative h-2.5 rounded-full bg-fill">
              {row.kind === "dot" ? (
                <span
                  className="absolute -top-[3px] size-4 -translate-x-1/2 rounded-full border-[3px] border-surface bg-range-marker"
                  style={{ left: `${pct(row.value, check.axis)}%` }}
                />
              ) : (
                <span
                  className={cx("mc-grow absolute inset-y-0 rounded-full", row.kind === "band" ? "bg-range-band" : "bg-range-band-soft")}
                  style={{
                    left: `${pct(row.low, check.axis)}%`,
                    width: `${Math.max(2, pct(row.high, check.axis) - pct(row.low, check.axis))}%`,
                  }}
                />
              )}
            </div>
          </div>
        ))}
      </dl>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-caption font-normal text-label-3">
        <ShortMoney value={check.axis.min} />
        <ShortMoney value={mid} />
        <ShortMoney value={check.axis.max} />
      </div>

      {check.lowest && (
        <p className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-control bg-accent-soft px-4 py-3 text-footnote text-accent-strong">
          <span>
            {check.lowest.hospital !== undefined
              ? t("home.pcLowestHospital", { name: check.lowest.hospital })
              : t("home.pcLowestCity", { city: cityName(check.lowest.city ?? "") })}
          </span>
          <strong className="text-callout">
            <Money value={check.lowest.value} />
          </strong>
        </p>
      )}

      <Link
        href={check.href}
        className="mc-press mt-4 flex min-h-12 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-callout font-semibold text-inverse-fg hover:opacity-90"
      >
        {check.kind === "surgery" ? t("home.pcCtaHospitals", { n: check.n }) : t("home.pcCtaCities", { n: check.n })}
        <Icon name="arrow-right" className="mc-nudge size-4" />
      </Link>

      <div className="mt-3">
        {check.kind === "surgery" ? (
          <SourceNote
            source="HexaHealth"
            href={check.sourceUrl ?? undefined}
            qualifier={t("source.marketQualifier")}
            date={dates.hexahealth}
            anchor="market-prices"
            compact
          />
        ) : (
          <SourceNote
            source="Tata 1mg Labs, Redcliffe Labs"
            qualifier={t("source.labsQualifier")}
            date={dates.labs}
            anchor="lab-prices"
            compact
          />
        )}
      </div>
      {/* The CGHS dot's own source, when there is one. */}
      {check.rows.some((r) => r.kind === "dot") && (
        <p className="mt-1 text-caption font-normal text-label-3">{t("source.cghs")}</p>
      )}
    </article>
  );
}
