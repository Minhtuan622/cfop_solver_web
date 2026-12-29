import { lazy, Suspense } from "react";
import { useRoute } from "wouter";
import { SkeletonCard, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
// Chữ bài học của các lộ trình ngoài 3×3; nạp cùng trang này thay vì trong lần tải đầu.
import "@/lib/i18n/learnPack";

const Home = lazy(() => import("./Home"));
const LearnPath = lazy(() =>
  import("@/features/learn/components/LearnPath").then(module => ({ default: module.LearnPath }))
);
const KeyholeExercisePage = lazy(() =>
  import("@/features/learn/components/KeyholeExercisePage").then(module => ({ default: module.KeyholeExercisePage }))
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

type LearnTab = "path" | "solve" | "review" | "catalog" | "keyhole";

/**
 * Trang "Giải Rubik": một chỗ cho cả học lẫn giải.
 * `/learn` là lộ trình học, `/learn/solve` là bộ giải (trước đây là `/`), `/learn/review` là ôn case
 * (trước đây là `/study`). Chuyển giữa các phần bằng navbar (nhóm "Giải Rubik") hoặc sheet "Thêm" trên điện thoại.
 */
export default function Learn() {
  const { language, t } = useLanguage();
  const [, params] = useRoute<{ tab?: string }>("/learn/:tab");
  const tab: LearnTab = params?.tab === "review" ? "review" : params?.tab === "catalog" ? "catalog" : params?.tab === "keyhole" ? "keyhole" : params?.tab === "solve" ? "solve" : "path";

  return (
    <div className="desk:flex desk:h-full desk:min-h-0 desk:flex-col">
      {/* Bộ giải, ôn tập và thư viện đã có tiêu đề riêng. */}
      {tab === "path" || tab === "keyhole" ? <h1 className="sr-only">{t("learn.title")}</h1> : null}
      <div className="desk:min-h-0 desk:flex-1">
      <Suspense fallback={<SkeletonCard />}>
        {tab === "path" ? (
          <LearnPath />
        ) : tab === "keyhole" ? (
          <KeyholeExercisePage />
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
