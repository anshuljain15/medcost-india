import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSourceDates } from "@/lib/data";
import { CGHS_SOURCE_URL } from "@/lib/cghs";
import { getAllTests, getTest } from "@/lib/tests";
import TestOverviewView from "@/components/TestOverviewView";
import type { RelatedTest } from "@/components/TestCityView";

export function generateStaticParams() {
  return getAllTests().map((t) => ({ test: t.slug }));
}

export const dynamicParams = false;

type Params = { params: Promise<{ test: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { test: slug } = await params;
  const test = getTest(slug);
  if (!test) return { title: "Lab test and scan prices" };
  return {
    title: `${test.name} price by city`,
    description: `What ${test.name} costs in ${test.cities.length} Indian cities, from the labs' own price lists, with the government (CGHS) rate.`,
  };
}

export default async function TestOverviewPage({ params }: Params) {
  const { test: slug } = await params;
  const test = getTest(slug);
  if (!test) notFound();
  const dates = getSourceDates();
  const related: RelatedTest[] = getAllTests()
    .filter((t) => t.group === test.group && t.slug !== test.slug)
    .slice(0, 6)
    .map((t) => [t.slug, t.name]);
  return (
    <TestOverviewView
      test={test}
      related={related}
      dates={{ labs: dates.labs, cghs: dates.cghs }}
      cghsUrl={CGHS_SOURCE_URL}
    />
  );
}
