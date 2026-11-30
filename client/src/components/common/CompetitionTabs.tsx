import { Swords, Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageTabs } from "./PageTabs";

/** Hai màn của cùng một khu: Thi đấu (/rooms) và Xếp hạng (/competition). */
export function CompetitionTabs({ active }: { active: "rooms" | "rankings" }) {
  const { t } = useLanguage();
  return (
    <PageTabs
      label={t("rooms.tabs.label")}
      activeId={active}
      items={[
        { id: "rooms", href: "/rooms", label: t("rooms.tabs.rooms"), icon: <Swords aria-hidden="true" /> },
        { id: "rankings", href: "/competition", label: t("rooms.tabs.rankings"), icon: <Trophy aria-hidden="true" /> },
      ]}
    />
  );
}
