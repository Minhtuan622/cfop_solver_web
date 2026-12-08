import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Bug, Copy, ExternalLink } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Field, PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  BUG_CATEGORIES,
  TEXT_MAX,
  TITLE_MAX,
  buildBugReportBody,
  buildBugReportTitle,
  buildIssueUrl,
  isReportReady,
  readBugEnvironment,
  type BugCategory,
  type BugReportInput,
} from "@/features/info/lib/bugReport";
import { ISSUES_URL } from "@/features/info/lib/links";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";

export default function ReportBug() {
  const { t, language } = useLanguage();
  const [category, setCategory] = useState<BugCategory>("other");
  const [title, setTitle] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [attachEnv, setAttachEnv] = useState(true);

  const input = useMemo<BugReportInput>(
    () => ({
      category,
      title,
      steps,
      expected,
      environment: attachEnv ? readBugEnvironment(language) : null,
    }),
    [category, title, steps, expected, attachEnv, language],
  );
  const ready = isReportReady(input);
  const wide = useMediaQuery("(min-width: 1024px)");

  const send = () => {
    window.open(buildIssueUrl(input), "_blank", "noopener,noreferrer");
  };

  const copy = async () => {
    const text = `${buildBugReportTitle(input)}\n\n${buildBugReportBody(input)}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("report.copied"));
    } catch {
      toast.error(t("report.copyFailed"));
    }
  };

  const help = (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-1 short:grid-cols-2">
      <section
        aria-labelledby="report-how-title"
        className="flex min-w-0 flex-col gap-4 rounded-card bg-tile-blue p-5 text-on-tile sm:p-6"
      >
        <h2 id="report-how-title" className="m-0 font-display text-xl font-bold tracking-tight sm:text-2xl">
          {t("report.how.title")}
        </h2>
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {[1, 2, 3].map(n => (
            <li key={n} className="flex items-start gap-3 text-sm leading-relaxed">
              <span className="w-5 shrink-0 font-display text-2xl font-bold leading-none" aria-hidden="true">{n}</span>
              <span>{t(`report.how.${n}`)}</span>
            </li>
          ))}
        </ol>
      </section>
      <section
        aria-labelledby="report-tips-title"
        className="flex min-w-0 flex-col gap-4 rounded-card bg-tile-white p-5 text-on-tile-light sm:p-6"
      >
        <h2 id="report-tips-title" className="m-0 font-display text-xl font-bold tracking-tight sm:text-2xl">
          {t("report.tips.title")}
        </h2>
        <ul className="m-0 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed">
          {[1, 2, 3].map(n => (
            <li key={n}>{t(`report.tips.${n}`)}</li>
          ))}
        </ul>
        <a
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold underline underline-offset-4"
          href={`${ISSUES_URL}?q=is%3Aissue+label%3Abug`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("report.existing")}
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </section>
    </div>
  );

  return (
    <div className={pageContainerClass("wide")}>
      <PageSplit title={t("report.title")} side={wide ? help : undefined}>
        <div className="flex flex-col gap-6">
          <section aria-labelledby="report-form-title" className="rounded-card bg-surface p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tile-red text-on-tile">
                <Bug className="size-5" aria-hidden="true" />
              </span>
              <h2 id="report-form-title" className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
                {t("report.form.title")}
              </h2>
            </div>
            <form
              className="flex flex-col gap-4"
              onSubmit={event => {
                event.preventDefault();
                if (ready) send();
              }}
            >
              <Field id="report-category" label={t("report.category")}>
                <Select id="report-category" value={category} onChange={event => setCategory(event.target.value as BugCategory)}>
                  {BUG_CATEGORIES.map(id => (
                    <option key={id} value={id}>
                      {t(`report.category.${id}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="report-title" label={t("report.summary")} required>
                <Input
                  id="report-title"
                  maxLength={TITLE_MAX}
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder={t("report.summaryPlaceholder")}
                />
              </Field>
              <Field id="report-steps" label={t("report.steps")} hint={t("report.stepsHint")} required>
                <Textarea
                  id="report-steps"
                  rows={6}
                  maxLength={TEXT_MAX}
                  value={steps}
                  onChange={event => setSteps(event.target.value)}
                  placeholder={t("report.stepsPlaceholder")}
                />
              </Field>
              <Field id="report-expected" label={t("report.expected")}>
                <Textarea
                  id="report-expected"
                  rows={3}
                  maxLength={TEXT_MAX}
                  value={expected}
                  onChange={event => setExpected(event.target.value)}
                />
              </Field>
              <div className="flex flex-col gap-1">
                <Checkbox checked={attachEnv} onChange={setAttachEnv} label={<span className="text-sm font-medium text-ink">{t("report.attachEnv")}</span>} />
                <p className="m-0 text-xs text-muted">{t("report.attachEnvHint")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={!ready} icon={<ExternalLink aria-hidden="true" />}>
                  {t("report.submit")}
                </Button>
                <Button variant="outline" disabled={!ready} onClick={copy} icon={<Copy aria-hidden="true" />}>
                  {t("report.copy")}
                </Button>
              </div>
            </form>
          </section>
          {wide ? null : help}
        </div>
      </PageSplit>
    </div>
  );
}
