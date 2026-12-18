import { useState, type ReactNode } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { ShieldCheck } from "@/components/ui/Icon";
import { EmptyState, Field, PageHeader, PendingButton, pageContainerClass } from "@/components/ui/StudioUI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { PersonAvatar } from "@/features/community/components/PersonAvatar";
import { feedRelativeTime } from "@/features/community/lib/feedFormat";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

const ADMIN_TABS = ["open", "resolved", "locked"] as const;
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
    <Dialog open={request !== null} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("admin.lock.title", { name: request?.name ?? "" })}</DialogTitle>
          <DialogDescription>{t("admin.lock.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (!request) return;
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

function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "danger" }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", tone === "danger" ? "bg-danger-soft text-danger" : "bg-surface-3 text-muted")}>
      {children}
    </span>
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
  const hideable = (report.targetType === "post" || report.targetType === "comment" || report.targetType === "message") && !target.gone;
  const busy = resolve.isPending || unhide.isPending;
  // Tự ẩn vì nhiều người báo cáo: quản trị viên chọn hiện lại (không vi phạm) hay giữ ẩn.
  const autoHidden = open && report.autoHidden && Boolean(target.hiddenAt);
  return (
    <article className="flex flex-col gap-3 rounded-card bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-ink">{t(`admin.target.${report.targetType}`)}</span>
        <span className="text-muted">·</span>
        <span className="text-ink">{t(`community.report.reason.${report.reason}`)}</span>
        {autoHidden ? <Badge tone="danger">{t("admin.autoHiddenBadge")}</Badge> : null}
        <span className="ml-auto text-xs text-muted">{feedRelativeTime(report.createdAt, language)}</span>
      </div>
      <p className="m-0 text-xs text-muted">
        {report.reporter ? t("admin.reportedBy", { name: report.reporter.displayName }) : t("admin.reportedByGone")}
      </p>
      {report.details ? <p className="m-0 whitespace-pre-wrap text-sm text-ink">“{report.details}”</p> : null}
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
            {target.imageUrl ? (
              <a href={target.imageUrl} target="_blank" rel="noreferrer" className="block w-40 overflow-hidden rounded-xl bg-surface-2">
                <img src={target.imageUrl} alt={t("admin.messageImage")} loading="lazy" className="block max-h-48 w-full object-cover" />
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
              onClick={() => unhide.mutate({ targetType: report.targetType as "post" | "comment" | "message", targetId: report.targetId })}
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
  if (reports.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (reports.isError) return <EmptyState flat title={errorMessage(reports.error, t)} />;
  if (reports.data.length === 0) return <EmptyState flat title={t(`admin.empty.${status}`)} />;
  return (
    <div className="flex flex-col gap-3">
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
    <li className="flex items-center gap-3 rounded-card bg-surface p-3">
      <PersonAvatar name={account.displayName} url={account.avatarUrl} />
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-semibold text-ink">{account.displayName}</p>
        <p className="m-0 truncate text-xs text-muted">{account.email}</p>
        <p className="m-0 truncate text-xs text-muted">
          {account.lockedAt ? t("admin.lockedAt", { time: feedRelativeTime(account.lockedAt, language).replace(/^\p{Lu}/u, letter => letter.toLocaleLowerCase()) }) : null}
          {account.lockReason ? ` · ${account.lockReason}` : null}
        </p>
      </div>
      <PendingButton type="button" variant="soft" size="sm" pending={unlock.isPending} onClick={() => unlock.mutate({ accountId: account.id })}>
        {t("admin.action.unlock")}
      </PendingButton>
    </li>
  );
}

function LockedList() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const accounts = useQuery(trpc.admin.lockedAccounts.queryOptions());
  if (accounts.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (accounts.isError) return <EmptyState flat title={errorMessage(accounts.error, t)} />;
  if (accounts.data.length === 0) return <EmptyState flat title={t("admin.empty.locked")} />;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {accounts.data.map(account => <LockedRow key={account.id} account={account} />)}
    </ul>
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
      <div role="tablist" aria-label={t("admin.tabs")} className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 sm:justify-center [scrollbar-width:none] [&>*]:shrink-0">
        {ADMIN_TABS.map(id => (
          <Button
            key={id}
            type="button"
            role="tab"
            id={`admin-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="admin-tab-panel"
            variant={tab === id ? "selected" : "secondary"}
            size="sm"
            onClick={() => pick(id)}
          >
            {t(`admin.tab.${id}`)}
            {id === "open" && waiting > 0 ? (
              <span className="rounded-full bg-danger px-1.5 text-xs font-semibold text-on-danger">{waiting}</span>
            ) : null}
          </Button>
        ))}
      </div>
      <div id="admin-tab-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`}>
        {tab === "locked" ? <LockedList /> : <ReportList status={tab} onLock={setLocking} />}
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
      ) : account.data?.isAdmin ? (
        <AdminTabs />
      ) : (
        <EmptyState icon={<ShieldCheck />} title={t("admin.forbidden.title")} description={t("admin.forbidden.detail")} />
      )}
    </div>
  );
}
