import { lazy, Suspense } from "react";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch } from "wouter";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AppNav } from "./components/AppNav";
import { BottomTabBar } from "./components/nav/BottomTabBar";
import { SideRail } from "./components/nav/SideRail";
import { SkeletonCard } from "./components/ui/StudioUI";
import { AppToaster } from "./components/ui/AppToaster";
import { useLanguage } from "./contexts/LanguageContext";
import { CompetitionOutcomeCelebration } from "./features/competition/components/CompetitionOutcomeCelebration";
const CfopCloudSync = lazy(() =>
  import("./features/profile/components/CfopCloudSync").then(module => ({
    default: module.CfopCloudSync,
  }))
);
const ReviewReminderSync = lazy(() =>
  import("./features/settings/components/ReviewReminderSync").then(module => ({
    default: module.ReviewReminderSync,
  }))
);
const ReviewBadgeSync = lazy(() =>
  import("./features/settings/components/ReviewBadgeSync").then(module => ({
    default: module.ReviewBadgeSync,
  }))
);
const WcaCompetitionPage = lazy(() => import("./pages/WcaCompetitionPage"));
const WcaPersonPage = lazy(() => import("./pages/WcaPersonPage"));
const WcaCompetitionDetailsPage = lazy(() => import("./pages/WcaCompetitionDetailsPage"));
const WcaPersonDetailsPage = lazy(() => import("./pages/WcaPersonDetailsPage"));
const Welcome = lazy(() => import("./pages/Welcome"));
const Learn = lazy(() => import("./pages/Learn"));
const History = lazy(() => import("./pages/History"));
const Profile = lazy(() => import("./pages/Profile"));
const VideoAnalysis = lazy(() => import("./pages/VideoAnalysis"));
const Replay = lazy(() => import("./pages/Replay"));
const Daily = lazy(() => import("./pages/Daily"));
const Rooms = lazy(() => import("./pages/Rooms"));
const CompetitionLeaderboard = lazy(
  () => import("./pages/CompetitionLeaderboard")
);
const Settings = lazy(() => import("./pages/Settings"));
const TimerLab = lazy(() => import("./pages/TimerLab"));
const WcaCompetitions = lazy(() => import("./pages/WcaCompetitions"));
const Play = lazy(() => import("./pages/Play"));
const About = lazy(() => import("./pages/About"));
const Donate = lazy(() => import("./pages/Donate"));
const ReportBug = lazy(() => import("./pages/ReportBug"));
const Guide = lazy(() => import("./pages/Guide"));
const Privacy = lazy(() => import("./pages/Privacy"));

function RouteLoading() {
  const { t } = useLanguage();
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
      aria-live="polite"
    >
      <div className="grid grid-cols-12 gap-4">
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
          {/* Liên kết chia sẻ cũ mang tham số khối: vẫn mở bộ giải. */}
          {window.location.search ? (
            <Redirect to={`/learn/solve${window.location.search}`} replace />
          ) : (
            <Welcome />
          )}
        </Route>
        <Route path="/learn" component={Learn} />
        <Route path="/learn/:tab" component={Learn} />
        <Route path="/timer" component={TimerLab} />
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
        <Route path="/wca/competitions/:id/details" component={WcaCompetitionDetailsPage} />
        <Route path="/wca/competitions/:id" component={WcaCompetitionPage} />
        <Route path="/wca/persons/:wcaId/details" component={WcaPersonDetailsPage} />
        <Route path="/wca/persons/:wcaId" component={WcaPersonPage} />
        <Route path="/wca" component={WcaCompetitions} />
        <Route path="/records">
          <Redirect to="/wca?tab=records" replace />
        </Route>
        <Route path="/about" component={About} />
        <Route path="/donate" component={Donate} />
        <Route path="/report-bug" component={ReportBug} />
        <Route path="/guide" component={Guide} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function AppFooter() {
  const { t } = useLanguage();
  return (
    <footer data-focus-hide className="mt-auto py-8 max-md:hidden">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-10">
        <div>
          <p className="text-sm font-semibold tracking-tight text-ink">
            CFOP Solver Studio
          </p>
          <p className="mt-1 text-xs text-muted">{t("footer.tagline")}</p>
        </div>
        <nav
          className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted"
          aria-label={t("footer.links")}
        >
          <a className="inline-flex min-h-6 min-w-6 items-center justify-center py-1 transition hover:text-primary coarse:min-h-11 coarse:min-w-11 coarse:px-2" href="/about">
            {t("nav.about")}
          </a>
          <a className="inline-flex min-h-6 min-w-6 items-center justify-center py-1 transition hover:text-primary coarse:min-h-11 coarse:min-w-11 coarse:px-2" href="/guide">
            {t("nav.guide")}
          </a>
          <a className="inline-flex min-h-6 min-w-6 items-center justify-center py-1 transition hover:text-primary coarse:min-h-11 coarse:min-w-11 coarse:px-2" href="/donate">
            {t("nav.donate")}
          </a>
          <a className="inline-flex min-h-6 min-w-6 items-center justify-center py-1 transition hover:text-primary coarse:min-h-11 coarse:min-w-11 coarse:px-2" href="/report-bug">
            {t("nav.reportBug")}
          </a>
          <a className="inline-flex min-h-6 min-w-6 items-center justify-center py-1 transition hover:text-primary coarse:min-h-11 coarse:min-w-11 coarse:px-2" href="/privacy">
            {t("privacy.title")}
          </a>
        </nav>
      </div>
    </footer>
  );
}

function AppShell() {
  const { t } = useLanguage();
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <Suspense fallback={null}>
        <CfopCloudSync />
        <ReviewReminderSync />
        <ReviewBadgeSync />
      </Suspense>
      <CompetitionOutcomeCelebration />
      <a
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:rounded-full focus-visible:bg-primary focus-visible:px-5 focus-visible:py-2.5 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-on-primary"
        href="#main-content"
      >
        {t("nav.skip")}
      </a>
      <AppNav />
      <div className="flex flex-1 gap-3 md:px-3 lg:block lg:px-0">
        <SideRail className="hidden md:flex lg:hidden" />
        <div className="flex min-w-0 flex-1 flex-col pb-tabbar md:pb-0">
          <main id="main-content" className="flex-1 py-5 lg:py-7 short:py-2">
            <Router />
          </main>
          <AppFooter />
        </div>
      </div>
      <BottomTabBar />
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
