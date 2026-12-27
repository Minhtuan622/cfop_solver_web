import { CaseDiscussionLink } from "@/features/cfop/components/CaseDiscussionLink";
import type { ComponentType, ReactNode } from "react";
import { IconButton } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { AlgorithmBlock } from "@/features/case-study/components/AlgorithmBlock";
import type {
  CatalogExplorerCase,
  CatalogExplorerPreviewProps,
} from "../lib/catalogExplorerTypes";

export function CatalogPreviewDialog({
  previewCase,
  previewHint,
  DialogPreview,
  replayToken,
  canReplay,
  replayLabel,
  onClose,
  onReplay,
  onStudy,
  extra,
}: {
  previewCase: CatalogExplorerCase | null;
  previewHint: string;
  DialogPreview: ComponentType<CatalogExplorerPreviewProps>;
  replayToken: number;
  canReplay: boolean;
  replayLabel: string | undefined;
  onClose: () => void;
  onReplay: () => void;
  onStudy: (catalogCase: CatalogExplorerCase) => void;
  /** Phần thêm dưới công thức, ví dụ chọn công thức riêng. */
  extra?: (catalogCase: CatalogExplorerCase) => ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Dialog
      open={Boolean(previewCase)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="w-full overflow-hidden">
        <DialogHeader className="flex-row items-start justify-between gap-3 short:!pt-3 short:!pb-0">
          <div>
            <DialogTitle>
              {previewCase
                ? (previewCase.name ??
                  `${previewCase.family.toUpperCase()} · ${previewCase.id}`)
                : t("study.previewTitle")}
            </DialogTitle>
            <DialogDescription className="sr-only">{previewHint}</DialogDescription>
          </div>
          <IconButton
            className="ml-auto h-8 w-8 shrink-0 text-muted hover:bg-surface-3 hover:text-ink"
            label={t("study.closePreview")}
            icon="✕"
            onClick={onClose}
          />
        </DialogHeader>
        {previewCase ? (
          <div className="min-h-0 flex-1 overflow-y-auto flex flex-col items-center gap-4 p-4 sm:p-6 short:gap-1 short:!py-1 [&>*]:shrink-0">
            <div className="w-full short:[&>div]:!h-36 short:[&>div>div]:!flex-row short:[&>div>div>:first-child]:h-full short:[&>div>div>:last-child]:!mt-0 short:[&>div>div>:last-child]:!rounded-3xl short:[&>div>div>:last-child]:!flex-col short:[&_[role=group]]:!flex-col">
              <DialogPreview
                state={previewCase.state}
                label={previewCase.id}
                family={previewCase.family}
                algorithm={previewCase.algorithm}
                replayToken={replayToken}
              />
            </div>
            <AlgorithmBlock key={previewCase.algorithm} algorithm={previewCase.algorithm} className="w-full" />
            <CaseDiscussionLink item={previewCase} />
            {extra ? extra(previewCase) : null}
          </div>
        ) : null}
        <DialogFooter className="flex-row items-center short:!py-2">
          {canReplay && replayLabel ? (
            <Button variant="soft" size="md" type="button" onClick={onReplay}>
              {replayLabel}
            </Button>
          ) : null}
          {previewCase ? (
            <Button variant="primary" size="md" className="grow" type="button" onClick={() => onStudy(previewCase)}>
              {t("study.studyThisCase")}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
