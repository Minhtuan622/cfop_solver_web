import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { ISSUES_URL } from "@/features/info/lib/links";
import { useDesk } from "@/lib/useDesk";
import { cn } from "@/lib/utils";

/**
 * Khung chung cho các trang văn bản pháp lý (Quyền riêng tư, Điều khoản). Khoá i18n đi theo mẫu
 * `<ns>.title`, `<ns>.subtitle`, `<ns>.updated`, `<ns>.<mục>.title|body` và `<ns>.contact.title|body|link`.
 */
type PolicyPageProps = {
  ns: string;
  sections: readonly string[];
};

function ContactBlock({ ns }: { ns: string }) {
  const { t } = useLanguage();
  return (
    <div className="mt-3 flex flex-col items-start gap-4">
      <p className="m-0 text-base leading-relaxed text-ink">{t(`${ns}.contact.body`)}</p>
      <a className={buttonClass("outline", "md")} href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
        {t(`${ns}.contact.link`)}
      </a>
    </div>
  );
}

/** Máy tính: tiêu đề và mục lục bên trái, bên phải chỉ hiện mục đang chọn, nên cả trang nằm gọn một màn hình. */
function DeskPolicy({ ns, sections }: PolicyPageProps) {
  const { t } = useLanguage();
  const ids = [...sections, "contact"];
  const [active, setActive] = useState(ids[0]);
  return (
    <div className={pageContainerClass("wide", "grid h-full grid-cols-[minmax(0,5fr)_minmax(0,7fr)] grid-rows-[minmax(0,1fr)] gap-16 xl:gap-24")}>
      <header className="flex min-h-0 flex-col pt-4">
        <p className="m-0 mb-3 text-sm font-semibold text-muted">{t(`${ns}.updated`)}</p>
        <h1 className="m-0 text-balance font-display text-5xl font-bold leading-[0.98] tracking-tight text-ink">
          {t(`${ns}.title`)}
        </h1>
        <p className="m-0 mt-3 max-w-md text-base leading-relaxed text-muted">{t(`${ns}.subtitle`)}</p>
        <nav aria-label={t(`${ns}.title`)} className="mt-6 min-h-0 overflow-y-auto scroll-hidden">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {ids.map(id => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={active === id ? "true" : undefined}
                  onClick={() => setActive(id)}
                  className={cn(
                    "w-full rounded-full px-4 py-2 text-left text-sm font-semibold transition-colors",
                    active === id ? "bg-ink text-canvas" : "text-muted hover:bg-surface hover:text-ink"
                  )}
                >
                  {t(`${ns}.${id}.title`)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <article className="min-h-0 self-start overflow-y-auto rounded-card bg-surface p-8 scroll-hidden max-h-full">
        <h2 className="m-0 font-display text-3xl font-bold tracking-tight text-ink">{t(`${ns}.${active}.title`)}</h2>
        {active === "contact" ? (
          <ContactBlock ns={ns} />
        ) : (
          <p className="m-0 mt-4 text-lg leading-relaxed text-ink">{t(`${ns}.${active}.body`)}</p>
        )}
      </article>
    </div>
  );
}

export function PolicyPage({ ns, sections }: PolicyPageProps) {
  const { t } = useLanguage();
  const desk = useDesk();
  if (desk) return <DeskPolicy ns={ns} sections={sections} />;
  return (
    <div className={pageContainerClass("wide")}>
      <PageSplit title={t(`${ns}.title`)} description={t(`${ns}.subtitle`)} eyebrow={t(`${ns}.updated`)}>
        <article className="max-w-3xl">
          <div className="flex flex-col gap-10">
            {sections.map(id => (
              <section key={id}>
                <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t(`${ns}.${id}.title`)}</h2>
                <p className="m-0 mt-3 text-base leading-relaxed text-ink">{t(`${ns}.${id}.body`)}</p>
              </section>
            ))}
            <section className="rounded-card bg-surface p-6 sm:p-8">
              <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t(`${ns}.contact.title`)}</h2>
              <ContactBlock ns={ns} />
            </section>
          </div>
        </article>
      </PageSplit>
    </div>
  );
}
