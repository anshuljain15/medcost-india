"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { HomeHero } from "@/components/home/HomeHero";
import { StatsStrip } from "@/components/home/StatsStrip";
import { DataText } from "@/components/ui/DataText";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Illustration, type IllustrationName } from "@/components/ui/Illustration";
import { Money, MoneyRange } from "@/components/ui/Money";
import { PillGroup } from "@/components/ui/PillGroup";
import { PrivacyNote } from "@/components/ui/PrivacyNote";
import { SourceNote } from "@/components/ui/SourceNote";
import { cx } from "@/components/ui/href";
import type { CityGap, PopularCard, PriceCheck } from "@/lib/home";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { ILLUSTRATION_BY_SLUG } from "@/lib/visuals";

/** The only data the home page needs, all computed on the server (app/page.tsx, lib/home.ts). */
export type HomeCounts = {
  procedures: number;
  hospitals: number;
  cities: number;
  medicines: number;
  tests: number;
  testCities: number;
};

/** An illustrated "Treatments & tests" tile: a data name (never translated) and its kind. */
export type HomeTile = {
  href: string;
  name: string;
  illustration: IllustrationName;
  kind: "ortho" | "eye" | "heart" | "laparoscopic" | "scan" | "lab";
};

export type HomeData = {
  counts: HomeCounts;
  checks: PriceCheck[];
  gap: CityGap | null;
  cards: PopularCard[];
  tiles: HomeTile[];
  /** Hospitals with a price for knee replacement (the story's first bullet). */
  kneeHospitals: number;
  testCities: string[];
  partialTests: Record<string, string[]>;
  dates: { hexahealth: string | null; labs: string | null };
  medicinesDate: string | null;
};

// "2,684": Latin digits with Indian grouping in both locales (formatINR does the same).
const COUNT = new Intl.NumberFormat("en-IN");

// Literal keys, so the i18n check can see them.
const TILE_KIND: Record<HomeTile["kind"], string> = {
  ortho: "home.kindOrtho",
  eye: "home.kindEye",
  heart: "home.kindHeart",
  laparoscopic: "home.kindLaparoscopic",
  scan: "home.kindScan",
  lab: "home.kindLab",
};

// The public lists every price on the site comes from (names, not translated).
const SOURCES = [
  "CGHS",
  "NPPA",
  "Jan Aushadhi (PMBJP)",
  "NABH",
  "HexaHealth",
  "Tata 1mg Labs",
  "Redcliffe Labs",
  "WhatsTheCost",
  "Practo",
];

// The six directory cities on the home grid (slugs; names from cities.*).
const CITIES = ["bangalore", "delhi", "mumbai", "chennai", "hyderabad", "pune"];

const BAND = "mx-auto max-w-page px-4 md:px-6";
const CARD = "rounded-card border border-hairline bg-surface";
const LINK = "inline-flex min-h-11 items-center gap-1 text-callout font-semibold text-accent underline-offset-4 hover:underline";
const PILL =
  "mc-press inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-callout font-semibold transition-colors duration-150";

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("text-footnote font-semibold text-accent-strong", className)}>{children}</p>;
}

function SectionHead({ id, title, lead, action }: { id: string; title: string; lead?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[44rem] space-y-2">
        <h2 id={id} className="text-title1 text-label text-balance">
          {title}
        </h2>
        {lead && <p className="text-body text-label-2">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

/** "Popular prices" card: name, range, the govt rate and the source. */
function PriceCard({ card, dates }: { card: PopularCard; dates: HomeData["dates"] }) {
  const { t, cityName } = useTranslation();
  const illo = ILLUSTRATION_BY_SLUG[card.slug];
  const surgery = card.kind === "surgery";
  return (
    <article className={cx(CARD, "mc-lift flex flex-col gap-4 p-6 shadow-card")}>
      <div className="flex items-start justify-between gap-2">
        {illo ? <Illustration name={illo} size={64} className="mc-hop" /> : <span />}
        <div className="flex flex-col items-end gap-1.5 text-right">
          <span
            className={cx(
              "rounded-full px-2.5 py-1 text-caption",
              surgery ? "bg-highlight-soft text-highlight-strong" : "bg-accent-soft text-accent-strong"
            )}
          >
            {surgery ? t("home.kindSurgery") : card.slug === "cbc" ? t("home.kindLab") : t("home.kindScan")}
          </span>
          <span className="text-caption font-normal text-label-2">
            {surgery ? cityName("bangalore") : t("home.scopeCities", { n: card.cityCount })}
          </span>
        </div>
      </div>
      <h3 className="min-h-[3.25rem] font-display text-headline text-label">
        <DataText>{card.name}</DataText>
      </h3>
      <div>
        <p className="text-footnote text-label-2">{surgery ? t("home.cardMarket") : t("home.cardLabRange")}</p>
        <p className="text-title3 font-extrabold text-label tabular-nums">
          <MoneyRange low={card.low} high={card.high} />
        </p>
      </div>
      <div className="flex items-baseline justify-between gap-3 rounded-control bg-surface-2 px-3.5 py-2.5 text-footnote">
        <span className="text-label-2">{surgery ? t("home.cardGovGeneral") : t("home.cardGovNabh")}</span>
        <strong className="text-right text-label">{card.gov !== null ? <Money value={card.gov} /> : t("home.cardNoMatch")}</strong>
      </div>
      <div className="flex-1">
        {surgery ? (
          <SourceNote
            source="HexaHealth"
            href={card.sourceUrl ?? undefined}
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
        {card.gov !== null && <p className="mt-1 text-caption font-normal text-label-3">{t("source.cghs")}</p>}
      </div>
      <Link
        href={card.href}
        className={cx(PILL, "border-[1.5px] border-accent text-accent hover:bg-accent hover:text-accent-fg")}
        aria-label={`${t("home.cardCompare")}: ${card.name}`}
      >
        {t("home.cardCompare")}
        <Icon name="arrow-right" className="mc-nudge size-4" />
      </Link>
    </article>
  );
}

/** One of the four section cards ("What do you need a price for?"). */
function SectionCard({ href, icon, title, body, count }: { href: string; icon: IconName; title: string; body: string; count: string }) {
  return (
    <Link href={href} className={cx(CARD, "mc-lift group flex flex-col gap-3 p-6")}>
      <span className="mc-hop grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
        <Icon name={icon} className="size-7" />
      </span>
      <span className="font-display text-title3 text-label group-hover:text-accent">{title}</span>
      <span className="text-callout text-label-2">{body}</span>
      <span className="mt-auto pt-2 text-footnote font-semibold text-accent tabular-nums">
        {count} <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-fg">
          {n}
        </span>
        <h3 className="font-display text-title3 text-label">{title}</h3>
      </div>
      <p className="text-callout text-label-2">{body}</p>
    </>
  );
}

function Right({ icon, title, body, href, link }: { icon: IconName; title: string; body: string; href: string; link: string }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="grid size-12 place-items-center rounded-2xl bg-surface text-highlight-strong shadow-card">
        <Icon name={icon} className="size-6" />
      </span>
      <h3 className="font-display text-title3 text-label">{title}</h3>
      <p className="text-callout text-label-2">{body}</p>
      <Link href={href} className={LINK}>
        {link} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

/**
 * Home (design-handoff/Main.dc.html). In order: the hero (search + price-check
 * receipt), the teal stats strip, illustrated treatments & tests, popular price
 * cards, the four sections, how it works, why it matters, the two checkers,
 * know your rights, share a bill, the sources and the city grid. Every price
 * block carries its SourceNote; every figure comes from the server.
 */
export default function HomeView({ data }: { data: HomeData }) {
  const { t, cityName } = useTranslation();
  const uid = useId();
  const { counts, cards, dates } = data;
  const [filter, setFilter] = useState<"all" | "surgery" | "test">("all");
  const p = COUNT.format(counts.procedures);
  const h = COUNT.format(counts.hospitals);
  const c = COUNT.format(counts.cities);
  const m = COUNT.format(counts.medicines);
  const n = COUNT.format(counts.tests);
  const tc = COUNT.format(counts.testCities);
  const shown = filter === "all" ? cards : cards.filter((card) => card.kind === filter);
  const [storyBefore, storyAfter = ""] = t("home.storyTitle", { accent: "\u0000" }).split("\u0000");

  return (
    <>
      <HomeHero
        checks={data.checks}
        gap={data.gap}
        testCities={data.testCities}
        partialTests={data.partialTests}
        dates={dates}
        medicinesDate={data.medicinesDate}
      />

      <StatsStrip
        hospitals={counts.hospitals}
        cities={counts.cities}
        medicines={counts.medicines}
        tests={counts.tests}
        testCities={counts.testCities}
        treatments={counts.procedures}
      />

      {/* Treatments & tests, illustrated */}
      <section aria-labelledby="home-tiles" className={cx(BAND, "pt-16 pb-4 md:pt-20")}>
        <SectionHead
          id="home-tiles"
          title={t("home.tilesHeading")}
          lead={t("home.tilesLead")}
          action={
            <Link href="/procedures" className={LINK}>
              {t("home.tilesAll", { p })} <span aria-hidden="true">→</span>
            </Link>
          }
        />
        <ul className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-8">
          {data.tiles.map((tile) => (
            <li key={tile.href}>
              <Link href={tile.href} className={cx(CARD, "mc-lift flex h-full flex-col items-center gap-2 px-3 pt-5 pb-4 text-center")}>
                <Illustration name={tile.illustration} size={88} className="mc-hop" />
                <span className="text-callout font-semibold text-label">
                  <DataText>{tile.name}</DataText>
                </span>
                <span className="text-caption font-normal text-label-2">{t(TILE_KIND[tile.kind])}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Popular prices */}
      <section aria-labelledby="home-prices" className={cx(BAND, "pt-14 pb-10 md:pt-16")}>
        <SectionHead
          id="home-prices"
          title={t("home.pricesHeading")}
          lead={t("home.pricesLead")}
          action={
            <PillGroup
              name={`${uid}-filter`}
              legend={t("home.filterLegend")}
              options={[
                { value: "all", label: t("home.filterAll") },
                { value: "surgery", label: t("home.filterSurgery") },
                { value: "test", label: t("home.filterTests") },
              ]}
              value={filter}
              onChange={setFilter}
            />
          }
        />
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((card) => (
            <PriceCard key={card.slug} card={card} dates={dates} />
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/procedures" className={cx(PILL, "border border-control bg-surface text-label hover:border-accent")}>
            {t("home.allTreatments", { p })}
          </Link>
          <Link href="/tests" className={cx(PILL, "border border-control bg-surface text-label hover:border-accent")}>
            {t("home.allTests", { n })}
          </Link>
        </div>
      </section>

      {/* The four sections */}
      <section aria-labelledby="home-sections" className={cx(BAND, "py-14 md:py-16")}>
        <h2 id="home-sections" className="text-title1 text-label">
          {t("home.sectionsHeading")}
        </h2>
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <SectionCard href="/procedures" icon="stethoscope" title={t("home.tileTreatmentTitle")} body={t("home.tileTreatmentBody", { p })} count={t("home.countTreatment", { p })} />
          <SectionCard href="/tests" icon="test-tube" title={t("home.tileTestsTitle")} body={t("home.tileTestsBody", { c: tc })} count={t("home.countTests", { n, c: tc })} />
          <SectionCard href="/medicines" icon="pill" title={t("home.tileMedicinesTitle")} body={t("home.tileMedicineBody")} count={t("home.countMedicines", { m })} />
          <SectionCard href="/hospitals" icon="hospital" title={t("home.tileHospitalsTitle")} body={t("home.tileHospitalsBody")} count={t("home.moreHospitalsSub", { h, c })} />
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="home-how" className="bg-surface-2">
        <div className={cx(BAND, "py-16 md:py-20")}>
          <div className="text-center">
            <Eyebrow>{t("home.howHeading")}</Eyebrow>
            <h2 id="home-how" className="mt-2 text-title1 text-label">
              {t("home.howTitle")}
            </h2>
          </div>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            <li className={cx(CARD, "mc-lift flex flex-col gap-4 p-6")}>
              <div aria-hidden="true" className="flex h-36 flex-col justify-center gap-2 rounded-control bg-accent-soft p-4">
                <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-footnote text-label shadow-thumb">
                  <Icon name="search" className="size-4 text-label-2" />
                  MRI brain
                </div>
                <div className="rounded-lg bg-surface px-3 py-1.5 text-caption font-normal text-label">MRI brain (without contrast)</div>
                <div lang="hi" className="rounded-lg bg-surface px-3 py-1.5 text-caption font-normal text-label">
                  एमआरआई ब्रेन
                </div>
              </div>
              <Step n={1} title={t("home.step1Title")} body={t("home.step1Body")} />
            </li>
            <li className={cx(CARD, "mc-lift flex flex-col gap-4 p-6")}>
              <div aria-hidden="true" className="flex h-36 flex-col justify-center gap-3 rounded-control bg-accent-soft p-4">
                <div className="relative h-2 rounded-full bg-surface">
                  <span className="absolute -top-1 left-[18%] size-4 rounded-full border-[3px] border-surface bg-range-marker" />
                </div>
                <div className="relative h-2 rounded-full bg-surface">
                  <span className="mc-grow absolute inset-y-0 left-[24%] w-[30%] rounded-full bg-range-band" />
                </div>
                <div className="relative h-2 rounded-full bg-surface">
                  <span className="mc-grow absolute inset-y-0 left-[22%] w-[68%] rounded-full bg-range-band-soft" />
                </div>
                <div className="flex flex-wrap gap-x-3 text-caption font-normal text-label-2">
                  <span>● {t("home.howMiniGov")}</span>
                  <span>{t("home.howMiniTypical")}</span>
                  <span>{t("home.howMiniMarket")}</span>
                </div>
              </div>
              <Step n={2} title={t("home.step2Title")} body={t("home.step2Body")} />
            </li>
            <li className={cx(CARD, "mc-lift flex flex-col gap-4 p-6")}>
              <div aria-hidden="true" className="flex h-36 flex-col justify-center gap-2.5 rounded-control bg-accent-soft p-4 text-footnote text-label">
                {(
                  [
                    [t("home.howMiniRoom"), true],
                    [t("home.howMiniImplant"), false],
                    [t("home.howMiniMeds"), true],
                  ] as const
                ).map(([label, ok]) => (
                  <div key={label} className="flex items-center justify-between rounded-lg bg-surface px-3 py-1.5">
                    <span>{label}</span>
                    <span className={cx("inline-flex items-center gap-1 font-semibold", ok ? "text-accent-strong" : "text-warn-fg")}>
                      <Icon name={ok ? "check" : "alert"} className="size-3.5" />
                      {ok ? t("home.howMiniOk") : t("home.howMiniAsk")}
                    </span>
                  </div>
                ))}
              </div>
              <Step n={3} title={t("home.step3Title")} body={t("home.step3Body")} />
            </li>
          </ol>
        </div>
      </section>

      {/* Why it matters */}
      <section aria-labelledby="home-story" className={cx(BAND, "grid items-center gap-12 py-16 md:py-20 lg:grid-cols-2")}>
        <div className="flex justify-center">
          <Illustration name="savings-story" size={520} alt={t("home.storyAlt")} className="h-auto w-full max-w-[520px]" />
        </div>
        <div className="flex flex-col gap-5">
          <Eyebrow>{t("home.storyEyebrow")}</Eyebrow>
          <h2 id="home-story" className="text-title1 text-label text-balance">
            {storyBefore}
            <span className="text-accent">{t("home.storyAccent")}</span>
            {storyAfter}
          </h2>
          <p className="text-body text-label-2">{t("home.storyBody")}</p>
          <ul className="space-y-3 text-body text-label">
            {[t("home.storyB1", { n: data.kneeHospitals }), t("home.storyB2"), t("home.storyB3")].map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
                  <Icon name="check" className="size-4" />
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/check-quote" className={cx(PILL, "bg-accent text-accent-fg hover:bg-accent-hover")}>
              {t("home.storyCtaQuote")}
            </Link>
            <Link href="/medicines" className={cx(PILL, "border border-control bg-surface text-label hover:border-accent")}>
              {t("home.storyCtaMedicine")}
            </Link>
          </div>
        </div>
      </section>

      {/* The two checkers */}
      <section aria-labelledby="home-tools" className={cx(BAND, "grid gap-8 pb-16 md:pb-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
        <div className="flex flex-col justify-center gap-4">
          <Eyebrow>{t("home.toolsEyebrow")}</Eyebrow>
          <h2 id="home-tools" className="text-title1 text-label text-balance">
            {t("home.toolsTitle")}
          </h2>
          <p className="text-body text-label-2">{t("home.checkLead")}</p>
          <PrivacyNote>{t("home.actionPrivate")}</PrivacyNote>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Link href="/check-quote" className="mc-lift flex flex-col gap-3 rounded-card bg-accent p-7 text-accent-fg">
            <span className="grid size-12 place-items-center rounded-2xl bg-accent-fg/15">
              <Icon name="clipboard" className="size-6" />
            </span>
            <span className="font-display text-title3">{t("nav.checkQuote")}</span>
            <span className="text-callout">{t("home.toolQuoteBody")}</span>
            <span className="mt-auto pt-3 text-callout font-semibold">
              {t("home.toolQuoteCta")} <span aria-hidden="true">→</span>
            </span>
          </Link>
          <Link href="/check-bill" className="on-inverse mc-lift flex flex-col gap-3 rounded-card p-7">
            <span className="grid size-12 place-items-center rounded-2xl bg-fill text-highlight">
              <Icon name="receipt" className="size-6" />
            </span>
            <span className="font-display text-title3 text-label">{t("home.toolBillTitle")}</span>
            <span className="text-callout">{t("home.tileBillBody")}</span>
            <span className="mt-auto pt-3 text-callout font-semibold text-highlight">
              {t("home.toolBillCta")} <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </section>

      {/* Know your rights */}
      <section aria-labelledby="home-rights" className="bg-highlight-soft">
        <div className={cx(BAND, "py-14 md:py-16")}>
          <h2 id="home-rights" className="text-title2 text-label">
            {t("home.rightsHeading")}
          </h2>
          <div className="mt-8 grid gap-10 md:grid-cols-3">
            <Right icon="receipt" title={t("home.rightsBillTitle")} body={t("quote.rights")} href="/check-quote" link={t("home.rightsBillLink")} />
            <Right icon="indian-rupee" title={t("procedure.cghsWhat")} body={t("quote.cghsExplain")} href="/rates" link={t("home.rightsCghsLink")} />
            <Right icon="info" title={t("home.rightsAdviceTitle")} body={t("home.rightsAdviceBody")} href="/methodology" link={t("nav.methodology")} />
          </div>
        </div>
      </section>

      {/* Share a bill */}
      <section aria-labelledby="home-share" className={cx(BAND, "pt-16 pb-8")}>
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[24px] border border-hairline bg-surface-2 p-8 md:p-10">
          <div className="max-w-[40rem] space-y-2">
            <h2 id="home-share" className="text-title2 text-label">
              {t("home.ctaHeading")}
            </h2>
            <p className="text-body text-label-2">{t("home.shareBody")}</p>
          </div>
          <Link href="/share-bill" className={cx(PILL, "bg-accent text-accent-fg hover:bg-accent-hover")}>
            <Icon name="users" className="size-5" />
            {t("home.shareCta")}
          </Link>
        </div>
      </section>

      {/* Where the prices come from */}
      <section aria-labelledby="home-sources" className={cx(BAND, "py-12 text-center")}>
        <h2 id="home-sources" className="text-headline text-label-2">
          {t("home.sourcesHeading")}
        </h2>
        <ul className="mx-auto mt-5 flex max-w-4xl flex-wrap justify-center gap-3">
          {SOURCES.map((s) => (
            <li key={s} className="rounded-full border border-hairline bg-surface px-4 py-2 text-callout font-semibold text-label-2">
              <DataText>{s}</DataText>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-5 max-w-[64ch] text-footnote text-label-2 tabular-nums">{t("home.coverage", { p, n, tc, m, h, c })}</p>
        <Link href="/methodology" className={cx(LINK, "mt-2")}>
          {t("home.sourcesLink")} <span aria-hidden="true">→</span>
        </Link>
      </section>

      {/* Hospitals by city */}
      <section aria-labelledby="home-cities" className="border-t border-hairline">
        <div className={cx(BAND, "py-12")}>
          <h2 id="home-cities" className="text-title2 text-label">
            {t("home.citiesHeading")}
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CITIES.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/hospitals/${slug}`}
                  prefetch={false}
                  className="flex min-h-14 items-center gap-2.5 rounded-control border border-hairline bg-surface px-4 text-callout font-semibold text-label hover:border-accent hover:text-accent"
                >
                  <Icon name="map-pin" className="size-5 shrink-0 text-accent" />
                  {cityName(slug)}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/hospitals" className={cx(LINK, "mt-4")}>
            {t("home.citiesAll", { c })} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </>
  );
}
