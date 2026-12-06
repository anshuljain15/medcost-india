import { iconPaths } from "@/components/ui/Icon";
import { cx } from "@/components/ui/href";

/**
 * Home hero illustration: a hospital bill being checked. A bill card with
 * line items (one marked as checked), a price tag with the rupee sign, a
 * magnifier over the total, a capsule, and small crosses and dots. Drawn in
 * role tokens only, so it follows light and dark themes; aria-hidden.
 */
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 440 360"
      aria-hidden="true"
      focusable="false"
      className={cx("h-auto w-full", className)}
    >
      {/* base blob */}
      <path
        d="M228 22c78 4 160 52 172 132s-34 168-130 182S58 320 38 236 70 54 150 30c26-8 52-9 78-8Z"
        className="fill-accent-soft"
      />
      <circle cx="378" cy="62" r="16" className="fill-surface stroke-hairline" strokeWidth="2.5" />
      <path d="M62 70v18M53 79h18" className="stroke-accent" strokeWidth="4" strokeLinecap="round" />
      <path d="M398 250v12M392 256h12" className="stroke-accent" strokeWidth="3" strokeLinecap="round" />
      <circle cx="44" cy="186" r="5" className="fill-accent" />
      <circle cx="404" cy="300" r="4" className="fill-accent-soft-hover" />

      {/* the bill */}
      <g transform="rotate(-4 220 190)">
        <rect x="128" y="62" width="184" height="246" rx="12" className="fill-surface stroke-hairline" strokeWidth="2" />
        {/* header */}
        <rect x="150" y="86" width="86" height="12" rx="6" className="fill-label-3" opacity="0.55" />
        <rect x="150" y="106" width="56" height="8" rx="4" className="fill-hairline" />
        <line x1="150" y1="130" x2="290" y2="130" className="stroke-hairline" strokeWidth="2" />
        {/* line items */}
        {[148, 176, 204].map((y) => (
          <g key={y}>
            <rect x="150" y={y} width="78" height="9" rx="4.5" className="fill-fill" />
            <rect x="252" y={y} width="38" height="9" rx="4.5" className="fill-fill" />
          </g>
        ))}
        {/* the checked line */}
        <rect x="142" y="226" width="156" height="26" rx="6" className="fill-accent-soft" />
        <rect x="150" y="235" width="70" height="9" rx="4.5" className="fill-accent" opacity="0.55" />
        <circle cx="280" cy="239" r="9" className="fill-accent" />
        <path d="m275.5 239 3 3 6-6" fill="none" className="stroke-accent-fg" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* total */}
        <line x1="150" y1="266" x2="290" y2="266" className="stroke-hairline" strokeWidth="2" />
        <rect x="150" y="278" width="40" height="10" rx="5" className="fill-label-3" opacity="0.55" />
        <rect x="236" y="276" width="54" height="14" rx="7" className="fill-label-3" opacity="0.7" />
      </g>

      {/* price tag with the rupee sign */}
      <g transform="translate(286 70) rotate(14)">
        <path
          d="M18 0h58a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H18a8 8 0 0 1-6-2.7L-6 40a9 9 0 0 1 0-12L12 2.7A8 8 0 0 1 18 0Z"
          className="fill-accent"
        />
        <circle cx="8" cy="34" r="5" className="fill-accent-soft" />
        <g
          transform="translate(32 13) scale(1.75)"
          fill="none"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-accent-fg"
        >
          {iconPaths("indian-rupee")}
        </g>
      </g>

      {/* magnifier over the total */}
      <g>
        <line x1="344" y1="318" x2="372" y2="346" className="stroke-accent-strong" strokeWidth="12" strokeLinecap="round" />
        <circle cx="318" cy="292" r="38" className="fill-surface stroke-accent-strong" strokeWidth="9" />
        <circle cx="318" cy="292" r="26" className="fill-accent-soft" />
        <path d="M304 292h28M318 278v28" className="stroke-accent" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* capsule */}
      <g transform="translate(70 262) rotate(-32)">
        <rect x="0" y="0" width="76" height="30" rx="15" className="fill-surface stroke-accent-strong" strokeWidth="3" />
        <path d="M38 1.5h22a13.5 13.5 0 0 1 0 27H38Z" className="fill-accent" />
      </g>
    </svg>
  );
}
