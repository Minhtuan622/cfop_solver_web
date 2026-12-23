import { Redirect, useRoute } from "wouter";
import {
  BarChart3,
  BookOpenCheck,
  Calendar3,
  ChevronDown,
  CircleHelp,
  Globe,
  PersonCircle,
  Puzzle,
  Rotate3D,
  Settings,
  Swords,
  Timer,
  Trophy,
  Camera,
  Users,
} from "@/components/ui/Icon";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { InfoTile } from "@/features/info/components/InfoTile";

type Section = { id: string; icon: typeof Puzzle };
/** `summary`: khóa i18n cho dòng mô tả ở trang mục lục, thay cho danh sách tiêu đề các phần. */
type Group = { id: string; icon: typeof Puzzle; sections: readonly Section[]; summary?: string };

export const GUIDE_GROUPS: readonly Group[] = [
  {
    id: "learn",
    icon: Puzzle,
    sections: [
      { id: "solve", icon: Puzzle },
      { id: "study", icon: BookOpenCheck },
      { id: "play", icon: Rotate3D },
    ],
  },
  {
    id: "practice",
    icon: Timer,
    sections: [
      { id: "timer", icon: Timer },
      { id: "history", icon: BarChart3 },
      { id: "video", icon: Camera },
    ],
  },
  {
    id: "compete",
    icon: Swords,
    sections: [
      { id: "rooms", icon: Swords },
      { id: "daily", icon: Calendar3 },
      { id: "rankings", icon: Trophy },
      { id: "community", icon: Users },
    ],
  },
  {
    id: "wca",
    icon: Globe,
    sections: [
      { id: "wca", icon: Globe },
      { id: "settings", icon: Settings },
      { id: "account", icon: PersonCircle },
    ],
  },
  {
    id: "faq",
    icon: CircleHelp,
    summary: "guide.faq.summary",
    sections: [
      { id: "faq.free", icon: CircleHelp },
      { id: "faq.account", icon: CircleHelp },
      { id: "faq.data", icon: CircleHelp },
      { id: "faq.offline", icon: CircleHelp },
      { id: "faq.install", icon: CircleHelp },
      { id: "faq.solution", icon: CircleHelp },
      { id: "faq.wca", icon: CircleHelp },
      { id: "faq.delete", icon: CircleHelp },
      { id: "faq.bug", icon: CircleHelp },
    ],
  },
];

/** Hướng dẫn: trang đầu chỉ liệt kê các phần lớn, bấm vào một phần mới mở hướng dẫn chi tiết của phần đó ở trang riêng. */
export default function Guide() {
  const [, params] = useRoute("/guide/:group");
  if (!params) return <GuideIndex />;
  const group = GUIDE_GROUPS.find(item => item.id === params.group);
  if (!group) return <Redirect to="/guide" replace />;
  return <GuideGroupPage group={group} />;
}

function GuideIndex() {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("wide", "max-md:pb-2")}>
      <PageSplit title={t("guide.title")} description={t("guide.subtitle")}>
        <nav aria-label={t("guide.toc")} className="grid gap-3 sm:grid-cols-2 sm:gap-4 short:grid-cols-2">
          {GUIDE_GROUPS.map(group => (
            <InfoTile
              key={group.id}
              icon={group.icon}
              headingLevel={2}
              title={t(`guide.group.${group.id}`)}
              body={group.summary ? t(group.summary) : group.sections.map(section => t(`guide.${section.id}.title`)).join(" · ")}
              href={`/guide/${group.id}`}
            />
          ))}
        </nav>
      </PageSplit>
    </div>
  );
}

function GuideGroupPage({ group }: { group: Group }) {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("default", "max-md:pb-2")}>
      <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl short:!text-3xl">
        {t(`guide.group.${group.id}`)}
      </h1>
      <div className="mt-5 flex flex-col gap-3 sm:mt-8 sm:gap-4">
        {group.sections.map(section => {
          const Icon = section.icon;
          if (group.id === "faq") {
            return (
              <details key={section.id} className="group rounded-card bg-surface">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <h2 className="m-0 font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
                    {t(`guide.${section.id}.title`)}
                  </h2>
                  <ChevronDown aria-hidden="true" className="shrink-0 text-base text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="m-0 px-5 pb-5 text-base leading-relaxed text-muted sm:px-6">{t(`guide.${section.id}.body`)}</p>
              </details>
            );
          }
          return (
            <section
              key={section.id}
              aria-labelledby={`guide-${section.id}-title`}
              className="rounded-card bg-surface p-5 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink">
                  <Icon aria-hidden="true" className="text-xl" />
                </span>
                <h2 id={`guide-${section.id}-title`} className="m-0 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {t(`guide.${section.id}.title`)}
                </h2>
              </div>
              <p className="m-0 mt-3 text-base leading-relaxed text-muted">{t(`guide.${section.id}.body`)}</p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
