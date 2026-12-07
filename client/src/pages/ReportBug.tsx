import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Bug, Copy, ExternalLink } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Field, PageHeader, SectionCard, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { InfoIconBox } from "@/features/info/components/InfoIconBox";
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

  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader title={t("report.title")} description={t("report.subtitle")} />
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[1.4fr_1fr]">
        <SectionCard title={t("report.form.title")}>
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
        </SectionCard>
        <div className="flex flex-col gap-4 sm:gap-6">
          <SectionCard title={t("report.how.title")}>
            <div className="flex items-start gap-3">
              <InfoIconBox icon={Bug} />
              <ol className="m-0 flex list-decimal flex-col gap-2 pl-4 text-sm text-muted">
                {[1, 2, 3].map(n => (
                  <li key={n}>{t(`report.how.${n}`)}</li>
                ))}
              </ol>
            </div>
          </SectionCard>
          <SectionCard title={t("report.tips.title")}>
            <ul className="m-0 flex list-disc flex-col gap-2 pl-4 text-sm text-muted">
              {[1, 2, 3].map(n => (
                <li key={n}>{t(`report.tips.${n}`)}</li>
              ))}
            </ul>
            <a
              className="mt-4 inline-block text-sm font-semibold text-primary"
              href={`${ISSUES_URL}?q=is%3Aissue+label%3Abug`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("report.existing")}
            </a>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
