import type { Metadata } from "next";
import HomeView, { type PopularLink } from "@/components/HomeView";
import { getAllHospitals, getAllProcedures, getCitySlugs } from "@/lib/data";
import { getAllMedicineGroups, getMedicineGroup, getMedicinesMeta } from "@/lib/medicines";
import { getAllTests, getTest, getTestCities } from "@/lib/tests";

export const metadata: Metadata = {
  title: { absolute: "MedCost India — know what care should cost" },
};

// The "Popular searches" list, by slug. A slug that drops out of the data is
// skipped, never linked to a missing page.
const POPULAR_TESTS = ["mri-brain", "ct-head", "cbc", "thyroid-profile", "usg-whole-abdomen", "echo"];
const POPULAR_PROCEDURES = ["knee-replacement-surgery", "cataract-surgery", "laparoscopic-cholecystectomy", "angioplasty"];
const POPULAR_MEDICINES = ["paracetamol-650mg-tablet", "metformin-500mg-tablet", "atorvastatin-10mg-tablet"];

function popularLinks(): PopularLink[] {
  const procedures = new Map(getAllProcedures().map((p) => [p.slug, p.name]));
  const out: PopularLink[] = [];
  for (const slug of POPULAR_TESTS) {
    const test = getTest(slug);
    if (test) out.push({ href: `/tests/${slug}`, name: test.name, kind: "test" });
  }
  for (const slug of POPULAR_PROCEDURES) {
    const name = procedures.get(slug);
    if (name) out.push({ href: `/procedures/${slug}`, name, kind: "surgery" });
  }
  for (const slug of POPULAR_MEDICINES) {
    const group = getMedicineGroup(slug);
    if (group) out.push({ href: `/medicines/${slug}`, name: group.title, kind: "medicine" });
  }
  return out;
}

// Server component (§6 "/"). It reads the snapshot here and passes only a few
// counts, the popular links and the Jan Aushadhi list date to the client view,
// so no hospital, procedure or medicine rows reach the home bundle. Search
// reads its own static indexes (lib/staticData.ts) on first focus.
export default function HomePage() {
  return (
    <HomeView
      counts={{
        procedures: getAllProcedures().length,
        hospitals: getAllHospitals().length,
        cities: getCitySlugs().length,
        medicines: getAllMedicineGroups().length,
        tests: getAllTests().length,
        testCities: getTestCities().length,
      }}
      popular={popularLinks()}
      medicinesDate={getMedicinesMeta().janAushadhi.snapshotDate}
    />
  );
}
