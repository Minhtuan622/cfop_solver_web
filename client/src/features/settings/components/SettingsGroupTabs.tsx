import { useRef, type KeyboardEvent } from "react";
import { Select } from "@/components/ui/Select";
import { Calculator, GraduationCap, Link2 as LinkIcon, Lock, Palette, Timer } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { SettingsGroup, SettingsGroupId } from "../lib/settingsGroups";

const GROUP_ICONS: Record<SettingsGroupId, typeof Timer> = {
  solver: Calculator,
  timer: Timer,
  study: GraduationCap,
  appearance: Palette,
  privacy: Lock,
  account: LinkIcon,
};

export function SettingsGroupTabs({
  groups,
  activeId,
  onSelect,
  label,
}: {
  groups: readonly SettingsGroup[];
  activeId: SettingsGroupId;
  onSelect: (id: SettingsGroupId) => void;
  label: string;
}) {
  const { t } = useLanguage();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
    const backward = event.key === "ArrowUp" || event.key === "ArrowLeft";
    if (!forward && !backward) return;
    event.preventDefault();
    const next = (index + (forward ? 1 : -1) + groups.length) % groups.length;
    onSelect(groups[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <>
    {/* Điện thoại và máy tính bảng: một menu thay cho cả hàng nút. */}
    <Select
      aria-label={label}
      className="lg:hidden"
      value={activeId}
      onChange={event => onSelect(event.target.value as SettingsGroupId)}
    >
      {groups.map(group => (
        <option key={group.id} value={group.id}>
          {t(group.labelKey)}
        </option>
      ))}
    </Select>
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label={label}
      className="hidden gap-1 lg:flex lg:flex-col"
    >
      {groups.map((group, index) => {
        const active = group.id === activeId;
        const GroupIcon = GROUP_ICONS[group.id];
        return (
          <button
            key={group.id}
            ref={node => {
              tabs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`settings-tab-${group.id}`}
            aria-selected={active}
            aria-controls={`settings-panel-${group.id}`}
            tabIndex={active ? 0 : -1}
            className={cn(
              "inline-flex shrink-0 items-center gap-3 whitespace-nowrap rounded-full px-5 py-3 text-lg font-medium transition-colors",
              active
                ? "bg-ink font-semibold text-canvas"
                : "text-muted hover:bg-surface-2 hover:text-ink"
            )}
            onClick={() => onSelect(group.id)}
            onKeyDown={event => move(event, index)}
          >
            <GroupIcon aria-hidden="true" className="text-base" />
            {t(group.labelKey)}
          </button>
        );
      })}
    </div>
    </>
  );
}
