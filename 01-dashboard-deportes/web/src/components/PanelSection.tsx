import type { ReactNode } from "react";

/** Titled block of a page: italic h2 over a strong hairline, then content. */
export function PanelSection({
  id,
  title,
  note,
  children,
}: {
  /** Where the index of the page takes you. */
  id?: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mb-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border-strong pb-2">
        <h2 className="display text-xl text-fg">
          {title}
        </h2>
        {note ? <p className="m-0 text-[0.8125rem] text-subtle">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}
