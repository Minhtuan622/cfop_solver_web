import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ChevronLeftIcon, ChevronRight, Download } from "@/components/ui/Icon";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { FilePicker } from "@/components/common/FilePicker";
import { useLanguage } from "@/contexts/LanguageContext";
import { solveFace } from "@/features/mosaic/lib/faceSolver";
import { HOLDINGS, MOSAIC_COLUMNS, STICKER_HEX, cubesOf, faceTarget, mosaicRows, quantize, type Sticker } from "@/features/mosaic/lib/mosaic";
import { mosaicImage, readPicture, samplePicture } from "@/features/mosaic/lib/picture";
import { downloadUrl } from "@/lib/browserDownload";

/** Một mặt 3×3; `x`, `y` là góc trên trái, mỗi ô rộng 1 đơn vị. */
function FaceCells({ cells, x = 0, y = 0 }: { cells: readonly Sticker[]; x?: number; y?: number }) {
  return (
    <>
      {cells.map((color, i) => (
        <rect key={i} x={x + (i % 3) + 0.04} y={y + Math.floor(i / 3) + 0.04} width={0.92} height={0.92} rx={0.12} fill={STICKER_HEX[color]} />
      ))}
    </>
  );
}

/** Khoảng hở giữa hai khối, theo đơn vị ô. */
const STEP = 3.25;

/** Ghép tranh rubik: chọn ảnh, chia thành các mặt 3×3 rồi chỉ cách xếp từng khối. Ảnh không rời khỏi máy. */
export default function Mosaic() {
  const { t } = useLanguage();
  const picker = useRef<HTMLInputElement>(null);
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [columns, setColumns] = useState<number>(MOSAIC_COLUMNS[1]);
  const [smooth, setSmooth] = useState(true);
  const [selected, setSelected] = useState(0);
  const rows = picture ? mosaicRows(columns, picture.naturalWidth, picture.naturalHeight) : 0;

  const cubes = useMemo(() => {
    if (!picture) return [];
    const pixels = samplePicture(picture, columns * 3, rows * 3);
    return pixels ? cubesOf(quantize(pixels, columns * 3, rows * 3, smooth), columns) : [];
  }, [picture, columns, rows, smooth]);

  useEffect(() => setSelected(0), [picture, columns]);

  const cube = cubes[selected];
  const moves = useMemo(() => (cube ? solveFace(faceTarget(cube)) : []), [cube]);

  const pick = (file: File) => {
    setFailed(false);
    readPicture(file).then(setPicture, () => setFailed(true));
  };
  const download = async () => {
    const blob = await mosaicImage(cubes, columns);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    downloadUrl("cfop-mosaic.png", url);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={pageContainerClass("default", "flex flex-col items-center gap-4 text-center")}>
      <PageHeader quiet title={t("mosaic.title")} />
      <FilePicker ref={picker} accept="image/*" label={t("mosaic.pick")} onFile={pick} />
      {!cubes.length ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-card bg-surface p-8">
          <p className="m-0 font-display text-3xl font-bold text-ink">{t("mosaic.title")}</p>
          <p className="m-0 text-sm text-muted">{t("mosaic.intro")}</p>
          <Button variant="primary" size="lg" onClick={() => picker.current?.click()}>
            {t("mosaic.pick")}
          </Button>
          <p className="m-0 text-xs text-muted">{t("mosaic.private")}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="soft" size="sm" onClick={() => picker.current?.click()}>
              {t("mosaic.change")}
            </Button>
            <div className="flex items-center gap-1" role="group" aria-label={t("mosaic.size")}>
              {MOSAIC_COLUMNS.map(value => (
                <Button key={value} variant={columns === value ? "selected" : "soft"} size="sm" aria-pressed={columns === value} onClick={() => setColumns(value)}>
                  {value}
                </Button>
              ))}
            </div>
            <Checkbox checked={smooth} onChange={setSmooth} label={t("mosaic.smooth")} />
          </div>
          <p className="m-0 text-sm text-muted">{t("mosaic.count", { count: cubes.length, columns, rows })}</p>
          <div className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center">
            <svg
              viewBox={`-0.25 -0.25 ${columns * STEP + 0.25} ${rows * STEP + 0.25}`}
              className="h-auto max-h-[70dvh] w-full max-w-xl rounded-panel"
              role="group"
              aria-label={t("mosaic.title")}
            >
              {/* Nền màu thân khối để ô trắng không lẫn vào nền trang. */}
              <rect x={-0.25} y={-0.25} width={columns * STEP + 0.25} height={rows * STEP + 0.25} fill="var(--cube-body)" />
              {cubes.map((cells, index) => {
                const x = (index % columns) * STEP;
                const y = Math.floor(index / columns) * STEP;
                return (
                  <g
                    key={index}
                    role="button"
                    tabIndex={0}
                    aria-pressed={index === selected}
                    aria-label={t("mosaic.cube", { index: index + 1, row: Math.floor(index / columns) + 1, column: (index % columns) + 1 })}
                    className="cursor-pointer"
                    // Viền focus 2px tính theo đơn vị của SVG nên thành một vòng tròn to đè lên tranh.
                    // Thay vào đó focus tới khối nào thì chọn khối đó, khung màu chính là dấu focus.
                    style={{ outline: "none" }}
                    opacity={index === selected ? 1 : 0.85}
                    onClick={() => setSelected(index)}
                    onFocus={() => setSelected(index)}
                    onKeyDown={event => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      setSelected(index);
                    }}
                  >
                    {index === selected ? <rect x={x - 0.2} y={y - 0.2} width={3.4} height={3.4} rx={0.3} className="fill-primary" /> : null}
                    <FaceCells cells={cells} x={x} y={y} />
                  </g>
                );
              })}
            </svg>
            {cube ? (
              <section className="flex w-full max-w-sm flex-col items-center gap-3 rounded-card bg-surface p-5" aria-live="polite">
                <h2 className="m-0 text-base font-semibold text-ink">
                  {t("mosaic.cube", { index: selected + 1, row: Math.floor(selected / columns) + 1, column: (selected % columns) + 1 })}
                </h2>
                <svg viewBox="-0.1 -0.1 3.2 3.2" className="size-40" aria-hidden="true">
                  <rect x={-0.1} y={-0.1} width={3.2} height={3.2} rx={0.2} fill="var(--cube-body)" />
                  <FaceCells cells={cube} />
                </svg>
                <p className="m-0 text-sm text-muted">
                  {t("mosaic.hold", { top: t(`mosaic.color.${cube[4]}`), front: t(`mosaic.color.${HOLDINGS[cube[4]!][2]}`) })}
                </p>
                <p className="m-0 break-words font-mono text-xl font-semibold tracking-wide text-ink">
                  {moves.length ? moves.join(" ") : t("mosaic.none")}
                </p>
                <div className="flex gap-2">
                  <Button variant="soft" size="sm" icon={<ChevronLeftIcon aria-hidden="true" />} disabled={selected === 0} onClick={() => setSelected(selected - 1)}>
                    {t("mosaic.previous")}
                  </Button>
                  <Button variant="soft" size="sm" iconRight={<ChevronRight aria-hidden="true" />} disabled={selected === cubes.length - 1} onClick={() => setSelected(selected + 1)}>
                    {t("mosaic.next")}
                  </Button>
                </div>
              </section>
            ) : null}
          </div>
          <Button variant="secondary" size="md" icon={<Download aria-hidden="true" />} onClick={() => void download()}>
            {t("mosaic.download")}
          </Button>
        </>
      )}
      {failed ? <p className="m-0 text-sm text-danger" role="alert">{t("mosaic.failed")}</p> : null}
    </div>
  );
}
