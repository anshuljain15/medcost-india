"use client";

import Link from "next/link";
import UniversalSearch from "@/components/search/UniversalSearch";
import { DataText } from "@/components/ui/DataText";
import { type IconName } from "@/components/ui/Icon";
import { Spot } from "@/components/ui/Spot";
import { HeroArt } from "@/components/HeroArt";
import { PrivacyNote } from "@/components/ui/PrivacyNote";
import { TaskTile } from "@/components/ui/TaskTile";
import { cx } from "@/components/ui/href";
import { useTranslation } from "@/lib/i18n/LanguageProvider";

/** The only data the home page needs: counts, computed on the server. */
export type HomeCounts = {
  procedures: number;
  hospitals: number;
  cities: number;
  medicines: number;
  tests: number;
  testCities: number;
};

/** A popular page: its data name (never translated) and which section it is in. */
export type PopularLink = { href: string; name: string; kind: "test" | "surgery" | "medicine" };

// "2,684": Latin digits with Indian grouping in both locales (formatINR does the same).
const COUNT = new Intl.NumberFormat("en-IN");

// Literal keys, so the i18n check can see them.
const KIND_KEY: Record<PopularLink["kind"], string> = {
  test: "home.kindTest",
  surgery: "home.kindSurgery",
  medicine: "home.kindMedicine",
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

const BAND = "mx-auto max-w-page px-4 md:px-6";
const SECTION_Y = "py-14 md:py-20";

function SectionTitle({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="mb-8 text-center md:mb-12">
      <h2 id={id} className="text-title1 text-label text-balance">
        {title}
      </h2>
      {lead && <p className="mx-auto mt-3 max-w-[56ch] text-body text-label-2">{lead}</p>}
    </div>
  );
}

/** One of the four sections: icon, serif name, one line, a coverage count. The whole card is the link. */
function SectionCard({ href, icon, title, body, count }: { href: string; icon: IconName; title: string; body: string; count: string }) {
  return (
    <div className="group relative flex flex-col rounded-card border border-hairline bg-surface p-6 shadow-card transition-[box-shadow,border-color] duration-250 ease-standard hover:border-control hover:shadow-card-hover has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus">
      <Spot icon={icon} className="-ml-2" />
      <h3 className="mt-4 text-title3 text-label group-hover:text-accent">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none">
          {title}
        </Link>
      </h3>
      <p className="mt-2 text-callout text-label-2">{body}</p>
      <p className="mt-auto pt-5 text-footnote font-semibold tabular-nums text-label-2">{count}</p>
    </div>
  );
}

/**
 * Home (§6 "/"), in the order of a shop front: a warm hero band with the
 * serif headline, one lead line and the big search; the four sections as
 * cards; "How MedCost works" in three steps; popular pages; the checkers; and
 * the public lists the prices come from. No prices on this page, so no price
 * block needs a SourceNote; each linked page carries its own.
 */
export default function HomeView({
  counts,
  popular,
  medicinesDate,
}: {
  counts: HomeCounts;
  popular: PopularLink[];
  /** The Jan Aushadhi list date (MedicinesMeta.janAushadhi.snapshotDate), for the search footer. */
  medicinesDate: string | null;
}) {
  const { t } = useTranslation();
  const p = COUNT.format(counts.procedures);
  const h = COUNT.format(counts.hospitals);
  const c = COUNT.format(counts.cities);
  const m = COUNT.format(counts.medicines);
  const n = COUNT.format(counts.tests);
  const tc = COUNT.format(counts.testCities);

  const steps: { icon: IconName; title: string; body: string }[] = [
    { icon: "search", title: t("home.step1Title"), body: t("home.step1Body") },
    { icon: "scale", title: t("home.step2Title"), body: t("home.step2Body") },
    { icon: "receipt", title: t("home.step3Title"), body: t("home.step3Body") },
  ];

  return (
    <>
      <section aria-labelledby="home-title" className="border-b border-hairline bg-surface-2">
        {/* Centred and text-only on phones (the search stays above the fold);
            from 1024px the words sit left and the illustration right. */}
        <div className={cx(BAND, "grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12")}>
          <div className="text-center lg:text-left">
            <h1 id="home-title" className="mx-auto max-w-[20ch] text-display text-label text-balance lg:mx-0">
              {t("home.title")}
            </h1>
            <p className="mx-auto mt-5 max-w-[52ch] text-lead text-label-2 lg:mx-0">{t("home.lead")}</p>
            <div className="mx-auto mt-8 max-w-2xl text-left md:mt-10 lg:mx-0">
              <UniversalSearch variant="hero" homeHero medicinesDate={medicinesDate} />
            </div>
          </div>
          <HeroArt className="mx-auto hidden max-w-md lg:block" />
        </div>
      </section>

      <div className={BAND}>
        <section aria-labelledby="home-sections" className={SECTION_Y}>
          <SectionTitle id="home-sections" title={t("home.sectionsHeading")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            <SectionCard
              href="/procedures"
              icon="clipboard"
              title={t("home.tileTreatmentTitle")}
              body={t("home.tileTreatmentBody", { p })}
              count={t("home.countTreatment", { p })}
            />
            <SectionCard
              href="/tests"
              icon="flask"
              title={t("home.tileTestsTitle")}
              body={t("home.tileTestsBody", { c: tc })}
              count={t("home.countTests", { n, c: tc })}
            />
            <SectionCard
              href="/medicines"
              icon="pill"
              title={t("home.tileMedicinesTitle")}
              body={t("home.tileMedicineBody")}
              count={t("home.countMedicines", { m })}
            />
            <SectionCard
              href="/hospitals"
              icon="hospital"
              title={t("home.tileHospitalsTitle")}
              body={t("home.tileHospitalsBody")}
              count={t("home.moreHospitalsSub", { h, c })}
            />
          </div>
        </section>

        <section aria-labelledby="home-how" className={cx(SECTION_Y, "border-t border-hairline")}>
          <SectionTitle id="home-how" title={t("home.howHeading")} />
          <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((step, i) => (
              <li key={step.title} className="text-center">
                <Spot icon={step.icon} step={i + 1} className="mx-auto" />
                <h3 className="mt-4 text-title3 text-label">{step.title}</h3>
                <p className="mx-auto mt-2 max-w-[34ch] text-callout text-label-2">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {popular.length > 0 && (
          <section aria-labelledby="home-popular" className={cx(SECTION_Y, "border-t border-hairline")}>
            <SectionTitle id="home-popular" title={t("home.popularHeading")} lead={t("home.popularLead")} />
            <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {popular.map((item) => (
                <li key={item.href} className="border-b border-hairline">
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="group flex min-h-14 items-center justify-between gap-3 py-3 text-body text-label hover:text-accent"
                  >
                    <DataText>{item.name}</DataText>
                    <span className="shrink-0 text-footnote text-label-2 group-hover:text-accent">{t(KIND_KEY[item.kind])}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="home-check" className={cx(SECTION_Y, "border-t border-hairline")}>
          <SectionTitle id="home-check" title={t("home.checkHeading")} lead={t("home.checkLead")} />
          <div className="grid gap-4 md:grid-cols-3 lg:gap-6">
            <TaskTile level={3} href="/check-quote" icon="clipboard" title={t("nav.checkQuote")} body={t("home.tileQuoteBody")} />
            <TaskTile
              level={3}
              href="/check-bill"
              icon="receipt"
              title={t("nav.checkBill")}
              body={t("home.tileBillBody")}
              note={<PrivacyNote>{t("home.actionPrivate")}</PrivacyNote>}
            />
            <TaskTile level={3} href="/share-bill" icon="users" title={t("home.ctaHeading")} body={t("home.shareBody")} />
          </div>
        </section>

        <section aria-labelledby="home-sources" className="border-t border-hairline py-12 text-center md:py-16">
          <h2 id="home-sources" className="text-title3 text-label">
            {t("home.sourcesHeading")}
          </h2>
          <ul className="mx-auto mt-5 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-callout font-semibold text-label-2">
            {SOURCES.map((s) => (
              <li key={s}>
                <DataText>{s}</DataText>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-5 max-w-[64ch] text-footnote tabular-nums text-label-2">
            {t("home.coverage", { p, n, tc, m, h, c })}
          </p>
          <p className="mt-2">
            <Link
              href="/methodology"
              className="inline-flex min-h-11 items-center text-callout font-medium text-accent underline-offset-4 hover:underline"
            >
              {t("home.sourcesLink")}
            </Link>
          </p>
        </section>
      </div>
    </>
  );
}
