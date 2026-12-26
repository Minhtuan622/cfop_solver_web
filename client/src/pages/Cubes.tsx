import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Plus } from "@/components/ui/Icon";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { AddCubeDialog, cubeStats, useCubes } from "@/features/cubes";
import { CubeCard } from "@/features/cubes/components/CubeCard";
import { CubeLogDialog, EditCubeDialog } from "@/features/cubes/components/CubeDialogs";
import { CUBE_PUZZLES, readActiveCubeId, writeActiveCubeId } from "@/lib/cubes";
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

  // Lịch sử tải từ tài khoản về sau khi trang đã mở.
  useEffect(() => {
    const onApplied = () => setData(readData());
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, onApplied);
    return () => window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, onApplied);
  }, []);

  const stats = useMemo(() => new Map(cubes.map(cube => [cube.id, cubeStats(cube, data.entries, data.sessions)])), [cubes, data]);
  const groups = CUBE_PUZZLES.map(puzzle => ({ puzzle, items: cubes.filter(cube => cube.puzzle === puzzle) })).filter(group => group.items.length);
  const addButton = (
    <Button type="button" variant="primary" size="md" icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
      {t("cubes.add")}
    </Button>
  );

  return (
    <div className={pageContainerClass("default", "flex flex-col gap-6")}>
      <PageHeader quiet title={t("cubes.title")} actions={cubes.length ? addButton : undefined} />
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
                  onLog={() => setLogging(cube.id)}
                  onEdit={() => setEditing(cube.id)}
                />
              ))}
            </div>
          </section>
        ))
      )}
      <AddCubeDialog open={adding} onOpenChange={setAdding} puzzle="333" onAdded={reload} />
      <CubeLogDialog cube={cubes.find(cube => cube.id === logging) ?? null} onClose={() => setLogging(null)} onChanged={reload} />
      <EditCubeDialog cube={cubes.find(cube => cube.id === editing) ?? null} onClose={() => setEditing(null)} onChanged={reload} />
    </div>
  );
}
