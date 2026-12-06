import type { IllustrationName } from "@/components/ui/Illustration";
import type { IconName } from "@/components/ui/Icon";
import type { GroupKey } from "./procedureGroups";
import type { TestGroup } from "./types";

// Which icon stands for each group, in list rows and page illustrations.
// Decoration only: the group a procedure or test sits in is a reading aid,
// never a clinical claim (lib/procedureGroups.ts), and every image is
// aria-hidden next to the real name.

export const PROCEDURE_GROUP_ICON: Record<GroupKey, IconName> = {
  heart: "heart-pulse",
  bones: "bone",
  eye: "eye",
  stomach: "utensils",
  weightLoss: "scale",
  women: "hand-heart",
  kidney: "bean",
  cancer: "ribbon",
  general: "stethoscope",
  entLungs: "ear",
  cosmetic: "sparkles",
  other: "cross",
};

export const TEST_GROUP_ICON: Record<TestGroup, IconName> = {
  blood: "droplet",
  mri: "brain",
  ct: "aperture",
  ultrasound: "waves",
  xray: "bone",
  heart: "activity",
  other: "microscope",
};

/** A medicine's form ("tablet", "capsule", …) as an icon. */
export function medicineFormIcon(form: string | null | undefined): IconName {
  if (form === "capsule") return "pill";
  return "pill-bottle";
}

/** Pages with one of the design's own illustrations (design-handoff/illustrations); the rest use Spot. */
export const ILLUSTRATION_BY_SLUG: Record<string, IllustrationName> = {
  "knee-replacement-surgery": "knee",
  "cataract-surgery": "eye",
  angioplasty: "heart",
  "laparoscopic-cholecystectomy": "gallbladder",
  "mri-brain": "brain-mri",
  "ct-head": "ct-head",
  cbc: "blood",
  "thyroid-profile": "thyroid",
};
