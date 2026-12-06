import type { Metadata } from "next";
import HomeView, { type HomeTile } from "@/components/HomeView";
import { getAllHospitals, getAllProcedures, getCitySlugs, getProcedureBySlug, getSourceDates } from "@/lib/data";
import { getCityGap, getPopularCards, getPriceChecks, getTestCityMap } from "@/lib/home";
import { getAllMedicineGroups, getMedicinesMeta } from "@/lib/medicines";
import { getAllTests, getTest, getTestCities } from "@/lib/tests";
import { ILLUSTRATION_BY_SLUG } from "@/lib/visuals";

export const metadata: Metadata = {
  title: { absolute: "MedCost India — know what care should cost" },
};

// The illustrated "Treatments & tests" tiles, by slug. A slug that drops out of
// the data is skipped, never linked to a missing page.
const TILES: { slug: string; type: "procedure" | "test"; kind: HomeTile["kind"] }[] = [
  { slug: "knee-replacement-surgery", type: "procedure", kind: "ortho" },
  { slug: "cataract-surgery", type: "procedure", kind: "eye" },
  { slug: "angioplasty", type: "procedure", kind: "heart" },
  { slug: "laparoscopic-cholecystectomy", type: "procedure", kind: "laparoscopic" },
  { slug: "mri-brain", type: "test", kind: "scan" },
  { slug: "ct-head", type: "test", kind: "scan" },
  { slug: "cbc", type: "test", kind: "lab" },
  { slug: "thyroid-profile", type: "test", kind: "lab" },
];

function tiles(): HomeTile[] {
  const out: HomeTile[] = [];
  for (const tile of TILES) {
    const illustration = ILLUSTRATION_BY_SLUG[tile.slug];
    const name = tile.type === "procedure" ? getProcedureBySlug(tile.slug)?.name : getTest(tile.slug)?.name;
    if (!name || !illustration) continue;
    out.push({ href: `/${tile.type === "procedure" ? "procedures" : "tests"}/${tile.slug}`, name, illustration, kind: tile.kind });
  }
  return out;
}

// Server component (§6 "/"). It reads the snapshot here and passes only counts,
// a few computed price summaries (lib/home.ts) and source dates to the client
// view, so no hospital, procedure or medicine rows reach the home bundle.
// Search reads its own static indexes (lib/staticData.ts) on first focus.
export default function HomePage() {
  const tests = getAllTests();
  const testCities = getTestCities().map((c) => c.slug);
  // Only tests missing from some test city: the hero's city select links
  // straight to /tests/[slug]/[city] only when that page exists.
  const partialTests = Object.fromEntries(
    Object.entries(getTestCityMap(tests)).filter(([, cities]) => testCities.some((c) => !cities.includes(c)))
  );
  const dates = getSourceDates();
  return (
    <HomeView
      data={{
        counts: {
          procedures: getAllProcedures().length,
          hospitals: getAllHospitals().length,
          cities: getCitySlugs().length,
          medicines: getAllMedicineGroups().length,
          tests: tests.length,
          testCities: testCities.length,
        },
        checks: getPriceChecks(),
        gap: getCityGap("mri-brain"),
        cards: getPopularCards(),
        tiles: tiles(),
        kneeHospitals: getProcedureBySlug("knee-replacement-surgery")?.hospitalPrices.length ?? 0,
        testCities,
        partialTests,
        dates: { hexahealth: dates.hexahealth, labs: dates.labs },
        medicinesDate: getMedicinesMeta().janAushadhi.snapshotDate,
      }}
    />
  );
}
