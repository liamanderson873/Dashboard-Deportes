/**
 * Compact grid of figures on one white plate: a label over a scoreboard
 * value, cells split by hairlines (the plate scopes the light border colour).
 */
export function StatGrid({
  items,
}: {
  items: { label: string; value: string; hint?: string; unavailable?: boolean }[];
}) {
  return (
    <div className="overflow-hidden rounded-panel bg-card">
      <dl className="m-0 grid grid-cols-2 gap-px bg-border md:grid-cols-4">
        {items.map((i) => (
          <div key={i.label} className="flex min-w-0 flex-col gap-1.5 bg-card p-4">
            <dt className="eyebrow">{i.label}</dt>
            <dd
              className={`m-0 ${
                i.unavailable
                  ? "text-[0.875rem] leading-8 text-subtle"
                  : "score text-[1.75rem] text-fg"
              }`}
            >
              {i.value}
            </dd>
            {i.hint ? <dd className="m-0 text-xs text-subtle">{i.hint}</dd> : null}
          </div>
        ))}
      </dl>
    </div>
  );
}
