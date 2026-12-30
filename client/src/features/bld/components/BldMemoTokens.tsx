import { toast } from "sonner";
import { Badge } from "@/components/ui/Badge";
import { RoundButton } from "@/components/ui/DesignSystem";
import { Copy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";

/** Một nhóm ghi nhớ (cạnh hoặc góc): đọc theo cặp chữ, sao chép riêng từng nhóm. */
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
  const { t } = useLanguage();
  const copy = async () => {
    const ok = await copyText(memo.join(" "));
    if (ok) toast.success(t("bld.memo.copied", { title }));
    else toast.error(t("bld.memo.copyFailed"));
  };
  return (
    <section>
      <div className="h-full rounded-panel bg-surface-2">
        <div className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight mb-0">
              {title}
            </h3>
            <div className="flex items-center gap-2">
              <Badge tone="strong" className="gap-1">
                Buffer {buffer}
              </Badge>
              {memo.length ? <RoundButton size="sm" label={t("bld.memo.copy", { title })} icon={<Copy />} onClick={() => void copy()} /> : null}
            </div>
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
