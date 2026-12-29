import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/FormControls";
import { Field } from "@/components/ui/StudioForm";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { algorithmKey, checkCfopAlgorithm } from "../lib/cfopAlgorithmCheck";
import type { CfopFamily } from "../lib/cfopCatalogData";
import { Badge } from "@/components/ui/Badge";
import { ReportDialog } from "@/features/community";

type Props = {
  caseId: string;
  defaultAlgorithm: string;
  /** Nhóm case, quyết định công thức cần đạt tới đâu (OLL chỉ cần định hướng, PLL phải giải hết). */
  family?: CfopFamily;
  /** Công thức riêng đang dùng, rỗng nếu đang dùng mặc định. */
  customAlgorithm: string;
  onChange: (algorithm: string) => void;
};

function CommunityAlgorithms({ caseId, current, canReport, onUse }: { caseId: string; current: string; canReport: boolean; onUse: (algorithm: string, submissionId: number) => void }) {
  const { t } = useLanguage();
  const [reported, setReported] = useState<number | null>(null);
  const trpc = useTRPC();
  const list = useQuery(trpc.algorithms.list.queryOptions({ caseId }, { staleTime: 30_000, retry: false }));
  const rows = list.data ?? [];
  if (!rows.length) return <p className="m-0 text-sm text-muted">{t("cfop.algo.communityEmpty")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map(row => {
        const active = algorithmKey(row.algorithm) === algorithmKey(current);
        return (
          <li key={row.id} className="flex flex-wrap items-center gap-2 rounded-panel bg-surface-2 px-3 py-2">
            <code className="min-w-0 flex-1 break-words text-sm text-ink">{row.algorithm}</code>
            <span className="text-xs font-semibold text-muted">{t("cfop.algo.adopters", { count: row.adopters })}</span>
            <Button size="xs" variant={active ? "selected" : "soft"} disabled={active} onClick={() => onUse(row.algorithm, row.id)}>
              {active ? t("cfop.algo.inUse") : t("cfop.algo.use")}
            </Button>
            {canReport ? (
              <Button size="xs" variant="link" className="p-0 text-muted no-underline" onClick={() => setReported(row.id)}>
                {t("community.report.action")}
              </Button>
            ) : null}
          </li>
        );
      })}
      {reported !== null ? <li><ReportDialog open targetType="algorithm" targetId={reported} onClose={() => setReported(null)} /></li> : null}
    </ul>
  );
}

/** Chọn công thức riêng cho một case: máy tự kiểm, đúng mới lưu; có thể chia sẻ để cộng đồng cùng dùng. */
export function CfopAlgorithmEditor({ caseId, defaultAlgorithm, family, customAlgorithm, onChange }: Props) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const submit = useMutation(trpc.algorithms.submit.mutationOptions());
  const adopt = useMutation(trpc.algorithms.adopt.mutationOptions());
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const signedIn = Boolean(account.data);
  const trimmed = draft.trim();
  const checked = trimmed ? checkCfopAlgorithm(defaultAlgorithm, trimmed, family) : null;
  const failure = checked && !checked.ok ? checked : null;
  const reasonText = failure ? t(`cfop.algo.error.${failure.reason}`, { token: failure.token ?? "" }) : "";
  const usingCustom = Boolean(customAlgorithm);

  const refreshCommunity = () => queryClient.invalidateQueries({ queryKey: trpc.algorithms.list.queryKey({ caseId }) });

  /** Bỏ lượt chọn công thức cộng đồng cũ, để số người chọn không còn đếm người đã đổi sang công thức khác. */
  const dropAdoption = async () => {
    if (!signedIn) return;
    try {
      await adopt.mutateAsync({ caseId, submissionId: null });
      await refreshCommunity();
    } catch {
      // Chỉ là thống kê cộng đồng; công thức riêng trên máy đã lưu.
    }
  };

  const save = async (share: boolean) => {
    if (!checked || !checked.ok) return;
    const algorithm = checked.algorithm;
    if (algorithmKey(algorithm) === algorithmKey(defaultAlgorithm)) {
      onChange("");
      toast.success(t("cfop.algo.resetDone"));
      setDraft("");
      await dropAdoption();
      return;
    }
    onChange(algorithm);
    setDraft("");
    setOpen(false);
    toast.success(t("cfop.algo.saved"));
    if (!share || !signedIn) {
      await dropAdoption();
      return;
    }
    try {
      const result = await submit.mutateAsync({ caseId, algorithm });
      if (result.id) await adopt.mutateAsync({ caseId, submissionId: result.id });
      else await adopt.mutateAsync({ caseId, submissionId: null });
      toast.success(t(result.created ? "cfop.algo.shared" : "cfop.algo.alreadyShared"));
      await refreshCommunity();
    } catch (error) {
      toast.error(errorMessage(error, t));
      await dropAdoption();
    }
  };

  const useCommunity = async (algorithm: string, submissionId: number) => {
    onChange(algorithm);
    toast.success(t("cfop.algo.saved"));
    if (!signedIn) return;
    try {
      await adopt.mutateAsync({ caseId, submissionId });
      await refreshCommunity();
    } catch (error) {
      toast.error(errorMessage(error, t));
    }
  };

  const reset = async () => {
    onChange("");
    toast.success(t("cfop.algo.resetDone"));
    await dropAdoption();
  };

  return (
    <section aria-label={t("cfop.algo.title")} className="flex w-full flex-col gap-3 text-left">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-sm text-ink">{t("cfop.algo.title")}</strong>
        <Badge>
          {usingCustom ? t("cfop.algo.usingCustom") : t("cfop.algo.usingDefault")}
        </Badge>
        {usingCustom ? (
          <Button size="xs" variant="soft" className="ml-auto" onClick={reset}>
            {t("cfop.algo.reset")}
          </Button>
        ) : null}
      </div>
      {usingCustom ? (
        <p className="m-0 text-xs text-muted">
          {t("cfop.algo.defaultWas")} <code className="break-words">{defaultAlgorithm}</code>
        </p>
      ) : null}

      {open ? (
        <div className="flex flex-col gap-2">
          <Field id={`cfop-algo-${caseId}`} label={t("cfop.algo.inputLabel")} hint={t("cfop.algo.inputHint")} error={failure ? reasonText : undefined}>
            <Textarea
              id={`cfop-algo-${caseId}`}
              aria-invalid={failure ? true : undefined}
              aria-describedby={`cfop-algo-${caseId}-note`}
              value={draft}
              rows={2}
              maxLength={600}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder={defaultAlgorithm}
              onChange={event => setDraft(event.target.value)}
            />
          </Field>
          {checked?.ok ? <p className="m-0 text-xs font-semibold text-success">{t("cfop.algo.valid")}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={!checked?.ok} onClick={() => save(false)}>
              {t("cfop.algo.save")}
            </Button>
            {signedIn ? (
              <Button size="sm" variant="secondary" disabled={!checked?.ok || submit.isPending} onClick={() => save(true)}>
                {t("cfop.algo.saveShare")}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => { setOpen(false); setDraft(""); }}>
              {t("cfop.algo.cancel")}
            </Button>
          </div>
          {!signedIn ? (
            <Link href="/profile" className={cn(buttonClass("link", "sm"), "self-start px-0 text-xs")}>
              {t("cfop.algo.signInToShare")}
            </Link>
          ) : null}
        </div>
      ) : (
        <div>
          <Button size="sm" variant="soft" onClick={() => setOpen(true)}>
            {t("cfop.algo.useOther")}
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <strong className="text-sm text-ink">{t("cfop.algo.community")}</strong>
        <CommunityAlgorithms caseId={caseId} current={customAlgorithm || defaultAlgorithm} canReport={signedIn} onUse={useCommunity} />
      </div>
    </section>
  );
}
