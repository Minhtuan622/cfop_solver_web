import { useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/Button";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { GuessPanel, PodiumBoard, ResultsPanel } from "@/features/podium";

const TABS = ["guess", "results", "board"] as const;
type Tab = (typeof TABS)[number];

/** Đoán podium giải WCA ở Việt Nam: đoán trước giải, web chấm theo WCA Live. */
export default function Podium() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("tab") as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : "guess";
  return (
    <div className={pageContainerClass("narrow", "flex flex-col gap-4 sm:gap-5")}>
      <PageHeader title={t("podium.title")} description={t("podium.description")} mobileDescription className="mb-0 sm:mb-0 max-sm:mb-0" />
      <div role="group" aria-label={t("podium.tabs.label")} className="flex flex-wrap justify-center gap-2">
        {TABS.map(id => (
          <Button
            key={id}
            type="button"
            variant={tab === id ? "selected" : "soft"}
            aria-pressed={tab === id}
            onClick={() => setLocation(id === "guess" ? "/podium" : `/podium?tab=${id}`, { replace: true })}
          >
            {t(`podium.tabs.${id}`)}
          </Button>
        ))}
      </div>
      {tab === "results" ? <ResultsPanel /> : tab === "board" ? <PodiumBoard /> : <GuessPanel />}
    </div>
  );
}
