import { copyText } from "@/lib/copyText";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Bug, Copy, ExternalLink, Send } from "@/components/ui/Icon";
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
  readReportContext,
  type BugCategory,
  type BugReportInput,
} from "@/features/info/lib/bugReport";
import { ISSUES_URL } from "@/features/info/lib/links";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useDesk } from "@/lib/useDesk";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

export default function ReportBug() {
  const { t, language } = useLanguage();
  const [context] = useState(() => readReportContext(window.location.search));
  const [category, setCategory] = useState<BugCategory>(context ?? "other");
  const [title, setTitle] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [attachEnv, setAttachEnv] = useState(false);
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);
  // Nút luôn bấm được; bấm khi còn thiếu thì báo ngay ô nào cần điền thêm thay vì để nút xám không giải thích.
  const [tried, setTried] = useState(false);
  // Gửi hỏng thì lời giải thích ở lại ngay cạnh nút, nội dung đã viết vẫn còn để gửi lại.
  const [failure, setFailure] = useState("");
  // Mở bản nháp GitHub chưa phải là đã gửi; hiện link để mở lại khi trình duyệt chặn tab mới.
  const [draftOpened, setDraftOpened] = useState(false);
  const [manualText, setManualText] = useState("");
  const sentRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);
  const titleRef = useRef<HTMLInputElement>(null);
  const stepsRef = useRef<HTMLTextAreaElement>(null);
  const trpc = useTRPC();
  const status = useQuery(trpc.feedback.bugReportStatus.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const byEmail = status.data?.email === true;
  // Chưa biết gửi qua đâu thì chưa cho gửi, kẻo bấm nhầm sang GitHub công khai.
  const checking = status.isLoading === true;
  const channel = checking ? "checking" : byEmail ? "email" : status.data ? "github" : "unknown";
  const mail = useMutation(
    trpc.feedback.reportBug.mutationOptions({
      onSuccess: () => {
        toast.success(t("report.sent"));
        setSent(true);
        setTitle("");
        setSteps("");
        setExpected("");
        setTried(false);
      },
      onError: error => setFailure(errorMessage(error, t)),
    })
  );

  const input = useMemo<BugReportInput>(
    () => ({
      category,
      title,
      steps,
      expected,
      environment: attachEnv ? readBugEnvironment(language, context) : null,
    }),
    [category, title, steps, expected, attachEnv, language, context],
  );
  const ready = isReportReady(input);
  const titleShort = title.trim().length < 5;
  const stepsShort = steps.trim().length < 10;
  const titleError = tried && titleShort ? t("report.summaryTooShort") : undefined;
  const stepsError = tried && stepsShort ? t("report.stepsTooShort") : undefined;
  /** Chạy hành động khi đã đủ nội dung, còn thiếu thì hiện lỗi và đưa con trỏ tới ô đầu tiên cần sửa. */
  const whenReady = (action: () => void) => () => {
    if (ready) {
      action();
      return;
    }
    setTried(true);
    (titleShort ? titleRef.current : stepsRef.current)?.focus();
  };
  const wide = useMediaQuery("(min-width: 1024px)");
  const desk = useDesk();

  const openIssue = () => {
    setDraftOpened(true);
    window.open(buildIssueUrl(input), "_blank", "noopener,noreferrer");
  };
  // Mặc định gửi thẳng qua email cho người làm app; GitHub chỉ là lựa chọn thêm (hoặc dự phòng khi máy chủ chưa bật email).
  const send = () => {
    if (checking) return;
    setFailure("");
    if (byEmail) mail.mutate({ ...input, contact: contact.trim() });
    else openIssue();
  };

  const copy = async () => {
    const text = `${buildBugReportTitle(input)}\n\n${buildBugReportBody(input)}`;
    const copied = await copyText(text);
    setManualText(copied ? "" : text);
    if (copied) toast.success(t("report.copied"));
  };

  const help = (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-1 short:grid-cols-2">
      <section
        aria-labelledby="report-how-title"
        className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 text-ink sm:p-6"
      >
        <h2 id="report-how-title" className="m-0 font-display text-lg font-bold tracking-tight sm:text-xl">
          {t("report.how.title")}
        </h2>
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {[1, 2, 3].map(n => (
            <li key={n} className="flex items-start gap-3 text-sm leading-relaxed">
              <span className="w-5 shrink-0 font-display text-2xl font-bold leading-none text-primary" aria-hidden="true">{n}</span>
              <span className="text-muted">{t(n > 1 && !byEmail ? `report.how.github.${n as 2 | 3}` : `report.how.${n as 1 | 2 | 3}`)}</span>
            </li>
          ))}
        </ol>
      </section>
      <section
        aria-labelledby="report-tips-title"
        className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 text-ink sm:p-6"
      >
        <h2 id="report-tips-title" className="m-0 font-display text-lg font-bold tracking-tight sm:text-xl">
          {t("report.tips.title")}
        </h2>
        <ul className="m-0 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-muted">
          {[1, 2, 3].map(n => (
            <li key={n}>{t(`report.tips.${n}`)}</li>
          ))}
        </ul>
        <a
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-primary underline underline-offset-4"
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
    <div className={pageContainerClass("wide", "select-text")}>
      <PageSplit title={t("report.title")} side={wide ? help : undefined}>
        <div className="flex flex-col gap-6">
          {sent ? (
            <section aria-live="polite" className="flex flex-col items-start gap-3 rounded-card bg-success-soft p-5 sm:p-7">
              <h2 ref={sentRef} tabIndex={-1} className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("report.sentTitle")}</h2>
              <p className="m-0 text-sm text-muted">{t("report.sentBody")}</p>
              <Button variant="secondary" onClick={() => setSent(false)}>
                {t("report.another")}
              </Button>
            </section>
          ) : (
          <section aria-labelledby="report-form-title" className="rounded-card bg-surface p-5 sm:p-7 desk:!p-6">
            <div className="mb-2 flex items-center gap-3">
              <Bug className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <h2 id="report-form-title" className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
                {t("report.form.title")}
              </h2>
            </div>
            <p role="status" className="m-0 mb-5 text-sm leading-relaxed text-muted desk:mb-4">{t(`report.channel.${channel}`)}</p>
            <form
              className="flex flex-col gap-4"
              onSubmit={event => {
                event.preventDefault();
                whenReady(send)();
              }}
            >
              <div className="flex flex-col gap-4 desk:grid desk:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Field id="report-category" label={t("report.category")}>
                <Select id="report-category" value={category} onChange={event => setCategory(event.target.value as BugCategory)}>
                  {BUG_CATEGORIES.map(id => (
                    <option key={id} value={id}>
                      {t(`report.category.${id}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="report-title" label={t("report.summary")} hint={t("report.summaryHint")} error={titleError} required>
                <Input
                  ref={titleRef}
                  id="report-title"
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby="report-title-note"
                  maxLength={TITLE_MAX}
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder={t("report.summaryPlaceholder")}
                />
              </Field>
              </div>
              <div className="flex flex-col gap-4 desk:grid desk:grid-cols-2">
              <Field id="report-steps" label={t("report.steps")} hint={t("report.stepsHint")} error={stepsError} required>
                <Textarea
                  ref={stepsRef}
                  id="report-steps"
                  aria-invalid={stepsError ? true : undefined}
                  aria-describedby="report-steps-note"
                  rows={desk ? 5 : 6}
                  maxLength={TEXT_MAX}
                  value={steps}
                  onChange={event => setSteps(event.target.value)}
                  placeholder={t("report.stepsPlaceholder")}
                />
              </Field>
              <Field id="report-expected" label={t("report.expected")}>
                <Textarea
                  id="report-expected"
                  rows={desk ? 5 : 3}
                  maxLength={TEXT_MAX}
                  value={expected}
                  onChange={event => setExpected(event.target.value)}
                />
              </Field>
              </div>
              {byEmail ? (
                <Field id="report-contact" label={t("report.contact")} hint={t("report.contactHint")}>
                  <Input id="report-contact" aria-describedby="report-contact-note" type="email" autoComplete="email" maxLength={320} value={contact} onChange={event => setContact(event.target.value)} />
                </Field>
              ) : null}
              <div className="flex flex-col gap-1">
                <Checkbox checked={attachEnv} onChange={setAttachEnv} label={<span className="text-sm font-medium text-ink">{t("report.attachEnv")}</span>} />
                <p className="m-0 text-xs text-muted">{t("report.attachEnvHint")}</p>
                {input.environment ? (
                  <div className="mt-1 rounded-panel bg-surface-2 px-4 py-3 text-xs text-ink">
                    <p className="m-0 font-semibold">{t("report.envPreview")}</p>
                    <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0 font-mono wrap-anywhere">
                      {Object.values(input.environment).map((value, index) => (
                        <li key={index}>{value}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
              <p id="report-privacy-note" className="m-0 text-sm leading-relaxed text-muted">
                {t("report.privacyNote")}
              </p>
              {failure ? <ErrorNote boxed>{failure}</ErrorNote> : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  aria-describedby="report-privacy-note"
                  variant="primary"
                  loading={mail.isPending}
                  disabled={checking || mail.isPending}
                  icon={byEmail ? <Send aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}
                >
                  {t(byEmail ? "report.submit" : "report.githubOnly")}
                </Button>
                {byEmail ? (
                  <Button variant="outline" aria-describedby="report-privacy-note" onClick={whenReady(openIssue)} icon={<ExternalLink aria-hidden="true" />}>
                    {t("report.github")}
                  </Button>
                ) : null}
                <Button variant="outline" onClick={whenReady(() => void copy())} icon={<Copy aria-hidden="true" />}>
                  {t("report.copy")}
                </Button>
              </div>
              {draftOpened ? (
                <StatusFeedback tone="info">
                  {t("report.githubOpened")}{" "}
                  <a className="font-semibold text-primary underline underline-offset-4" href={buildIssueUrl(input)} target="_blank" rel="noopener noreferrer">
                    {t("report.githubReopen")}
                  </a>
                </StatusFeedback>
              ) : null}
              {manualText ? (
                <Field id="report-manual" label={t("report.manualCopy")} error={t("report.copyFailed")}>
                  <Textarea id="report-manual" aria-describedby="report-manual-note" readOnly rows={6} value={manualText} onFocus={event => event.currentTarget.select()} />
                </Field>
              ) : null}
            </form>
          </section>
          )}
          {wide ? null : help}
        </div>
      </PageSplit>
    </div>
  );
}
