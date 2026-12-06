/**
 * A flat bordered list: white, hairline border, full-width dividers. Children
 * are <ListRow>s (each an <li>). No shadow (shadows are for interactive cards). Pass `headingId` to name the
 * section by its heading.
 */
export function InsetGroup({
  heading,
  headingId,
  footer,
  children,
}: {
  heading?: string;
  headingId?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={heading && headingId ? headingId : undefined}>
      {heading && (
        <h2 id={headingId} className="pb-2 text-callout font-semibold text-label">
          {heading}
        </h2>
      )}
      <ul className="overflow-hidden rounded-card border border-hairline bg-surface">{children}</ul>
      {footer && <div className="pt-2 text-footnote text-label-2">{footer}</div>}
    </section>
  );
}
