import type { ReactNode } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { coachTimerOwner, createCoachTimerPath } from "@/lib/coachTimerLink";

/** Only the explicit Coach click creates a tab-local, owner-bound setup request. */
export function CoachTimerButton({ owner, measure = false, variant = "soft", className, children }: {
  owner: string;
  measure?: boolean;
  variant?: "primary" | "soft";
  className?: string;
  children: ReactNode;
}) {
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  return <Button type="button" variant={variant} className={className} onClick={() => {
    const path = owner === coachTimerOwner() ? createCoachTimerPath(measure ? "remeasure" : "baseline") : null;
    if (path) navigate(path);
    else toast.error(t("coach.timerSetupFailed"));
  }}>{children}</Button>;
}
