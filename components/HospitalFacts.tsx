"use client";

import type { NabhCertificate, NabhLevel, PractoListing, ServiceType } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LanguageProvider";
import { ActionLink } from "@/components/ui/ActionLink";
import { DataText } from "@/components/ui/DataText";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SourceNote } from "@/components/ui/SourceNote";

/**
 * The NABH and Practo facts about one hospital, shared by the full hospital
 * page (HospitalDetailView) and the city page's sheet for NABH-only
 * hospitals (CityView). Everything here is data the server sliced for this
 * one hospital; nothing imports lib/data.
 */

/** A certificate service, resolved on the server from data/generated/services.json. */
export type ServiceRef = { slug: string; name: string; type: ServiceType };

type T = (key: string, vars?: Record<string, string | number>) => string;

/** Literal keys (scripts/check-i18n.cjs checks each one). */
export function nabhLevelLabel(level: NabhLevel | null, t: T): string | null {
  switch (level) {
    case "HCO":
      return t("hospital.levelHco");
    case "SHCO":
      return t("hospital.levelShco");
    case "Entry-Level HCO":
      return t("hospital.levelEntryHco");
    case "Entry-Level SHCO":
      return t("hospital.levelEntryShco");
    default:
      return null;
  }
}

/** Full accreditation (HCO / SHCO), as opposed to entry-level certification. */
export function isFullyAccredited(level: NabhLevel | null): boolean {
  return level === "HCO" || level === "SHCO";
}

const SERVICE_ORDER: ServiceType[] = ["specialty", "capability", "diagnostic", "lab", "allied"];

function serviceGroupLabel(type: ServiceType, n: number, t: T): string {
  switch (type) {
    case "specialty":
      return t("hospital.svcSpecialty", { n });
    case "capability":
      return t("hospital.svcCapability", { n });
    case "diagnostic":
      return t("hospital.svcDiagnostic", { n });
    case "lab":
      return t("hospital.svcLab", { n });
    default:
      return t("hospital.svcAllied", { n });
  }
}

/** Rating, review count and doctor count from Practo, with a link to the reviews. */
export function PractoSection({
  practo,
  id = "hospital-practo",
}: {
  practo: PractoListing | null;
  id?: string;
}) {
  const { t } = useTranslation();
  if (!practo || practo.rating === null) return null;
  const rating = practo.rating.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={t("hospital.practoHeading")} />
      <InsetGroup>
        <ListRow
          leading="star"
          title={<span className="text-headline tabular-nums">{t("hospital.practoRating", { rating })}</span>}
          subtitle={
            practo.reviewCount !== null
              ? t("hospital.practoReviews", { n: practo.reviewCount.toLocaleString("en-IN") })
              : undefined
          }
        />
        {practo.doctors !== null && practo.doctors > 0 && (
          <ListRow title={t("hospital.doctorsPracto")} trailing={practo.doctors.toLocaleString("en-IN")} />
        )}
      </InsetGroup>
      <p className="mt-3 max-w-[65ch] px-4 text-footnote text-label-2">{t("hospital.practoBasis")}</p>
      <div className="px-4">
        <ActionLink href={practo.url} external>
          {t("hospital.seeOnPracto")}
        </ActionLink>
      </div>
      <SourceNote source={t("source.practo")} href={practo.url} date={practo.fetchedAt} anchor="practo" />
    </section>
  );
}

/**
 * Level in words, certificate number, validity and the certificate PDF.
 * "Validity ended" is judged against the date the NABH list was read, never
 * the visitor's clock: the page is static, and the claim is "as of the list".
 */
export function NabhSection({
  nabh,
  listDate,
  id = "hospital-nabh",
}: {
  nabh: NabhCertificate | null;
  listDate: string | null;
  id?: string;
}) {
  const { t, formatDate } = useTranslation();
  if (!nabh) return null;
  const level = nabhLevelLabel(nabh.level, t);
  const ended = Boolean(nabh.validThru && listDate && nabh.validThru < listDate);
  const validity =
    nabh.validFrom && nabh.validThru
      ? t("hospital.validity", { from: formatDate(nabh.validFrom), to: formatDate(nabh.validThru) })
      : nabh.validThru
        ? t("hospital.validUntil", { to: formatDate(nabh.validThru) })
        : null;

  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={t("hospital.nabhHeading")} />
      <InsetGroup>
        {level && (
          <ListRow
            layout="stack"
            title={level}
            meta={validity ?? undefined}
            trailing={<Icon name="check-circle" className="size-5 text-label-2" />}
          />
        )}
        {nabh.certificateNo && (
          <ListRow
            title={t("hospital.certificateNo")}
            trailing={
              <span className="tabular-nums">
                <DataText>{nabh.certificateNo}</DataText>
              </span>
            }
          />
        )}
        {nabh.sanctionedBeds !== null && nabh.sanctionedBeds > 0 && (
          <ListRow title={t("hospital.sanctionedBeds")} trailing={nabh.sanctionedBeds.toLocaleString("en-IN")} />
        )}
      </InsetGroup>
      {ended && nabh.validThru && (
        <p className="mt-3 max-w-[65ch] px-4 text-footnote text-label-2">
          {t("hospital.validityEnded", { date: formatDate(nabh.validThru) })}
        </p>
      )}
      {nabh.pdfUrl && (
        <div className="px-4">
          <ActionLink href={nabh.pdfUrl} external>
            {t("hospital.viewCertificate")}
          </ActionLink>
        </div>
      )}
      <SourceNote source={t("source.nabh")} href={nabh.pdfUrl ?? undefined} date={listDate} anchor="nabh" />
    </section>
  );
}

/** The certificate's scope, grouped by type; specialities open by default. */
export function ServicesSection({ services, id = "hospital-services" }: { services: ServiceRef[]; id?: string }) {
  const { t } = useTranslation();
  if (services.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={t("hospital.servicesHeading")} />
      <p className="mb-3 max-w-[65ch] px-4 text-footnote text-label-2">{t("hospital.servicesLead")}</p>
      <div className="space-y-2">
        {SERVICE_ORDER.map((type) => {
          const names = services.filter((s) => s.type === type).map((s) => s.name);
          if (names.length === 0) return null;
          return (
            <Disclosure key={type} summary={serviceGroupLabel(type, names.length, t)} defaultOpen={type === "specialty"}>
              <ul className="flex flex-wrap gap-2">
                {names.map((name) => (
                  <li key={name} className="rounded-badge bg-fill px-2 py-1 text-callout text-label">
                    <DataText>{name}</DataText>
                  </li>
                ))}
              </ul>
            </Disclosure>
          );
        })}
      </div>
    </section>
  );
}
