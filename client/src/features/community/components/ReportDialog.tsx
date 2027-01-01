import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

export const REPORT_REASONS = ["spam", "harassment", "inappropriate", "impersonation", "other"] as const;
type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportTargetType = "account" | "post" | "comment" | "group" | "message" | "algorithm" | "roomMessage" | "dailyComment";

const REPORT_TITLE: Record<ReportTargetType, string> = {
  account: "community.report.title",
  post: "community.report.titlePost",
  comment: "community.report.titleComment",
  group: "community.report.titleGroup",
  message: "community.report.titleMessage",
  algorithm: "community.report.titleAlgorithm",
  roomMessage: "community.report.titleMessage",
  dailyComment: "community.report.titleComment",
};

export function ReportDialog({
  open,
  targetType = "account",
  targetId,
  name = "",
  onClose,
}: {
  open: boolean;
  /** Báo cáo một người, một bài trên bảng tin, một bình luận, một nhóm, một tin nhắn, một công thức chia sẻ hay một câu trong chat phòng thi. */
  targetType?: ReportTargetType;
  targetId: number;
  /** Tên người đứng sau thứ bị báo cáo. */
  name?: string;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const report = useMutation(trpc.social.report.mutationOptions({
    onSuccess: () => {
      toast.success(t("community.toast.reported"));
      setDetails("");
      setError("");
      onClose();
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(REPORT_TITLE[targetType], { name })}</DialogTitle>
          <DialogDescription>{t(targetType === "algorithm" ? "community.report.detailAlgorithm" : "community.report.detail", { name })}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            report.mutate({ targetType, targetId, reason, details: details.trim() });
          }}
        >
          <div className="flex flex-col gap-4 px-4 sm:px-6">
            <Field id="community-report-reason" label={t("community.report.reason")}>
              <Select
                id="community-report-reason"
                value={reason}
                onChange={event => setReason(event.target.value as ReportReason)}
              >
                {REPORT_REASONS.map(id => (
                  <option key={id} value={id}>{t(`community.report.reason.${id}`)}</option>
                ))}
              </Select>
            </Field>
            <Field id="community-report-details" label={t("community.report.details")} error={error || undefined}>
              <Textarea
                id="community-report-details"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "community-report-details-note" : undefined}
                rows={3}
                maxLength={500}
                value={details}
                onChange={event => setDetails(event.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={report.isPending}>
              {t("common.cancel")}
            </Button>
            <PendingButton type="submit" variant="dangerSolid" size="md" pending={report.isPending}>
              {t("community.report.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
