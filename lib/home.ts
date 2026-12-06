// Server-only data for the home page (design-handoff/Main.dc.html). Every
// number on the home page comes from here, computed from data/generated/* at
// build time; the components only format and label it. No prices are typed
// into a component.

import { getProcedureBySlug } from "./data";
import { parseCghsAmount } from "./format";
import { getTest } from "./tests";
import type { LabTest, Procedure } from "./types";

/** One line of the hero "price check" receipt: a dot (one rate) or a band (a range). */
export type CheckRow =
  | { kind: "dot"; label: "cghsGeneral" | "cghsNabh" | "cghsNonNabh"; value: number }
  | { kind: "band"; label: "typical" | "labs"; low: number; high: number; n: number }
  | { kind: "soft"; label: "market"; low: number; high: number };

export type PriceCheck = {
  id: string;
  kind: "surgery" | "test";
  slug: string;
  name: string;
  href: string;
  /** Hospital prices (surgery) or cities (test) behind the figures. */
  n: number;
  rows: CheckRow[];
  /** The receipt's shared axis, padded and rounded. */
  axis: { min: number; max: number };
  /** Lowest typical hospital price (surgery) or lowest city price (test). */
  lowest: { value: number; hospital?: string; city?: string } | null;
  /** The chip's hint: the headline range. */
  hint: { low: number; high: number | null };
  sourceUrl: string | null;
};

export type CityGap = {
  slug: string;
  name: string;
  /** Lowest listed lab price per city, cheapest first: cheapest, next, middle, dearest. */
  cities: { city: string; low: number }[];
  /** Dearest / cheapest, one decimal (the sticker). */
  ratio: number;
  cityCount: number;
};

export type PopularCard = {
  kind: "surgery" | "test";
  slug: string;
  name: string;
  href: string;
  low: number;
  high: number;
  /** CGHS general ward (surgery) or NABH rate (test); null = no confident match. */
  gov: number | null;
  cityCount: number;
  sourceUrl: string | null;
};

/** Round an axis outward to a step that suits its size (₹1 lakh, ₹500, ₹100 …). */
function niceAxis(values: number[]): { min: number; max: number } {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(hi - lo, hi * 0.2);
  const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000].find((s) => span / s <= 8) ?? 1000000;
  return { min: Math.max(0, Math.floor((lo - span * 0.05) / step) * step), max: Math.ceil((hi + span * 0.05) / step) * step };
}

function surgeryCheck(p: Procedure): PriceCheck | null {
  if (p.cityLow === null || p.cityHigh === null) return null;
  const avgs = p.hospitalPrices.map((h) => h.avg).filter((v): v is number => v !== null);
  const cghs = parseCghsAmount(p.cghsReference?.generalWard ?? null);
  const rows: CheckRow[] = [];
  if (cghs !== null) rows.push({ kind: "dot", label: "cghsGeneral", value: cghs });
  if (avgs.length) rows.push({ kind: "band", label: "typical", low: Math.min(...avgs), high: Math.max(...avgs), n: avgs.length });
  rows.push({ kind: "soft", label: "market", low: p.cityLow, high: p.cityHigh });
  const cheapest = [...p.hospitalPrices]
    .filter((h) => h.avg !== null)
    .sort((a, b) => (a.avg as number) - (b.avg as number))[0];
  return {
    id: p.slug,
    kind: "surgery",
    slug: p.slug,
    name: p.name,
    href: `/procedures/${p.slug}`,
    n: p.hospitalPrices.length,
    rows,
    axis: niceAxis([p.cityLow, p.cityHigh, ...(cghs !== null ? [cghs] : []), ...avgs]),
    lowest: cheapest ? { value: cheapest.avg as number, hospital: cheapest.hospitalName.split(",")[0].trim() } : null,
    hint: { low: p.cityLow, high: p.cityHigh },
    sourceUrl: p.sourceUrl || null,
  };
}

function cityLows(t: LabTest): { city: string; low: number }[] {
  return t.cities.map((c) => ({ city: c.city, low: c.low })).sort((a, b) => a.low - b.low);
}

function testCheck(t: LabTest): PriceCheck | null {
  const lows = cityLows(t);
  if (!lows.length) return null;
  const rows: CheckRow[] = [];
  if (t.cghs?.rateNonNabh) rows.push({ kind: "dot", label: "cghsNonNabh", value: t.cghs.rateNonNabh });
  if (t.cghs) rows.push({ kind: "dot", label: "cghsNabh", value: t.cghs.rate });
  const low = lows[0].low;
  const high = lows[lows.length - 1].low;
  rows.push({ kind: "band", label: "labs", low, high, n: lows.length });
  return {
    id: t.slug,
    kind: "test",
    slug: t.slug,
    name: t.name,
    href: `/tests/${t.slug}`,
    n: lows.length,
    rows,
    axis: niceAxis([low, high, ...(t.cghs ? [t.cghs.rate] : []), ...(t.cghs?.rateNonNabh ? [t.cghs.rateNonNabh] : [])]),
    lowest: { value: low, city: lows[0].city },
    hint: { low, high: high === low ? null : high },
    sourceUrl: null,
  };
}

/** The three "Try a popular one" receipts (design: knee replacement, MRI brain, CBC). */
export function getPriceChecks(): PriceCheck[] {
  const out: (PriceCheck | null)[] = [];
  const knee = getProcedureBySlug("knee-replacement-surgery");
  out.push(knee ? surgeryCheck(knee) : null);
  for (const slug of ["mri-brain", "cbc"]) {
    const t = getTest(slug);
    out.push(t ? testCheck(t) : null);
  }
  return out.filter((c): c is PriceCheck => c !== null);
}

/** "Same scan, different city" (design: MRI brain): four cities and the gap. */
export function getCityGap(slug = "mri-brain"): CityGap | null {
  const t = getTest(slug);
  if (!t) return null;
  const lows = cityLows(t);
  if (lows.length < 2) return null;
  const pick = [0, 1, Math.floor(lows.length / 2), lows.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  return {
    slug: t.slug,
    name: t.name,
    cities: pick.map((i) => lows[i]),
    ratio: Math.round((lows[lows.length - 1].low / lows[0].low) * 10) / 10,
    cityCount: lows.length,
  };
}

/** "Popular prices" (design: knee, cataract, MRI brain, CBC). */
export function getPopularCards(): PopularCard[] {
  const cards: PopularCard[] = [];
  for (const slug of ["knee-replacement-surgery", "cataract-surgery"]) {
    const p = getProcedureBySlug(slug);
    if (!p || p.cityLow === null || p.cityHigh === null) continue;
    cards.push({
      kind: "surgery",
      slug,
      name: p.name,
      href: `/procedures/${slug}`,
      low: p.cityLow,
      high: p.cityHigh,
      gov: parseCghsAmount(p.cghsReference?.generalWard ?? null),
      cityCount: 1,
      sourceUrl: p.sourceUrl || null,
    });
  }
  for (const slug of ["mri-brain", "cbc"]) {
    const t = getTest(slug);
    if (!t) continue;
    const lows = cityLows(t);
    if (!lows.length) continue;
    cards.push({
      kind: "test",
      slug,
      name: t.name,
      href: `/tests/${slug}`,
      low: lows[0].low,
      high: lows[lows.length - 1].low,
      gov: t.cghs?.rate ?? null,
      cityCount: lows.length,
      sourceUrl: null,
    });
  }
  return cards;
}

/** Which of the test cities each test is listed in (the hero's city select links straight to a city page only when it exists). */
export function getTestCityMap(tests: LabTest[]): Record<string, string[]> {
  return Object.fromEntries(tests.map((t) => [t.slug, t.cities.map((c) => c.city)]));
}
