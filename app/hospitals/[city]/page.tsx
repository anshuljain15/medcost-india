import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllProcedures,
  getCitySlugs,
  getHospitalsByCity,
  getNetworkCitySlugs,
  getServiceTerm,
  getSourceDates,
  getState,
} from "@/lib/data";
import { cleanCount } from "@/lib/format";
import CityView, { type CityHospital, type CityTerm } from "@/components/CityView";

export function generateStaticParams() {
  return getCitySlugs().map((city) => ({ city }));
}

export const dynamicParams = false;

type Params = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city } = await params;
  const first = getHospitalsByCity(city)[0];
  const label = first ? `${first.city}, ${first.state}` : city;
  return {
    title: `Hospitals in ${first?.city ?? city}`,
    description: `Hospitals in ${label}: NABH accreditation, services, Practo ratings and a map.`,
  };
}

/**
 * Hospitals with at least one HexaHealth price matched to them. Bangalore
 * only (the gate CLAUDE.md describes): procedures.json is a Bangalore pilot,
 * and slugs are unique only within a city.
 */
function pricedSlugs(city: string): Set<string> {
  if (city !== "bangalore") return new Set();
  const slugs = new Set<string>();
  for (const p of getAllProcedures()) {
    for (const hp of p.hospitalPrices) if (hp.hospitalSlug) slugs.add(hp.hospitalSlug);
  }
  return slugs;
}

export default async function CityPage({ params }: Params) {
  const { city } = await params;
  const hospitals = getHospitalsByCity(city);
  if (hospitals.length === 0) notFound();

  const priced = pricedSlugs(city);

  // The certificate services present in this city, as one small table: rows
  // carry indexes into it rather than repeating the names (page weight).
  const counts = new Map<string, number>();
  for (const h of hospitals) for (const s of h.services) counts.set(s, (counts.get(s) ?? 0) + 1);
  const terms: CityTerm[] = Array.from(counts.keys())
    .flatMap((slug) => {
      const term = getServiceTerm(slug);
      return term ? [{ slug, name: term.name, type: term.type, count: counts.get(slug)! }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const termIndex = new Map(terms.map((term, i) => [term.slug, i]));

  // Only the fields the list, filters, map and sheet show, A to Z (the list says so).
  const rows: CityHospital[] = hospitals
    .map((h) => ({
      slug: h.slug,
      name: h.name,
      address: h.address,
      pincode: h.pincode,
      beds: h.nabh?.sanctionedBeds ?? cleanCount(h.bedCount),
      lat: h.lat,
      lon: h.lon,
      priced: priced.has(h.slug),
      page: h.hasPage,
      level: h.nabh?.level ?? null,
      services: h.services.flatMap((s) => (termIndex.has(s) ? [termIndex.get(s)!] : [])),
      practoRating: h.practo?.rating ?? null,
      practoCount: h.practo?.reviewCount ?? null,
      doctors: h.practo?.doctors || cleanCount(h.totalDoctors),
      // A hospital with its own page shows these there, not in this payload.
      detail: h.hasPage ? null : { phone: h.phone, website: h.website, nabh: h.nabh, practo: h.practo },
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));

  const network = getNetworkCitySlugs().includes(city);
  const state = getState(hospitals[0].stateSlug);
  const dates = getSourceDates();

  return (
    <CityView
      cityLabel={hospitals[0].city}
      citySlug={city}
      state={network || !state ? null : { slug: state.slug, label: state.state }}
      hospitals={rows}
      terms={terms}
      dates={{ directory: dates.directory, nabh: dates.nabh }}
    />
  );
}
