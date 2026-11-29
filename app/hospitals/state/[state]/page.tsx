import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSourceDates, getState, getStates } from "@/lib/data";
import StateView from "@/components/StateView";

export function generateStaticParams() {
  return getStates().map((s) => ({ state: s.slug }));
}

export const dynamicParams = false;

type Params = { params: Promise<{ state: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { state } = await params;
  const label = getState(state)?.state ?? state;
  return {
    title: `Hospitals in ${label}`,
    description: `NABH-accredited and certified hospitals in ${label}, by city and district.`,
  };
}

// Server component: only this state's city names and counts cross to the client.
export default async function StatePage({ params }: Params) {
  const { state } = await params;
  const s = getState(state);
  if (!s) notFound();
  return (
    <StateView
      state={s.state}
      count={s.count}
      cities={s.cities.map((c) => ({ slug: c.slug, label: c.city, count: c.count }))}
      directoryDate={getSourceDates().directory}
    />
  );
}
