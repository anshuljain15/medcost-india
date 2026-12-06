export type CghsRate = {
  code: string;
  name: string;
  specialty: string;
  nabh: boolean;
  generalWard: string | null;
  semiPrivateWard: string | null;
  privateWard: string | null;
};

export type ProcedureHospitalPrice = {
  hospitalName: string;
  hospitalSlug: string | null;
  min: number | null;
  max: number | null;
  avg: number | null;
};

export type Procedure = {
  slug: string;
  name: string;
  cityLow: number | null;
  cityHigh: number | null;
  hospitalPrices: ProcedureHospitalPrice[];
  cghsReference: CghsRate | null;
  source: string;
  sourceUrl: string;
};

export type Hospital = {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  city: string;
  state: string;
  pincode: string | null;
  phone: string | null;
  emails: string | null;
  networkType: string | null;
  bedCount: string | null;
  icuBeds: string | null;
  rohiniCode: string | null;
  lat: number | null;
  lon: number | null;
  totalDoctors: string | null;
  totalNurses: string | null;
  /** Bajaj list's own accreditation column; `nabh` below is the NABH register itself. */
  nabhFlag: string | null;
  /** URL segment, unique across India ("bangalore", "bilaspur-chhattisgarh"). */
  citySlug: string;
  stateSlug: string;
  /**
   * True for the Bajaj network rows (merged with NABH or not): they get their
   * own pre-rendered page. NABH-only rows are shown on their city page in a
   * sheet (/hospitals/<city>?h=<slug>); ~13k pages would not fit GitHub Pages.
   */
  hasPage: boolean;
  /** From the NABH register and the hospital's certificate PDF; null when not on it. */
  nabh: NabhCertificate | null;
  /** Taxonomy slugs (data/generated/services.json) from the certificate's scope. */
  services: string[];
  website: string | null;
  /** Practo listing, only for a high-confidence name + location match. */
  practo: PractoListing | null;
};

export type NabhLevel = "HCO" | "SHCO" | "Entry-Level HCO" | "Entry-Level SHCO";

export type NabhCertificate = {
  level: NabhLevel | null;
  certificateNo: string | null;
  /** ISO dates as printed on the certificate. */
  validFrom: string | null;
  validThru: string | null;
  pdfUrl: string | null;
  /** Printed on full-accreditation (HCO) certificates only. */
  sanctionedBeds: number | null;
};

export type PractoListing = {
  url: string;
  /** Out of 5; Practo builds it from patients' reviews of the hospital's doctors. */
  rating: number | null;
  reviewCount: number | null;
  recommendations: number | null;
  doctors: number | null;
  /** ISO date the listing was read. */
  fetchedAt: string | null;
};

export type ServiceType = "specialty" | "capability" | "diagnostic" | "lab" | "allied";

export type ServiceTerm = {
  slug: string;
  name: string;
  type: ServiceType;
  hospitalCount: number;
};

export type CityCount = { city: string; slug: string; count: number };
export type StateCount = { state: string; slug: string; count: number; cities: CityCount[] };

export type HospitalReview = {
  author: string;
  rating: number | null;
  text: string;
  publishedAt: string | null;
  profileUrl: string | null;
  avatarUrl: string | null;
  reviewUrl: string | null;
};

export type HospitalReviews = {
  hospitalSlug: string;
  rating: number | null;
  reviewCount: number | null;
  placeId: string | null;
  googleMapsUrl: string | null;
  photos: string[];
  topReviews: HospitalReview[];
  /** Written by data-pipeline/build_review_summaries.py; null until that runs. */
  summary: string | null;
  summaryModel: string | null;
  fetchedAt: string | null;
};

// ---- Medicines (data-pipeline/build_medicines.py -> data/generated/medicines.json)
// A group is every product with the SAME salts, strengths, form and release
// type -- see the decisions in data-pipeline/medicine_parse.py. Prices are per
// tablet/capsule so pack sizes compare; every one carries its source's date.

export type MedicineForm = "tablet" | "capsule";
export type MedicineRelease =
  | "standard"
  | "modified"
  | "dispersible"
  | "mouth-dissolving"
  | "chewable"
  | "effervescent";

export type JanAushadhiProduct = {
  drugCode: string;
  name: string;
  unitSize: string;
  /** null when PMBJP lists the product with MRP 0 (no price published). */
  mrp: number | null;
  perUnit: number | null;
};

export type NppaCeiling = {
  formulation: string;
  dosage: string;
  /** Per tablet/capsule, EXCLUDING GST. */
  ceilingPrice: number;
  soNumber: string;
  soDate: string;
  nlemVersion: number | null;
};

export type MedicineBrand = {
  name: string;
  manufacturer: string | null;
  packLabel: string;
  price: number | null;
  perUnit: number | null;
};

export type MedicineGroupLink = { slug: string; title: string };

export type MedicineGroup = {
  slug: string;
  title: string;
  salts: { name: string; strength: string }[];
  form: MedicineForm;
  release: MedicineRelease;
  janAushadhi: JanAushadhiProduct[];
  nppaCeiling: NppaCeiling | null;
  /** Cheapest brands only (capped); brandCount is the full number. */
  brands: MedicineBrand[];
  brandCount: number;
  brandPerUnit: { min: number; median: number; max: number } | null;
  relatedStrengths: MedicineGroupLink[];
  relatedExtraSalt: MedicineGroupLink[];
};

/**
 * The reference prices the bill checker needs for one group, sliced from
 * MedicineGroup on the server so the browser never gets medicines.json.
 */
export type MedicineRef = {
  slug: string;
  title: string;
  form: MedicineForm;
  /** Cheapest Jan Aushadhi per unit with a published price. */
  jaPerUnit: number | null;
  nppaCeiling: { price: number; soNumber: string; soDate: string } | null;
};

export type MedicinesMeta = {
  janAushadhi: { snapshotDate: string; url: string };
  nppa: { exportDate: string | null; url: string };
  brands: { name: string; url: string; license: string; snapshotDate: string };
  kendras: { snapshotDate: string | null; count: number };
};

/** One PMBJP store. The operator's personal name is deliberately not stored. */
export type JanAushadhiKendra = {
  code: string;
  address: string | null;
  district: string | null;
  state: string;
  pincode: string | null;
};

/**
 * Retrieval dates for sources whose snapshot carries none of its own
 * (data/source-dates.json). ISO "YYYY-MM-DD" or "YYYY-MM", filled in by hand by
 * the data owner. null means "date not recorded" and the UI says exactly that:
 * a date is never inferred from file times or guessed.
 */
export type SourceDates = {
  /** HexaHealth market estimates (procedures.json). */
  hexahealth: string | null;
  /** CGHS rate list (cghs_rates.json and each procedure's cghsReference). */
  cghs: string | null;
  /** Hospital directory (hospitals.json). */
  directory: string | null;
  /** NABH organisation list and certificate PDFs (sources/nabh.py). */
  nabh: string | null;
  /** Practo hospital listings (ratings, doctor counts). */
  practo: string | null;
  /** Lab and scan prices from Tata 1mg Labs and Redcliffe Labs (tests.json). */
  labs: string | null;
  /** WhatsTheCost city estimates for tests and scans (tests.json). */
  whatsthecost: string | null;
};

// ---- Lab tests and scans (data/generated/tests.json, build_tests.py) ------

export type TestGroup = "blood" | "mri" | "ct" | "ultrasound" | "xray" | "heart" | "other";

/** One lab's listed price in one city. `startsAt`: the lowest of the lab's partner centres ("from"). */
export type LabOffer = {
  source: "onemg" | "redcliffe";
  lab: string;
  price: number;
  /** The listed price before the lab's own discount, when higher. */
  mrp: number | null;
  startsAt: boolean;
  /** Redcliffe's home sample collection fee, when listed. */
  homeCollectionFee: number | null;
  url: string;
};

/** WhatsTheCost's own modelled range for a city (not a quote; never mixed into low/high). */
export type WtcEstimate = { label: string; low: number; high: number; url: string; date: string | null };

export type LabTestCity = {
  city: string;
  cityName: string;
  /**
   * Lowest and highest lab price in the city (lab listings only). `high` is
   * null when the dearest listing is a "starts at" price, so the range reads
   * "From ₹X" rather than claiming a ceiling.
   */
  low: number;
  high: number | null;
  /** Cheapest first. */
  offers: LabOffer[];
  wtc: WtcEstimate | null;
};

/** The CGHS rate for the test's code: NABH (Tier I) rate, and the non-NABH rate when listed. */
export type LabTestCghs = { code: string; name: string; rate: number; rateNonNabh?: number };

export type LabTest = {
  slug: string;
  name: string;
  group: TestGroup;
  /** A services.json slug: the NABH service that offers this test (for /hospitals/<city>?service=). */
  service: string | null;
  /** Search-only aliases, never shown. */
  aliases: string[];
  cghs: LabTestCghs | null;
  /** Only cities where at least one lab lists a price, in metro order. */
  cities: LabTestCity[];
};
