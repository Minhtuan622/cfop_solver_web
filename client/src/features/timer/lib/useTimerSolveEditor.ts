import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { validateEntrySolution } from "@/lib/entrySolution";
import {
  isFmcEntry,
  updateSolveHistory,
  SolveHistoryStorageError,
  type SolveHistoryEntry,
  type SolvePenalty,
} from "@/lib/solveHistory";

/** Cắt tới phần trăm giây như mọi chỗ khác trên trang, không làm tròn lên. */
const baseSeconds = (ms: number) => (Math.floor(ms / 10) / 100).toFixed(2);

export function useTimerSolveEditor({
  onSaved,
  unfinishedMessage,
  unsupportedMessage,
}: {
  onSaved: (entries: SolveHistoryEntry[]) => void;
  unfinishedMessage: string;
  unsupportedMessage: string;
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState<SolveHistoryEntry | null>(null);
  const [editSeconds, setEditSeconds] = useState("");
  const [editPenalty, setEditPenalty] = useState<SolvePenalty>("none");
  const [editSolution, setEditSolution] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editCubeId, setEditCubeId] = useState("");
  const [solutionError, setSolutionError] = useState("");

  const open = (entry: SolveHistoryEntry) => {
    setEditing(entry);
    setEditSeconds(baseSeconds(entry.elapsedMs));
    setEditPenalty(entry.penalty);
    setEditSolution(entry.solution);
    setEditNote(entry.note);
    setEditTags(entry.tags.join(", "));
    setEditCubeId(entry.cubeId ?? "");
    setSolutionError("");
  };
  const close = () => setEditing(null);
  const changeSolution = (value: string) => {
    setEditSolution(value);
    if (solutionError) setSolutionError("");
  };
  const save = async () => {
    if (!editing) return;
    const seconds = Number(editSeconds);
    if (!Number.isFinite(seconds) || seconds < 0) return;
    const validation = await validateEntrySolution(editing, editSolution);
    if (!validation.ok) {
      setSolutionError(validation.error === "unfinished" ? unfinishedMessage : unsupportedMessage);
      return;
    }
    try {
      onSaved(
        updateSolveHistory(editing.id, {
          // FMC: thống kê tính theo số nước (nước × 1000). Loại khác: không sửa ô thời gian thì giữ nguyên mili giây.
          elapsedMs: isFmcEntry(editing)
            ? validation.moveCount * 1000
            : editSeconds === baseSeconds(editing.elapsedMs)
              ? editing.elapsedMs
              : Math.round(seconds * 1000),
          penalty: editPenalty,
          solution: validation.normalized,
          moves: validation.moveCount,
          note: editNote.trim(),
          cubeId: editCubeId || undefined,
          tags: editTags
            .split(",")
            .map(tag => tag.trim())
            .filter(Boolean),
        })
      );
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      setSolutionError(t("timer.historySaveFailed"));
      return;
    }
    setSolutionError("");
    setEditing(null);
  };

  return {
    editing,
    editSeconds,
    setEditSeconds,
    editPenalty,
    setEditPenalty,
    editSolution,
    changeSolution,
    editNote,
    setEditNote,
    editTags,
    setEditTags,
    editCubeId,
    setEditCubeId,
    solutionError,
    open,
    close,
    save,
  };
}

export type TimerSolveEditor = ReturnType<typeof useTimerSolveEditor>;
