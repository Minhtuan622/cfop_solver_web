import { pageContainerClass } from "@/components/ui/StudioLayout";
import { ErrorBoundary as ReactErrorBoundary, type FallbackProps } from "react-error-boundary";
import { AlertTriangle, RotateCcw } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button, buttonClass } from "@/components/ui/Button";
import { isChunkLoadError } from "@/lib/staleBuildReload";
import type { ReactNode } from "react";

function Fallback({ error }: FallbackProps) {
  const { t } = useLanguage();
  const chunk = isChunkLoadError(error);
  const offline = chunk && navigator.onLine === false;
  const [title, detail] = offline
    ? ["error.offlineTitle", "error.offlineDetail"]
    : chunk
      ? ["error.chunkTitle", "error.chunkDetail"]
      : ["error.title", "error.detail"];
  return (
    <div className={pageContainerClass("default")}>
      <section role="alert" className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-card bg-surface p-6 text-center md:p-12 short:p-4">
        <AlertTriangle className="text-4xl text-danger short:hidden" aria-hidden="true" />
        <h1 className="m-0 text-xl font-semibold tracking-tight">{t(title)}</h1>
        <p className="m-0 text-muted">{t(detail)}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button variant="primary" className="min-h-11" icon={<RotateCcw aria-hidden="true" />} onClick={() => window.location.reload()}>
            {t("error.reload")}
          </Button>
          {/* Thẻ a thường: mở lại cả ứng dụng, dùng được cả khi phần điều hướng cũng đã hỏng. */}
          {window.location.pathname === "/" ? null : (
            <a href="/" className={`${buttonClass("soft", "md")} min-h-11`}>
              {t("error.home")}
            </a>
          )}
        </div>
      </section>
    </div>
  );
}

/** `resetKey` đổi (vd. sang trang khác) thì dựng lại nội dung, nên lỗi của một trang không giữ chân các trang còn lại. */
export default function ErrorBoundary({
  children,
  resetKey,
}: {
  children: ReactNode;
  resetKey?: string;
}) {
  return (
    <ReactErrorBoundary
      FallbackComponent={Fallback}
      resetKeys={[resetKey]}
      onError={(error, info) => {
        if (import.meta.env.DEV) console.error(error, info);
      }}
    >
      {children}
    </ReactErrorBoundary>
  );
}
