import { lazy, Suspense } from "react";
import { useRoute } from "wouter";
import { PageTabs } from "@/components/common/PageTabs";
import { BookOpenCheck, GraduationCap, Puzzle } from "@/components/ui/Icon";
import { SkeletonCard, pageContainerClass, pageGutterClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
// Chữ bài học của các lộ trình ngoài 3×3; nạp cùng trang này thay vì trong lần tải đầu.
import "@/lib/i18n/learnPack";

const Home = lazy(() => import("./Home"));
const LearnPath = lazy(() =>
  import("@/features/learn/components/LearnPath").then(module => ({ default: module.LearnPath }))
);
const LastLayerCatalogPage = lazy(() =>
  import("@/features/last-layer/components/LastLayerCatalogPage").then(module => ({
    default: module.LastLayerCatalogPage,
  }))
);
const LastLayerStudyLab = lazy(() =>
  import("@/features/last-layer/components/LastLayerStudyLab").then(module => ({
    default: module.LastLayerStudyLab,
  }))
);

type LearnTab = "path" | "solve" | "review" | "catalog";

/**
 * Trang "Giải Rubik": một chỗ cho cả học lẫn giải.
 * `/learn` là lộ trình học, `/learn/solve` là bộ giải (trước đây là `/`), `/learn/review` là ôn case
 * (trước đây là `/study`).
 */
export default function Learn() {
  const { language, t } = useLanguage();
  const [, params] = useRoute<{ tab?: string }>("/learn/:tab");
  const tab: LearnTab = params?.tab === "review" ? "review" : params?.tab === "catalog" ? "catalog" : params?.tab === "solve" ? "solve" : "path";

  return (
    <div className="desk:flex desk:h-full desk:min-h-0 desk:flex-col">
      <div className={pageGutterClass("wide", "pt-4 max-md:pt-0 desk:shrink-0 desk:pt-0")}>
        {tab === "solve" ? null : <h1 className="sr-only">{t("learn.title")}</h1>}
        <div className="max-w-full overflow-x-auto">
        <PageTabs
          label={t("learn.tabs.label")}
          activeId={tab === "catalog" ? "review" : tab}
          keepOnShort
          items={[
            { id: "path", href: "/learn", label: t("learn.tabs.path"), icon: <GraduationCap aria-hidden="true" /> },
            { id: "solve", href: "/learn/solve", label: t("learn.tabs.solve"), icon: <Puzzle aria-hidden="true" /> },
            { id: "review", href: "/learn/review", label: t("learn.tabs.review"), icon: <BookOpenCheck aria-hidden="true" /> },
          ]}
        />
        </div>
      </div>
      <div className="desk:min-h-0 desk:flex-1">
      <Suspense fallback={<SkeletonCard />}>
        {tab === "path" ? (
          <LearnPath />
        ) : tab === "catalog" ? (
          <LastLayerCatalogPage />
        ) : tab === "review" ? (
          <div className={pageContainerClass("default", "max-md:pb-2 desk:h-full")}>
            <LastLayerStudyLab language={language} />
          </div>
        ) : (
          <Home />
        )}
      </Suspense>
      </div>
    </div>
  );
}
