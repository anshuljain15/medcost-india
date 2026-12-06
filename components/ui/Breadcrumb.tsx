import Link from "next/link";
import { Fragment } from "react";

/**
 * "Home / Surgery & procedures / Knee replacement surgery" (design-handoff
 * KneeReplacement.dc.html). The last crumb is the current page: plain text with
 * aria-current, never a link to itself.
 */
export function Breadcrumb({ label, items }: { label: string; items: { href?: string; label: React.ReactNode }[] }) {
  return (
    <nav aria-label={label} className="text-footnote text-label-2">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <Fragment key={i}>
              <li className={last ? "min-w-0 text-label" : undefined} aria-current={last ? "page" : undefined}>
                {item.href && !last ? (
                  <Link href={item.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-accent hover:underline">
                    {item.label}
                  </Link>
                ) : (
                  item.label
                )}
              </li>
              {!last && (
                <li aria-hidden="true" className="text-label-3">
                  /
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
