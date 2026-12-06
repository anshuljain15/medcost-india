"use client";

import {
  Card,
  DataText,
  Disclosure,
  InsetGroup,
  ListRow,
  Money,
  MoneyRange,
  PageHeader,
  PageNotes,
  PageShell,
  PriceFigure,
  SectionHeader,
  SourceNote,
} from "@/components/ui";
import type { LabOffer, LabTest, LabTestCghs, LabTestCity } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { Spot } from "@/components/ui/Spot";
import { TEST_GROUP_ICON } from "@/lib/visuals";

/** A link to another test in the same group: [slug, name]. */
export type RelatedTest = [slug: string, name: string];

/** Scans need the scan list of extras; blood, urine and the rest the lab list. */
const SCAN_GROUPS = new Set(["mri", "ct", "ultrasound", "xray"]);

/**
 * The CGHS rate for the test's line item: the NABH rate, and the non-NABH rate
 * when listed, with the matched line name visible (it can be broader than the
 * test, e.g. "CT Scan Head / Brain with Contrast, including CT angiography").
 */
export function CghsReference({ cghs, date, url }: { cghs: LabTestCghs; date: string | null; url: string }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="govt-rate-heading">
      <SectionHeader id="govt-rate-heading" title={t("test.govHeading")} />
      <InsetGroup
        footer={
          <div className="space-y-1">
            <p>
              {t("test.govLine")} <DataText>{cghs.name}</DataText> ({cghs.code})
            </p>
            <p>{t("test.govExplain")}</p>
          </div>
        }
      >
        <ListRow title={t("test.govNabh")} trailing={<Money value={cghs.rate} />} />
        {cghs.rateNonNabh !== undefined && (
          <ListRow title={t("test.govNonNabh")} trailing={<Money value={cghs.rateNonNabh} />} />
        )}
      </InsetGroup>
      <SourceNote source={new URL(url).hostname} href={url} qualifier={t("source.cghs")} date={date} anchor="govt-rates" />
    </section>
  );
}

export function RelatedTests({ related, city }: { related: RelatedTest[]; city?: string }) {
  const { t } = useTranslation();
  if (!related.length) return null;
  return (
    <InsetGroup heading={t("test.relatedHeading")} headingId="related-tests">
      {related.map(([slug, name]) => (
        <ListRow
          key={slug}
          href={city ? `/tests/${slug}/${city}` : `/tests/${slug}`}
          prefetch="intent"
          title={<DataText>{name}</DataText>}
        />
      ))}
    </InsetGroup>
  );
}

function OfferRow({ offer, cityLabel }: { offer: LabOffer; cityLabel: string }) {
  const { t } = useTranslation();
  const meta = (
    <>
      {offer.startsAt && <span className="block">{t("test.lowestPartner", { city: cityLabel })}</span>}
      {offer.mrp !== null && (
        <span className="block">
          {t("test.beforeDiscount")} <Money value={offer.mrp} />
        </span>
      )}
      {offer.homeCollectionFee !== null && offer.homeCollectionFee > 0 && (
        <span className="block">
          {t("test.homeCollection")} <Money value={offer.homeCollectionFee} />
        </span>
      )}
    </>
  );
  return (
    <ListRow
      href={offer.url}
      external
      layout="stack"
      title={<DataText>{offer.lab}</DataText>}
      meta={meta}
      trailing={offer.startsAt ? <MoneyRange low={offer.price} high={null} /> : <Money value={offer.price} />}
    />
  );
}

/**
 * /tests/[test]/[city]. Laid out like a cost guide: the quick answer (the
 * lab-price range in the city), each lab's listed price, the government (CGHS)
 * rate, WhatsTheCost's own estimate kept apart and labelled, what can add to
 * the bill, the same test in other cities, and the hospitals that offer it.
 */
export default function TestCityView({
  test,
  city,
  related,
  dates,
  cghsUrl,
}: {
  test: LabTest;
  city: LabTestCity;
  related: RelatedTest[];
  dates: { labs: string | null; cghs: string | null; whatsthecost: string | null };
  cghsUrl: string;
}) {
  const { t, dict, cityName } = useTranslation();
  const label = cityName(city.cityName);
  const n = city.offers.length;
  const others = test.cities.filter((c) => c.city !== city.city);
  const extras = SCAN_GROUPS.has(test.group) ? dict.test.extrasScan : dict.test.extrasLab;

  return (
    <PageShell>
      <PageHeader
        back={{ href: `/tests/${test.slug}`, label: test.name }}
        title={<DataText>{test.name}</DataText>}
        lead={t("test.inCity", { city: label })}
        art={<Spot icon={TEST_GROUP_ICON[test.group]} />}
      />

      <Card>
        <PriceFigure
          label={t("test.figureLabel", { city: label })}
          low={city.low}
          high={city.high}
          qualifier={n === 1 ? t("test.labsCountOne") : t("test.labsCount", { n })}
        >
          <SourceNote source="Tata 1mg Labs, Redcliffe Labs" qualifier={t("source.labsQualifier")} date={dates.labs} anchor="lab-prices" />
        </PriceFigure>
      </Card>

      <div className="mt-10 space-y-10 md:mt-16 md:space-y-16">
        <section aria-labelledby="labs-heading">
          <SectionHeader id="labs-heading" title={t("test.labsHeading", { city: label })} />
          <InsetGroup>
            {city.offers.map((o) => (
              <OfferRow key={o.source} offer={o} cityLabel={label} />
            ))}
          </InsetGroup>
        </section>

        {test.cghs && <CghsReference cghs={test.cghs} date={dates.cghs} url={cghsUrl} />}

        {city.wtc && (
          <section aria-labelledby="wtc-heading">
            <SectionHeader id="wtc-heading" title={t("test.wtcHeading")} />
            <InsetGroup footer={<p>{t("test.wtcExplain", { label: city.wtc.label })}</p>}>
              <ListRow
                href={city.wtc.url}
                external
                layout="stack"
                title={t("test.wtcLabel", { city: label })}
                trailing={<MoneyRange low={city.wtc.low} high={city.wtc.high} />}
              />
            </InsetGroup>
            <SourceNote
              source="WhatsTheCost"
              href={city.wtc.url}
              qualifier={t("source.wtcQualifier")}
              date={dates.whatsthecost}
              anchor="whatsthecost"
            />
          </section>
        )}

        <Disclosure summary={t("test.extrasHeading")}>
          <ul className="list-disc space-y-2 pl-5 marker:text-label-3">
            {extras.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Disclosure>

        {others.length > 0 && (
          <section aria-labelledby="other-cities-heading">
            <SectionHeader id="other-cities-heading" title={t("test.otherCitiesHeading")} />
            <InsetGroup>
              {others.map((c) => (
                <ListRow
                  key={c.city}
                  href={`/tests/${test.slug}/${c.city}`}
                  prefetch="intent"
                  title={cityName(c.cityName)}
                  trailing={<MoneyRange low={c.low} high={c.high} />}
                />
              ))}
            </InsetGroup>
          </section>
        )}

        <div className="space-y-8">
          {test.service && (
            <InsetGroup>
              <ListRow
                href={`/hospitals/${city.city}?service=${test.service}`}
                leading="hospital"
                prefetch={false}
                title={t("test.hospitalsRow", { city: label })}
                subtitle={t("test.hospitalsRowSub")}
              />
            </InsetGroup>
          )}
          <RelatedTests related={related} city={city.city} />
        </div>
      </div>

      <PageNotes anchor="lab-prices">
        <p>{t("tests.footerNote")}</p>
      </PageNotes>
    </PageShell>
  );
}
