import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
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
import { createCube, CUBE_PUZZLES, MAX_CUBE_NAME, type Cube, type CubePuzzle } from "@/lib/cubes";
import { timerEventLabel } from "@/lib/timerEvents";

export function AddCubeDialog({
  open,
  onOpenChange,
  puzzle,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Loại chọn sẵn khi mở. */
  puzzle: CubePuzzle;
  onAdded: (cube: Cube) => void;
}) {
  const { language, t } = useLanguage();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CubePuzzle>(puzzle);
  useEffect(() => {
    if (!open) return;
    setName("");
    setKind(puzzle);
  }, [open, puzzle]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>{t("cubes.add")}</DialogTitle>
            <DialogDescription>{t("cubes.addHelp")}</DialogDescription>
          </div>
        </DialogHeader>
        <form
          className="contents"
          onSubmit={event => {
            event.preventDefault();
            const cube = createCube(name, kind);
            if (!cube) return;
            onAdded(cube);
            onOpenChange(false);
          }}
        >
          <div className="flex flex-col gap-4 px-6 py-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("cubes.name")}</span>
              <Input value={name} maxLength={MAX_CUBE_NAME} placeholder={t("cubes.namePlaceholder")} onChange={event => setName(event.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("cubes.puzzle")}</span>
              <Select value={kind} onChange={event => setKind(event.target.value as CubePuzzle)}>
                {CUBE_PUZZLES.map(id => (
                  <option key={id} value={id}>
                    {timerEventLabel(id, language)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <DialogFooter>
            <Button variant="secondary" size="md" type="button" onClick={() => onOpenChange(false)}>
              {t("cubes.cancel")}
            </Button>
            <Button variant="primary" size="md" type="submit" disabled={!name.trim()}>
              {t("cubes.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
