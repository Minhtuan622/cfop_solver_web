import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { FACE_MOVES, ROTATION_MOVES } from "../lib/curriculum";
import { LessonDemo, type DemoItem } from "./LessonDemo";

/** Bảng ký hiệu có khối 3D: mặt (U D R L F B với ' và 2) hoặc xoay khối và lớp giữa. */
export function NotationExplorer({ mode }: { mode: "faces" | "rotations" }) {
  const { t } = useLanguage();
  const items = useMemo<DemoItem[]>(() => {
    if (mode === "rotations") {
      return ROTATION_MOVES.map(move => ({
        key: move,
        label: move,
        alg: move,
        note: t(`learn.notation.move.${move}`),
      }));
    }
    return FACE_MOVES.flatMap(face =>
      [
        { suffix: "", dir: "learn.notation.cw" },
        { suffix: "'", dir: "learn.notation.ccw" },
        { suffix: "2", dir: "learn.notation.half" },
      ].map(({ suffix, dir }) => ({
        key: `${face}${suffix}`,
        label: `${face}${suffix}`,
        alg: `${face}${suffix}`,
        note: t("learn.notation.turn", { face: t(`learn.notation.face.${face}`), dir: t(dir) }),
      }))
    );
  }, [mode, t]);
  return <LessonDemo items={items} whiteUp />;
}
