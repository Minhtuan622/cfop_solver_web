import { ExternalLink, Link2, ShieldCheck } from "@/components/ui/Icon";
import { SkeletonList } from "@/components/ui/StudioUI";
import { useEffect, useMemo, useState } from "react";
import { Link as RouteLink } from "wouter";
import type { BldResult } from "@/lib/solverRuntime";
import type { BldProfile } from "../lib/bldProfile";
import { flipPairsOf, parityKeyOf, twistKeyOf } from "../lib/bldExecution";
import { useBldRuntimeCatalogs } from "../lib/useBldRuntimeCatalogs";
import { generateCycleAlgorithm } from "../lib/bldCycleSearch";
import { BldAlgorithmRow } from "./BldAlgorithmRow";
import { BldMemoTokens } from "./BldMemoTokens";
import { BldParityPicker } from "./BldParityPicker";

export function BldReport({
  result,
  language,
  profile,
  onProfile,
}: {
  result: BldResult;
  language: "vi" | "en";
  profile: BldProfile;
  onProfile: (profile: BldProfile) => void;
}) {
  const vi = language === "vi";
  const { catalogs, catalogError, loading } = useBldRuntimeCatalogs();
  const [tab, setTab] = useState<"memo" | "execution" | "special">("memo");
  const [parityEdges, setParityEdges] = useState<[string, string]>([
    "UF",
    "UR",
  ]);
  const [parityCorners, setParityCorners] = useState<[string, string]>([
    "UFR",
    "UBR",
  ]);
  const plan = result.analysis;
  const special = plan.special;
  const [generated, setGenerated] = useState<Record<string, string>>({});
  const missingKeys = useMemo(
    () =>
      catalogs
        ? [
            ...plan.edges.execution_keys.filter(key => !catalogs.edge[key]).map(key => ["edge", key] as const),
            ...plan.corners.execution_keys.filter(key => !catalogs.corner[key]).map(key => ["corner", key] as const),
          ]
        : [],
    [catalogs, plan]
  );
  useEffect(() => {
    if (tab !== "execution" || !missingKeys.length) return;
    const timer = window.setTimeout(() => {
      setGenerated(
        Object.fromEntries(
          missingKeys.flatMap(([kind, key]) => {
            const algorithm = generateCycleAlgorithm(kind, key);
            return algorithm ? [[`${kind}:${key}`, algorithm]] : [];
          })
        )
      );
    }, 30);
    return () => window.clearTimeout(timer);
  }, [tab, missingKeys]);
  const executions = useMemo(
    () => [
      ...plan.edges.execution_keys.map(key => ({
        type: "edge" as const,
        label: vi ? "CẠNH" : "EDGE",
        key,
        algorithm: catalogs?.edge[key] ?? generated[`edge:${key}`],
        generated: !catalogs?.edge[key] && Boolean(generated[`edge:${key}`]),
      })),
      ...plan.corners.execution_keys.map(key => ({
        type: "corner" as const,
        label: vi ? "GÓC" : "CORNER",
        key,
        algorithm: catalogs?.corner[key] ?? generated[`corner:${key}`],
        generated: !catalogs?.corner[key] && Boolean(generated[`corner:${key}`]),
      })),
    ],
    [catalogs, plan, vi, generated]
  );
  const flipPairs = useMemo(
    () => flipPairsOf(special.edge_flips),
    [special.edge_flips]
  );
  const twistKey = useMemo(
    () => twistKeyOf(special.corner_twists),
    [special.corner_twists]
  );
  const parityKey = useMemo(
    () => parityKeyOf(catalogs, parityEdges, parityCorners),
    [catalogs, parityCorners, parityEdges]
  );
  const specialCount =
    (special.parity ? 1 : 0) + flipPairs.length + (special.corner_twists.length ? 1 : 0);
  const tabs = [
    { id: "memo" as const, label: vi ? "Ghi nhớ" : "Memo", count: plan.edges.memo.length + plan.corners.memo.length },
    { id: "execution" as const, label: vi ? "Thực hiện" : "Execution", count: executions.length },
    { id: "special" as const, label: vi ? "Đặc biệt" : "Special", count: specialCount },
  ];
  const noSpecial = !special.parity && !special.edge_flips.length && !special.corner_twists.length;
  const rowProps = { profile, onProfile, loading, failed: catalogError, language };
  return (
    <section className="rounded-card bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div>
          <p className="mb-0.5 text-xs font-semibold text-muted">3-Style BLD · Speffz</p>
          <h3 className="mb-0 text-base font-semibold tracking-tight">
            {plan.solved ? (vi ? "Khối đã giải" : "Cube solved") : vi ? "Ghi nhớ và thực hiện" : "Memo and execution"}
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-semibold leading-none tracking-wide text-on-success">
          <ShieldCheck className="text-base" />
          UF / UBL
        </span>
      </div>
      <div role="tablist" aria-label="3-Style" className="mx-4 flex gap-1 rounded-full bg-surface-2 p-1">
        {tabs.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`flex-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-semibold transition ${tab === item.id ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}
          >
            {item.label}
            <span className="ml-1 opacity-70">{item.count}</span>
          </button>
        ))}
      </div>
      <div className="p-4">
        {tab === "memo" ? (
          <div className="grid grid-cols-1 gap-3">
            <BldMemoTokens title={vi ? "Ghi nhớ cạnh" : "Edge memo"} memo={plan.edges.memo} buffer={plan.buffers.edge.letter} emptyLabel={vi ? "Đã giải" : "Solved"} />
            <BldMemoTokens title={vi ? "Ghi nhớ góc" : "Corner memo"} memo={plan.corners.memo} buffer={plan.buffers.corner.letter} emptyLabel={vi ? "Đã giải" : "Solved"} />
          </div>
        ) : null}
        {tab === "execution" ? (
          loading ? (
            <SkeletonList rows={Math.max(2, executions.length)} label={vi ? "Đang nạp danh mục thực hiện" : "Loading execution catalog"} />
          ) : executions.length ? (
            <div className="overflow-hidden rounded-panel bg-surface">
              {executions.map((entry, index) => (
                <BldAlgorithmRow key={`${entry.label}-${entry.key}-${index}`} type={entry.type} label={entry.label} exactKey={entry.key} catalogAlgorithm={entry.algorithm} generated={entry.generated} {...rowProps} />
              ))}
            </div>
          ) : (
            <p className="mb-0 rounded-panel bg-surface-2 px-4 py-3 text-sm text-ink">{vi ? "Không có vòng 3 cần thực hiện." : "No 3-cycles to execute."}</p>
          )
        ) : null}
        {tab === "special" ? (
          loading ? (
            <SkeletonList rows={1} label={vi ? "Đang nạp danh mục trường hợp đặc biệt" : "Loading special-case catalog"} />
          ) : noSpecial ? (
            <p className="mb-0 rounded-panel bg-surface-2 px-4 py-3 text-sm text-ink">
              {vi ? "Không có parity, flip hoặc twist cần xử lý." : "No parity, flip, or twist requires handling."}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {special.parity && (
                <BldParityPicker vi={vi} parityEdges={parityEdges} parityCorners={parityCorners} onParityEdgesChange={setParityEdges} onParityCornersChange={setParityCorners}>
                  {parityKey ? <BldAlgorithmRow type="parity" label="PARITY" exactKey={parityKey} catalogAlgorithm={catalogs?.parity[parityKey]} {...rowProps} /> : null}
                </BldParityPicker>
              )}
              {flipPairs.length > 0 && (
                <div className="overflow-hidden rounded-panel bg-surface">
                  {flipPairs.map(entry => (
                    <BldAlgorithmRow key={entry.key} type="flip" label={`Flip · ${entry.positions}`} exactKey={entry.key} catalogAlgorithm={catalogs?.flip[entry.key]} {...rowProps} />
                  ))}
                </div>
              )}
              {Boolean(special.corner_twists.length) && (
                <div className="overflow-hidden rounded-panel bg-surface">
                  <BldAlgorithmRow
                    type="twist"
                    label={`Twist · ${special.corner_twists.map(item => `${item.position} ${item.direction}`).join(" / ")}`}
                    exactKey={twistKey}
                    catalogAlgorithm={catalogs?.twist[twistKey]}
                    {...rowProps}
                  />
                </div>
              )}
            </div>
          )
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <RouteLink href="/learn/review?lane=bld" className="font-semibold text-primary hover:underline">
            {vi ? "Học 3-Style trong Luyện tập" : "Learn 3-Style in Study"}
          </RouteLink>
          <a href="https://blddb.net" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-ink hover:underline">
            <Link2 className="text-base" />
            BLDDB
            <ExternalLink className="text-base" />
          </a>
        </div>
      </div>
    </section>
  );
}
