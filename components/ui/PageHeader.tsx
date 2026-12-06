import { BackLink } from "./BackLink";
import type { PrefetchMode } from "./IntentLink";

/**
 * BackLink, H1, lead, meta and an optional slot (badges, actions). `art` is a
 * decorative illustration (usually a <Spot>) shown to the right of the title
 * block; it never takes the place of words.
 */
export function PageHeader({
  back,
  title,
  lead,
  meta,
  children,
  display,
  art,
}: {
  back?: { href: string; label: string; prefetch?: PrefetchMode };
  title: React.ReactNode;
  lead?: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
  display?: boolean;
  art?: React.ReactNode;
}) {
  return (
    <div className="mb-8 md:mb-12">
      {back && <BackLink href={back.href} label={back.label} prefetch={back.prefetch} />}
      <div className="flex items-start gap-4 md:gap-8">
        <div className="min-w-0 flex-1">
          <h1 className={display ? "text-display text-label text-balance" : "text-title1 text-label text-balance"}>
            {title}
          </h1>
          {lead && <p className="mt-4 max-w-[60ch] text-lead text-label-2">{lead}</p>}
          {meta && <p className="mt-2 text-callout text-label-2">{meta}</p>}
        </div>
        {art && <div className="-mt-1 shrink-0">{art}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
