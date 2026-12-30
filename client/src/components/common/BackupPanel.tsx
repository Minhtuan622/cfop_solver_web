import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { EmptyState, PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { feedRelativeTime } from "@/features/community/lib/feedFormat";
import { errorMessage } from "@/lib/apiError";
import { createBackupKeyPair, type BackupKeyFile } from "@/lib/backupKey";
import { downloadFile } from "@/lib/browserDownload";
import { useTRPC } from "@/lib/trpc";

/** Tab Sao lưu ở trang Quản trị: tạo khóa trên máy quản trị viên, xem bản gần nhất, gửi ngay một bản. */
export function BackupPanel() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [pendingKey, setPendingKey] = useState<BackupKeyFile | null>(null);
  const [creating, setCreating] = useState(false);
  const status = useQuery(trpc.admin.backupStatus.queryOptions(undefined, { refetchInterval: 10_000 }));
  const refresh = () => void queryClient.invalidateQueries(trpc.admin.backupStatus.pathFilter());
  const onError = (error: unknown) => {
    toast.error(errorMessage(error, t));
    refresh();
  };
  const save = useMutation(trpc.admin.setBackupKey.mutationOptions({
    onSuccess: () => {
      setPendingKey(null);
      toast.success(t("admin.backup.enabled"));
      refresh();
    },
    onError,
  }));
  const run = useMutation(trpc.admin.runBackup.mutationOptions({
    onSuccess: () => {
      toast.success(t("admin.backup.sent"));
      refresh();
    },
    onError,
  }));

  if (status.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (status.isError) return <StatusFeedback tone="danger" onRetry={() => void status.refetch()}>{errorMessage(status.error, t)}</StatusFeedback>;
  const data = status.data;

  const createKey = async () => {
    setCreating(true);
    try {
      const key = await createBackupKeyPair(new Date());
      downloadFile(key.fileName, "application/x-pem-file", key.privateKey);
      setPendingKey(key);
    } catch {
      toast.error(t("admin.backup.keyFailed"));
    } finally {
      setCreating(false);
    }
  };
  const time = (value: number) => feedRelativeTime(value, language);

  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4">
      <h2 className="m-0 text-base font-semibold text-ink">{t("admin.backup.title")}</h2>
      {!data.mailReady ? (
        <p className="m-0 text-sm text-muted">{t("admin.backup.mailOff")}</p>
      ) : (
        <>
          <p className="m-0 text-sm text-ink [overflow-wrap:anywhere]">{t("admin.backup.detail", { email: data.recipients.join(", ") })}</p>
          {data.hasKey ? (
            <div className="flex flex-col gap-1 rounded-panel bg-surface-2 p-3 text-sm text-ink">
              <p className="m-0">
                {data.lastSuccessAt
                  ? t("admin.backup.last", { time: time(data.lastSuccessAt), size: ((data.lastSizeBytes ?? 0) / 1024 / 1024).toFixed(1) })
                  : t("admin.backup.none")}
              </p>
              {data.keyCreatedAt ? <p className="m-0 text-muted">{t("admin.backup.keyAt", { time: time(data.keyCreatedAt) })}</p> : null}
              {data.lastError ? <p className="m-0 break-words text-muted">{t("admin.backup.lastError", { error: data.lastError })}</p> : null}
            </div>
          ) : null}
          {pendingKey ? (
            <>
              <p className="m-0 text-sm font-semibold text-ink">{t("admin.backup.check", { file: pendingKey.fileName })}</p>
              <p className="m-0 text-sm text-muted">{t("admin.backup.keyHint")}</p>
              <div className="flex flex-wrap gap-2">
                <PendingButton type="button" variant="primary" size="md" pending={save.isPending} onClick={() => save.mutate({ publicKey: pendingKey.publicKey })}>
                  {t("admin.backup.confirm")}
                </PendingButton>
                <Button type="button" variant="soft" onClick={() => downloadFile(pendingKey.fileName, "application/x-pem-file", pendingKey.privateKey)}>
                  {t("admin.backup.again")}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="m-0 text-sm text-muted">{t(data.hasKey ? "admin.backup.newKeyHint" : "admin.backup.keyHint")}</p>
              <div className="flex flex-wrap gap-2">
                {data.hasKey ? (
                  <PendingButton type="button" variant="primary" size="md" pending={run.isPending} onClick={() => run.mutate()}>
                    {t("admin.backup.now")}
                  </PendingButton>
                ) : null}
                <Button type="button" variant={data.hasKey ? "soft" : "primary"} disabled={creating} onClick={() => void createKey()}>
                  {creating ? t("admin.backup.creating") : t(data.hasKey ? "admin.backup.newKey" : "admin.backup.create")}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
