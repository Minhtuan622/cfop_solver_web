import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Cube } from "@/lib/cubes";
import { cn } from "@/lib/utils";

/** Chọn con khối đang cầm; "" là không ghi khối. */
export function CubeSelect({
  cubes,
  value,
  onChange,
  className,
}: {
  cubes: readonly Cube[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <label className={cn("min-w-0 sm:w-52 sm:flex-none", className)}>
      <span className="sr-only">{t("cubes.selectLabel")}</span>
      <Select className="rounded-full px-3.5 py-2.5" buttonClassName="whitespace-nowrap [&>span:first-child]:truncate" value={value} onChange={event => onChange(event.target.value)}>
        <option value="">{t("cubes.none")}</option>
        {cubes.map(cube => (
          <option key={cube.id} value={cube.id}>
            {cube.name}
          </option>
        ))}
      </Select>
    </label>
  );
}
