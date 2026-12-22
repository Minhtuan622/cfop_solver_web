import { formatDate, localeOf } from "@/lib/locale";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Download, Printer } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Field } from "@/components/ui/StudioForm";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { isNativeApp } from "@/lib/nativeApp";
import type { CfopCatalogCase } from "../lib/cfopCatalog";
import type { CfopCustomAlgorithms } from "../lib/cfopCustomAlgorithms";
import { buildSheetEntries, paginateSheet, SHEET_FAMILIES, type SheetScope } from "../lib/cfopSheet";
import type { CfopFamily } from "../lib/cfopCatalogData";

/** Chọn bộ và phạm vi rồi in hoặc xuất PDF; file nặng (canvas, PDF) chỉ nạp khi bấm. */
export function CfopSheetDialog({
  open,
  onOpenChange,
  cases,
  custom,
  practicedKeys,
  masteredKeys,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cases: readonly CfopCatalogCase[];
  custom: CfopCustomAlgorithms;
  practicedKeys: ReadonlySet<string>;
  masteredKeys: ReadonlySet<string>;
}) {
  const { t, language } = useLanguage();
  const [family, setFamily] = useState<CfopFamily>("oll");
  const [scope, setScope] = useState<SheetScope>("all");
  const [busy, setBusy] = useState<"print" | "pdf" | null>(null);
  const native = isNativeApp();

  const entries = useMemo(
    () => buildSheetEntries({ cases, family, scope, custom, practicedKeys, masteredKeys }),
    [cases, family, scope, custom, practicedKeys, masteredKeys],
  );
  const pages = useMemo(() => paginateSheet(entries), [entries]);
  const familyLabel = SHEET_FAMILIES.find(item => item.value === family)?.label ?? family.toUpperCase();

  const prepare = async () => {
    const { renderSheetCanvases } = await import("../lib/cfopSheetRender");
    const date = formatDate(Date.now(), localeOf(language));
    const canvases = await renderSheetCanvases(pages, (index, count) => ({
      title: t("cfop.sheet.pageTitle", { family: familyLabel }),
      brand: t("nav.brand"),
      footer: t("cfop.sheet.footer", { date }),
      page: t("cfop.sheet.page", { page: index + 1, count }),
      customMark: "★",
    }));
    return canvases;
  };

  const run = async (kind: "print" | "pdf") => {
    if (!entries.length || busy) return;
    setBusy(kind);
    try {
      const canvases = await prepare();
      if (kind === "print") {
        const { printCanvases } = await import("../lib/cfopSheetExport");
        await printCanvases(canvases);
      } else {
        const [{ canvasesToJpegPages }, { savePdf }] = await Promise.all([import("../lib/cfopSheetRender"), import("../lib/cfopSheetExport")]);
        const outcome = await savePdf(await canvasesToJpegPages(canvases), `cfop-${family}-sheet.pdf`, t("cfop.sheet.pageTitle", { family: familyLabel }));
        if (outcome === "downloaded") toast.success(t("cfop.sheet.pdfSaved"));
        else if (outcome === "unavailable") toast.error(t("cfop.sheet.pdfUnavailable"));
      }
    } catch {
      toast.error(t("cfop.sheet.failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("cfop.sheet.title")}</DialogTitle>
          <DialogDescription>{t("cfop.sheet.description")}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 sm:px-6">
          <Field id="cfop-sheet-family" label={t("cfop.sheet.family")}>
            <Select id="cfop-sheet-family" value={family} onChange={event => setFamily(event.target.value as CfopFamily)}>
              {SHEET_FAMILIES.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="cfop-sheet-scope" label={t("cfop.sheet.scope")}>
            <Select id="cfop-sheet-scope" value={scope} onChange={event => setScope(event.target.value as SheetScope)}>
              <option value="all">{t("cfop.sheet.scopeAll")}</option>
              <option value="learning">{t("cfop.sheet.scopeLearning")}</option>
            </Select>
          </Field>
          <p role="status" className="m-0 text-sm font-semibold text-ink">
            {entries.length ? t("cfop.sheet.summary", { cases: entries.length, pages: pages.length }) : t("cfop.sheet.empty")}
          </p>
          {native ? <p className="m-0 text-xs text-muted">{t("cfop.sheet.nativeHint")}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("study.close")}
          </Button>
          {native ? null : (
            <Button variant="soft" disabled={!entries.length || busy !== null} loading={busy === "print"} icon={<Printer className="text-base" aria-hidden="true" />} onClick={() => run("print")}>
              {t("cfop.sheet.print")}
            </Button>
          )}
          <Button variant="primary" disabled={!entries.length || busy !== null} loading={busy === "pdf"} icon={<Download className="text-base" aria-hidden="true" />} onClick={() => run("pdf")}>
            {t("cfop.sheet.pdf")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
