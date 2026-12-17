import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { EyeOff, GripVertical, Plus, RotateCcw, X } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { DESK_MAX_COLUMNS, DESK_MIN_SPAN, type DeskLayout, type DeskLayoutControls } from "@/lib/deskLayout";
import { cn } from "@/lib/utils";
import type { DeskPanel } from "./DeskLayout";

const COLUMN_PREFIX = "desk-col-";

function cloneLayout(layout: DeskLayout): DeskLayout {
  return { columns: layout.columns.map(column => ({ span: column.span, ids: [...column.ids] })), hidden: [...layout.hidden] };
}

/** Thêm cột mới bằng cách lấy bớt độ rộng của cột rộng nhất; trả về null nếu không còn chỗ. */
export function addDeskColumn(layout: DeskLayout): DeskLayout | null {
  if (layout.columns.length >= DESK_MAX_COLUMNS) return null;
  const widest = layout.columns.reduce((best, column, index) => (column.span > layout.columns[best].span ? index : best), 0);
  const give = Math.min(3, layout.columns[widest].span - DESK_MIN_SPAN);
  if (give < DESK_MIN_SPAN) return null;
  const next = cloneLayout(layout);
  next.columns[widest].span -= give;
  next.columns.push({ span: give, ids: [] });
  return next;
}

/** Đổi độ rộng hai cột liền nhau, tổng của hai cột giữ nguyên, mỗi cột không hẹp hơn DESK_MIN_SPAN. */
export function resizeDeskColumns(layout: DeskLayout, left: number, leftSpan: number): DeskLayout {
  const next = cloneLayout(layout);
  const total = next.columns[left].span + next.columns[left + 1].span;
  const span = Math.min(Math.max(Math.round(leftSpan), DESK_MIN_SPAN), total - DESK_MIN_SPAN);
  next.columns[left].span = span;
  next.columns[left + 1].span = total - span;
  return next;
}

/** Chuyển một khối sang cột khác (hoặc chỗ khác trong cùng cột), đứng trước khối `beforeId` nếu có. */
export function moveDeskPanel(layout: DeskLayout, id: string, toColumn: number, beforeId?: string): DeskLayout {
  const next = cloneLayout(layout);
  for (const column of next.columns) column.ids = column.ids.filter(item => item !== id);
  const target = next.columns[toColumn];
  const at = beforeId ? target.ids.indexOf(beforeId) : -1;
  if (at >= 0) target.ids.splice(at, 0, id);
  else target.ids.push(id);
  return next;
}

function PanelCard({ panel, onHide }: { panel: DeskPanel; onHide: () => void }) {
  const { t } = useLanguage();
  const sortable = useSortable({ id: panel.id });
  return (
    <li
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}
      data-desk-panel={panel.id}
      className={cn("flex min-w-0 flex-col rounded-card bg-surface", sortable.isDragging && "relative z-10 opacity-80")}
    >
      <div className="flex items-center gap-2 rounded-t-card bg-primary-soft px-2 py-1.5">
        <button
          type="button"
          ref={sortable.setActivatorNodeRef}
          className="grid size-8 shrink-0 cursor-grab place-items-center rounded-full text-ink hover:bg-surface active:cursor-grabbing"
          aria-label={`${t("layout.drag")}: ${panel.label}`}
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <GripVertical aria-hidden="true" />
        </button>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{panel.label}</span>
        {panel.locked ? (
          <span className="shrink-0 text-xs text-muted">{t("layout.desk.main")}</span>
        ) : (
          <Button variant="ghost" size="xs" className="size-8 shrink-0 !p-0" aria-label={t("layout.desk.hide", { name: panel.label })} title={t("layout.desk.hide", { name: panel.label })} onClick={onHide}>
            <EyeOff aria-hidden="true" />
          </Button>
        )}
      </div>
      {/* Nội dung thật để thấy ngay kết quả, nhưng không bấm hay gõ vào được khi đang sửa. */}
      <div inert className="pointer-events-none max-h-80 select-none overflow-hidden p-1 opacity-90">
        {panel.node}
      </div>
    </li>
  );
}

function Column({
  index,
  ids,
  span,
  panels,
  canRemove,
  onHide,
  onRemove,
}: {
  index: number;
  ids: string[];
  span: number;
  panels: Map<string, DeskPanel>;
  canRemove: boolean;
  onHide: (id: string) => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const droppable = useDroppable({ id: `${COLUMN_PREFIX}${index}` });
  return (
    <section
      ref={droppable.setNodeRef}
      data-desk-edit-column={index}
      aria-label={t("layout.desk.column", { n: index + 1 })}
      className={cn("flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto rounded-card p-2 scroll-hidden", droppable.isOver ? "bg-primary-soft" : "bg-surface-2")}
      style={{ flex: `${span} 1 0%` }}
    >
      <header className="flex items-center gap-2 px-1">
        <span className="text-xs font-semibold text-muted">{t("layout.desk.column", { n: index + 1 })}</span>
        <span className="text-xs tabular-nums text-muted">{span}/12</span>
        {canRemove ? (
          <Button variant="ghost" size="xs" className="ml-auto" onClick={onRemove}>
            <X aria-hidden="true" />
            {t("layout.desk.removeColumn")}
          </Button>
        ) : null}
      </header>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {ids.map(id => {
            const panel = panels.get(id);
            return panel ? <PanelCard key={id} panel={panel} onHide={() => onHide(id)} /> : null;
          })}
        </ul>
      </SortableContext>
      {!ids.length ? (
        <p className="m-0 grid min-h-40 flex-1 place-items-center rounded-panel bg-surface px-3 text-center text-sm text-muted">{t("layout.desk.empty")}</p>
      ) : null}
    </section>
  );
}

function Splitter({
  left,
  layout,
  containerRef,
  onChange,
}: {
  left: number;
  layout: DeskLayout;
  containerRef: RefObject<HTMLDivElement | null>;
  onChange: (next: DeskLayout) => void;
}) {
  const { t } = useLanguage();
  const start = useRef<{ x: number; span: number } | null>(null);
  const [active, setActive] = useState(false);
  const leftSpan = layout.columns[left].span;
  const total = leftSpan + layout.columns[left + 1].span;
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, span: leftSpan };
    setActive(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!start.current) return;
    const width = containerRef.current?.getBoundingClientRect().width ?? 0;
    if (!width) return;
    const unit = width / 12;
    const next = start.current.span + (event.clientX - start.current.x) / unit;
    if (Math.round(next) !== leftSpan) onChange(resizeDeskColumns(layout, left, next));
  };
  const stop = () => {
    start.current = null;
    setActive(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    onChange(resizeDeskColumns(layout, left, leftSpan + step));
  };
  return (
    <button
      type="button"
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={DESK_MIN_SPAN}
      aria-valuemax={total - DESK_MIN_SPAN}
      aria-valuenow={leftSpan}
      aria-label={t("layout.desk.resize", { left: left + 1, right: left + 2 })}
      data-desk-splitter={left}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
      className="group grid w-4 shrink-0 cursor-col-resize touch-none place-items-center self-stretch rounded-full"
    >
      <span aria-hidden="true" className={cn("block h-16 w-1.5 rounded-full transition-colors", active ? "bg-primary" : "bg-surface-3 group-hover:bg-primary")} />
    </button>
  );
}

/** Trình sửa bố cục máy tính: kéo khối giữa các cột, kéo thanh chia để đổi độ rộng, ẩn hiện khối. */
export function DeskLayoutEditor({
  controls,
  panels,
  className,
}: {
  controls: DeskLayoutControls;
  panels: readonly DeskPanel[];
  className?: string;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(() => cloneLayout(controls.layout));
  const columnsRef = useRef<HTMLDivElement>(null);
  const panelById = new Map(panels.map(panel => [panel.id, panel]));
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Đang sửa thì phím Space/Enter không được lọt xuống trang (vd. bấm giờ) khi không đứng ở nút nào.
  useEffect(() => {
    const guard = (event: globalThis.KeyboardEvent) => {
      if (event.code !== "Space" && event.code !== "Enter") return;
      const target = event.target as HTMLElement | null;
      if (target && target !== document.body && target.closest("button, a, input, select, textarea")) return;
      event.stopPropagation();
    };
    window.addEventListener("keydown", guard, true);
    window.addEventListener("keyup", guard, true);
    return () => {
      window.removeEventListener("keydown", guard, true);
      window.removeEventListener("keyup", guard, true);
    };
  }, []);

  const columnOf = (id: string) => {
    if (id.startsWith(COLUMN_PREFIX)) return Number(id.slice(COLUMN_PREFIX.length));
    const index = draft.columns.findIndex(column => column.ids.includes(id));
    return index >= 0 ? index : null;
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = columnOf(String(active.id));
    const to = columnOf(String(over.id));
    if (from === null || to === null || from === to) return;
    const beforeId = String(over.id).startsWith(COLUMN_PREFIX) ? undefined : String(over.id);
    setDraft(current => moveDeskPanel(current, String(active.id), to, beforeId));
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = columnOf(String(active.id));
    const to = columnOf(String(over.id));
    if (from === null || to === null || from !== to) return;
    setDraft(current => {
      const next = cloneLayout(current);
      const ids = next.columns[from].ids;
      const oldIndex = ids.indexOf(String(active.id));
      const newIndex = ids.indexOf(String(over.id));
      if (oldIndex < 0 || newIndex < 0) return current;
      next.columns[from].ids = arrayMove(ids, oldIndex, newIndex);
      return next;
    });
  };

  const hide = (id: string) =>
    setDraft(current => {
      const next = cloneLayout(current);
      for (const column of next.columns) column.ids = column.ids.filter(item => item !== id);
      next.hidden.push(id);
      return next;
    });

  const show = (id: string) =>
    setDraft(current => {
      const home = controls.defaultLayout.columns.findIndex(column => column.ids.includes(id));
      const next = moveDeskPanel(current, id, Math.min(Math.max(home, 0), current.columns.length - 1));
      next.hidden = next.hidden.filter(item => item !== id);
      return next;
    });

  const removeColumn = (index: number) =>
    setDraft(current => {
      const next = cloneLayout(current);
      const [removed] = next.columns.splice(index, 1);
      // Độ rộng của cột bỏ đi trả cho cột bên cạnh.
      next.columns[Math.max(0, index - 1)].span += removed.span;
      return next;
    });

  const addable = addDeskColumn(draft);

  return (
    <div data-desk-editor className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div role="toolbar" aria-label={t("layout.desk.title")} className="flex shrink-0 flex-wrap items-center gap-2 rounded-card bg-surface px-4 py-3">
        <div className="mr-auto min-w-0">
          <h2 className="m-0 text-sm font-semibold text-ink">{t("layout.desk.title")}</h2>
          <p className="m-0 text-xs text-muted">{t("layout.desk.help")}</p>
        </div>
        <Button variant="soft" size="sm" disabled={!addable} onClick={() => addable && setDraft(addable)}>
          <Plus aria-hidden="true" />
          {t("layout.desk.addColumn")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setDraft(cloneLayout(controls.defaultLayout))}>
          <RotateCcw aria-hidden="true" />
          {t("layout.desk.reset")}
        </Button>
        <Button variant="secondary" size="sm" onClick={controls.cancelEditing}>
          {t("layout.desk.cancel")}
        </Button>
        <Button variant="primary" size="sm" onClick={() => controls.save(draft)}>
          {t("layout.desk.done")}
        </Button>
      </div>
      {draft.hidden.length ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-1" aria-label={t("layout.desk.hidden")} role="group">
          <span className="text-xs font-semibold text-muted">{t("layout.desk.hidden")}</span>
          {draft.hidden.map(id => {
            const label = panelById.get(id)?.label ?? id;
            return (
              <Button key={id} variant="soft" size="xs" aria-label={t("layout.desk.show", { name: label })} onClick={() => show(id)}>
                <Plus aria-hidden="true" />
                {label}
              </Button>
            );
          })}
        </div>
      ) : null}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragOver={onDragOver} onDragEnd={onDragEnd}>
        <div ref={columnsRef} className="flex min-h-0 flex-1 gap-2">
          {draft.columns.map((column, index) => (
            <Fragment key={index}>
              {index > 0 ? <Splitter left={index - 1} layout={draft} containerRef={columnsRef} onChange={setDraft} /> : null}
              <Column
                index={index}
                ids={column.ids}
                span={column.span}
                panels={panelById}
                canRemove={draft.columns.length > 1 && !column.ids.length}
                onHide={hide}
                onRemove={() => removeColumn(index)}
              />
            </Fragment>
          ))}
        </div>
      </DndContext>
    </div>
  );
}
