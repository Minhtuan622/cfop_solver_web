// Đứng đầu: thay bộ nhớ bị chặn trước khi module khác đọc nó.
import "@/lib/storageFallback";
import { TRPCProvider } from "@/lib/trpc";
import { retryFailedWhenOnline } from "@/lib/online";
import { applyTheme, readTheme } from "@/lib/theme";
import { applyUiStyle, readUiStyleRecord } from "@/lib/uiStyle";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { withGzipBodies } from "@/lib/gzipRequest";
import type { AppRouter } from "../../server/routers";
import { apiBaseUrl, apiFetch, isNativeApp, listenForNativeSignIn } from "@/lib/nativeApp";
import { listenForNativeBack } from "@/lib/nativeBack";
import { syncNativeStatusBar } from "@/lib/nativeBars";
import { listenForNativePushTap } from "@/lib/nativePush";
import { installLargeText } from "@/lib/largeText";
import { installVirtualKeyboard } from "@/lib/virtualKeyboard";
import { recheckAccountOnExpiry, resetOnAccountChange } from "@/lib/resetOnAccountChange";
import { installAudioUnlock } from "@/lib/sound";
import { installStaleBuildReload } from "@/lib/staleBuildReload";
import { startErrorReports, startWebVitals } from "@/lib/webVitals";
import { startSentry } from "@/lib/sentry";
import { registerServiceWorker } from "@/lib/registerServiceWorker";
import { startUmami } from "@/lib/umami";
import { createRoot } from "react-dom/client";
import type { ComponentType, ReactElement } from "react";
import superjson from "superjson";
import App from "./App";
import { initialLanguage } from "@/contexts/LanguageContext";
import { loadLanguage } from "@/lib/i18n";
import "sonner/dist/styles.css";
import "./index.css";
import "./styles/cube.css";
import "./styles/uiStyles.css";
import "./styles/uiStyleDecor.css";
import "./styles/uiStyleOs.css";
// Màu dịp lễ nằm trong CSS chính để có ngay từ khung hình đầu, không chờ phần trang trí tải xong.
import "./styles/seasonColors.css";

installVirtualKeyboard();
installLargeText();
installAudioUnlock();
installStaleBuildReload();
void startSentry().catch(() => undefined);
if (!import.meta.env.DEV) registerServiceWorker();

window.addEventListener("unhandledrejection", event => {
  const reason = event.reason as
    | { message?: string; stack?: string }
    | undefined;
  console.error("[Unhandled Promise Rejection]", {
    message: reason?.message ?? String(event.reason),
    stack: reason?.stack,
    url: window.location.href,
  });
});

window.addEventListener("error", event => {
  if (event.message === "Script error.")
    console.warn(
      "[External Script Error] Browser hid stack details for a cross-origin script.",
      {
        url: window.location.href,
        filename: event.filename,
        line: event.lineno,
        column: event.colno,
      }
    );
});

const queryClient = new QueryClient();
resetOnAccountChange(queryClient);
recheckAccountOnExpiry(queryClient);
retryFailedWhenOnline(queryClient);

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    console.error("[API Query Error]", event.query.state.error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    console.error("[API Mutation Error]", event.mutation.state.error);
  }
});

const trpcClient = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: `${apiBaseUrl()}/api/trpc`,
      transformer: superjson,
      fetch: withGzipBodies(apiFetch),
    }),
  ],
});

void listenForNativeSignIn(() => void queryClient.invalidateQueries());

void listenForNativePushTap(path => window.location.assign(path));
void syncNativeStatusBar();
void listenForNativeBack();

applyTheme(readTheme());
applyUiStyle(readUiStyleRecord().style);

// Anonymous performance and error reports; skipped for Do Not Track / Global Privacy Control.
const sendTelemetry = (report: Parameters<typeof trpcClient.telemetry.report.mutate>[0]) => {
  void trpcClient.telemetry.report.mutate(report).catch(() => undefined);
};
if (!import.meta.env.DEV && !isNativeApp()) {
  startWebVitals(sendTelemetry);
  startErrorReports(sendTelemetry);
  startUmami();
}

async function renderApp() {
  let Shell: ComponentType<{ children: ReactElement }> = ({ children }) => (
    <>{children}</>
  );

  if (import.meta.env.DEV) {
    const [{ DevSupport }, { ComponentPreviews, useInitial }] =
      await Promise.all([
        import("@react-buddy/ide-toolbox"),
        import("../../dev"),
      ]);
    Shell = ({ children }) => (
      <DevSupport
        ComponentPreviews={ComponentPreviews}
        useInitialHook={useInitial}
      >
        {children}
      </DevSupport>
    );
  }

  // Có chữ rồi mới vẽ, để màn hình đầu không nháy tên khoá. Tải hỏng thì installStaleBuildReload lo.
  await loadLanguage(initialLanguage()).catch(() => undefined);

  createRoot(document.getElementById("root")!).render(
    <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <Shell>
          <App />
        </Shell>
      </QueryClientProvider>
    </TRPCProvider>
  );
}

void renderApp();
