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
import { pageContainerClass } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import type { NavIcon } from "@/components/nav/navDestinations";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { cn } from "@/lib/utils";

const PHASES = [
  { id: "cross", cell: "bg-phase-cross text-on-phase" },
  { id: "f2l", cell: "bg-phase-f2l text-on-phase" },
  { id: "oll", cell: "bg-phase-oll text-on-phase-oll" },
  { id: "pll", cell: "bg-phase-pll text-on-phase" },
] as const;

const STICKERS = [
  "bg-phase-cross",
  "bg-phase-oll",
  "bg-phase-pll",
  "bg-phase-f2l",
  "bg-surface-3",
  "bg-phase-cross",
  "bg-phase-pll",
  "bg-phase-f2l",
  "bg-phase-oll",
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
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.2fr_0.8fr] lg:pt-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.1]">
            {t("welcome.title")}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {t("welcome.subtitle")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={fast ? "/timer" : "/learn/solve"} className={buttonClass("primary", "lg")}>
              {t(fast ? "welcome.cta.timer" : "welcome.cta.solve")}
            </Link>
            <Link href={fast ? "/learn/solve" : "/timer"} className={buttonClass("secondary", "lg")}>
              {t(fast ? "welcome.cta.solve" : "welcome.cta.timer")}
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="mx-auto grid w-48 grid-cols-3 gap-2 sm:w-64 lg:w-72">
          {STICKERS.map((color, index) => (
            <span key={index} className={cn("aspect-square rounded-panel", color)} />
          ))}
        </div>
      </section>

      <section aria-label={t("welcome.paths.label")} className="grid gap-4 md:grid-cols-2">
        {orderedPaths.map(path => (
          <Link key={path.id} href={path.href} onClick={() => choose(path.id)} className="group block">
            <Card padded className="h-full transition group-hover:bg-surface-2">
              <h2 className="text-xl font-semibold text-ink">{t(`welcome.path.${path.id}.title`)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(`welcome.path.${path.id}.body`)}</p>
              {experience === path.id ? (
                <p className="m-0 mt-3 text-xs font-semibold text-primary">{t("welcome.path.current")}</p>
              ) : null}
            </Card>
          </Link>
        ))}
      </section>

      <section>
        <h2 className="text-xl font-semibold text-ink">{t("welcome.phases.title")}</h2>
        <ol className="mt-4 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
          {PHASES.map(({ id, cell }) => (
            <li key={id} className={cn("rounded-panel p-4", cell)}>
              <p className="m-0 text-lg font-bold">{t(`welcome.phase.${id}`)}</p>
              <p className="m-0 mt-1 text-sm">{t(`welcome.phase.${id}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label={t("welcome.doors.label")} className="grid gap-4 lg:grid-cols-3">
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
