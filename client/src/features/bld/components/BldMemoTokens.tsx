export function BldMemoTokens({
  title,
  memo,
  buffer,
  emptyLabel = "Solved",
}: {
  title: string;
  memo: string[];
  buffer: string;
  emptyLabel?: string;
}) {
  return (
    <section>
      <div className="h-full rounded-panel bg-surface-2">
        <div className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight mb-0">
              {title}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-surface-3 text-ink">
              Buffer {buffer}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {memo.length ? (
              memo.map((pair, index) => (
                <span
                  key={`${pair}-${index}`}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-surface-2 text-ink font-mono"
                >
                  {pair}
                </span>
              ))
            ) : (
              <span className="text-muted">{emptyLabel}</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
