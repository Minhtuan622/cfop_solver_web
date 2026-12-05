import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

type Listener = (event: { request: Request; respondWith: (promise: Promise<Response>) => void }) => void;

function loadServiceWorker() {
  const listeners: Record<string, Listener> = {};
  const store = new Map<string, Response>();
  const self = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
    navigator: { language: "vi" },
    registration: { showNotification: vi.fn() },
  };
  const caches = { open: async () => ({ put: async (key: string, value: Response) => void store.set(key, value) }) };
  const source = readFileSync(path.resolve(import.meta.dirname, "../client/public/push-sw.js"), "utf8");
  new Function("self", "caches", "Response", source)(self, caches, Response);
  return { listeners, store };
}

async function post(body: FormData, listeners: Record<string, Listener>) {
  let result: Promise<Response> | undefined;
  const request = new Request("https://app.test/share-target", { method: "POST", body });
  listeners.fetch({ request, respondWith: promise => (result = promise) });
  return result;
}

describe("push-sw share target", () => {
  it("parks the shared file and redirects to the history page", async () => {
    const { listeners, store } = loadServiceWorker();
    const form = new FormData();
    form.set("file", new File(['{"session1":[]}'], "cstimer.json", { type: "application/json" }));
    const response = await post(form, listeners);
    expect(response?.status).toBe(303);
    expect(response?.headers.get("location")).toContain("/history?shared=1");
    expect(await store.get("/shared-file")!.text()).toBe('{"session1":[]}');
  });

  it("redirects with a failure flag when no usable file arrives", async () => {
    const { listeners, store } = loadServiceWorker();
    const form = new FormData();
    form.set("file", "just text");
    const response = await post(form, listeners);
    expect(response?.headers.get("location")).toContain("/history?shared=failed");
    expect(store.size).toBe(0);
  });

  it("leaves every other request alone", () => {
    const { listeners } = loadServiceWorker();
    const respondWith = vi.fn();
    listeners.fetch({ request: new Request("https://app.test/history"), respondWith });
    expect(respondWith).not.toHaveBeenCalled();
  });
});
