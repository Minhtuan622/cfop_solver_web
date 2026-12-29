import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, buttonClass } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Input, Textarea } from "@/components/ui/FormControls";
import { ExternalLink, Mail, Send } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Field, PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { ISSUES_URL } from "@/features/info/lib/links";
import { errorMessage } from "@/lib/apiError";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useTRPC } from "@/lib/trpc";
import {
  CONTACT_MESSAGE_MAX,
  CONTACT_MESSAGE_MIN,
  CONTACT_NAME_MAX,
  CONTACT_TOPICS,
  isContactEmail,
  type ContactTopic,
} from "@shared/contactMessage";

/** Trang Liên hệ: form gửi riêng tới email người làm app, thay cho việc bảo mọi người mở issue công khai trên GitHub. */
export default function Contact() {
  const { t } = useLanguage();
  const [topic, setTopic] = useState<ContactTopic>("question");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [tried, setTried] = useState(false);
  // Gửi hỏng thì lời giải thích ở lại ngay cạnh nút, nội dung đã viết vẫn còn để gửi lại.
  const [failure, setFailure] = useState("");
  const sentRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const trpc = useTRPC();
  const status = useQuery(trpc.feedback.bugReportStatus.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  // Chỉ coi là tắt khi máy chủ trả lời rõ ràng; lúc đang tải vẫn hiện form.
  const offline = status.data?.email === false;
  const mail = useMutation(
    trpc.feedback.contact.mutationOptions({
      onSuccess: () => {
        toast.success(t("contact.sent"));
        setSent(true);
        setMessage("");
        setTried(false);
      },
      onError: error => setFailure(errorMessage(error, t)),
    })
  );
  const wide = useMediaQuery("(min-width: 1024px)");

  const emailBad = !isContactEmail(email);
  const messageShort = message.trim().length < CONTACT_MESSAGE_MIN;
  const emailError = tried && emailBad ? t("contact.emailInvalid") : undefined;
  const messageError = tried && messageShort ? t("contact.messageTooShort") : undefined;

  const submit = () => {
    if (emailBad || messageShort) {
      setTried(true);
      (emailBad ? emailRef.current : messageRef.current)?.focus();
      return;
    }
    setFailure("");
    mail.mutate({ topic, name: name.trim(), email: email.trim(), message: message.trim() });
  };

  const side = (
    <section aria-labelledby="contact-side-title" className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 text-ink sm:p-6">
      <h2 id="contact-side-title" className="m-0 font-display text-lg font-bold tracking-tight sm:text-xl">
        {t("contact.side.title")}
      </h2>
      <ul className="m-0 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-muted">
        <li>{t("contact.side.bug")}</li>
        <li>{t("contact.side.privacy")}</li>
        <li>{t("contact.side.reply")}</li>
      </ul>
    </section>
  );

  let main;
  if (sent) {
    main = (
      <section aria-live="polite" className="flex flex-col items-start gap-3 rounded-card bg-success-soft p-5 sm:p-7">
        <h2 ref={sentRef} tabIndex={-1} className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("contact.sentTitle")}</h2>
        <p className="m-0 text-sm text-muted">{t("contact.sentBody")}</p>
        <Button variant="secondary" onClick={() => setSent(false)}>
          {t("contact.another")}
        </Button>
      </section>
    );
  } else if (offline) {
    main = (
      <section aria-labelledby="contact-offline-title" className="flex flex-col items-start gap-3 rounded-card bg-surface p-5 sm:p-7">
        <h2 id="contact-offline-title" className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
          {t("contact.offline.title")}
        </h2>
        <p className="m-0 text-sm leading-relaxed text-muted">{t("contact.offline.body")}</p>
        <a className={buttonClass("outline", "md")} href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
          {t("contact.offline.link")}
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </section>
    );
  } else {
    main = (
      <section aria-labelledby="contact-form-title" className="rounded-card bg-surface p-5 sm:p-7 desk:!p-6">
        <div className="mb-5 flex items-center gap-3 desk:mb-4">
          <Mail className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <h2 id="contact-form-title" className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
            {t("contact.form.title")}
          </h2>
        </div>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}
        >
          <Field id="contact-topic" label={t("contact.topic")}>
            <Select id="contact-topic" value={topic} onChange={event => setTopic(event.target.value as ContactTopic)}>
              {CONTACT_TOPICS.map(id => (
                <option key={id} value={id}>
                  {t(`contact.topic.${id}`)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col gap-4 sm:grid sm:grid-cols-2">
            <Field id="contact-name" label={t("contact.name")} hint={t("contact.nameHint")}>
              <Input id="contact-name" autoComplete="name" maxLength={CONTACT_NAME_MAX} value={name} onChange={event => setName(event.target.value)} />
            </Field>
            <Field id="contact-email" label={t("contact.email")} hint={t("contact.emailHint")} error={emailError} required>
              <Input
                ref={emailRef}
                id="contact-email"
                type="email"
                autoComplete="email"
                aria-invalid={emailError ? true : undefined}
                aria-describedby="contact-email-note"
                maxLength={320}
                value={email}
                onChange={event => setEmail(event.target.value)}
              />
            </Field>
          </div>
          <Field id="contact-message" label={t("contact.message")} hint={t("contact.messageHint")} error={messageError} required>
            <Textarea
              ref={messageRef}
              id="contact-message"
              aria-invalid={messageError ? true : undefined}
              aria-describedby="contact-message-note"
              rows={6}
              maxLength={CONTACT_MESSAGE_MAX}
              value={message}
              onChange={event => setMessage(event.target.value)}
            />
          </Field>
          {failure ? <ErrorNote boxed>{failure}</ErrorNote> : null}
          <p id="contact-channel" className="m-0 text-sm text-muted">{t("contact.channel")}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" aria-describedby="contact-channel" variant="primary" loading={mail.isPending} icon={<Send aria-hidden="true" />}>
              {t("contact.submit")}
            </Button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <div className={pageContainerClass("wide", "select-text")}>
      <PageSplit title={t("contact.title")} description={t("contact.subtitle")} side={wide ? side : undefined}>
        <div className="flex flex-col gap-6">
          {main}
          {wide ? null : side}
        </div>
      </PageSplit>
    </div>
  );
}
