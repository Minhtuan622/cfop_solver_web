import { lazy, Suspense } from "react";
import { useRoute } from "wouter";
import { PageTabs } from "@/components/common/PageTabs";
import { BookOpenCheck, Puzzle } from "@/components/ui/Icon";
import { SkeletonCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";

const Home = lazy(() => import("./Home"));
const LastLayerStudyLab = lazy(() =>
  import("@/features/last-layer/components/LastLayerStudyLab").then(module => ({
    default: module.LastLayerStudyLab,
  }))
);

type LearnTab = "solve" | "review";

/**
 * Trang "Giải Rubik": một chỗ cho cả học lẫn giải.
 * `/learn/solve` là bộ giải (trước đây là `/`), `/learn/review` là ôn case (trước đây là `/study`).
 */
export default function Learn() {
  const { language, t } = useLanguage();
  const [, params] = useRoute<{ tab?: string }>("/learn/:tab");
  const tab: LearnTab = params?.tab === "review" ? "review" : "solve";

  return (
    <div>
      <div className="mx-auto w-full max-w-[88rem] px-4 pt-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">{t("learn.title")}</h1>
        <PageTabs
          label={t("learn.tabs.label")}
          activeId={tab}
          items={[
            { id: "solve", href: "/learn/solve", label: t("learn.tabs.solve"), icon: <Puzzle aria-hidden="true" /> },
            { id: "review", href: "/learn/review", label: t("learn.tabs.review"), icon: <BookOpenCheck aria-hidden="true" /> },
          ]}
        />
      </div>
      <Suspense fallback={<SkeletonCard />}>
        {tab === "review" ? (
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
