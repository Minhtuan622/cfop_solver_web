import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/StudioButtons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Switch } from "@/components/ui/StudioForm";
import { ChevronDown, ChevronUp } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import {
  DEFAULT_COMMUNITY_LAYOUT,
  moveRailWidget,
  updateRailWidget,
  type CommunityLayout,
} from "../lib/communityLayout";

/** Một hàng nút chọn một trong vài giá trị (vd. Ba cột / Chỉ cột bài). */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-1">
      {options.map(option => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={value === option.value ? "selected" : "secondary"}
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

/**
 * Tuỳ chỉnh bố cục bảng tin: ba cột hay chỉ cột bài, cột bài vừa hay rộng, và từng khung hai bên
 * (hiện hay ẩn, bên trái hay phải, thứ tự). Đổi đến đâu trang phía sau đổi theo đến đó.
 */
export function CommunityLayoutDialog({
  layout,
  onChange,
  onClose,
}: {
  layout: CommunityLayout;
  onChange: (next: CommunityLayout | null) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const single = layout.columns === "one";
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("community.layout.title")}</DialogTitle>
          <DialogDescription>{t("community.layout.detail")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5 px-4 pb-2 sm:px-6">
          <p className="m-0 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted lg:hidden">{t("community.layout.narrowNote")}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-ink">{t("community.layout.columns")}</span>
            <Choice
              label={t("community.layout.columns")}
              value={layout.columns}
              options={[
                { value: "three", label: t("community.layout.columns.three") },
                { value: "one", label: t("community.layout.columns.one") },
              ]}
              onChange={columns => onChange({ ...layout, columns })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-ink">{t("community.layout.width")}</span>
            <Choice
              label={t("community.layout.width")}
              value={layout.width}
              options={[
                { value: "normal", label: t("community.layout.width.normal") },
                { value: "wide", label: t("community.layout.width.wide") },
              ]}
              onChange={width => onChange({ ...layout, width })}
            />
          </div>
          <section aria-labelledby="community-layout-widgets" className="flex flex-col gap-2">
            <h3 id="community-layout-widgets" className="m-0 text-sm font-semibold text-ink">{t("community.layout.widgets")}</h3>
            {single ? <p className="m-0 text-xs text-muted">{t("community.layout.singleNote")}</p> : null}
            <ol className={cn("m-0 flex list-none flex-col gap-1.5 p-0", single && "opacity-60")}>
              {layout.widgets.map((item, index) => {
                const name = t(`community.layout.widget.${item.id}`);
                return (
                  <li key={item.id} className="flex items-center gap-2 rounded-xl bg-surface-2 py-1.5 pl-1.5 pr-3">
                    <div className="flex shrink-0 flex-col">
                      <IconButton
                        label={t("community.layout.up", { name })}
                        icon={<ChevronUp className="text-sm" aria-hidden="true" />}
                        className="size-6 text-muted hover:bg-surface-3"
                        disabled={single || index === 0}
                        onClick={() => onChange(moveRailWidget(layout, item.id, -1))}
                      />
                      <IconButton
                        label={t("community.layout.down", { name })}
                        icon={<ChevronDown className="text-sm" aria-hidden="true" />}
                        className="size-6 text-muted hover:bg-surface-3"
                        disabled={single || index === layout.widgets.length - 1}
                        onClick={() => onChange(moveRailWidget(layout, item.id, 1))}
                      />
                    </div>
                    <Choice
                      label={t("community.layout.side", { name })}
                      value={item.side}
                      options={[
                        { value: "left", label: t("community.layout.side.left") },
                        { value: "right", label: t("community.layout.side.right") },
                      ]}
                      disabled={single || !item.on}
                      onChange={side => onChange(updateRailWidget(layout, item.id, { side }))}
                    />
                    <div className="min-w-0 flex-1">
                      <Switch
                        id={`community-layout-${item.id}`}
                        checked={item.on}
                        disabled={single}
                        label={name}
                        onChange={on => onChange(updateRailWidget(layout, item.id, { on }))}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={JSON.stringify(layout) === JSON.stringify(DEFAULT_COMMUNITY_LAYOUT)}
            onClick={() => onChange(null)}
          >
            {t("community.layout.reset")}
          </Button>
          <Button type="button" variant="primary" onClick={onClose}>
            {t("community.layout.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
