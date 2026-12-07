import { useState } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import {
  Calendar3,
  Camera,
  GraduationCap,
  Globe,
  History,
  Play,
  Puzzle,
  Swords,
  Timer,
  Trophy,
} from "@/components/ui/Icon";
import { Card } from "@/components/ui/Card";
import { StickerCube } from "@/components/common/StickerCube";
import { pageContainerClass } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import type { NavIcon } from "@/components/nav/navDestinations";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { cn } from "@/lib/utils";

const PHASES = [
  { id: "cross", dot: "bg-phase-cross" },
  { id: "f2l", dot: "bg-phase-f2l" },
  { id: "oll", dot: "bg-phase-oll" },
  { id: "pll", dot: "bg-phase-pll" },
] as const;

const DOORS: readonly {
  id: "learn" | "practice" | "community";
  icon: NavIcon;
  links: readonly { href: string; labelKey: string; icon: NavIcon }[];
}[] = [
  {
    id: "learn",
    icon: GraduationCap,
    links: [
      { href: "/learn", labelKey: "learn.tabs.path", icon: GraduationCap },
      { href: "/learn/solve", labelKey: "learn.tabs.solve", icon: Puzzle },
    ],
  },
  {
    id: "practice",
    icon: Timer,
    links: [
      { href: "/timer", labelKey: "nav.timer", icon: Timer },
      { href: "/history", labelKey: "nav.history", icon: History },
      { href: "/video", labelKey: "nav.video", icon: Camera },
      { href: "/play", labelKey: "nav.play", icon: Play },
    ],
  },
  {
    id: "community",
    icon: Trophy,
    links: [
      { href: "/daily", labelKey: "nav.daily", icon: Calendar3 },
      { href: "/rooms", labelKey: "nav.rooms", icon: Swords },
      { href: "/wca", labelKey: "nav.wca", icon: Globe },
    ],
  },
];

/** Trang chủ: giải thích sản phẩm trong vài giây rồi đưa người dùng vào đúng cửa. */
export default function Welcome() {
  const { t } = useLanguage();
  const [experience, setExperience] = useState<Experience | null>(readExperience);
  const choose = (value: Experience) => {
    writeExperience(value);
    setExperience(value);
  };
  const fast = experience === "fast";
  const paths = [
    { id: "new" as const, href: "/learn" },
    { id: "fast" as const, href: "/timer" },
  ];
  const orderedPaths = fast ? [...paths].reverse() : paths;
  return (
    <div className={pageContainerClass("default", "flex flex-col gap-10 lg:gap-14")}>
      <section className="mx-auto flex max-w-3xl flex-col items-center gap-8 py-6 text-center sm:py-12">
        <StickerCube size={120} />
        <div>
          <h1 className="text-balance text-4xl leading-[1.04] tracking-tight text-ink sm:text-7xl">{t("welcome.title")}</h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{t("welcome.subtitle")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={fast ? "/timer" : "/learn/solve"} className={buttonClass("primary", "lg")}>
              {t(fast ? "welcome.cta.timer" : "welcome.cta.solve")}
            </Link>
            <Link href={fast ? "/learn/solve" : "/timer"} className={buttonClass("soft", "lg")}>
              {t(fast ? "welcome.cta.solve" : "welcome.cta.timer")}
            </Link>
          </div>
        </div>
      </section>

      <section aria-label={t("welcome.paths.label")} className="mx-auto grid w-full max-w-4xl gap-3 md:grid-cols-2">
        {orderedPaths.map(path => (
          <Link key={path.id} href={path.href} onClick={() => choose(path.id)} className="group block">
            <Card padded className="h-full transition group-hover:bg-menu">
              <h2 className="text-xl text-ink">{t(`welcome.path.${path.id}.title`)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(`welcome.path.${path.id}.body`)}</p>
              {experience === path.id ? (
                <p className="m-0 mt-3 text-xs font-semibold text-primary">{t("welcome.path.current")}</p>
              ) : null}
            </Card>
          </Link>
        ))}
      </section>

      <section className="mx-auto w-full max-w-3xl">
        <h2 className="text-center text-2xl text-ink">{t("welcome.phases.title")}</h2>
        <ol className="mt-4 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
          {PHASES.map(({ id, dot }) => (
            <li key={id} className="rounded-panel bg-surface p-5">
              <span aria-hidden="true" className={cn("block h-3 w-3 rounded", dot)} />
              <p className="m-0 mt-3 font-display text-2xl font-bold tracking-tight text-ink">{t(`welcome.phase.${id}`)}</p>
              <p className="m-0 mt-1 text-sm text-muted">{t(`welcome.phase.${id}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label={t("welcome.doors.label")} className="mx-auto grid w-full max-w-3xl gap-3 md:grid-cols-3">
        {DOORS.map(door => {
          const DoorIcon = door.icon;
          return (
            <Card key={door.id} padded className="flex flex-col gap-4">
              <div>
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <DoorIcon aria-hidden="true" className="text-xl" />
                </span>
                <h2 className="mt-3 text-lg font-semibold text-ink">{t(`welcome.door.${door.id}.title`)}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t(`welcome.door.${door.id}.body`)}</p>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                {door.links.map(link => {
                  const LinkIcon = link.icon;
                  return (
                    <Link key={link.href} href={link.href} className={buttonClass("secondary", "sm")}>
                      <LinkIcon aria-hidden="true" className="text-base" />
                      {t(link.labelKey)}
                    </Link>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
