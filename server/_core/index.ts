import dotenv from "dotenv";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import compression from "compression";
import { registerWcaOAuthRoutes } from "../services/wcaOAuthRoutes";
import { registerAvatarRoute } from "../services/avatarRoute";
import { registerFeedImageRoute } from "../services/feedImageRoute";
import { registerChatImageRoute } from "../services/chatImageRoute";
import { registerNativeAuthRoutes } from "../services/nativeAuth";
import { registerCompetitionEventRoutes } from "../services/competitionEvents";
import { registerChatEventRoutes } from "../services/chatEvents";
import { registerFacebookDataDeletionRoute } from "../services/facebookDataDeletion";
import { setVapidDetails } from "web-push";
import { readVapidConfig, startReminderScheduler } from "../services/pushReminders";
import { nativePushStatus } from "../services/nativePush";
import { createAlertSender, startWcaAlertScheduler } from "../services/wcaAlerts";
import { registerWcaImportRoutes } from "../services/wcaExport/upload";
import { startGroupEventReminders } from "../services/groupEvents";
import { startImageStoreJobs } from "../services/imageStoreJobs";
import { startPodiumScheduler } from "../services/podium";
import { startBackupScheduler } from "../services/backup/job";
import { logAdminAccess } from "../services/adminAccess";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic } from "./vite";
import { registerSeoRoutes } from "../services/pageMeta";
import { applyBodyLimits } from "./bodyLimits";
import { configureProxyTrust } from "./proxy";
import { securityHeaders } from "./securityHeaders";
import { nativeCors } from "./nativeCors";
import { registerHealthRoutes } from "./health";
import { captureServerError, initServerSentry, registerSentryErrorHandler } from "./sentry";

dotenv.config();
dotenv.config({ path: ".env.local" });
initServerSentry();

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  app.use(securityHeaders());
  app.use(compression());
  configureProxyTrust(app, process.env.TRUST_PROXY);
  app.use("/api", nativeCors());
  applyBodyLimits(app);
  registerHealthRoutes(app);
  registerWcaOAuthRoutes(app);
  registerNativeAuthRoutes(app);
  registerAvatarRoute(app);
  registerFeedImageRoute(app);
  registerChatImageRoute(app);
  registerCompetitionEventRoutes(app);
  registerChatEventRoutes(app);
  registerFacebookDataDeletionRoute(app);
  registerWcaImportRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError: ({ error, path, type }) => {
        if (error.code === "INTERNAL_SERVER_ERROR") captureServerError(error.cause ?? error, { trpcPath: path ?? "", trpcType: type });
      },
    }),
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Không tìm thấy." });
  });
  registerSeoRoutes(app);
  if (process.env.NODE_ENV === "development") {
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  registerSentryErrorHandler(app);

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
  if (startReminderScheduler()) console.log("[Push] Review reminders enabled.");
  const vapid = readVapidConfig();
  const native = nativePushStatus();
  if (vapid) setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  startWcaAlertScheduler(vapid || native.android || native.ios ? createAlertSender() : null);
  console.log("[WcaAlerts] Record and competition alerts enabled.");
  void logAdminAccess();
  startPodiumScheduler();
  startGroupEventReminders();
  if (startImageStoreJobs()) console.log("[ImageStore] Feed and chat images are stored in R2.");
  if (startBackupScheduler()) console.log("[Backup] Daily encrypted database backup by email enabled.");
}

startServer().catch(console.error);
