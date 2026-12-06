import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { IntentLink, type PrefetchMode } from "./IntentLink";
import { NewTabNote } from "./NewTabNote";
import { cx, isRoutable } from "./href";

/**
 * One row of an InsetGroup (renders the <li>). Linked rows get a hover fill,
 * an inset focus ring and a chevron (the `external` icon for external links).
 * Rows without `href` are plain text and show no chevron, e.g. unmatched
 * hospital names.
 *
 * layout="stack": below 768px the trailing value moves under the text
 * (text-callout, left-aligned); from 768px it sits in the trailing slot. It is
 * one element placed by a two-column grid, so it is never rendered twice.
 *
 * `prefetch` (internal links): Next's default warms the route when the row
 * scrolls into view. Long lists of heavy routes pass "intent" (warm on
 * pointer over, touch or focus) or false.
 */
export function ListRow({
  href,
  external,
  leading,
  title,
  subtitle,
  meta,
  badges,
  trailing,
  layout = "inline",
  prefetch = true,
  onClick,
}: {
  href?: string;
  external?: boolean;
  leading?: IconName;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  badges?: React.ReactNode;
  trailing?: React.ReactNode;
  layout?: "inline" | "stack";
  prefetch?: PrefetchMode;
  /** A row that opens something in place (a sheet) instead of navigating. Ignored with `href`. */
  onClick?: () => void;
}) {
  const linked = Boolean(href) || Boolean(onClick);
  const hasTrailing = trailing !== undefined && trailing !== null && trailing !== false;

  const textParts = (
    <>
      <div className="text-body text-label">{title}</div>
      {subtitle && <div className="text-callout text-label-2">{subtitle}</div>}
      {meta && <div className="text-footnote text-label-2">{meta}</div>}
      {badges && <div className="mt-1 flex flex-wrap gap-1.5">{badges}</div>}
      {linked && external && <NewTabNote />}
    </>
  );

  const content = (
    <>
      {leading && (
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
          <Icon name={leading} className="size-5" />
        </span>
      )}
      {layout === "stack" && hasTrailing ? (
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
          <div className="min-w-0">{textParts}</div>
          <div className="col-span-full mt-0.5 text-left text-callout tabular-nums text-label md:col-span-1 md:mt-0 md:text-right md:text-headline">
            {trailing}
          </div>
        </div>
      ) : (
        <>
          <div className="min-w-0 flex-1">{textParts}</div>
          {hasTrailing && (
            <div className="ml-auto shrink-0 text-right text-headline tabular-nums text-label">{trailing}</div>
          )}
        </>
      )}
      {linked && <Icon name={external ? "external" : "chevron-right"} className="size-4 shrink-0 text-label-3" />}
    </>
  );

  const innerClass = cx(
    "flex min-h-14 items-center gap-3 px-4 py-3",
    linked && "transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-offset-[-3px]"
  );

  let inner: React.ReactNode;
  if (href && external) {
    inner = (
      <a href={href} target="_blank" rel="noopener noreferrer" className={innerClass}>
        {content}
      </a>
    );
  } else if (href && isRoutable(href)) {
    inner =
      prefetch === "intent" ? (
        <IntentLink href={href} className={innerClass}>
          {content}
        </IntentLink>
      ) : (
        <Link href={href} prefetch={prefetch ? undefined : false} className={innerClass}>
          {content}
        </Link>
      );
  } else if (href) {
    inner = (
      <a href={href} className={innerClass}>
        {content}
      </a>
    );
  } else if (onClick) {
    inner = (
      <button type="button" onClick={onClick} className={cx(innerClass, "w-full text-left")}>
        {content}
      </button>
    );
  } else {
    inner = <div className={innerClass}>{content}</div>;
  }

  return (
    <li
      className="relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-hairline last:after:hidden"
    >
      {inner}
    </li>
  );
}
