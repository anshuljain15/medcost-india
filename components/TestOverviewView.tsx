"use client";

import {
  DataText,
  InsetGroup,
  ListRow,
  MoneyRange,
  PageHeader,
  PageNotes,
  PageShell,
  SectionHeader,
  SourceNote,
} from "@/components/ui";
import { CghsReference, RelatedTests, type RelatedTest } from "@/components/TestCityView";
import type { LabTest } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { Spot } from "@/components/ui/Spot";
import { TEST_GROUP_ICON } from "@/lib/visuals";

/**
 * /tests/[test]: the lab-price range in every metro (one row per city, linking
 * to that city's page), the CGHS reference rate, and related tests.
 */
export default function TestOverviewView({
  test,
  related,
  dates,
  cghsUrl,
}: {
  test: LabTest;
  related: RelatedTest[];
  dates: { labs: string | null; cghs: string | null };
  cghsUrl: string;
}) {
  const { t, cityName } = useTranslation();
  return (
    <PageShell>
      <PageHeader
        back={{ href: "/tests", label: t("test.back") }}
        title={<DataText>{test.name}</DataText>}
        meta={t("test.overviewMeta", { n: test.cities.length })}
        art={<Spot icon={TEST_GROUP_ICON[test.group]} />}
      />

      <div className="space-y-10 md:space-y-16">
        <section aria-labelledby="by-city-heading">
          <SectionHeader id="by-city-heading" title={t("test.byCityHeading")} />
          <p className="mb-3 text-footnote text-label-2">{t("test.byCityNote")}</p>
          <InsetGroup>
            {test.cities.map((c) => (
              <ListRow
                key={c.city}
                href={`/tests/${test.slug}/${c.city}`}
                layout="stack"
                title={cityName(c.cityName)}
                meta={c.offers.length === 1 ? t("tests.rowMetaOne") : t("tests.rowMeta", { n: c.offers.length })}
                trailing={<MoneyRange low={c.low} high={c.high} />}
              />
            ))}
          </InsetGroup>
          <SourceNote source="Tata 1mg Labs, Redcliffe Labs" qualifier={t("source.labsQualifier")} date={dates.labs} anchor="lab-prices" />
        </section>

        {test.cghs && <CghsReference cghs={test.cghs} date={dates.cghs} url={cghsUrl} />}

        <RelatedTests related={related} />
      </div>

      <PageNotes anchor="lab-prices">
        <p>{t("tests.footerNote")}</p>
      </PageNotes>
    </PageShell>
  );
}
