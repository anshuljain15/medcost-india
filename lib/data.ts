import hospitalsJson from "@/data/generated/hospitals.json";
import metaJson from "@/data/generated/meta.json";
import proceduresJson from "@/data/generated/procedures.json";
import servicesJson from "@/data/generated/services.json";
import sourceDatesJson from "@/data/source-dates.json";
import type {
  Hospital,
  Procedure,
  ProcedureHospitalPrice,
  ServiceTerm,
  SourceDates,
  StateCount,
} from "./types";

/**
 * A hospital-wise HexaHealth row is used only when its own numbers agree:
 * min <= avg <= max over the values present. Four ascitic-tap rows break this
 * (a per-variant HexaHealth table read by column position: e.g. Manipal
 * Whitefield ₹5,000–8,000 with an average of ₹12,000), and a "typical" price
 * outside the row's own range is a self-contradicting claim about a named
 * hospital. A missing row is better than a wrong one, so the rule is applied
 * once, here at the data seam: the procedure, hospital, quote and hub pages,
 * the city "has prices" badge and the quote checker's "{below} of {n}" all
 * see the same rows. scripts/build-search-index.mjs counts with the same rule.
 */
export function isConsistentHospitalPrice(h: ProcedureHospitalPrice): boolean {
  const lo = h.min ?? -Infinity;
  const hi = h.max ?? Infinity;
  return lo <= hi && (h.avg === null || (lo <= h.avg && h.avg <= hi));
}

const hospitals = hospitalsJson as Hospital[];
const procedures = (proceduresJson as Procedure[]).map((p) => ({
  ...p,
  hospitalPrices: p.hospitalPrices.filter(isConsistentHospitalPrice),
}));
const sourceDates = sourceDatesJson as SourceDates;
const states = (metaJson as { states: StateCount[] }).states;
const services = servicesJson as ServiceTerm[];
const serviceBySlug = new Map(services.map((s) => [s.slug, s]));

// citySlug -> rows, built once: city pages and hospital pages look up by it.
const byCity = new Map<string, Hospital[]>();
for (const h of hospitals) {
  const list = byCity.get(h.citySlug);
  if (list) list.push(h);
  else byCity.set(h.citySlug, [h]);
}

/**
 * The six cities of the original Bajaj network list (the rows with their own
 * pages). Share-bill asks for one of these, and they head the /hospitals hub.
 */
const networkCities = Array.from(new Set(hospitals.filter((h) => h.hasPage).map((h) => h.citySlug))).sort();

/**
 * Retrieval dates for HexaHealth, CGHS, the hospital directory, NABH and
 * Practo. Server only: pages read this and pass the dates down as props. Each
 * is null until the data owner records it, and null renders as "date not recorded".
 */
export function getSourceDates(): SourceDates {
  return sourceDates;
}

export function getAllProcedures(): Procedure[] {
  return procedures;
}

export function getProcedureBySlug(slug: string): Procedure | undefined {
  return procedures.find((p) => p.slug === slug);
}

export function getProceduresAtHospital(hospitalSlug: string): Procedure[] {
  return procedures.filter((p) =>
    p.hospitalPrices.some((hp) => hp.hospitalSlug === hospitalSlug)
  );
}

/** Every city slug with at least one hospital (the /hospitals/[city] routes). */
export function getCitySlugs(): string[] {
  return Array.from(byCity.keys()).sort();
}

/** Display names of the six original network cities, for share-bill's city question. */
export function getNetworkCityNames(): string[] {
  return networkCities.map((slug) => byCity.get(slug)![0].city);
}

export function getNetworkCitySlugs(): string[] {
  return networkCities;
}

export function getHospitalsByCity(citySlug: string): Hospital[] {
  return byCity.get(citySlug.toLowerCase()) ?? [];
}

export function getAllHospitals(): Hospital[] {
  return hospitals;
}

export function getHospitalBySlug(citySlug: string, slug: string): Hospital | undefined {
  return getHospitalsByCity(citySlug).find((h) => h.slug === slug);
}

/** Only hospitals with their own pre-rendered page (hasPage). */
export function getAllSlugs(): { city: string; slug: string }[] {
  return hospitals.filter((h) => h.hasPage).map((h) => ({ city: h.citySlug, slug: h.slug }));
}

/** States with their cities and counts, A to Z (data/generated/meta.json). */
export function getStates(): StateCount[] {
  return states;
}

export function getState(stateSlug: string): StateCount | undefined {
  return states.find((s) => s.slug === stateSlug);
}

/** The certificate-services taxonomy, in display order (type, then most common). */
export function getServiceTerms(): ServiceTerm[] {
  return services;
}

export function getServiceTerm(slug: string): ServiceTerm | undefined {
  return serviceBySlug.get(slug);
}
