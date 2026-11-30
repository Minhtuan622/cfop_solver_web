import { Link } from "wouter";
import { History, Timer } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

/** Hai màn của cùng một khu: Bấm giờ (/timer) và Kết quả (/history). */
export function TimerResultsTabs({ active }: { active: "timer" | "results" }) {
  const { t } = useLanguage();
  const items = [
    { id: "timer", href: "/timer", label: t("timer.tabs.timer"), icon: <Timer aria-hidden="true" /> },
    { id: "results", href: "/history", label: t("timer.tabs.results"), icon: <History aria-hidden="true" /> },
  ] as const;
  return (
    <nav aria-label={t("timer.tabs.label")} className="inline-flex items-center gap-1 rounded-full bg-surface p-1">
      {items.map(item => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === active ? "page" : undefined}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:ring-4 focus-visible:ring-primary/20 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary aria-[current=page]:hover:bg-primary"
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
