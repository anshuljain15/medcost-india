"use client";

import { DataText } from "@/components/ui/DataText";
import { Disclosure } from "@/components/ui/Disclosure";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageNotes } from "@/components/ui/PageNotes";
import { PageShell } from "@/components/ui/PageShell";
import { SourceNote } from "@/components/ui/SourceNote";
import UniversalSearch from "@/components/search/UniversalSearch";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { Spot } from "@/components/ui/Spot";

/** One city on the /hospitals hub, counted on the server. */
export type CitySummary = {
  slug: string;
  /** Display name from the directory ("Bangalore"); shown through cityName() (cities.* in translations). */
  label: string;
  count: number;
  /** Bangalore only: hospitals there can carry treatment prices. */
  priced: boolean;
};

/** One state on the hub: hospital and city counts. */
export type StateSummary = { slug: string; label: string; count: number; cities: number };

function CountTrailing({ n, label }: { n: number; label: string }) {
  return (
    <>
      <span aria-hidden="true">{n.toLocaleString("en-IN")}</span>
      <span className="sr-only">{label}</span>
    </>
  );
}

/**
 * Client view for /hospitals (the server page passes only city and state
 * counts and the directory date). Hospital-name search uses the static
 * hospital index, fetched on the first focus of the field, so no hospital
 * rows ship with this page.
 */
export default function HospitalListClient({
  popular,
  states,
  total,
  cityCount,
  directoryDate,
}: {
  popular: CitySummary[];
  states: StateSummary[];
  total: number;
  cityCount: number;
  directoryDate: string | null;
}) {
  const { t, cityName } = useTranslation();

  return (
    <PageShell>
      <PageHeader
        art={<Spot icon="hospital" />}
        title={t("hospitals.title")}
        lead={t("hospitals.lead", { n: total.toLocaleString("en-IN"), c: cityCount.toLocaleString("en-IN") })}
      >
        {/* -mx-4 lines the summary text up with the H1 (the summary has px-4). */}
        <div className="-mx-4">
          <Disclosure variant="inline" summary={t("hospitals.whatIsList")}>
            <p className="max-w-[65ch]">{t("hospitals.whatIsListBody")}</p>
          </Disclosure>
        </div>
      </PageHeader>

      <div className="space-y-10 md:space-y-16">
        <UniversalSearch variant="hero" scope="hospitals" label={t("hospitals.searchLabel")} />

        <InsetGroup heading={t("hospitals.popularCities")} headingId="popular-cities">
          {popular.map((c) => (
            <ListRow
              key={c.slug}
              href={`/hospitals/${c.slug}`}
              // A city page carries its whole hospital list (up to a few
              // hundred KB), so it is prefetched on intent, not when the row scrolls in.
              prefetch="intent"
              title={<DataText>{cityName(c.label)}</DataText>}
              subtitle={c.priced ? t("hospitals.pricesAvailable") : undefined}
              trailing={<CountTrailing n={c.count} label={t("hospitals.count", { n: c.count.toLocaleString("en-IN") })} />}
            />
          ))}
        </InsetGroup>

        <InsetGroup heading={t("hospitals.allStates")} headingId="all-states">
          {states.map((s) => (
            <ListRow
              key={s.slug}
              href={`/hospitals/state/${s.slug}`}
              prefetch="intent"
              title={<DataText>{s.label}</DataText>}
              subtitle={t("hospitals.citiesCount", { n: s.cities.toLocaleString("en-IN") })}
              trailing={<CountTrailing n={s.count} label={t("hospitals.count", { n: s.count.toLocaleString("en-IN") })} />}
            />
          ))}
        </InsetGroup>
      </div>

      <PageNotes anchor="hospitals">
        <SourceNote compact source={t("source.directory")} date={directoryDate} anchor="hospitals" />
      </PageNotes>
    </PageShell>
  );
}
