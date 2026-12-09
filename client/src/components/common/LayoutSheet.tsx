import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "@/components/ui/Icon";
import { Input } from "@/components/ui/FormControls";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { LAYOUT_PRESETS, MAX_CUSTOM_NAME_LENGTH, type CustomLayoutControls, type DeviceLayoutControls, type LayoutPreset } from "@/lib/layoutPrefs";
import { cn } from "@/lib/utils";

/** `locked`: khối luôn hiện (không có công tắc), chỉ đổi được vị trí. */
export type LayoutBlockItem = { id: string; label: string; visible: boolean; locked?: boolean };

type LayoutSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  preset: LayoutPreset;
  blocks: LayoutBlockItem[];
  /** Khối chỉ bật/tắt, không nằm trong thứ tự kéo-thả (vd. cột chi tiết bên phải). */
  extraToggles?: LayoutBlockItem[];
  /** Các preset trang hỗ trợ; mặc định cả ba. */
  presets?: readonly LayoutPreset[];
  /** Tiêu đề danh sách khối; mặc định "Khối hiển thị". */
  blocksLabel?: string;
  onPreset: (preset: LayoutPreset) => void;
  onToggle: (id: string, visible: boolean) => void;
  onReorder: (ids: string[]) => void;
  onReset: () => void;
  /** Bố cục đã lưu tên: áp, lưu mới, xóa. */
  custom?: CustomLayoutControls;
  /** Bố cục riêng cho loại thiết bị đang dùng. */
  device?: DeviceLayoutControls;
};

const COARSE_QUERY = "(pointer: coarse)";

function BlockSwitch({ block, onToggle }: { block: LayoutBlockItem; onToggle: (visible: boolean) => void }) {
  if (block.locked) return null;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={block.visible}
      aria-label={block.label}
      onClick={() => onToggle(!block.visible)}
      className="grid shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
    >
      {/* Màn cảm ứng nới nút lên 44px để dễ chạm; công tắc vẽ bên trong nên vẫn giữ đúng hình. */}
      <span aria-hidden="true" className={cn("relative block h-6 w-10 rounded-full transition-colors", block.visible ? "bg-ink" : "bg-surface-3")}>
        <span className={cn("absolute top-1 size-4 rounded-full bg-surface transition-all", block.visible ? "left-5" : "left-1")} />
      </span>
    </button>
  );
}

function BlockRow({
  block,
  index,
  count,
  coarse,
  onToggle,
  onMove,
}: {
  block: LayoutBlockItem;
  index: number;
  count: number;
  coarse: boolean;
  onToggle: (visible: boolean) => void;
  onMove: (delta: number) => void;
}) {
  const { t } = useLanguage();
  const sortable = useSortable({ id: block.id });
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
  };
  return (
    <li
      ref={sortable.setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2 rounded-panel bg-surface-2 px-2 py-1.5",
        sortable.isDragging && "relative z-10 bg-surface-3"
      )}
    >
      {coarse ? (
        <span className="flex shrink-0 flex-col">
          <button
            type="button"
            className="grid size-6 place-items-center text-muted disabled:opacity-30"
            disabled={index === 0}
            aria-label={`${t("layout.moveUp")}: ${block.label}`}
            onClick={() => onMove(-1)}
          >
            <ChevronUp aria-hidden="true" />
          </button>
          <button
            type="button"
            className="grid size-6 place-items-center text-muted disabled:opacity-30"
            disabled={index === count - 1}
            aria-label={`${t("layout.moveDown")}: ${block.label}`}
            onClick={() => onMove(1)}
          >
            <ChevronDown aria-hidden="true" />
          </button>
        </span>
      ) : (
        <button
          type="button"
          ref={sortable.setActivatorNodeRef}
          className="grid size-8 shrink-0 cursor-grab touch-none place-items-center text-muted"
          aria-label={`${t("layout.drag")}: ${block.label}`}
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <GripVertical aria-hidden="true" />
        </button>
      )}
      <span className="min-w-0 flex-1 text-sm font-medium text-ink">
        {block.label}
      </span>
      <BlockSwitch block={block} onToggle={onToggle} />
    </li>
  );
}

function DeviceSwitch({ device }: { device: DeviceLayoutControls }) {
  const { t } = useLanguage();
  const label = t(`layout.device.${device.type}`);
  return (
    <section className="flex items-center gap-3 rounded-panel bg-surface-2 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-medium text-ink">{label}</p>
        <p className="m-0 text-xs text-muted">{device.separate ? t("layout.device.on") : t("layout.device.off")}</p>
      </div>
      <BlockSwitch block={{ id: "device", label, visible: device.separate }} onToggle={device.setSeparate} />
    </section>
  );
}

function SavedLayouts({ custom }: { custom: CustomLayoutControls }) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const save = () => {
    if (!name.trim()) return;
    custom.save(name);
    setName("");
  };
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 px-1 text-xs font-semibold text-muted">{t("layout.saved")}</h3>
      {custom.items.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t("layout.saved")}>
          {custom.items.map(item => (
            <li key={item.id} className="flex items-center">
              <Button
                size="sm"
                variant={item.id === custom.activeId ? "selected" : "soft"}
                aria-pressed={item.id === custom.activeId}
                className="rounded-r-none"
                onClick={() => custom.apply(item.id)}
              >
                {item.name}
              </Button>
              <Button
                size="sm"
                variant={item.id === custom.activeId ? "selected" : "soft"}
                className="rounded-l-none px-2"
                aria-label={`${t("layout.deleteSaved")}: ${item.name}`}
                onClick={() => custom.remove(item.id)}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 px-1 text-xs text-muted">{t("layout.savedEmpty")}</p>
      )}
      {custom.canSave ? (
        <form
          className="flex gap-2"
          onSubmit={event => {
            event.preventDefault();
            save();
          }}
        >
          <Input
            value={name}
            maxLength={MAX_CUSTOM_NAME_LENGTH}
            placeholder={t("layout.savedName")}
            aria-label={t("layout.savedName")}
            onChange={event => setName(event.target.value)}
            className="py-1.5"
          />
          <Button type="submit" size="sm" variant="soft" disabled={!name.trim()} className="shrink-0">
            {t("layout.saveCurrent")}
          </Button>
        </form>
      ) : (
        <p className="m-0 px-1 text-xs text-muted">{t("layout.savedFull")}</p>
      )}
    </section>
  );
}

/** Bố cục của một trang: chọn preset, bật/tắt khối, kéo (hoặc bấm lên/xuống trên cảm ứng) để đổi thứ tự. */
export function LayoutSheet({
  open,
  onOpenChange,
  title,
  preset,
  blocks,
  extraToggles = [],
  presets = LAYOUT_PRESETS,
  blocksLabel,
  onPreset,
  onToggle,
  onReorder,
  onReset,
  custom,
  device,
}: LayoutSheetProps) {
  const { t } = useLanguage();
  const coarse = useMediaQuery(COARSE_QUERY);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = blocks.map(block => block.id);

  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return;
    onReorder(arrayMove(ids, from, to));
  };
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    moveTo(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <div className="flex flex-col gap-4 px-2 pb-2 pt-1">
        {device ? <DeviceSwitch device={device} /> : null}
        {presets.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="m-0 px-1 text-xs font-semibold text-muted">
            {t("layout.preset")}
          </h3>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t("layout.preset")}
          >
            {presets.map(item => (
              <Button
                key={item}
                size="sm"
                variant={item === preset ? "selected" : "soft"}
                aria-pressed={item === preset}
                onClick={() => onPreset(item)}
              >
                {t(`layout.preset.${item}`)}
              </Button>
            ))}
          </div>
        </section>
        ) : null}
        {blocks.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="m-0 px-1 text-xs font-semibold text-muted">
            {blocksLabel ?? t("layout.blocks")}
          </h3>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {blocks.map((block, index) => (
                  <BlockRow
                    key={block.id}
                    block={block}
                    index={index}
                    count={blocks.length}
                    coarse={coarse}
                    onToggle={visible => onToggle(block.id, visible)}
                    onMove={delta => moveTo(index, index + delta)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </section>
        ) : null}
        {extraToggles.length ? (
          <ul aria-label={blocks.length ? undefined : (blocksLabel ?? t("layout.blocks"))} className="m-0 flex list-none flex-col gap-2 p-0">
            {extraToggles.map(block => (
              <li key={block.id} className="flex items-center gap-2 rounded-panel bg-surface-2 px-3 py-1.5">
                <span className="min-w-0 flex-1 text-sm font-medium text-ink">{block.label}</span>
                <BlockSwitch block={block} onToggle={visible => onToggle(block.id, visible)} />
              </li>
            ))}
          </ul>
        ) : null}
        {custom ? <SavedLayouts custom={custom} /> : null}
        <div>
          <Button size="sm" variant="ghost" onClick={onReset}>
            {t("layout.reset")}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
