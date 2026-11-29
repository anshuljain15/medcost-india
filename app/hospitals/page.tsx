import type { Metadata } from "next";
import { getHospitalsByCity, getNetworkCitySlugs, getSourceDates, getStates } from "@/lib/data";
import HospitalListClient, { type CitySummary, type StateSummary } from "@/components/HospitalListClient";

export const metadata: Metadata = {
  title: "Find a hospital",
  description:
    "NABH-accredited and certified hospitals across India with their certified services and Practo ratings, plus the Bajaj Allianz cashless network with treatment prices for Bangalore.",
};

/** The largest cities after the six network cities, shown under "Popular cities". */
const MORE_POPULAR = 6;

// Server component: it counts the directory here and passes small lists down,
// so hospitals.json never reaches this page's client bundle. Name search reads
// the static hospital index (lib/staticData.ts) on first focus instead.
export default function HospitalsPage() {
  const states = getStates();
  const network = getNetworkCitySlugs();
  const allCities = states.flatMap((s) => s.cities);
  const networkSet = new Set(network);
  const popular: CitySummary[] = [
    ...network.map((slug) => {
      const rows = getHospitalsByCity(slug);
      // The Bangalore gate: the only city with linked treatment prices.
      return { slug, label: rows[0].city, count: rows.length, priced: slug === "bangalore" };
    }),
    ...allCities
      .filter((c) => !networkSet.has(c.slug) && !c.city.endsWith("(other)"))
      .sort((a, b) => b.count - a.count)
      .slice(0, MORE_POPULAR)
      .map((c) => ({ slug: c.slug, label: c.city, count: c.count, priced: false })),
  ].sort((a, b) => b.count - a.count);

  const stateRows: StateSummary[] = states.map((s) => ({
    slug: s.slug,
    label: s.state,
    count: s.count,
    cities: s.cities.length,
  }));
  const total = states.reduce((sum, s) => sum + s.count, 0);

  return (
    <HospitalListClient
      popular={popular}
      states={stateRows}
      total={total}
      cityCount={allCities.length}
      directoryDate={getSourceDates().directory}
    />
  );
}
