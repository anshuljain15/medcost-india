"use client";

import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { useCountUp } from "@/lib/useCountUp";

// "12,929": Latin digits with Indian grouping in both locales.
const COUNT = new Intl.NumberFormat("en-IN");

function Stat({ value, label }: { value: number; label: string }) {
  const { ref, value: shown } = useCountUp<HTMLParagraphElement>(value);
  return (
    <div>
      {/* The animated figure is aria-hidden; screen readers get the final one. */}
      <p ref={ref} aria-hidden="true" className="font-display text-title1 font-extrabold tabular-nums">
        {COUNT.format(shown)}
      </p>
      <p className="text-callout text-accent-fg/85">
        <span className="sr-only">{COUNT.format(value)} </span>
        {label}
      </p>
    </div>
  );
}

/** The teal coverage strip under the hero (design-handoff): four live counts that count up once, on screen. */
export function StatsStrip({
  hospitals,
  cities,
  medicines,
  tests,
  testCities,
  treatments,
}: {
  hospitals: number;
  cities: number;
  medicines: number;
  tests: number;
  testCities: number;
  treatments: number;
}) {
  const { t } = useTranslation();
  return (
    <section aria-label={t("home.statsLabel")} className="bg-accent text-accent-fg">
      <div className="mx-auto grid max-w-page grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 md:px-6 lg:grid-cols-4">
        <Stat value={hospitals} label={t("home.statHospitals", { c: COUNT.format(cities) })} />
        <Stat value={medicines} label={t("home.statMedicines")} />
        <Stat value={tests} label={t("home.statTests", { c: testCities })} />
        <Stat value={treatments} label={t("home.statTreatments")} />
      </div>
    </section>
  );
}
