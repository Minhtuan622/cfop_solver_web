import { useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";
import { publicOrigin } from "@/lib/nativeApp";
import { cn } from "@/lib/utils";
import type { GroupJoinPolicy } from "@shared/groups";

export function CompResultsShare({ shareHref, manageHref, canManage, readOnly, joinPolicy }: {
  shareHref: string; manageHref: string; canManage: boolean; readOnly: boolean; joinPolicy: GroupJoinPolicy;
}) {
  const { t } = useLanguage();
  const [status,setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const url = new URL(shareHref, publicOrigin()).href;
  return <section aria-label={t("groupComp.share.title")} className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface-2 p-3">
    <p className="m-0 text-sm text-muted">{t(joinPolicy === "open" ? "groupComp.share.public" : "groupComp.share.members")}</p>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" className="min-h-11 whitespace-normal" onClick={async () => setStatus(await copyText(url) ? "copied" : "failed")}>{t("groupComp.share.copy")}</Button>
      {canManage ? <Link href={readOnly ? manageHref : shareHref} className={cn(buttonClass("outline", "md"), "min-h-11 whitespace-normal text-center")}>{t(readOnly ? "groupComp.share.manage" : "groupComp.share.preview")}</Link> : null}
    </div>
    {status === "copied" ? <p role="status" className="m-0 text-sm text-success">{t("groupComp.share.copied")}</p> : null}
    {status === "failed" ? <div className="min-w-0"><label htmlFor="comp-results-link" className="text-sm">{t("groupComp.share.manual")}</label><Input id="comp-results-link" value={url} readOnly onFocus={event => event.currentTarget.select()} /></div> : null}
  </section>;
}
