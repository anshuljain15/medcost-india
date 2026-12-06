import type { Metadata } from "next";
import { getSourceDates } from "@/lib/data";
import { TEST_GROUPS, getAllTests, getTestCities } from "@/lib/tests";
import TestListView, { type TestListRow } from "@/components/TestListView";

export const metadata: Metadata = {
  title: "Lab test and scan prices",
  description:
    "What MRI, CT, ultrasound, X-ray, heart and blood tests cost in India's big cities, from the labs' own price lists, with the government (CGHS) rate alongside.",
};

// Server page: the client list gets one slim row per test with each city's
// range and listing count, never the offers or source URLs behind them.
export default function TestsPage() {
  const cities = getTestCities();
  const rows: TestListRow[] = [...getAllTests()]
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .map((t) => {
      const byCity = new Map(t.cities.map((c) => [c.city, c]));
      return [
        t.slug,
        t.name,
        t.group,
        t.aliases,
        cities.map((city) => {
          const c = byCity.get(city.slug);
          return c ? ([c.low, c.high, c.offers.length] as [number, number | null, number]) : 0;
        }),
      ];
    });
  return <TestListView rows={rows} cities={cities} groups={TEST_GROUPS} date={getSourceDates().labs} />;
}
