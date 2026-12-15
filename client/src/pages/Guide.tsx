import { Link, Redirect, useRoute } from "wouter";
import {
  BarChart3,
  BookOpenCheck,
  ChevronLeftIcon,
  Globe,
  PersonCircle,
  Puzzle,
  Rotate3D,
  Settings,
  Swords,
  Timer,
  Trophy,
} from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { InfoTile } from "@/features/info/components/InfoTile";

type Section = { id: string; icon: typeof Puzzle; href: string | null };
type Group = { id: string; icon: typeof Puzzle; sections: readonly Section[] };

export const GUIDE_GROUPS: readonly Group[] = [
  {
    id: "learn",
    icon: Puzzle,
    sections: [
      { id: "solve", icon: Puzzle, href: "/learn/solve" },
      { id: "study", icon: BookOpenCheck, href: "/learn/review" },
      { id: "play", icon: Rotate3D, href: "/play" },
    ],
  },
  {
    id: "practice",
    icon: Timer,
    sections: [
      { id: "timer", icon: Timer, href: "/timer" },
      { id: "history", icon: BarChart3, href: "/history" },
    ],
  },
  {
    id: "compete",
    icon: Swords,
    sections: [
      { id: "rooms", icon: Swords, href: "/rooms" },
      { id: "rankings", icon: Trophy, href: "/competition" },
    ],
  },
  {
    id: "wca",
    icon: Globe,
    sections: [
      { id: "wca", icon: Globe, href: "/wca" },
      { id: "settings", icon: Settings, href: "/settings" },
      { id: "account", icon: PersonCircle, href: null },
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
              body={group.sections.map(section => t(`guide.${section.id}.title`)).join(" · ")}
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
      <Link href="/guide" className={`${buttonClass("soft", "sm")} mb-4 inline-flex items-center gap-1 max-md:mb-3`}>
        <ChevronLeftIcon className="text-base" aria-hidden="true" />
        {t("guide.back")}
      </Link>
      <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl short:!text-3xl">
        {t(`guide.group.${group.id}`)}
      </h1>
      <div className="mt-5 flex flex-col gap-3 sm:mt-8 sm:gap-4">
        {group.sections.map(section => {
          const Icon = section.icon;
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
              {section.href ? (
                <Link href={section.href} className={`${buttonClass("soft", "sm")} mt-4 inline-flex`}>
                  {t("guide.open")}
                </Link>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
