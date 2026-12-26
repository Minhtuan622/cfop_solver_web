import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { Trash2 } from "@/components/ui/Icon";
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
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { addCubeLog, liveLogs, MAX_CUBE_LOG_NOTE, MAX_CUBE_NAME, removeCube, removeCubeLog, renameCube, type Cube, type CubeLogKind } from "@/lib/cubes";
import { formatDate, localeOf } from "@/lib/locale";

/** Ghi một lần bôi trơn hoặc chỉnh lực, và xem lại các lần trước. */
export function CubeLogDialog({ cube, onClose, onChanged }: { cube: Cube | null; onClose: () => void; onChanged: () => void }) {
  const { language, t } = useLanguage();
  const [kind, setKind] = useState<CubeLogKind>("lube");
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const cubeId = cube?.id;
  useEffect(() => {
    setKind("lube");
    setDay(dayKey(Date.now()));
    setNote("");
  }, [cubeId]);
  const dayLabel = (value: string) => formatDate(new Date(`${value}T12:00:00`), localeOf(language));
  return (
    <Dialog open={Boolean(cube)} onOpenChange={open => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>{t("cubes.log")}</DialogTitle>
            <DialogDescription>{cube?.name}</DialogDescription>
          </div>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          <form
            className="grid grid-cols-2 gap-3"
            onSubmit={event => {
              event.preventDefault();
              if (!cube || !day) return;
              addCubeLog(cube.id, { kind, day, note });
              setNote("");
              onChanged();
            }}
          >
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("cubes.logKind")}</span>
              <Select value={kind} onChange={event => setKind(event.target.value as CubeLogKind)}>
                <option value="lube">{t("cubes.lube")}</option>
                <option value="tension">{t("cubes.tension")}</option>
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("cubes.logDay")}</span>
              <Input type="date" value={day} max={dayKey(Date.now())} onChange={event => setDay(event.target.value)} />
            </label>
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("cubes.logNote")}</span>
              <Input value={note} maxLength={MAX_CUBE_LOG_NOTE} placeholder={t("cubes.logNotePlaceholder")} onChange={event => setNote(event.target.value)} />
            </label>
            <Button className="col-span-2" variant="primary" size="md" type="submit" disabled={!day}>
              {t("cubes.logSave")}
            </Button>
          </form>
          {cube && liveLogs(cube).length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {liveLogs(cube).map(log => (
                <li key={log.id} className="flex items-center gap-3 rounded-panel bg-surface-2 px-3.5 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {t(`cubes.${log.kind}`)} · {dayLabel(log.day)}
                    </span>
                    {log.note ? <span className="block break-words text-xs text-muted">{log.note}</span> : null}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    icon={<Trash2 aria-hidden="true" />}
                    onClick={() => {
                      removeCubeLog(cube.id, log.id);
                      onChanged();
                    }}
                  >
                    <span className="sr-only">{t("cubes.logDelete")}</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="md" type="button" onClick={onClose}>
            {t("cubes.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Đổi tên hoặc xoá khối. */
export function EditCubeDialog({ cube, onClose, onChanged }: { cube: Cube | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState(false);
  const cubeId = cube?.id;
  useEffect(() => {
    setName(cube?.name ?? "");
    setConfirming(false);
    // Chỉ điền lại khi mở khối khác, không đè chữ đang gõ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cubeId]);
  return (
    <>
      <Dialog open={Boolean(cube) && !confirming} onOpenChange={open => !open && !confirming && onClose()}>
        <DialogContent>
          <DialogHeader>
            <div>
              <DialogTitle>{t("cubes.edit")}</DialogTitle>
              <DialogDescription>{cube?.name}</DialogDescription>
            </div>
          </DialogHeader>
          <form
            className="contents"
            onSubmit={event => {
              event.preventDefault();
              if (!cube || !name.trim()) return;
              renameCube(cube.id, name);
              onChanged();
              onClose();
            }}
          >
            <label className="flex flex-col gap-1.5 px-6 py-5">
              <span className="text-sm font-medium text-ink">{t("cubes.name")}</span>
              <Input value={name} maxLength={MAX_CUBE_NAME} onChange={event => setName(event.target.value)} />
            </label>
            <DialogFooter>
              <Button variant="danger" size="md" type="button" className="mr-auto" onClick={() => setConfirming(true)}>
                {t("cubes.delete")}
              </Button>
              <Button variant="secondary" size="md" type="button" onClick={onClose}>
                {t("cubes.cancel")}
              </Button>
              <Button variant="primary" size="md" type="submit" disabled={!name.trim()}>
                {t("cubes.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(cube) && confirming}
        title={t("cubes.deleteTitle", { name: cube?.name ?? "" })}
        description={t("cubes.deleteHelp")}
        confirmLabel={t("cubes.delete")}
        tone="danger"
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          if (!cube) return;
          removeCube(cube.id);
          onChanged();
          onClose();
        }}
      />
    </>
  );
}
