import { iconPaths, type IconName } from "./Icon";
import { cx } from "./href";

const SIZE = {
  sm: "w-18",
  md: "w-24 md:w-30",
  lg: "w-30 md:w-40",
} as const;

/**
 * A spot illustration: one icon drawn large on a soft accent shape, with a
 * small cross, a ring and a dot around it. Every colour is a role token
 * (fill-/stroke- utilities), so it follows light and dark themes. Always
 * decorative (aria-hidden): the real name sits next to it.
 *
 * `step` puts a numbered badge on it (home "How MedCost works").
 */
export function Spot({
  icon,
  size = "md",
  step,
  className,
}: {
  icon: IconName;
  size?: keyof typeof SIZE;
  step?: number;
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 96"
      aria-hidden="true"
      focusable="false"
      className={cx("h-auto shrink-0", SIZE[size], className)}
    >
      {/* soft base shape */}
      <path
        d="M60 8c22 0 46 10 50 34s-12 46-40 48S12 82 10 58 38 8 60 8Z"
        className="fill-accent-soft"
      />
      {/* ring, top right */}
      <circle cx="101" cy="17" r="8" className="fill-surface stroke-hairline" strokeWidth="2" />
      {/* small cross, top left */}
      <path d="M17 14v10M12 19h10" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" />
      {/* dots, bottom right */}
      <circle cx="106" cy="74" r="3" className="fill-accent" />
      <circle cx="96" cy="84" r="2" className="fill-accent-soft-hover" />
      {/* the icon, 2x on the 24px grid */}
      <g
        transform="translate(36 24) scale(2)"
        fill="none"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-accent-strong"
      >
        {iconPaths(icon)}
      </g>
      {step !== undefined && (
        <g>
          <circle cx="22" cy="74" r="14" className="fill-accent" />
          <text
            x="22"
            y="79.5"
            textAnchor="middle"
            className="fill-accent-fg font-display"
            fontSize="16"
            fontWeight="600"
          >
            {step}
          </text>
        </g>
      )}
    </svg>
  );
}
