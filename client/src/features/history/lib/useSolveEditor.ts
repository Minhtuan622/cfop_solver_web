import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { validateEntrySolution } from "@/lib/entrySolution";
import { supportsSolutionInput } from "@/lib/solutionNotation";
import {
  updateSolveHistory,
  SolveHistoryStorageError,
  type SolveHistoryEntry,
  type SolvePenalty,
} from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";

export function useSolveEditor({
  onSaved,
  invalidSolutionMessage,
}: {
  onSaved: (entries: SolveHistoryEntry[]) => void;
  invalidSolutionMessage: string;
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState<SolveHistoryEntry | null>(null);
  const [editSeconds, setEditSeconds] = useState("");
  const [editPenalty, setEditPenalty] = useState<SolvePenalty>("none");
  const [editSolution, setEditSolution] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editTags, setEditTags] = useState("");
  const [solutionError, setSolutionError] = useState("");

  const open = (entry: SolveHistoryEntry) => {
    setEditing(entry);
    setEditSeconds((entry.elapsedMs / 1000).toFixed(2));
    setEditPenalty(entry.penalty);
    setEditSolution(entry.solution);
    setEditNote(entry.note);
    setEditTags(entry.tags.join(", "));
    setSolutionError("");
  };
  const close = () => setEditing(null);
  const save = async () => {
    if (!editing) return;
    const seconds = Number(editSeconds);
    if (!Number.isFinite(seconds) || seconds < 0) return;
    const validation = await validateEntrySolution(editing, editSolution);
    if (!validation.ok) {
      setSolutionError(invalidSolutionMessage);
      return;
    }
    try {
      onSaved(
        updateSolveHistory(editing.id, {
          // The input displays centiseconds; a note/penalty/notation edit
          // does not intentionally replace the originally measured milliseconds.
          elapsedMs: seconds === Number((editing.elapsedMs / 1000).toFixed(2))
            ? editing.elapsedMs
            : Math.round(seconds * 1000),
          penalty: editPenalty,
          solution: validation.normalized,
          moves: validation.moveCount,
          note: editNote.trim(),
          tags: editTags
            .split(",")
            .map(value => value.trim())
            .filter(Boolean),
        })
      );
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      setSolutionError(t("timer.historySaveFailed"));
      return;
    }
    setEditing(null);
  };

  return {
    editing,
    supportsReplay: editing
      ? supportsSolutionInput(normalizeTimerEventId(editing.eventId))
      : false,
    editSeconds,
    setEditSeconds,
    editPenalty,
    setEditPenalty,
    editSolution,
    setEditSolution,
    editNote,
    setEditNote,
    editTags,
    setEditTags,
    solutionError,
    open,
    close,
    save,
  };
}

export type SolveEditor = ReturnType<typeof useSolveEditor>;
