import { parentPort } from "node:worker_threads";
import { runWcaExportSync } from "./job";

/** Entry of the thread that imports the WCA export (see runInWorker in job.ts). */
runWcaExportSync()
  .then(result => {
    parentPort?.postMessage(result);
    // The database pool would keep the thread alive; in a worker this ends only the thread.
    process.exit(0);
  })
  .catch(error => {
    console.warn("[WcaExport] Sync failed:", error);
    process.exit(1);
  });
