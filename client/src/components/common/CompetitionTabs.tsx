import { Calendar3, Swords, Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageTabs } from "./PageTabs";

/** Ba màn của cùng một khu: Hằng ngày (/daily), Thi đấu (/rooms) và Xếp hạng (/competition). */
export function CompetitionTabs({ active }: { active: "daily" | "rooms" | "rankings" }) {
  const { t } = useLanguage();
  return (
    <PageTabs
      label={t("rooms.tabs.label")}
      activeId={active}
      items={[
        { id: "daily", href: "/daily", label: t("nav.daily"), icon: <Calendar3 aria-hidden="true" /> },
        { id: "rooms", href: "/rooms", label: t("rooms.tabs.rooms"), icon: <Swords aria-hidden="true" /> },
        { id: "rankings", href: "/competition", label: t("rooms.tabs.rankings"), icon: <Trophy aria-hidden="true" /> },
      ]}
    />
  );
}
