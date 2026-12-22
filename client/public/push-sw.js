// Cache hình case cũ (trước #261 và trước khi vẽ lại EG1/EG2); runtime cache của Workbox không tự dọn khi đổi tên.
const OUTDATED_DIAGRAM_CACHES = ["cfop-diagrams", "cfop-diagrams-v2", "cfop-diagrams-v3"];
self.addEventListener("activate", event => {
  event.waitUntil(Promise.all(OUTDATED_DIAGRAM_CACHES.map(name => caches.delete(name))).catch(() => undefined));
});

self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const vi = String(self.navigator.language || "").toLowerCase().startsWith("vi");
  const safeUrl = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";
  // Thông báo WCA và thông báo cộng đồng: server đã dựng sẵn tiêu đề và nội dung theo ngôn ngữ người dùng.
  if (data.kind === "wca-alert" || data.kind === "community") {
    event.waitUntil(
      self.registration.showNotification(String(data.title || (data.kind === "community" ? "CFOP Solver Studio" : "WCA")).slice(0, 120), {
        body: String(data.body || "").slice(0, 300),
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: typeof data.tag === "string" ? data.tag : data.kind,
        data: { url: safeUrl },
      })
    );
    return;
  }
  if (data.kind === "daily-due") {
    const streak = Number(data.streak) || 0;
    const dailyTitle = vi ? "Thử thách hôm nay đang chờ" : "Today's challenge is waiting";
    const dailyBody = vi
      ? streak > 0
        ? `Giải ngay để giữ chuỗi ${streak} ngày.`
        : "Giải một lượt để bắt đầu chuỗi ngày của bạn."
      : streak > 0
        ? `Solve now to keep your ${streak}-day streak.`
        : "Solve once to start your streak.";
    event.waitUntil(
      self.registration.showNotification(dailyTitle, {
        body: dailyBody,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: "daily-due",
        data: { url: safeUrl },
      })
    );
    return;
  }
  if (data.kind !== "review-due") return;
  const count = Number(data.count) || 0;
  const title = vi ? "Đến giờ ôn tập" : "Time to review";
  const body = vi
    ? count > 0
      ? `Có ${count} case đang chờ bạn ôn lại.`
      : "Có case đang chờ bạn ôn lại."
    : count > 0
      ? `${count} cases are waiting for review.`
      : "Some cases are waiting for review.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "review-due",
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/" },
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(url).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

// Web Share Target: a csTimer/JSON file shared to the installed app is parked in the cache and
// opened by the history page, which imports it. Nothing leaves the device.
const SHARE_CACHE = "cfop-share-target";
const SHARE_PATH = "/share-target";
const SHARE_FILE_KEY = "/shared-file";
const SHARE_MAX_BYTES = 5 * 1024 * 1024;

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "POST" || new URL(request.url).pathname !== SHARE_PATH) return;
  event.respondWith(
    (async () => {
      try {
        const form = await request.formData();
        const file = form.get("file");
        if (file && typeof file !== "string" && file.size > 0 && file.size <= SHARE_MAX_BYTES) {
          const cache = await caches.open(SHARE_CACHE);
          await cache.put(SHARE_FILE_KEY, new Response(file, { headers: { "content-type": "application/json" } }));
          return Response.redirect(new URL("/history?shared=1", request.url).href, 303);
        }
      } catch {
        // fall through to the failure redirect
      }
      return Response.redirect(new URL("/history?shared=failed", request.url).href, 303);
    })()
  );
});
