import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { caseDiagramSvg } from "../lib/caseDiagram";

const SAFE = /^[URFDLB]+$/;

export function CaseDiagram({
  state,
  id,
  family,
  label,
  className = "mx-auto w-full max-w-xs",
}: {
  state: string;
  id?: string;
  family?: string;
  label: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const src = useMemo(() => {
    if (!SAFE.test(state) || (state.length !== 54 && state.length !== 24)) return null;
    return `data:image/svg+xml;utf8,${encodeURIComponent(caseDiagramSvg(state, { id, family }))}`;
  }, [state, id, family]);
  if (!src) return null;
  return (
    <img
      src={src}
      alt={t("study.previewOf", { label })}
      draggable={false}
      className={`select-none rounded-2xl ${className}`}
    />
  );
}
