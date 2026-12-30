import { OptionsChoices, OptionsRow } from "@/components/common/OptionsSheet";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { Plus, Settings } from "@/components/ui/Icon";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { DEFAULT_SESSION_ID, MAX_SESSION_NAME, type SolveSession } from "@/lib/solveSessions";

export type SessionActions = {
  onSelect: (sessionId: string) => void;
  onCreate: (name: string) => boolean;
  onRename: (sessionId: string, name: string) => boolean;
  /** Gộp mọi lượt của phiên vào phiên đích (`DEFAULT_SESSION_ID` = Mặc định) rồi xoá phiên nguồn. */
  onMergeInto: (fromSessionId: string, targetSessionId: string) => boolean;
};

/** Chọn phiên của event đang bấm giờ, kèm hộp thoại tạo, đổi tên và gộp/xoá phiên. */
export function SessionBar({
  sessions,
  sessionId,
  counts,
  actions,
  list = false,
  className,
  manage = true,
}: {
  className?: string;
  /** false: chỉ có ô chọn phiên; nút quản lý nằm trong Tùy chọn. */
  manage?: boolean;
  sessions: SolveSession[];
  sessionId: string;
  counts: Record<string, number>;
  actions: SessionActions;
  /** Hiện thành danh sách chạm một lần (bảng Tùy chọn trên điện thoại). */
  list?: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [mergeTarget, setMergeTarget] = useState(DEFAULT_SESSION_ID);
  const current = sessions.find(session => session.id === sessionId);
  const targets = sessions.filter(session => session.id !== sessionId);
  const countOf = (id: string) => counts[id] ?? 0;

  let nextNumber = sessions.length + 2;
  while (sessions.some(session => session.name === t("timer.session.autoName", { number: nextNumber }))) nextNumber += 1;
  const nextName = t("timer.session.autoName", { number: nextNumber });

  const openDialog = () => {
    setRenameValue(current?.name ?? "");
    setMergeTarget(DEFAULT_SESSION_ID);
    setNewName("");
    setOpen(true);
  };

  return (
    <>
      {list ? (
        // Trong bảng Tùy chọn: chạm thẳng vào phiên, khỏi mở thêm một danh sách xổ.
        <div className="flex flex-col gap-2">
          <OptionsChoices
            title={t("timer.session.label")}
            value={sessionId}
            options={[
              { value: DEFAULT_SESSION_ID, label: `${t("timer.session.default")} (${countOf(DEFAULT_SESSION_ID)})` },
              ...sessions.map(session => ({ value: session.id, label: `${session.kind === "practice" ? "◎ " : ""}${session.name} (${countOf(session.id)})` })),
            ]}
            onChange={actions.onSelect}
          />
          <OptionsRow icon={<Plus aria-hidden="true" />} label={t("timer.session.quickNew", { name: nextName })} onClick={() => actions.onCreate(nextName)} />
          <OptionsRow icon={<Settings aria-hidden="true" />} label={t("timer.session.manage")} onClick={openDialog} />
        </div>
      ) : (
      <div className={cn("flex min-w-0 items-center gap-2", className)}>
        <label className="min-w-0 flex-1 sm:w-44 sm:flex-none">
          <span className="sr-only">{t("timer.session.label")}</span>
          <Select className="rounded-full px-3.5 py-2.5" buttonClassName="whitespace-nowrap [&>span:first-child]:truncate" value={sessionId} onChange={event => actions.onSelect(event.target.value)}>
            <option value={DEFAULT_SESSION_ID}>{t("timer.session.default")} ({countOf(DEFAULT_SESSION_ID)})</option>
            {sessions.map(session => (
              <option key={session.id} value={session.id}>
                {session.kind === "practice" ? "◎ " : ""}
                {session.name} ({countOf(session.id)})
              </option>
            ))}
          </Select>
        </label>
        {manage ? (
          <Button variant="ghost" size="md" type="button" onClick={openDialog} icon={<Settings aria-hidden="true" />}>
            <span className="sr-only">{t("timer.session.manage")}</span>
          </Button>
        ) : null}
      </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <div>
              <DialogTitle>{t("timer.session.manage")}</DialogTitle>
              <DialogDescription>{t("timer.session.help")}</DialogDescription>
            </div>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
            <form
              className="flex flex-col gap-2"
              onSubmit={event => {
                event.preventDefault();
                if (!newName.trim()) return;
                if (!actions.onCreate(newName)) return;
                setNewName("");
                setOpen(false);
              }}
            >
              <label className="text-sm font-medium text-ink" htmlFor="session-new-name">
                {t("timer.session.new")}
              </label>
              <div className="flex gap-2">
                <Input id="session-new-name" value={newName} maxLength={MAX_SESSION_NAME} placeholder={t("timer.session.namePlaceholder")} onChange={event => setNewName(event.target.value)} />
                <Button variant="primary" size="md" type="submit" disabled={!newName.trim()}>
                  {t("timer.session.create")}
                </Button>
              </div>
            </form>

            {current ? (
              <>
                <form
                  className="flex flex-col gap-2"
                  onSubmit={event => {
                    event.preventDefault();
                    if (!renameValue.trim()) return;
                    if (actions.onRename(current.id, renameValue)) setOpen(false);
                  }}
                >
                  <label className="text-sm font-medium text-ink" htmlFor="session-rename">
                    {t("timer.session.rename")}
                  </label>
                  <div className="flex gap-2">
                    <Input id="session-rename" value={renameValue} maxLength={MAX_SESSION_NAME} onChange={event => setRenameValue(event.target.value)} />
                    <Button variant="secondary" size="md" type="submit" disabled={!renameValue.trim() || renameValue.trim() === current.name}>
                      {t("timer.session.save")}
                    </Button>
                  </div>
                </form>

                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium text-ink" htmlFor="session-merge">
                    {t("timer.session.merge", { count: countOf(current.id) })}
                  </label>
                  <div className="flex gap-2">
                    <Select id="session-merge" value={mergeTarget} onChange={event => setMergeTarget(event.target.value)}>
                      <option value={DEFAULT_SESSION_ID}>{t("timer.session.default")}</option>
                      {targets.map(session => (
                        <option key={session.id} value={session.id}>
                          {session.kind === "practice" ? "◎ " : ""}{session.name}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="secondary"
                      size="md"
                      type="button"
                      onClick={() => {
                        if (actions.onMergeInto(current.id, mergeTarget)) setOpen(false);
                      }}
                    >
                      {t("timer.session.mergeAndDelete")}
                    </Button>
                  </div>
                  <p className="m-0 text-xs text-muted">{t("timer.session.deleteNote")}</p>
                  <p className="m-0 text-xs text-muted">{t("timer.session.transferClassification")}</p>
                </div>
              </>
            ) : (
              <p className="m-0 text-sm text-muted">{t("timer.session.defaultNote")}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" size="md" type="button" onClick={() => setOpen(false)}>
              {t("timer.session.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
