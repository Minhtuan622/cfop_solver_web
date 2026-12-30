import { Link, useSearch } from "wouter";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { INLINE_LINK_CLASS } from "@/features/info/lib/inlineLink";

const IN_APP_STEPS = 5;
const FACEBOOK_STEPS = 5;

function Steps({ prefix, count }: { prefix: string; count: number }) {
  const { t } = useLanguage();
  return (
    <ol className="m-0 mt-3 flex list-decimal flex-col gap-2 pl-5 text-base leading-relaxed text-ink">
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>{t(`${prefix}.${index + 1}`)}</li>
      ))}
    </ol>
  );
}

/**
 * Trang hướng dẫn xóa dữ liệu (URL Meta yêu cầu trước khi app Facebook Login chuyển sang Live). Khi Facebook gọi
 * callback xóa dữ liệu, đường dẫn trạng thái trả về trỏ tới đây kèm `?code=`.
 */
export default function DataDeletion() {
  const { t } = useLanguage();
  const code =
    new URLSearchParams(useSearch()).get("code")?.trim().slice(0, 40) ?? "";
  return (
    <div className={pageContainerClass("wide", "select-text")}>
      <PageSplit
        title={t("dataDeletion.title")}
        description={t("dataDeletion.subtitle")}
        eyebrow={t("privacy.updated")}
      >
        <article className="flex max-w-3xl flex-col gap-10 break-words">
          {code ? (
            <section
              aria-labelledby="deletion-status"
              className="rounded-card bg-surface p-6 sm:p-8"
            >
              <h2
                id="deletion-status"
                className="m-0 font-display text-2xl font-bold tracking-tight text-ink"
              >
                {t("dataDeletion.status.title")}
              </h2>
              <p className="m-0 mt-3 text-base leading-relaxed text-ink wrap-anywhere">
                {t("dataDeletion.status.body", { code })}
              </p>
            </section>
          ) : null}
          <section>
            <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
              {t("dataDeletion.inApp.title")}
            </h2>
            <Steps prefix="dataDeletion.inApp.step" count={IN_APP_STEPS} />
            <Link href="/profile" className={INLINE_LINK_CLASS}>
              {t("dataDeletion.openProfile")}
            </Link>
          </section>
          <section>
            <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
              {t("dataDeletion.facebook.title")}
            </h2>
            <Steps prefix="dataDeletion.facebook.step" count={FACEBOOK_STEPS} />
            <p className="m-0 mt-3 text-base leading-relaxed text-muted">
              {t("dataDeletion.facebook.note")}
            </p>
          </section>
          <section>
            <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
              {t("dataDeletion.what.title")}
            </h2>
            <p className="m-0 mt-3 text-base leading-relaxed text-ink">
              {t("dataDeletion.what.body")}
            </p>
          </section>
          <section className="rounded-card bg-surface p-6 sm:p-8">
            <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">
              {t("dataDeletion.help.title")}
            </h2>
            <p className="m-0 mt-3 text-base leading-relaxed text-ink">
              {t("dataDeletion.help.body")}
            </p>
            <Link href="/contact" className={INLINE_LINK_CLASS}>
              {t("dataDeletion.openContact")}
            </Link>
          </section>
        </article>
      </PageSplit>
    </div>
  );
}
