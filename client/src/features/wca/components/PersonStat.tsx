export function PersonStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-panel bg-surface px-4 py-3">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="m-0 mt-0.5 text-xl font-bold tabular-nums text-ink">{value.toLocaleString("en-US")}</p>
    </div>
  );
}
