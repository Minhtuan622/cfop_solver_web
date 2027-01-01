import { ViewPicker, viewGroup } from "@/components/common/ViewPicker";
import { useEffect, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { ShieldCheck } from "@/components/ui/Icon";
import { EmptyState, Field, PageHeader, PendingButton, pageContainerClass, StatusFeedback } from "@/components/ui/StudioUI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { BackupPanel } from "@/components/common/BackupPanel";
import { AccessPanel, FeaturesPanel } from "@/components/common/AdminAccessPanel";
import { PersonAvatar } from "@/features/community/components/PersonAvatar";
import { feedRelativeTime } from "@/features/community/lib/feedFormat";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { useFocusAfterRemoval } from "@/lib/useFocusAfterRemoval";
import { Badge } from "@/components/ui/Badge";

const ADMIN_TABS = ["open", "resolved", "locked", "features", "access", "backup"] as const;
type AdminTab = (typeof ADMIN_TABS)[number];
type AdminOutput = inferRouterOutputs<AppRouter>["admin"];
type AdminReport = AdminOutput["reports"][number];
type LockedAccount = AdminOutput["lockedAccounts"][number];

function initialTab(search: string): AdminTab {
  const tab = new URLSearchParams(search).get("tab");
  return ADMIN_TABS.includes(tab as AdminTab) ? (tab as AdminTab) : "open";
}

/** Người cần khoá, đang chờ xác nhận trong hộp thoại. */
type LockRequest = { name: string; reportId?: number; accountId?: number };

function LockDialog({ request, onClose }: { request: LockRequest | null; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  // Mở cho người khác thì bắt đầu lại, không mang lý do hay lỗi của lần trước sang.
  useEffect(() => {
    if (!request) return;
    setReason("");
    setError("");
  }, [request]);
  const done = () => {
    toast.success(t("admin.toast.locked"));
    void queryClient.invalidateQueries(trpc.admin.pathFilter());
    setReason("");
    setError("");
    onClose();
  };
  const resolve = useMutation(trpc.admin.resolve.mutationOptions({ onSuccess: done, onError: next => setError(errorMessage(next, t)) }));
  const lock = useMutation(trpc.admin.lockAccount.mutationOptions({ onSuccess: done, onError: next => setError(errorMessage(next, t)) }));
  const pending = resolve.isPending || lock.isPending;
  return (
    <Dialog open={request !== null} onOpenChange={next => { if (!next && !pending) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("admin.lock.title", { name: request?.name ?? "" })}</DialogTitle>
          <DialogDescription>{t("admin.lock.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (!request || pending) return;
            setError("");
            if (request.reportId) resolve.mutate({ reportId: request.reportId, action: "lock", reason: reason.trim() });
            else if (request.accountId) lock.mutate({ accountId: request.accountId, reason: reason.trim() });
          }}
        >
          <div className="px-4 sm:px-6">
            <Field id="admin-lock-reason" label={t("admin.lock.reason")} error={error || undefined}>
              <Textarea
                id="admin-lock-reason"
                rows={2}
                maxLength={200}
                placeholder={t("admin.lock.reasonPlaceholder")}
                value={reason}
                onChange={event => setReason(event.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <PendingButton type="submit" variant="dangerSolid" size="md" pending={pending}>
              {t("admin.lock.confirm")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReportCard({ report, onLock }: { report: AdminReport; onLock: (request: LockRequest) => void }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries(trpc.admin.pathFilter());
  const onError = (error: unknown) => toast.error(errorMessage(error, t));
  const resolve = useMutation(trpc.admin.resolve.mutationOptions({
    onSuccess: (_data, input) => {
      toast.success(t(input.action === "hide" ? "admin.toast.hidden" : "admin.toast.dismissed"));
      refresh();
    },
    onError,
  }));
  const unhide = useMutation(trpc.admin.unhide.mutationOptions({
    onSuccess: () => {
      toast.success(t("admin.toast.unhidden"));
      refresh();
    },
    onError,
  }));
  const { target } = report;
  const author = target.author;
  const open = report.status === "open";
  const hideable = (["post", "comment", "message", "algorithm", "roomMessage", "dailyComment"] as string[]).includes(report.targetType) && !target.gone;
  const busy = resolve.isPending || unhide.isPending;
  // Tự ẩn vì nhiều người báo cáo: quản trị viên chọn hiện lại (không vi phạm) hay giữ ẩn.
  const [imageFailed, setImageFailed] = useState(false);
  const autoHidden = open && report.autoHidden && Boolean(target.hiddenAt);
  return (
    <article
      data-focus-id={report.id}
      tabIndex={-1}
      aria-label={t("admin.reportLabel", {
        type: t(`admin.target.${report.targetType}`),
        reason: t(`community.report.reason.${report.reason}`),
        name: author?.displayName ?? "–",
      })}
      className="flex flex-col gap-3 rounded-card bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-ink">{t(`admin.target.${report.targetType}`)}</span>
        <span className="text-muted">·</span>
        <span className="text-ink">{t(`community.report.reason.${report.reason}`)}</span>
        {autoHidden ? <Badge tone="danger">{t("admin.autoHiddenBadge")}</Badge> : null}
        <span className="ml-auto text-xs text-muted">{feedRelativeTime(report.createdAt, language)}</span>
      </div>
      <p className="m-0 text-xs text-muted [overflow-wrap:anywhere]">
        {report.reporter ? t("admin.reportedBy", { name: report.reporter.displayName }) : t("admin.reportedByGone")}
      </p>
      {report.details ? <p className="m-0 whitespace-pre-wrap text-sm text-ink [overflow-wrap:anywhere]">“{report.details}”</p> : null}
      <div className="flex flex-col gap-2 rounded-panel bg-surface-2 p-3">
        {target.gone ? (
          <p className="m-0 text-sm text-muted">{t("admin.gone")}</p>
        ) : (
          <>
            {author ? (
              <div className="flex items-center gap-2">
                <PersonAvatar name={author.displayName} url={author.avatarUrl} size="xs" />
                <Link href={`/community/u/${author.id}`} className="min-w-0 truncate text-sm font-semibold text-ink hover:underline">
                  {author.displayName}
                </Link>
                {author.lockedAt ? <Badge tone="danger">{t("admin.lockedBadge")}</Badge> : null}
                {target.hiddenAt && !autoHidden ? <Badge>{t("admin.hiddenBadge")}</Badge> : null}
                {target.recalledAt ? <Badge>{t("admin.recalledBadge")}</Badge> : null}
              </div>
            ) : null}
            {target.imageUrl && imageFailed ? (
              <p className="m-0 text-sm text-muted">{t("admin.imageFailed")}</p>
            ) : target.imageUrl ? (
              <a href={target.imageUrl} target="_blank" rel="noreferrer" className="block w-40 overflow-hidden rounded-xl bg-surface-2">
                <img src={target.imageUrl} alt={t("admin.messageImage")} loading="lazy" onError={() => setImageFailed(true)} className="block max-h-48 w-full object-cover" />
              </a>
            ) : null}
            {report.targetType !== "account" && (target.text || !target.imageUrl) ? (
              <p className="m-0 whitespace-pre-wrap break-words text-sm text-ink">{target.text || t("admin.noText")}</p>
            ) : null}
            {report.targetType === "message" ? (
              <p className="m-0 text-xs text-muted">
                {target.chatGroup ? t("admin.chatGroup", { name: target.chatGroup }) : t("admin.chatDirect")}
              </p>
            ) : null}
          </>
        )}
      </div>
      {open ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="soft" size="sm" disabled={busy} onClick={() => resolve.mutate({ reportId: report.id, action: "dismiss", reason: "" })}>
            {t(autoHidden ? "admin.action.dismissAndShow" : "admin.action.dismiss")}
          </Button>
          {hideable && (!target.hiddenAt || autoHidden) ? (
            <Button type="button" variant="soft" size="sm" disabled={busy} onClick={() => resolve.mutate({ reportId: report.id, action: "hide", reason: "" })}>
              {t(autoHidden ? "admin.action.keepHidden" : "admin.action.hide")}
            </Button>
          ) : null}
          {author && !author.lockedAt ? (
            <Button type="button" variant="danger" size="sm" disabled={busy} onClick={() => onLock({ name: author.displayName, reportId: report.id })}>
              {t("admin.action.lock")}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{t(`admin.resolution.${report.resolution || "dismiss"}`)}</Badge>
          {hideable && target.hiddenAt ? (
            <Button
              type="button"
              variant="soft"
              size="sm"
              disabled={busy}
              onClick={() => unhide.mutate({ targetType: report.targetType as "post" | "comment" | "message" | "algorithm" | "roomMessage" | "dailyComment", targetId: report.targetId })}
            >
              {t("admin.action.unhide")}
            </Button>
          ) : null}
        </div>
      )}
    </article>
  );
}

function ReportList({ status, onLock }: { status: "open" | "resolved"; onLock: (request: LockRequest) => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const reports = useQuery(trpc.admin.reports.queryOptions({ status }));
  const list = useFocusAfterRemoval(reports.data?.map(report => report.id) ?? []);
  if (reports.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (reports.isError) return <StatusFeedback tone="danger" onRetry={() => void reports.refetch()}>{errorMessage(reports.error, t)}</StatusFeedback>;
  return (
    <div {...list} className="flex flex-col gap-3">
      {reports.data.length === 0 ? <EmptyState flat title={t(`admin.empty.${status}`)} /> : null}
      {status === "open" && reports.data.length > 0 ? <p className="m-0 text-xs leading-relaxed text-muted">{t("admin.actionsHint")}</p> : null}
      {reports.data.map(report => <ReportCard key={report.id} report={report} onLock={onLock} />)}
    </div>
  );
}

function LockedRow({ account }: { account: LockedAccount }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const unlock = useMutation(trpc.admin.unlockAccount.mutationOptions({
    onSuccess: () => {
      toast.success(t("admin.toast.unlocked"));
      void queryClient.invalidateQueries(trpc.admin.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  return (
    <li data-focus-id={account.id} tabIndex={-1} className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-3">
      <PersonAvatar name={account.displayName} url={account.avatarUrl} />
      <div className="min-w-0 flex-1 basis-40">
        <p className="m-0 truncate text-sm font-semibold text-ink" id={`locked-${account.id}`}>{account.displayName}</p>
        <p className="m-0 truncate text-xs text-muted">{account.email}</p>
        <p className="m-0 truncate text-xs text-muted">
          {account.lockedAt ? t("admin.lockedAt", { time: feedRelativeTime(account.lockedAt, language).replace(/^\p{Lu}/u, letter => letter.toLocaleLowerCase()) }) : null}
          {account.lockReason ? ` · ${account.lockReason}` : null}
        </p>
      </div>
      <PendingButton type="button" variant="soft" size="sm" pending={unlock.isPending} aria-describedby={`locked-${account.id}`} onClick={() => unlock.mutate({ accountId: account.id })}>
        {t("admin.action.unlock")}
      </PendingButton>
    </li>
  );
}

function LockedList() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const accounts = useQuery(trpc.admin.lockedAccounts.queryOptions());
  const list = useFocusAfterRemoval(accounts.data?.map(account => account.id) ?? []);
  if (accounts.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (accounts.isError) return <StatusFeedback tone="danger" onRetry={() => void accounts.refetch()}>{errorMessage(accounts.error, t)}</StatusFeedback>;
  return (
    <div {...list}>
      {accounts.data.length === 0 ? <EmptyState flat title={t("admin.empty.locked")} /> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {accounts.data.map(account => <LockedRow key={account.id} account={account} />)}
      </ul>
    </div>
  );
}

function AdminTabs() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [tab, setTab] = useState<AdminTab>(() => initialTab(window.location.search));
  const [locking, setLocking] = useState<LockRequest | null>(null);
  const openCount = useQuery(trpc.admin.openCount.queryOptions(undefined, { staleTime: 30_000 }));
  const pick = (next: AdminTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const waiting = openCount.data?.count ?? 0;
  return (
    <section className="mx-auto max-w-2xl">
      <ViewPicker
        className="mb-5"
        label={t("admin.switchTab")}
        groups={[
          viewGroup(
            t("admin.tabs"),
            tab,
            ADMIN_TABS.map(id => ({
              value: id,
              label: (
                <>
                  {t(`admin.tab.${id}`)}
                  {id === "open" && waiting > 0 ? (
                    <Badge tone="dangerSolid" className="ml-2">
                      <span aria-hidden="true">{waiting}</span>
                      <span className="sr-only">, {t("admin.waitingCount", { count: waiting })}</span>
                    </Badge>
                  ) : null}
                </>
              ),
            })),
            pick
          ),
        ]}
      />
      <div>
        {tab === "backup" ? <BackupPanel />
          : tab === "features" ? <FeaturesPanel />
          : tab === "access" ? <AccessPanel />
          : tab === "locked" ? <LockedList />
          : <ReportList status={tab} onLock={setLocking} />}
      </div>
      <LockDialog request={locking} onClose={() => setLocking(null)} />
    </section>
  );
}

export default function Admin() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  return (
    <div className={pageContainerClass("wide")}>
      <PageHeader title={t("admin.title")} description={t("admin.description")} compactOnMobile />
      {account.isPending ? (
        <EmptyState flat title={t("admin.loading")} />
      ) : account.isError && !account.data ? (
        <StatusFeedback tone="danger" onRetry={() => void account.refetch()}>{errorMessage(account.error, t)}</StatusFeedback>
      ) : account.data?.isAdmin ? (
        <>
          <p className="mx-auto mt-0 mb-3 flex max-w-2xl flex-wrap items-center gap-2 text-sm text-muted">
            {t("admin.access.yours")}
            <Badge tone="soft"><ShieldCheck aria-hidden="true" />{t("admin.access.owner")}</Badge>
          </p>
          <AdminTabs />
        </>
      ) : (
        <EmptyState
          icon={<ShieldCheck />}
          title={t("admin.forbidden.title")}
          description={account.data?.email ? `${t("admin.forbidden.detail")} ${t("admin.forbidden.signedInAs", { email: account.data.email })}` : t("admin.forbidden.detail")}
        />
      )}
    </div>
  );
}
