import { useStoredStudyReload } from "@/lib/useStoredStudyReload";
import { useLanguage } from "@/contexts/LanguageContext";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CFOP_CATALOG,
  CfopCatalogPanel,
  effectiveAlgorithm,
  readCustomAlgorithms,
  readCfopStudy,
  readMasteredCfopCaseKeys,
  useCfopCustomAlgorithms,
  writeMasteredCfopCaseKeys,
} from "@/features/cfop";
import {
  BldCatalogPanel,
  loadBldCatalog,
  readMasteredBldCaseKeys,
  writeMasteredBldCaseKeys,
  type BldStudyCase,
} from "@/features/bld";
import {
  RouxCatalogPanel,
  ROUX_COUNTS,
  rouxCatalogOf,
  readMasteredRouxCaseKeys,
  writeMasteredRouxCaseKeys,
  type RouxFamily,
} from "@/features/roux";
import {
  TwoByTwoCatalogPanel,
  TWO_BY_TWO_COUNTS,
  twoByTwoCatalogOf,
  readMasteredTwoByTwoCaseKeys,
  writeMasteredTwoByTwoCaseKeys,
  type TwoByTwoFamily,
} from "@/features/twoByTwo";
import {
  PyraminxCatalogPanel,
  PYRAMINX_COUNTS,
  pyraminxCatalogOf,
  readMasteredPyraminxCaseKeys,
  writeMasteredPyraminxCaseKeys,
  type PyraminxFamily,
} from "@/features/pyraminx";
import {
  SkewbCatalogPanel,
  SKEWB_COUNTS,
  skewbCatalogOf,
  readMasteredSkewbCaseKeys,
  writeMasteredSkewbCaseKeys,
  type SkewbFamily,
} from "@/features/skewb";
import {
  SquareOneCatalogPanel,
  SQ1_COUNTS,
  squareOneCatalogOf,
  readMasteredSquareOneCaseKeys,
  writeMasteredSquareOneCaseKeys,
  type SquareOneFamily,
} from "@/features/squareOne";
import {
  FourByFourParityCatalogPanel,
  PARITY_CATALOG,
  readMasteredFourByFourParityCaseKeys,
  writeMasteredFourByFourParityCaseKeys,
} from "@/features/fourByFourParity";
import {
  FiveByFiveL2ECatalogPanel,
  L2E_CATALOG,
  readMasteredFiveByFiveL2ECaseKeys,
  writeMasteredFiveByFiveL2ECaseKeys,
} from "@/features/fiveByFiveL2E";
import {
  FtoL3tCatalogPanel,
  L3T_CATALOG,
  readMasteredFtoL3tCaseKeys,
  writeMasteredFtoL3tCaseKeys,
} from "@/features/ftoL3t";
import {
  Fto2LookL3tCatalogPanel,
  L2T_CATALOG,
  readMasteredFto2LookL3tCaseKeys,
  writeMasteredFto2LookL3tCaseKeys,
} from "@/features/fto2LookL3t";
import type { AlgorithmLibrarySet } from "../lib/algorithmLibrarySets";

type CaseRef = { id: string; family: string };

/** Số case của một bộ, để ghi vào nhãn trong ô chọn bộ. */
export function librarySetCount(set: AlgorithmLibrarySet): number | undefined {
  switch (set.lane) {
    case "cfop":
      return CFOP_CATALOG.length;
    case "roux":
      return ROUX_COUNTS[set.family as RouxFamily];
    case "twoByTwo":
      return TWO_BY_TWO_COUNTS[set.family as TwoByTwoFamily];
    case "pyraminx":
      return PYRAMINX_COUNTS[set.family as PyraminxFamily];
    case "skewb":
      return SKEWB_COUNTS[set.family as SkewbFamily];
    case "sq1":
      return SQ1_COUNTS[set.family as SquareOneFamily];
    case "parity":
      return PARITY_CATALOG.length;
    case "l2e":
      return L2E_CATALOG.length;
    case "l3t":
      return L3T_CATALOG.length;
    case "l3t2":
      return L2T_CATALOG.length;
    default:
      return undefined;
  }
}

type SearchableCase = { id: string; name?: string; group: string; algorithm: string; searchText?: string };

/** Catalog CFOP với công thức người dùng đã đổi. */
function cfopCasesWith(custom: Parameters<typeof effectiveAlgorithm>[0]) {
  return CFOP_CATALOG.map(item => {
    const algorithm = effectiveAlgorithm(custom, item.id, item.algorithm);
    return algorithm === item.algorithm ? item : { ...item, algorithm };
  });
}

/** Các case của một bộ, để tìm xuyên bộ. BLD tải từ mạng nên không tính. */
export function librarySetCases(
  set: AlgorithmLibrarySet,
  language: "vi" | "en",
  lastLayer: readonly SearchableCase[],
): readonly SearchableCase[] {
  switch (set.lane) {
    case "lastLayer":
      return lastLayer;
    case "cfop":
      return cfopCasesWith(readCustomAlgorithms());
    case "roux":
      return rouxCatalogOf(set.family as RouxFamily, language);
    case "twoByTwo":
      return twoByTwoCatalogOf(set.family as TwoByTwoFamily);
    case "pyraminx":
      return pyraminxCatalogOf(set.family as PyraminxFamily);
    case "skewb":
      return skewbCatalogOf(set.family as SkewbFamily);
    case "sq1":
      return squareOneCatalogOf(set.family as SquareOneFamily);
    case "parity":
      return PARITY_CATALOG;
    case "l2e":
      return L2E_CATALOG;
    case "l3t":
      return L3T_CATALOG;
    case "l3t2":
      return L2T_CATALOG;
    default:
      return [];
  }
}

/** Case đã thuộc của một lane, đọc và ghi cùng chỗ với trang Ôn tập. */
function useStoredMastered(read: () => Set<string>, write: (keys: Set<string>) => void) {
  const [keys, setKeys] = useState<Set<string>>(read);
  useStoredStudyReload(() => setKeys(read()));
  const update = useCallback(
    (next: Set<string>) => {
      write(next);
      setKeys(next);
    },
    [write]
  );
  return [keys, update] as const;
}

type PanelProps<T> = {
  cases: readonly T[];
  masteredKeys: Set<string>;
  activeCase: T | null;
  onSelect: (item: T) => void;
  onMasteredChange: (keys: Set<string>) => void;
};

function StoredLane<T extends CaseRef>({
  cases,
  read,
  write,
  onOpenCase,
  render,
}: {
  cases: readonly T[];
  read: () => Set<string>;
  write: (keys: Set<string>) => void;
  onOpenCase: (item: CaseRef) => void;
  render: (props: PanelProps<T>) => ReactNode;
}) {
  const [masteredKeys, setMasteredKeys] = useStoredMastered(read, write);
  return (
    <>
      {render({
        cases,
        masteredKeys,
        activeCase: null,
        onSelect: onOpenCase,
        onMasteredChange: setMasteredKeys,
      })}
    </>
  );
}

function CfopLane({ onOpenCase }: { onOpenCase: (item: CaseRef) => void }) {
  const { custom, setAlgorithm } = useCfopCustomAlgorithms();
  const [masteredKeys, setMasteredKeys] = useStoredMastered(readMasteredCfopCaseKeys, writeMasteredCfopCaseKeys);
  const cases = useMemo(() => cfopCasesWith(custom), [custom]);
  const practicedKeys = useMemo(() => new Set(Object.keys(readCfopStudy().records)), []);
  return (
    <CfopCatalogPanel
      cases={cases}
      masteredKeys={masteredKeys}
      activeCase={null}
      onSelect={onOpenCase}
      onMasteredChange={setMasteredKeys}
      customAlgorithms={custom}
      onCustomAlgorithmChange={setAlgorithm}
      practicedKeys={practicedKeys}
    />
  );
}

function BldLane({ onOpenCase }: { onOpenCase: (item: CaseRef) => void }) {
  const [cases, setCases] = useState<BldStudyCase[]>([]);
  const [masteredKeys, setMasteredKeys] = useStoredMastered(readMasteredBldCaseKeys, writeMasteredBldCaseKeys);
  useEffect(() => {
    let live = true;
    loadBldCatalog()
      .then(items => live && setCases(items))
      .catch(() => live && setCases([]));
    return () => {
      live = false;
    };
  }, []);
  return (
    <BldCatalogPanel
      cases={cases}
      masteredKeys={masteredKeys}
      activeCase={null}
      onSelect={onOpenCase}
      onMasteredChange={setMasteredKeys}
    />
  );
}

/** Bảng công thức của một bộ ngoài ZBLL/1LLL, dùng lại đúng bảng của trang Ôn tập. */
export function AlgorithmLibraryLane({
  set,
  onOpenCase,
}: {
  set: AlgorithmLibrarySet;
  onOpenCase: (item: CaseRef) => void;
}) {
  const { language } = useLanguage();
  switch (set.lane) {
    case "cfop":
      return <CfopLane onOpenCase={onOpenCase} />;
    case "bld":
      return <BldLane onOpenCase={onOpenCase} />;
    case "roux":
      return (
        <StoredLane
          cases={rouxCatalogOf(set.family as RouxFamily, language)}
          read={readMasteredRouxCaseKeys}
          write={writeMasteredRouxCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <RouxCatalogPanel {...props} />}
        />
      );
    case "twoByTwo":
      return (
        <StoredLane
          cases={twoByTwoCatalogOf(set.family as TwoByTwoFamily)}
          read={readMasteredTwoByTwoCaseKeys}
          write={writeMasteredTwoByTwoCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <TwoByTwoCatalogPanel {...props} />}
        />
      );
    case "pyraminx":
      return (
        <StoredLane
          cases={pyraminxCatalogOf(set.family as PyraminxFamily)}
          read={readMasteredPyraminxCaseKeys}
          write={writeMasteredPyraminxCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <PyraminxCatalogPanel {...props} />}
        />
      );
    case "skewb":
      return (
        <StoredLane
          cases={skewbCatalogOf(set.family as SkewbFamily)}
          read={readMasteredSkewbCaseKeys}
          write={writeMasteredSkewbCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <SkewbCatalogPanel {...props} />}
        />
      );
    case "sq1":
      return (
        <StoredLane
          cases={squareOneCatalogOf(set.family as SquareOneFamily)}
          read={readMasteredSquareOneCaseKeys}
          write={writeMasteredSquareOneCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <SquareOneCatalogPanel {...props} family={set.family as SquareOneFamily} />}
        />
      );
    case "parity":
      return (
        <StoredLane
          cases={PARITY_CATALOG}
          read={readMasteredFourByFourParityCaseKeys}
          write={writeMasteredFourByFourParityCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <FourByFourParityCatalogPanel {...props} />}
        />
      );
    case "l2e":
      return (
        <StoredLane
          cases={L2E_CATALOG}
          read={readMasteredFiveByFiveL2ECaseKeys}
          write={writeMasteredFiveByFiveL2ECaseKeys}
          onOpenCase={onOpenCase}
          render={props => <FiveByFiveL2ECatalogPanel {...props} />}
        />
      );
    case "l3t":
      return (
        <StoredLane
          cases={L3T_CATALOG}
          read={readMasteredFtoL3tCaseKeys}
          write={writeMasteredFtoL3tCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <FtoL3tCatalogPanel {...props} />}
        />
      );
    case "l3t2":
      return (
        <StoredLane
          cases={L2T_CATALOG}
          read={readMasteredFto2LookL3tCaseKeys}
          write={writeMasteredFto2LookL3tCaseKeys}
          onOpenCase={onOpenCase}
          render={props => <Fto2LookL3tCatalogPanel {...props} />}
        />
      );
    default:
      return null;
  }
}
