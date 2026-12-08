import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpenCheck,
  Globe,
  PersonCircle,
  Puzzle,
  Rotate3D,
  Settings,
  Swords,
  Timer,
  Trophy,
} from "@/components/ui/Icon";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { InfoTile, type TileColor } from "@/features/info/components/InfoTile";
import { cn } from "@/lib/utils";

type Section = { id: string; icon: typeof Puzzle; href: string | null };

const GROUPS: ReadonlyArray<{ id: string; sections: readonly Section[] }> = [
  {
    id: "learn",
    sections: [
      { id: "solve", icon: Puzzle, href: "/learn/solve" },
      { id: "study", icon: BookOpenCheck, href: "/learn/review" },
      { id: "play", icon: Rotate3D, href: "/play" },
    ],
  },
  {
    id: "practice",
    sections: [
      { id: "timer", icon: Timer, href: "/timer" },
      { id: "history", icon: BarChart3, href: "/history" },
    ],
  },
  {
    id: "compete",
    sections: [
      { id: "rooms", icon: Swords, href: "/rooms" },
      { id: "rankings", icon: Trophy, href: "/competition" },
    ],
  },
  {
    id: "wca",
    sections: [
      { id: "wca", icon: Globe, href: "/wca" },
      { id: "settings", icon: Settings, href: "/settings" },
      { id: "account", icon: PersonCircle, href: null },
    ],
  },
];

const GROUP_COLOR: Record<string, TileColor> = {
  learn: "orange",
  practice: "red",
  compete: "blue",
  wca: "green",
};

const groupAnchor = (id: string) => `guide-group-${id}`;

export default function Guide() {
  const { t } = useLanguage();
  const [active, setActive] = useState(GROUPS[0].id);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      entries => {
        const visible = entries.filter(entry => entry.isIntersecting);
        if (visible.length === 0) return;
        const top = visible.reduce((best, entry) =>
          entry.boundingClientRect.top < best.boundingClientRect.top ? entry : best
        );
        const group = GROUPS.find(item => groupAnchor(item.id) === top.target.id);
        if (group) setActive(group.id);
      },
      { rootMargin: "-20% 0px -60% 0px" }
    );
    for (const group of GROUPS) {
      const node = document.getElementById(groupAnchor(group.id));
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div className={pageContainerClass("wide")}>
      <PageSplit
        title={t("guide.title")}
        side={
        <nav aria-label={t("guide.toc")} className="max-lg:hidden short:hidden">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {GROUPS.map(group => (
              <li key={group.id}>
                <a
                  href={`#${groupAnchor(group.id)}`}
                  aria-current={active === group.id ? "true" : undefined}
                  onClick={() => setActive(group.id)}
                  className={cn(
                    "block whitespace-nowrap rounded-full px-5 py-3 text-lg font-medium transition-colors",
                    active === group.id
                      ? "bg-ink text-canvas"
                      : "text-muted hover:bg-surface-2 hover:text-ink"
                  )}
                >
                  {t(`guide.group.${group.id}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        }
      >
        <div className="flex flex-col gap-8 sm:gap-12">
          {GROUPS.map(group => (
            <section
              key={group.id}
              id={groupAnchor(group.id)}
              aria-labelledby={`${groupAnchor(group.id)}-title`}
              className="scroll-mt-24"
            >
              <h2
                id={`${groupAnchor(group.id)}-title`}
                className="m-0 mb-3 font-display text-2xl font-bold tracking-tight text-ink sm:mb-4 sm:text-3xl"
              >
                {t(`guide.group.${group.id}`)}
              </h2>
              <div className={cn("grid gap-3 sm:grid-cols-2 sm:gap-4 short:grid-cols-2", group.sections.length === 3 && "xl:grid-cols-3")}>
                {group.sections.map(section =>
                  section.href ? (
                    <InfoTile
                      key={section.id}
                      color={GROUP_COLOR[group.id]}
                      icon={section.icon}
                      title={t(`guide.${section.id}.title`)}
                      body={t(`guide.${section.id}.summary`)}
                      href={section.href}
                      className="!justify-start"
                    />
                  ) : (
                    <InfoTile
                      key={section.id}
                      color="plain"
                      icon={section.icon}
                      title={t(`guide.${section.id}.title`)}
                      body={t(`guide.${section.id}.summary`)}
                      className="!justify-start"
                    />
                  )
                )}
              </div>
            </section>
          ))}
        </div>
      </PageSplit>
    </div>
  );
}
