import { BASE_PATH } from "@/lib/basePath";
import { cx } from "./href";

/** The design's illustrations (design-handoff/illustrations, served from public/illustrations). */
export type IllustrationName =
  | "knee"
  | "eye"
  | "heart"
  | "gallbladder"
  | "brain-mri"
  | "ct-head"
  | "blood"
  | "thyroid"
  | "savings-story";

/**
 * One of the design's illustrations, as a static SVG. Each carries its own
 * pastel disc, so it reads as a sticker on light and dark pages alike. Decorative
 * by default (alt=""); pass `alt` when the picture says something the text
 * next to it does not.
 */
export function Illustration({
  name,
  size,
  alt = "",
  className,
  eager,
}: {
  name: IllustrationName;
  /** Rendered width and height in px (the files are square, except savings-story at 560×440). */
  size: number;
  alt?: string;
  className?: string;
  /** Above the fold (hero, title band): load straight away. */
  eager?: boolean;
}) {
  const story = name === "savings-story";
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static export: next/image would not optimise these anyway
    <img
      src={`${BASE_PATH}/illustrations/${name}.svg`}
      alt={alt}
      width={size}
      height={story ? Math.round((size * 440) / 560) : size}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cx("block shrink-0 select-none", className)}
    />
  );
}
