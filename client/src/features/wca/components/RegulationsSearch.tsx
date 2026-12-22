import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { ExternalLink, Search } from "@/components/ui/Icon";
import { SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { EmptyState } from "@/components/ui/StudioFeedback";

const REGULATIONS_URL = "https://www.worldcubeassociation.org/regulations";
const UPDATES = ["wcax.regs.u1", "wcax.regs.u2", "wcax.regs.u3"] as const;

export function RegulationsSearch() {
  const { t } = useLanguage();
  const [draft, setDraft] = useState("");
  const [term, setTerm] = useState("");
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.regulations.queryOptions({ q: term }, { enabled: term.length >= 2, staleTime: 60 * 60 * 1000, retry: false }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTerm(draft.trim());
  };
  return (
    <section className="mb-8">
      <h4 className="mb-1 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.regs.title")}</h4>
      <p className="mb-3 mt-0 text-xs text-muted">{t("wcax.regs.note")}</p>
      <form onSubmit={submit} className="mb-3 flex flex-wrap gap-2" role="search">
        <div className="min-w-0 flex-1 max-sm:basis-full sm:max-w-md">
          <Input
            type="search"
            value={draft}
            onChange={event => setDraft(event.target.value)}
            placeholder={t("wcax.regs.placeholder")}
            aria-label={t("wcax.regs.placeholder")}
            icon={<Search className="text-sm" />}
            maxLength={60}
          />
        </div>
        <Button type="submit" variant="primary" size="md" disabled={draft.trim().length < 2}>
          {t("wcax.search.submit")}
        </Button>
        <a href={REGULATIONS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2 text-sm text-primary hover:underline">
          {t("wcax.regs.open")}
          <ExternalLink className="text-xs" aria-hidden="true" />
        </a>
      </form>
      {query.isLoading ? <SkeletonList rows={3} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")} onRetry={() => void query.refetch()}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {query.data && query.data.length === 0 ? <EmptyState compact title={t("wcax.regs.empty")} /> : null}
      {query.data && query.data.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {query.data.map(hit => (
            <li key={hit.id}>
              <a href={hit.url} target="_blank" rel="noopener noreferrer" className="block rounded-panel bg-surface px-4 py-3 hover:bg-surface-2">
                <span className="block text-xs font-semibold text-primary">{hit.id}</span>
                <span className="block text-sm text-ink">{hit.text}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-panel bg-surface px-4 py-3">
          <h5 className="mb-2 mt-0 text-sm font-semibold text-ink">{t("wcax.regs.updates")}</h5>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm text-ink">
            {UPDATES.map(key => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
