import { isNativeApp } from "@/lib/nativeApp";
import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";
import NotFound from "@/pages/NotFound";
import { isAccountSwitchBlocked, subscribeAccountSwitch } from "@/lib/accountData";
import { Redirect, Route, Switch, useLocation } from "wouter";
import { isLegacyShareSearch } from "@/lib/legacyShareLink";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AppNav } from "./components/nav/AppNav";
import { BottomTabBar } from "./components/nav/BottomTabBar";
import { ScrollToTop } from "./components/nav/ScrollToTop";
import { usePageMeta } from "./lib/pageMeta";
import { useAnalyticsPageViews } from "./lib/umami";
import { FeatureUsageTracker } from "@/components/nav/FeatureUsageTracker";
import { tabletPlacement, useNavMode, useNavStyle, useTabletNavPosition } from "./lib/navLayout";
import { cn } from "./lib/utils";
import { SkeletonCard } from "./components/ui/StudioUI";
import { AppToaster } from "./components/ui/AppToaster";
import { AppBackground } from "./components/common/AppBackground";
import { useLanguage } from "./contexts/LanguageContext";
import { FeatureGate, SiteFeatureSync } from "./components/common/SiteFeatures";
import { useFeaturesOff } from "./lib/siteFeatures";
import { seasonPlacement, useSeason } from "./lib/season";
import { CompetitionOutcomeCelebration } from "./features/competition/components/CompetitionOutcomeCelebration";
import { SignedInChatDock } from "./features/community/components/SignedInChatDock";

// Hình vẽ trang trí theo mùa chỉ tải khi đang trong mùa.
const SeasonDecor = lazy(() => import("./components/common/season/SeasonDecor"));
const CfopCloudSync = lazy(() =>
  import("./features/profile/components/CfopCloudSync").then(module => ({
    default: module.CfopCloudSync,
  }))
);
const AccountSwitchBlocked = lazy(() => import("./features/profile/components/AccountSwitchBlocked"));
const ReviewReminderSync = lazy(() =>
  import("./features/settings/components/ReviewReminderSync").then(module => ({
    default: module.ReviewReminderSync,
  }))
);
const BackgroundSync = lazy(() =>
  import("./features/settings/components/BackgroundSync").then(module => ({
    default: module.BackgroundSync,
  }))
);
const ReviewBadgeSync = lazy(() =>
  import("./features/settings/components/ReviewBadgeSync").then(module => ({
    default: module.ReviewBadgeSync,
  }))
);
const WcaLiveCompetition = lazy(() => import("./pages/WcaLiveCompetition"));
const WcaCompetitionPage = lazy(() => import("./pages/WcaCompetitionPage"));
const WcaComparePage = lazy(() => import("./pages/WcaComparePage"));
const WcaPersonPage = lazy(() => import("./pages/WcaPersonPage"));
const WcaPersonDetailsPage = lazy(() => import("./pages/WcaPersonDetailsPage"));
const Welcome = lazy(() => import("./pages/Welcome"));
const Learn = lazy(() => import("./pages/Learn"));
const History = lazy(() => import("./pages/History"));
const Profile = lazy(() => import("./pages/Profile"));
const VideoAnalysis = lazy(() => import("./pages/VideoAnalysis"));
const Replay = lazy(() => import("./pages/Replay"));
const Daily = lazy(() => import("./pages/Daily"));
const Recap = lazy(() => import("./pages/Recap"));
const Awards = lazy(() => import("./pages/Awards"));
const Podium = lazy(() => import("./pages/Podium"));
const Mosaic = lazy(() => import("./pages/Mosaic"));
const Cubes = lazy(() => import("./pages/Cubes"));
const Rooms = lazy(() => import("./pages/Rooms"));
const CompetitionLeaderboard = lazy(
  () => import("./pages/CompetitionLeaderboard")
);
const Settings = lazy(() => import("./pages/Settings"));
const Coach = lazy(() => import("./pages/Coach"));
const TimerLab = lazy(() => import("./pages/TimerLab"));
const WcaCompetitions = lazy(() => import("./pages/WcaCompetitions"));
const Play = lazy(() => import("./pages/Play"));
const About = lazy(() => import("./pages/About"));
const Donate = lazy(() => import("./pages/Donate"));
const ReportBug = lazy(() => import("./pages/ReportBug"));
const Guide = lazy(() => import("./pages/Guide"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Licenses = lazy(() => import("./pages/Licenses"));
const DataDeletion = lazy(() => import("./pages/DataDeletion"));
const Contact = lazy(() => import("./pages/Contact"));
const Community = lazy(() => import("./pages/Community"));
const CommunityProfile = lazy(() => import("./pages/CommunityProfile"));
const CommunityGroup = lazy(() => import("./pages/CommunityGroup"));
const CommunityGroupComp = lazy(() => import("./pages/CommunityGroupComp"));
const CommunityChat = lazy(() => import("./pages/CommunityChat"));
const CommunityPost = lazy(() => import("./pages/CommunityPost"));
const CommunityTag = lazy(() => import("./pages/CommunityTag"));
const Admin = lazy(() => import("./pages/Admin"));

function RouteLoading() {
  const { t } = useLanguage();
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
      aria-live="polite"
    >
      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4">
        <div className="col-span-12 flex flex-col gap-4 xl:col-span-8">
          <SkeletonCard lines={2} label={t("common.loading")} />
          <SkeletonCard lines={5} label={t("common.loading")} />
        </div>
        <div className="col-span-12 xl:col-span-4">
          <SkeletonCard lines={4} label={t("common.loading")} />
        </div>
      </div>
    </div>
  );
}
function Router() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Switch>
        <Route path="/">
          {/* Chỉ liên kết chia sẻ cũ mang tham số khối mới mở bộ giải; tham số khác về trang chủ. */}
          {isLegacyShareSearch(window.location.search) ? (
            <Redirect to={`/learn/solve${window.location.search}`} replace />
          ) : (
            <Welcome />
          )}
        </Route>
        <Route path="/learn" component={Learn} />
        <Route path="/learn/:tab" component={Learn} />
        <Route path="/timer" component={TimerLab} />
        <Route path="/coach" component={Coach} />
        <Route path="/study">
          <Redirect to={`/learn/review${window.location.search}`} replace />
        </Route>
        <Route path="/play" component={Play} />
        <Route path="/about-us">
          <Redirect to="/about" replace />
        </Route>
        <Route path="/support">
          <Redirect to="/donate" replace />
        </Route>
        <Route path="/settings" component={Settings} />
        <Route path="/history" component={History} />
        <Route path="/profile" component={Profile} />
        <Route path="/daily" component={Daily} />
        <Route path="/awards" component={Awards} />
        <Route path="/podium" component={Podium} />
        <Route path="/recap" component={Recap} />
        <Route path="/mosaic" component={Mosaic} />
        <Route path="/cubes" component={Cubes} />
        {/* Thách đấu bằng link trùng với phòng thi đấu nên đã gộp; link cũ đưa về đó. */}
        <Route path="/challenge">
          <Redirect to="/rooms" replace />
        </Route>
        <Route path="/video" component={VideoAnalysis} />
        <Route path="/replay" component={Replay} />
        <Route path="/rooms/:code" component={Rooms} />
        <Route path="/rooms" component={Rooms} />
        <Route
          path="/competition/player/:accountId"
          component={CompetitionLeaderboard}
        />
        <Route path="/leaderboard" component={CompetitionLeaderboard} />
        <Route path="/competition" component={CompetitionLeaderboard} />
        <Route path="/wca/live/:id" component={WcaLiveCompetition} />
        <Route path="/wca/competitions/:id" component={WcaCompetitionPage} />
        <Route path="/wca/compare" component={WcaComparePage} />
        <Route path="/wca/persons/:wcaId/details" component={WcaPersonDetailsPage} />
        <Route path="/wca/persons/:wcaId" component={WcaPersonPage} />
        <Route path="/wca" component={WcaCompetitions} />
        <Route path="/community/u/:accountId" component={CommunityProfile} />
        <Route path="/community/g/:groupId/comps/:compId" component={CommunityGroupComp} />
        <Route path="/community/g/:groupId" component={CommunityGroup} />
        <Route path="/community/chat/:conversationId" component={CommunityChat} />
        <Route path="/community/p/:postId" component={CommunityPost} />
        <Route path="/community/tag/:tag" component={CommunityTag} />
        <Route path="/community/:section" component={Community} />
        <Route path="/community" component={Community} />
        <Route path="/admin" component={Admin} />
        <Route path="/records">
          <Redirect to="/wca?tab=rankings" replace />
        </Route>
        <Route path="/about" component={About} />
        <Route path="/donate">{isNativeApp() ? <Redirect to="/" replace /> : <Donate />}</Route>
        <Route path="/report-bug" component={ReportBug} />
        <Route path="/guide/:group" component={Guide} />
        <Route path="/guide" component={Guide} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/terms" component={Terms} />
        <Route path="/licenses" component={Licenses} />
        <Route path="/data-deletion" component={DataDeletion} />
          <Route path="/contact" component={Contact} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

/**
 * Đệm nội dung chừa chỗ cho thanh điều hướng: điện thoại có thanh tab dưới; máy tính bảng đặt navbar
 * ở trên, dưới, trái hoặc phải; máy tính có navbar trên (nằm trong luồng trang nên không cần đệm), trừ kiểu
 * "Cột bên trái" thì chừa chỗ cho cột (rộng hơn từ màn xl).
 */
function contentPadding(mode: ReturnType<typeof useNavMode>, position: ReturnType<typeof useTabletNavPosition>[0]) {
  if (mode === "phone") return "pb-tabbar short:pb-tabbar-short";
  if (mode === "desktop") return position === "left" ? "pl-navrail pr-3 xl:pl-sidenav" : "";
  if (position === "bottom") return "pb-navbar-bottom";
  if (position === "left") return "pl-navrail pr-3";
  if (position === "right") return "pr-navrail pl-3";
  return "";
}

function AppShell() {
  const { t, language } = useLanguage();
  usePageMeta(language);
  useAnalyticsPageViews();
  const mode = useNavMode();
  const [tabletPosition] = useTabletNavPosition();
  const [navStyle] = useNavStyle();
  const placement = mode === "tablet" ? tabletPlacement(navStyle, tabletPosition) : mode === "desktop" && navStyle === "side" ? "left" : "top";
  // Không có thanh ngang ở trên (điện thoại, hoặc navbar máy tính bảng ở dưới/cạnh): chừa tai thỏ ở đỉnh.
  const topBar = mode !== "phone" && placement === "top";
  const [path] = useLocation();
  const featuresOff = useFeaturesOff();
  const season = useSeason(language);
  const decor = seasonPlacement(path);
  const switchBlocked = useSyncExternalStore(subscribeAccountSwitch, isAccountSwitchBlocked);
  useEffect(() => {
    // boot/season.ts đã đặt trước khi vẽ; tắt trang trí thì phải gỡ.
    if (!season) {
      delete document.documentElement.dataset.season;
      return;
    }
    document.documentElement.dataset.season = season;
    return () => {
      delete document.documentElement.dataset.season;
    };
  }, [season]);
  // Không dựng trang nào: trang đọc thẳng bộ nhớ máy, đang là dữ liệu của tài khoản khác.
  if (switchBlocked) {
    return (
      <Suspense fallback={null}>
        <AccountSwitchBlocked />
      </Suspense>
    );
  }
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip desk:h-dvh desk:min-h-0">
      <Suspense fallback={null}>
        <CfopCloudSync />
        <ReviewReminderSync />
        <ReviewBadgeSync />
        <BackgroundSync />
      </Suspense>
      <SiteFeatureSync />
      <AppBackground />
      <CompetitionOutcomeCelebration />
      <ScrollToTop />
      <FeatureUsageTracker />
      <a
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:rounded-full focus-visible:bg-primary focus-visible:px-5 focus-visible:py-2.5 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-on-primary"
        href="#main-content"
      >
        {t("nav.skip")}
      </a>
      {topBar ? <AppNav placement="top" /> : <div aria-hidden="true" className="pt-nav" />}
      <div className="flex flex-1 desk:min-h-0">
        <div className={cn("flex min-w-0 flex-1 flex-col desk:h-full", contentPadding(mode, placement))}>
          <main id="main-content" data-page-scroll className="flex-1 py-5 lg:py-7 pad:py-3 short:py-2 desk:min-h-0 desk:overflow-y-auto desk:py-4 desk:scroll-hidden">
            {season ? (
              <div className="relative h-0">
                <Suspense fallback={null}>
                  <SeasonDecor season={season} slot="garland" />
                </Suspense>
              </div>
            ) : null}
            {/* Một trang hỏng thì thanh điều hướng vẫn còn; sang trang khác là dựng lại bình thường. */}
            <ErrorBoundary resetKey={path}>
              <FeatureGate path={path}>
                <Router />
              </FeatureGate>
            </ErrorBoundary>
            {season && decor.scene ? (
              <Suspense fallback={null}>
                <SeasonDecor season={season} slot="scene" className={decor.sceneOnDesktop ? undefined : "desk:hidden"} />
              </Suspense>
            ) : null}
          </main>
        </div>
      </div>
      {mode === "phone" ? <BottomTabBar /> : !topBar ? <AppNav placement={placement} wide={mode === "desktop"} /> : null}
      {/* Chat nổi kiểu Facebook khi navbar ở trên; điện thoại và navbar dưới/cạnh dùng trang Tin nhắn. */}
      {(topBar || mode === "desktop") && !featuresOff.has("chat") ? <SignedInChatDock /> : null}
      {season && decor.falling ? (
        <Suspense fallback={null}>
          <SeasonDecor season={season} slot="falling" />
        </Suspense>
      ) : null}
      <AppToaster />
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <AppShell />
        </ThemeProvider>
      </ErrorBoundary>
    </LanguageProvider>
  );
}

export default App;
