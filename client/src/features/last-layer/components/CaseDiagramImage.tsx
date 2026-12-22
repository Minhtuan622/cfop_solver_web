import { useLanguage } from "@/contexts/LanguageContext";
import { useCallback, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { caseDiagramSrc, type DiagramLane } from "../lib/caseDiagramSrc";

export type { DiagramLane };

export type CaseDiagramImageProps = {
  lane?: DiagramLane;
  /** "lane:ID" của case, hoặc chính chuỗi sticker (URFDLB). */
  state: string;
  /** Chuỗi sticker, khi `state` là "lane:ID". */
  facelets?: string;
  /** Id case, để biết cặp F2L nằm ở ô nào. */
  caseId?: string;
  family?: string;
  label: string;
  compact?: boolean;
  onClick?: () => void;
  fallback?: ReactNode;
  className?: string;
};

/** Nơi duy nhất vẽ hình một case. Đừng tự dựng `<img>` hình case ở chỗ khác. */
export function CaseDiagramImage({
  lane,
  state,
  facelets,
  caseId,
  family,
  label,
  compact = false,
  onClick,
  fallback = null,
  className,
}: CaseDiagramImageProps) {
  const { t } = useLanguage();
  const src = useMemo(
    () => caseDiagramSrc({ lane, state, facelets, caseId, family }),
    [lane, state, facelets, caseId, family],
  );
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const interactive = Boolean(onClick);
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!onClick || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      onClick();
    },
    [onClick],
  );
  return (
    <div
      aria-label={t("study.previewOf", { label })}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      title={interactive ? t("study.enlargePreview", { label }) : undefined}
      className={`w-full ${interactive ? "cursor-pointer" : ""} ${className ?? ""}`.trim()}
      style={className ? undefined : { maxWidth: compact ? "7rem" : "min(22rem, 100%)" }}
    >
      {!src || failedSrc === src ? (
        fallback
      ) : (
        <img
          src={src}
          alt=""
          draggable={false}
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="h-auto w-full select-none rounded-2xl"
        />
      )}
    </div>
  );
}
