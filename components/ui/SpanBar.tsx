import { cx } from "./href";

function pct(v: number, scale: { min: number; max: number }) {
  return Math.max(0, Math.min(100, ((v - scale.min) / (scale.max - scale.min || 1)) * 100));
}

/**
 * One hospital's "from → typical" span on a scale shared by the whole list
 * (design-handoff KneeReplacement.dc.html), with the CGHS general-ward rate as
 * a marker when there is one. role="img" + aria-label carries every figure in
 * words, so the bar is never the only way to read a price; the same figures
 * are also printed beside it.
 */
export function SpanBar({
  low,
  high,
  gov,
  scale,
  label,
  className,
}: {
  low: number;
  high: number;
  gov?: number | null;
  scale: { min: number; max: number };
  label: string;
  className?: string;
}) {
  const left = pct(Math.min(low, high), scale);
  const width = Math.max(1.5, pct(Math.max(low, high), scale) - left);
  return (
    <div role="img" aria-label={label} className={cx("relative h-2.5 rounded-full bg-fill", className)}>
      <span className="mc-grow absolute inset-y-0 rounded-full bg-range-band" style={{ left: `${left}%`, width: `${width}%` }} />
      {gov != null && (
        <span
          className="absolute -top-[5px] h-5 w-1 -translate-x-1/2 rounded-full bg-range-marker ring-2 ring-surface"
          style={{ left: `${pct(gov, scale)}%` }}
        />
      )}
    </div>
  );
}
