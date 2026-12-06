"use client";

import UniversalSearch from "@/components/search/UniversalSearch";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageNotes } from "@/components/ui/PageNotes";
import { PageShell } from "@/components/ui/PageShell";
import { PrivacyNote } from "@/components/ui/PrivacyNote";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TaskTile } from "@/components/ui/TaskTile";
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

// "2,684": Latin digits with Indian grouping in both locales (formatINR does the same).
const COUNT = new Intl.NumberFormat("en-IN");

/**
 * Home (§6 "/"): the H1, one lead sentence, the hero search (which renders its
 * own "Try:" chips), then the site's four sections as tiles (surgery and
 * treatment, tests and scans, medicines, hospitals), one "check a quote or a
 * bill" list with the two checkers and the share row, and the sources block.
 * The utilities (Jan Aushadhi stores, CGHS rates, methodology) live inside
 * their sections and the footer, not here. Everything is left-aligned in a
 * max-w-read column; only the tile grid uses the max-w-page width, from 1024px.
 */
export default function HomeView({
  counts,
  medicinesDate,
}: {
  counts: HomeCounts;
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

  return (
    <PageShell width="page">
      <div className="space-y-10 md:space-y-16">
        <div className="max-w-read">
          <PageHeader display title={t("home.title")} lead={t("home.lead")} />
          <UniversalSearch variant="hero" medicinesDate={medicinesDate} />
        </div>

        <section aria-labelledby="home-sections">
          <SectionHeader id="home-sections" title={t("home.sectionsHeading")} />
          {/* Stacked in the reading column; two across from 768px, four from 1024px. */}
          <div className="grid max-w-read gap-3 md:max-w-none md:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            <TaskTile
              level={3}
              href="/procedures"
              icon="clipboard"
              title={t("home.tileTreatmentTitle")}
              body={t("home.tileTreatmentBody", { p })}
            />
            <TaskTile
              level={3}
              href="/tests"
              icon="flask"
              title={t("home.tileTestsTitle")}
              body={t("home.tileTestsBody", { c: tc })}
            />
            <TaskTile
              level={3}
              href="/medicines"
              icon="pill"
              title={t("home.tileMedicinesTitle")}
              body={t("home.tileMedicineBody")}
            />
            <TaskTile
              level={3}
              href="/hospitals"
              icon="hospital"
              title={t("home.tileHospitalsTitle")}
              body={t("home.moreHospitalsSub", { h, c })}
            />
          </div>
        </section>

        <div className="max-w-read">
          <InsetGroup heading={t("home.checkHeading")} headingId="home-check">
            <ListRow href="/check-quote" leading="clipboard" title={t("nav.checkQuote")} subtitle={t("home.tileQuoteBody")} />
            <ListRow
              href="/check-bill"
              leading="receipt"
              title={t("nav.checkBill")}
              subtitle={t("home.tileBillBody")}
              meta={<PrivacyNote>{t("home.actionPrivate")}</PrivacyNote>}
            />
            <ListRow href="/share-bill" leading="users" title={t("home.ctaHeading")} subtitle={t("home.shareBody")} />
          </InsetGroup>
        </div>
      </div>

      <div className="max-w-read">
        <PageNotes anchor="market-prices">
          <p className="tabular-nums">{t("home.coverage", { p, n, tc, m, h, c })}</p>
          <p>{t("home.sourcesLabel")}</p>
        </PageNotes>
      </div>
    </PageShell>
  );
}
