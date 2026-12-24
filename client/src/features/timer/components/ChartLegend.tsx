/** Chú thích màu cho biểu đồ đường: không có nó thì không biết đường nào là Ao5, đường nào là Ao12. */
export function ChartLegend({ items }: { items: readonly { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-x-4 gap-y-1 p-0 text-xs font-semibold text-muted">
      {items.map(item => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-4 border-t-[3px]" style={{ borderColor: item.color, borderTopStyle: item.dashed ? "dashed" : "solid" }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
