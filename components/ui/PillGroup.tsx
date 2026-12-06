import { cx } from "./href";

const BASE =
  "flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 text-callout font-semibold transition-colors duration-150 ease-fade peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus";

const TONE = {
  // Home search tabs: plain text, the chosen one in deep teal.
  tabs: "text-label-2 hover:bg-fill peer-checked:bg-inverse peer-checked:text-inverse-fg",
  // Filters ("All / Surgery / Tests & scans"): outlined pills, the chosen one filled.
  pills: "border border-control bg-surface text-label hover:border-accent peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-fg",
} as const;

/**
 * A radio group drawn as pills (design-handoff: the hero search tabs and the
 * "Popular prices" filter). Native radios give arrow-key movement; the chosen
 * pill differs in fill AND weight/contrast, never by hue alone.
 */
export function PillGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  tone = "pills",
  className,
}: {
  name: string;
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  tone?: keyof typeof TONE;
  className?: string;
}) {
  return (
    <fieldset className={cx("min-w-0", className)}>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span className={cx(BASE, TONE[tone])}>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
