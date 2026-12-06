import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSourceDates } from "@/lib/data";
import { CGHS_SOURCE_URL } from "@/lib/cghs";
import { getAllTests, getTestCityParams, getTestInCity } from "@/lib/tests";
import TestCityView, { type RelatedTest } from "@/components/TestCityView";

export function generateStaticParams() {
  return getTestCityParams();
}

export const dynamicParams = false;

type Params = { params: Promise<{ test: string; city: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { test: slug, city } = await params;
  const hit = getTestInCity(slug, city);
  if (!hit) return { title: "Lab test and scan prices" };
  return {
    title: `${hit.test.name} cost in ${hit.city.cityName}`,
    description: `${hit.test.name} in ${hit.city.cityName}: listed lab prices, the government (CGHS) rate and an independent estimate, each with its source and date.`,
  };
}

export default async function TestCityPage({ params }: Params) {
  const { test: slug, city } = await params;
  const hit = getTestInCity(slug, city);
  if (!hit) notFound();
  const dates = getSourceDates();
  // Only tests priced in this city: every link here must be a pre-rendered page.
  const related: RelatedTest[] = getAllTests()
    .filter((t) => t.group === hit.test.group && t.slug !== slug && t.cities.some((c) => c.city === city))
    .slice(0, 6)
    .map((t) => [t.slug, t.name]);
  return (
    <TestCityView
      test={hit.test}
      city={hit.city}
      related={related}
      dates={{ labs: dates.labs, cghs: dates.cghs, whatsthecost: dates.whatsthecost }}
      cghsUrl={CGHS_SOURCE_URL}
    />
  );
}
