import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { isNativeApp, publicOrigin } from "@/lib/nativeApp";
import { cn } from "@/lib/utils";
import { caseDiscussionHref } from "../lib/caseDiscussion";
export function CaseDiscussionLink({ item }: { item: { family: string; id: string } }) {
  const { t } = useLanguage();
  const href = caseDiscussionHref(item);
  if (!href) return null;
  const native = isNativeApp();
  return <a href={native ? new URL(href, publicOrigin()).href : href} target="_blank" rel="noopener noreferrer"
    className={cn(buttonClass("outline", "md"), "min-h-11 min-w-0 whitespace-normal text-center")}>
    {t(native ? "study.discussCaseBrowser" : "study.discussCase", { case: item.id })}
  </a>;
}
