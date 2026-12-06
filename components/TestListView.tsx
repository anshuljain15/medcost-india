"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DataText,
  EmptyState,
  InsetGroup,
  ListRow,
  MoneyRange,
  PageHeader,
  PageNotes,
  PageShell,
  Select,
  SourceNote,
  TextField,
  useAnnounce,
} from "@/components/ui";
import { prepare, prepareQuery, scoreBest, type Prepared } from "@/components/search/match";
import type { TestGroup } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { Spot } from "@/components/ui/Spot";
import { TEST_GROUP_ICON } from "@/lib/visuals";

/**
 * One slim row per test, built by the server page:
 * [slug, name, group, aliases, prices], where prices[i] is
 * [low, high, number of lab listings] for cities[i] (high null = "from" price), or 0 when no lab lists it there.
 */
export type TestListRow = [
  slug: string,
  name: string,
  group: TestGroup,
  aliases: string[],
  prices: ([low: number, high: number | null, n: number] | 0)[],
];

/** Group headings, literal keys so the i18n check can see them. */
export const TEST_GROUP_LABEL_KEY: Record<TestGroup, string> = {
  blood: "tests.group.blood",
  mri: "tests.group.mri",
  ct: "tests.group.ct",
  ultrasound: "tests.group.ultrasound",
  xray: "tests.group.xray",
  heart: "tests.group.heart",
  other: "tests.group.other",
};

const CITY_KEY = "medcost.testCity";

function TestRow({ row, cityIndex, city }: { row: TestListRow; cityIndex: number; city: { slug: string; name: string } }) {
  const { t } = useTranslation();
  const [slug, name, group, , prices] = row;
  const price = prices[cityIndex];
  return (
    <ListRow
      href={price ? `/tests/${slug}/${city.slug}` : `/tests/${slug}`}
      layout="stack"
      prefetch="intent"
      leading={TEST_GROUP_ICON[group]}
      title={<DataText>{name}</DataText>}
      subtitle={price ? <MoneyRange low={price[0]} high={price[1]} /> : t("tests.notInCity", { city: city.name })}
      meta={price ? (price[2] === 1 ? t("tests.rowMetaOne") : t("tests.rowMeta", { n: price[2] })) : undefined}
    />
  );
}

/**
 * /tests: a city picker, a filter over names and lay aliases, then the tests in
 * groups with the chosen city's lab-price range. Every row links to the test's
 * page for that city (or to its all-cities overview when no lab lists it there),
 * so the static HTML carries a link to every test.
 */
export default function TestListView({
  rows,
  cities,
  groups,
  date,
}: {
  rows: TestListRow[];
  cities: { slug: string; name: string }[];
  groups: TestGroup[];
  /** Lab price retrieval date; null renders "date not recorded". */
  date: string | null;
}) {
  const { t } = useTranslation();
  const announce = useAnnounce();
  const [query, setQuery] = useState("");
  const [cityIndex, setCityIndex] = useState(0);
  const city = cities[cityIndex];

  // A per-viewer convenience only: the page works the same without it.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CITY_KEY);
      const i = cities.findIndex((c) => c.slug === saved);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a saved preference once, after hydration
      if (i > 0) setCityIndex(i);
    } catch {
      // storage blocked: keep the default city
    }
  }, [cities]);

  function pickCity(i: number) {
    setCityIndex(i);
    try {
      window.localStorage.setItem(CITY_KEY, cities[i].slug);
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
  }

  const grouped = useMemo(
    () => groups.map((g) => ({ key: g, rows: rows.filter((r) => r[2] === g) })).filter((g) => g.rows.length > 0),
    [groups, rows]
  );

  const haystacks = useMemo(
    () => rows.map((row) => ({ row, hays: [prepare(row[1]), ...row[3].map(prepare)] as Prepared[] })),
    [rows]
  );

  const matches = useMemo(() => {
    const q = prepareQuery(query);
    if (!q) return null;
    return haystacks
      .map((h) => ({ row: h.row, score: scoreBest(h.hays, q) }))
      .filter((m) => m.score > 0)
      .sort((a, b) => b.score - a.score || a.row[1].localeCompare(b.row[1], "en"))
      .map((m) => m.row);
  }, [haystacks, query]);

  const trimmed = query.trim();
  const matchCount = matches?.length ?? 0;
  useEffect(() => {
    if (!trimmed) return;
    const timer = window.setTimeout(() => {
      announce(
        matchCount > 0
          ? t(matchCount === 1 ? "tests.countOne" : "tests.count", { n: matchCount })
          : t("tests.noMatch", { q: trimmed })
      );
    }, 600);
    return () => window.clearTimeout(timer);
  }, [trimmed, matchCount, announce, t]);

  return (
    <PageShell>
      <PageHeader title={t("tests.title")} lead={t("tests.lead", { n: rows.length, c: cities.length })} art={<Spot icon="test-tube" />} />

      <div className="space-y-10 md:space-y-16">
        <div className="space-y-4">
          <Select id="test-city" label={t("tests.cityLabel")} value={city.slug} onChange={(e) => pickCity(cities.findIndex((c) => c.slug === e.target.value))}>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <div>
            <TextField
              id="test-filter"
              type="search"
              label={t("tests.filterLabel")}
              placeholder={t("tests.filterPlaceholder")}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              value={query}
              phoneSearch
              onChange={(e) => setQuery(e.target.value)}
            />
            <SourceNote source="Tata 1mg Labs, Redcliffe Labs" qualifier={t("source.labsQualifier")} date={date} anchor="lab-prices" />
          </div>
        </div>

        {matches ? (
          matches.length > 0 ? (
            <InsetGroup
              heading={t(matches.length === 1 ? "tests.countOne" : "tests.count", { n: matches.length })}
              headingId="test-matches"
            >
              {matches.map((row) => (
                <TestRow key={row[0]} row={row} cityIndex={cityIndex} city={city} />
              ))}
            </InsetGroup>
          ) : (
            <EmptyState icon="search" title={t("tests.noMatch", { q: trimmed })} body={t("tests.noMatchBody")} />
          )
        ) : (
          <div className="space-y-8">
            {grouped.map((g) => (
              <InsetGroup key={g.key} heading={t(TEST_GROUP_LABEL_KEY[g.key])} headingId={`group-${g.key}`}>
                {g.rows.map((row) => (
                  <TestRow key={row[0]} row={row} cityIndex={cityIndex} city={city} />
                ))}
              </InsetGroup>
            ))}
          </div>
        )}
      </div>

      <PageNotes anchor="lab-prices">
        <p>{t("tests.footerNote")}</p>
      </PageNotes>
    </PageShell>
  );
}
