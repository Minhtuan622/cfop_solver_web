import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Plus } from "@/components/ui/Icon";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { AddCubeDialog, cubeStats, useCubes } from "@/features/cubes";
import { CubeCard } from "@/features/cubes/components/CubeCard";
import { CubeLogDialog, EditCubeDialog } from "@/features/cubes/components/CubeDialogs";
import { CUBE_PUZZLES, readActiveCubeId, writeActiveCubeId, type Cube } from "@/lib/cubes";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { readSolveHistory } from "@/lib/solveHistory";
import { readStoredSessions } from "@/lib/solveSessions";
import { timerEventLabel } from "@/lib/timerEvents";

const readData = () => ({ entries: readSolveHistory(), sessions: readStoredSessions() });

/** Sổ khối: từng con khối đang chơi, ao trên mỗi con và lịch bôi trơn, chỉnh lực. */
export default function Cubes() {
  const { language, t } = useLanguage();
  const [cubes, reload] = useCubes();
  const [data, setData] = useState(readData);
  const [adding, setAdding] = useState(false);
  const [logging, setLogging] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [, setPicked] = useState(0);
  /** Khối đầu tiên vừa lưu: chỉ đường sang Bấm giờ. */
  const [first, setFirst] = useState<Cube | null>(null);
  // Hộp bảo dưỡng và sửa khối mở bằng state, nên tự nhớ nút đã bấm để trả focus về đúng thẻ.
  const opener = useRef<HTMLElement | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const openFrom = (open: () => void) => {
    opener.current = document.activeElement as HTMLElement | null;
    open();
  };
  const closeTo = (close: () => void) => {
    close();
    window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      // Khối vừa bị xoá thì thẻ của nó không còn: đưa focus về nút Thêm khối thay vì rơi ra ngoài trang.
      (opener.current?.isConnected ? opener.current : addRef.current)?.focus();
    }, 50);
  };

  // Lịch sử tải từ tài khoản về sau khi trang đã mở.
  useEffect(() => {
    const onApplied = () => setData(readData());
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, onApplied);
    return () => window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, onApplied);
  }, []);

  const stats = useMemo(() => new Map(cubes.map(cube => [cube.id, cubeStats(cube, data.entries, data.sessions)])), [cubes, data]);
  const groups = CUBE_PUZZLES.map(puzzle => ({ puzzle, items: cubes.filter(cube => cube.puzzle === puzzle) })).filter(group => group.items.length);
  const addButton = (
    <Button ref={addRef} type="button" variant="primary" size="md" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
      {t("cubes.add")}
    </Button>
  );

  return (
    <div className={pageContainerClass("default", "flex flex-col gap-6")}>
      <PageHeader quiet title={t("cubes.title")} actions={cubes.length ? addButton : undefined} />
      {first && cubes.some(cube => cube.id === first.id) ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-success-soft px-4 py-3">
          <p className="m-0 min-w-0 break-words text-sm text-ink">{t("cubes.firstSaved", { name: first.name, puzzle: timerEventLabel(first.puzzle, language) })}</p>
          <Link href="/timer" className={`${buttonClass("primary", "sm")} min-h-11`}>{t("cubes.openTimer")}</Link>
        </div>
      ) : null}
      {!cubes.length ? (
        <Card padded className="mx-auto flex w-full max-w-md flex-col items-center gap-3 text-center">
          <p className="m-0 font-display text-2xl font-bold text-ink">{t("cubes.title")}</p>
          <p className="m-0 text-sm text-muted">{t("cubes.empty")}</p>
          {addButton}
        </Card>
      ) : (
        groups.map(group => (
          <section key={group.puzzle} className="flex flex-col gap-3">
            <h2 className="m-0 px-1 text-base font-semibold tracking-tight text-ink">{timerEventLabel(group.puzzle, language)}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {group.items.map(cube => (
                <CubeCard
                  key={cube.id}
                  cube={cube}
                  stats={stats.get(cube.id) ?? []}
                  entries={data.entries}
                  active={readActiveCubeId(group.puzzle, cubes) === cube.id}
                  onUse={() => {
                    writeActiveCubeId(group.puzzle, cube.id);
                    setPicked(value => value + 1);
                  }}
                  onLog={() => openFrom(() => setLogging(cube.id))}
                  onEdit={() => openFrom(() => setEditing(cube.id))}
                />
              ))}
            </div>
          </section>
        ))
      )}
      <AddCubeDialog open={adding} onOpenChange={setAdding} puzzle="333" onAdded={cube => {
        if (!cubes.length) setFirst(cube);
        reload();
      }} />
      <CubeLogDialog cube={cubes.find(cube => cube.id === logging) ?? null} onClose={() => closeTo(() => setLogging(null))} onChanged={reload} />
      <EditCubeDialog cube={cubes.find(cube => cube.id === editing) ?? null} onClose={() => closeTo(() => setEditing(null))} onChanged={reload} />
    </div>
  );
}
