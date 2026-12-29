import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
import { ChevronLeftIcon, ChevronRight, Download } from "@/components/ui/Icon";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { FilePicker } from "@/components/common/FilePicker";
import { useLanguage } from "@/contexts/LanguageContext";
import { MosaicBoard } from "@/features/mosaic/components/MosaicBoard";
import { MosaicFrame } from "@/features/mosaic/components/MosaicFrame";
import { solveFace } from "@/features/mosaic/lib/faceSolver";
import {
  CENTERED,
  DEFAULT_MOSAIC_COLUMNS,
  HOLDINGS,
  MOSAIC_COLUMNS,
  MOSAIC_STYLES,
  STICKER_HEX,
  cubesOf,
  faceTarget,
  mosaicRows,
  quantize,
  type MosaicStyle,
  type Sticker,
} from "@/features/mosaic/lib/mosaic";
import {
  mosaicImage,
  readPicture,
  samplePicture,
} from "@/features/mosaic/lib/picture";
import { downloadUrl } from "@/lib/browserDownload";

/** Một mặt 3×3; `x`, `y` là góc trên trái, mỗi ô rộng 1 đơn vị. */
function FaceCells({ cells }: { cells: readonly Sticker[] }) {
  return (
    <>
      {cells.map((color, i) => (
        <rect
          key={i}
          x={(i % 3) + 0.04}
          y={Math.floor(i / 3) + 0.04}
          width={0.92}
          height={0.92}
          rx={0.12}
          fill={STICKER_HEX[color]}
        />
      ))}
    </>
  );
}

/** Ghép tranh rubik: chọn ảnh, chia thành các mặt 3×3 rồi chỉ cách xếp từng khối. Ảnh không rời khỏi máy. */
export default function Mosaic() {
  const { t } = useLanguage();
  const picker = useRef<HTMLInputElement>(null);
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [columns, setColumns] = useState<number>(DEFAULT_MOSAIC_COLUMNS);
  const [style, setStyle] = useState<MosaicStyle>("tone");
  const [view, setView] = useState(CENTERED);
  // Kéo khung thì khung đi theo tay ngay, tranh tính lại sau.
  const framed = useDeferredValue(view);
  const [smooth, setSmooth] = useState(true);
  const [selected, setSelected] = useState(0);
  const rows = picture
    ? mosaicRows(columns, picture.naturalWidth, picture.naturalHeight)
    : 0;

  const cubes = useMemo(() => {
    if (!picture) return [];
    const pixels = samplePicture(picture, columns * 3, rows * 3, framed);
    return pixels
      ? cubesOf(
          quantize(pixels, columns * 3, rows * 3, { style, smooth }),
          columns
        )
      : [];
  }, [picture, columns, rows, framed, style, smooth]);

  useEffect(() => setSelected(0), [picture, columns]);

  const cube = cubes[selected];
  const row = Math.floor(selected / columns) + 1;
  const column = (selected % columns) + 1;
  const board = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLHeadingElement>(null);
  /** Nhảy giữa tranh và cách xếp: chỉ chuyển chỗ nhìn và focus, khối đang chọn giữ nguyên. */
  const jump = (target: HTMLElement | null | undefined) => {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "center" });
  };
  const moves = useMemo(
    () => (cube ? solveFace(faceTarget(cube)) : []),
    [cube]
  );

  const pick = (file: File) => {
    setFailed(false);
    readPicture(file).then(
      image => {
        setView(CENTERED);
        setPicture(image);
      },
      () => setFailed(true)
    );
  };
  const download = async () => {
    const blob = await mosaicImage(cubes, columns);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    downloadUrl("cfop-mosaic.png", url);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className={pageContainerClass(
        "default",
        "flex flex-col items-center gap-4 text-center"
      )}
    >
      <PageHeader quiet title={t("mosaic.title")} />
      <FilePicker
        ref={picker}
        accept="image/*"
        label={t("mosaic.pick")}
        onFile={pick}
      />
      {!picture || !cubes.length ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-card bg-surface p-8">
          <p className="m-0 font-display text-3xl font-bold text-ink">
            {t("mosaic.title")}
          </p>
          <p className="m-0 text-sm text-muted">{t("mosaic.intro")}</p>
          <Button
            variant="primary"
            size="lg"
            onClick={() => picker.current?.click()}
          >
            {t("mosaic.pick")}
          </Button>
          <p className="m-0 text-xs text-muted">{t("mosaic.private")}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="soft"
              size="sm"
              onClick={() => picker.current?.click()}
            >
              {t("mosaic.change")}
            </Button>
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={t("mosaic.size")}
            >
              {MOSAIC_COLUMNS.map(value => (
                <Button
                  key={value}
                  variant={columns === value ? "selected" : "soft"}
                  size="sm"
                  aria-pressed={columns === value}
                  onClick={() => setColumns(value)}
                >
                  {value}
                </Button>
              ))}
            </div>
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={t("mosaic.style")}
            >
              {MOSAIC_STYLES.map(value => (
                <Button
                  key={value}
                  variant={style === value ? "selected" : "soft"}
                  size="sm"
                  aria-pressed={style === value}
                  onClick={() => setStyle(value)}
                >
                  {t(`mosaic.style.${value}`)}
                </Button>
              ))}
            </div>
            <Checkbox
              checked={smooth}
              onChange={setSmooth}
              label={t("mosaic.smooth")}
            />
          </div>
          <p className="m-0 text-sm text-muted">
            {t("mosaic.count", { count: cubes.length, columns, rows })}
          </p>
          {/* Thứ tự trong DOM (và Tab) đúng với các bước: khung cắt, tranh, cách xếp. Máy tính đặt tranh sang trái. */}
          <div className="flex w-full flex-col items-center gap-4 lg:grid lg:grid-cols-[minmax(0,36rem)_20rem] lg:grid-rows-[auto_1fr] lg:items-start lg:justify-center">
            <div className="flex w-full justify-center lg:col-start-2 lg:row-start-1">
              <MosaicFrame
                image={picture}
                columns={columns}
                rows={rows}
                view={view}
                onChange={setView}
              />
            </div>
            <div ref={board} className="flex w-full min-w-0 max-w-xl flex-col items-center gap-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <MosaicBoard
                cubes={cubes}
                columns={columns}
                selected={selected}
                label={`${t("mosaic.title")}. ${t("mosaic.cube", { index: selected + 1, row, column })}`}
                onSelect={setSelected}
              />
              <p className="m-0 text-sm tabular-nums text-muted" role="status">
                {t("mosaic.position", { index: selected + 1, total: cubes.length, row, rows, column, columns })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    ["mosaic.row", rows, row, (next: number) => (next - 1) * columns + column - 1],
                    ["mosaic.column", columns, column, (next: number) => (row - 1) * columns + next - 1],
                  ] as const
                ).map(([key, count, value, indexOf]) => (
                  <label key={key} className="flex items-center gap-1 text-sm text-ink">
                    {t(key)}
                    <Select
                      aria-label={t(key)}
                      value={String(value)}
                      onChange={event => setSelected(Math.min(cubes.length - 1, indexOf(Number(event.target.value))))}
                      buttonClassName="min-h-11"
                    >
                      {Array.from({ length: count }, (_, i) => (
                        <option key={i} value={i + 1}>{i + 1}</option>
                      ))}
                    </Select>
                  </label>
                ))}
                <Button variant="soft" size="sm" className="min-h-11 lg:hidden" onClick={() => jump(guide.current)}>
                  {t("mosaic.toGuide")}
                </Button>
              </div>
            </div>
            {cube ? (
              <section
                className="flex w-full max-w-sm flex-col items-center gap-3 rounded-card bg-surface p-5 lg:col-start-2 lg:row-start-2"
                aria-live="polite"
              >
                <h2 ref={guide} tabIndex={-1} className="m-0 rounded-panel text-base font-semibold text-ink focus-visible:ring-4 focus-visible:ring-primary/20">
                  {t("mosaic.cube", { index: selected + 1, row, column })}
                </h2>
                <svg
                  viewBox="-0.1 -0.1 3.2 3.2"
                  className="size-40"
                  aria-hidden="true"
                >
                  <rect
                    x={-0.1}
                    y={-0.1}
                    width={3.2}
                    height={3.2}
                    rx={0.2}
                    fill="var(--cube-body)"
                  />
                  <FaceCells cells={cube} />
                </svg>
                <p className="m-0 text-sm text-muted">
                  {t("mosaic.hold", {
                    top: t(`mosaic.color.${cube[4]}`),
                    front: t(`mosaic.color.${HOLDINGS[cube[4]!][2]}`),
                  })}
                </p>
                <p className="m-0 break-words font-mono text-xl font-semibold tracking-wide text-ink">
                  {moves.length ? moves.join(" ") : t("mosaic.none")}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    icon={<ChevronLeftIcon aria-hidden="true" />}
                    disabled={selected === 0}
                    onClick={() => setSelected(selected - 1)}
                  >
                    {t("mosaic.previous")}
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    iconRight={<ChevronRight aria-hidden="true" />}
                    disabled={selected === cubes.length - 1}
                    onClick={() => setSelected(selected + 1)}
                  >
                    {t("mosaic.next")}
                  </Button>
                </div>
                <Button variant="soft" size="sm" className="min-h-11 lg:hidden" onClick={() => jump(board.current?.querySelector("canvas"))}>
                  {t("mosaic.toBoard")}
                </Button>
              </section>
            ) : null}
          </div>
          <Button
            variant="secondary"
            size="md"
            icon={<Download aria-hidden="true" />}
            onClick={() => void download()}
          >
            {t("mosaic.download")}
          </Button>
        </>
      )}
      {failed ? (
        <p className="m-0 text-sm text-danger" role="alert">
          {t("mosaic.failed")}
        </p>
      ) : null}
    </div>
  );
}
