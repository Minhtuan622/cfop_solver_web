type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function appBadgeSupported(): boolean {
  return typeof navigator !== "undefined" && typeof (navigator as BadgeNavigator).setAppBadge === "function";
}

/** Shows the number of cases due for review on the installed app's icon; 0 clears it. Silent where unsupported. */
export async function setAppBadgeCount(count: number): Promise<void> {
  if (!appBadgeSupported()) return;
  const nav = navigator as BadgeNavigator;
  try {
    if (count > 0) await nav.setAppBadge!(Math.min(count, 99));
    else await nav.clearAppBadge?.();
  } catch {
    // Some browsers reject the call without permission; the badge is optional.
  }
}
