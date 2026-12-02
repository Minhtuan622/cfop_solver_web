import { lazy, Suspense } from "react";
import { useRoute } from "wouter";
import { PageTabs } from "@/components/common/PageTabs";
import { BookOpenCheck, GraduationCap, Puzzle } from "@/components/ui/Icon";
import { SkeletonCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";

const Home = lazy(() => import("./Home"));
const LearnPath = lazy(() =>
  import("@/features/learn/components/LearnPath").then(module => ({ default: module.LearnPath }))
);
const LastLayerStudyLab = lazy(() =>
  import("@/features/last-layer/components/LastLayerStudyLab").then(module => ({
    default: module.LastLayerStudyLab,
  }))
);

type LearnTab = "path" | "solve" | "review";

/**
 * Trang "Giải Rubik": một chỗ cho cả học lẫn giải.
 * `/learn` là lộ trình học, `/learn/solve` là bộ giải (trước đây là `/`), `/learn/review` là ôn case
 * (trước đây là `/study`).
 */
export default function Learn() {
  const { language, t } = useLanguage();
  const [, params] = useRoute<{ tab?: string }>("/learn/:tab");
  const tab: LearnTab = params?.tab === "review" ? "review" : params?.tab === "solve" ? "solve" : "path";

  return (
    <div>
      <div className="mx-auto w-full max-w-[88rem] px-4 pt-4 sm:px-6 lg:px-8">
        {tab === "solve" ? null : <h1 className="sr-only">{t("learn.title")}</h1>}
        <div className="max-w-full overflow-x-auto">
        <PageTabs
          label={t("learn.tabs.label")}
          activeId={tab}
          items={[
            { id: "path", href: "/learn", label: t("learn.tabs.path"), icon: <GraduationCap aria-hidden="true" /> },
            { id: "solve", href: "/learn/solve", label: t("learn.tabs.solve"), icon: <Puzzle aria-hidden="true" /> },
            { id: "review", href: "/learn/review", label: t("learn.tabs.review"), icon: <BookOpenCheck aria-hidden="true" /> },
          ]}
        />
        </div>
      </div>
      <Suspense fallback={<SkeletonCard />}>
        {tab === "path" ? (
          <LearnPath />
        ) : tab === "review" ? (
          <div className="mx-auto w-full max-w-7xl px-4 py-4 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-12">
            <LastLayerStudyLab language={language} />
          </div>
        ) : (
          <Home />
        )}
      </Suspense>
    </div>
  );
}
