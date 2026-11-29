self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const vi = String(self.navigator.language || "").toLowerCase().startsWith("vi");
  const safeUrl = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/";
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
