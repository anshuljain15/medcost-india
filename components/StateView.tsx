"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DataText } from "@/components/ui/DataText";
import { EmptyState } from "@/components/ui/EmptyState";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageNotes } from "@/components/ui/PageNotes";
import { PageShell } from "@/components/ui/PageShell";
import { SourceNote } from "@/components/ui/SourceNote";
import { TextField } from "@/components/ui/TextField";
import { useAnnounce } from "@/components/ui/LiveRegion";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { Spot } from "@/components/ui/Spot";

export type StateCity = { slug: string; label: string; count: number };

/**
 * /hospitals/state/[state]: the state's cities and districts (as NABH names
 * them), A to Z, with a filter field. A city name is data text: never
 * translated, except the six directory cities that cityName() knows.
 */
export default function StateView({
  state,
  count,
  cities,
  directoryDate,
}: {
  state: string;
  count: number;
  cities: StateCity[];
  directoryDate: string | null;
}) {
  const { t, cityName } = useTranslation();
  const announce = useAnnounce();
  const [query, setQuery] = useState("");
  const typedRef = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? cities.filter((c) => c.label.toLowerCase().includes(q)) : cities;
  }, [cities, query]);

  useEffect(() => {
    if (!typedRef.current) return;
    const timer = window.setTimeout(() => {
      announce(
        filtered.length === 0
          ? t("state.noMatch")
          : t("city.showing", { shown: filtered.length.toLocaleString("en-IN"), total: cities.length.toLocaleString("en-IN") })
      );
    }, 600);
    return () => window.clearTimeout(timer);
  }, [filtered.length, cities.length, announce, t]);

  return (
    <PageShell>
      <PageHeader
        back={{ href: "/hospitals", label: t("nav.findHospital") }}
        title={t("state.title", { state })}
        art={<Spot icon="hospital" />}
        lead={t("state.lead", { n: count.toLocaleString("en-IN"), c: cities.length.toLocaleString("en-IN") })}
      />

      <div className="space-y-6">
        {cities.length > 12 && (
          <TextField
            id="state-filter"
            type="search"
            label={t("state.filterLabel")}
            value={query}
            autoComplete="off"
            onChange={(e) => {
              typedRef.current = true;
              setQuery(e.target.value);
            }}
          />
        )}
        {filtered.length === 0 ? (
          <EmptyState
            icon="search"
            title={t("state.noMatch")}
            action={{
              onClick: () => {
                setQuery("");
                document.getElementById("state-filter")?.focus();
              },
              label: t("city.clearFilters"),
            }}
          />
        ) : (
          <InsetGroup>
            {filtered.map((c) => (
              <ListRow
                key={c.slug}
                href={`/hospitals/${c.slug}`}
                // A city page carries its whole hospital list: prefetch on intent only.
                prefetch="intent"
                title={c.label.endsWith("(other)") ? t("state.other") : <DataText>{cityName(c.label)}</DataText>}
                trailing={
                  <>
                    <span aria-hidden="true">{c.count.toLocaleString("en-IN")}</span>
                    <span className="sr-only">{t("hospitals.count", { n: c.count.toLocaleString("en-IN") })}</span>
                  </>
                }
              />
            ))}
          </InsetGroup>
        )}
      </div>

      <PageNotes anchor="hospitals">
        <SourceNote compact source={t("source.directory")} date={directoryDate} anchor="hospitals" />
      </PageNotes>
    </PageShell>
  );
}
