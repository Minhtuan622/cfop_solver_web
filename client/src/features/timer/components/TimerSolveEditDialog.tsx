import { LiveSolutionPreview } from "@/components/common/LiveSolutionPreview";
import { LiveCaseHints } from "./LiveCaseHints";
import { MoveComposer } from "@/components/common/MoveComposer";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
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
import { hasSolutionPreview, supportsSolutionInput } from "@/lib/solutionNotation";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { isFmcEntry, type SolvePenalty } from "@/lib/solveHistory";
import type { TimerSolveEditor } from "../lib/useTimerSolveEditor";

export function TimerSolveEditDialog({ editor }: { editor: TimerSolveEditor }) {
  const { language, t } = useLanguage();
  const editing = editor.editing;
  const eventId = normalizeTimerEventId(editing?.eventId);
  const showCube = editing?.inputKind === "scramble" && hasSolutionPreview(eventId);
  const showHints = showCube && (eventId === "333" || eventId === "333oh");
  return (
    <Dialog
      open={Boolean(editor.editing)}
      onOpenChange={open => !open && editor.close()}
      dialogClassName="sm:max-w-4xl"
    >
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>{t("timer.edit")}</DialogTitle>
            <DialogDescription>
              <span className="font-mono break-words">
                {editor.editing?.input}
              </span>
            </DialogDescription>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-12 gap-4">
            <label className={editing && isFmcEntry(editing) ? "hidden" : "col-span-12 md:col-span-6"}>
              <span className="mb-1.5 block text-sm font-medium text-ink">
                {t("timer.base")}
              </span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editor.editSeconds}
                onChange={event => editor.setEditSeconds(event.target.value)}
              />
            </label>
            <label className="col-span-12 md:col-span-6">
              <span className="mb-1.5 block text-sm font-medium text-ink">
                {t("timer.penalty")}
              </span>
              <Select
                value={editor.editPenalty}
                onChange={event =>
                  editor.setEditPenalty(event.target.value as SolvePenalty)
                }
              >
                <option value="none">{t("timer.noPenalty")}</option>
                <option value="+2">{t("timer.plusTwo")}</option>
                <option value="DNF">{t("timer.dnf")}</option>
              </Select>
            </label>
            <div className="col-span-12 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0">
                <MoveComposer
                  value={editor.editSolution}
                  onChange={editor.changeSolution}
                  label={t("timer.solution")}
                  pasteLabel={t("timer.solutionHint")}
                  eventId={eventId}
                />
              </div>
              {supportsSolutionInput(eventId) && showCube && editing ? (
                <div className="contents lg:sticky lg:top-0 lg:z-10 lg:block lg:self-start lg:bg-surface">
                  <div className="sticky top-0 z-10 order-first self-start bg-surface lg:static lg:order-none">
                    <LiveSolutionPreview
                      eventId={normalizeTimerEventId(editing.eventId)}
                      scramble={editing.input}
                      solution={editor.editSolution}
                      language={language}
                    />
                  </div>
                  {showHints ? (
                    <LiveCaseHints
                      className="order-first lg:order-none"
                      scramble={editing.input}
                      solution={editor.editSolution}
                      onAppend={moves => editor.changeSolution(`${editor.editSolution} ${moves}`.trim())}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
            {editor.solutionError && (
              <div className="col-span-12">
                <div
                  role="alert"
                  className="rounded-panel px-4 py-3 text-sm bg-danger-soft text-ink mb-0"
                >
                  {editor.solutionError}
                </div>
              </div>
            )}
            <label className="col-span-12">
              <span className="mb-1.5 block text-sm font-medium text-ink">
                {t("timer.note")}
              </span>
              <Textarea
                value={editor.editNote}
                onChange={event => editor.setEditNote(event.target.value)}
                rows={3}
              />
            </label>
            <label className="col-span-12">
              <span className="mb-1.5 block text-sm font-medium text-ink">
                {t("timer.tags")}
              </span>
              <Input
                value={editor.editTags}
                onChange={event => editor.setEditTags(event.target.value)}
              />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            size="md"
            type="button"
            onClick={editor.close}
          >
            {t("timer.cancel")}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="button"
            onClick={editor.save}
          >
            {t("timer.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
