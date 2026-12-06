import testsJson from "@/data/generated/tests.json";
import type { LabTest, LabTestCity, TestGroup } from "./types";

/**
 * Lab tests and scans in the big metros (data-pipeline/build_tests.py). Server
 * only: pages pass slim rows or one test down as props.
 *
 * A test's city range (low/high) comes from the labs' own listings (Tata 1mg
 * Labs, Redcliffe Labs). WhatsTheCost's figure rides along as `wtc` and is a
 * modelled estimate: it is shown separately and never mixed into the range.
 */
const tests = testsJson as LabTest[];
const bySlug = new Map(tests.map((t) => [t.slug, t]));

/** Display order of the groups on /tests. */
export const TEST_GROUPS: TestGroup[] = ["blood", "mri", "ct", "ultrasound", "xray", "heart", "other"];

export function getAllTests(): LabTest[] {
  return tests;
}

export function getTest(slug: string): LabTest | undefined {
  return bySlug.get(slug);
}

export function getTestInCity(slug: string, city: string): { test: LabTest; city: LabTestCity } | undefined {
  const test = bySlug.get(slug);
  const row = test?.cities.find((c) => c.city === city);
  return test && row ? { test, city: row } : undefined;
}

/** Every metro with at least one priced test, in the pipeline's metro order: [slug, display name]. */
export function getTestCities(): { slug: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const t of tests) for (const c of t.cities) if (!seen.has(c.city)) seen.set(c.city, c.cityName);
  return Array.from(seen, ([slug, name]) => ({ slug, name }));
}

/** The /tests/[test]/[city] routes. */
export function getTestCityParams(): { test: string; city: string }[] {
  return tests.flatMap((t) => t.cities.map((c) => ({ test: t.slug, city: c.city })));
}
