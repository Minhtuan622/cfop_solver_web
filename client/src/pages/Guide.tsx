import { useEffect, useState } from "react";
import { Link, Redirect, useRoute } from "wouter";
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
import { INLINE_LINK_CLASS } from "@/features/info/lib/inlineLink";

/** `label`: phần đuôi của khóa `guide.link.*`. */
type GuideLink = { href: string; label: string };
type Section = { id: string; icon: typeof Puzzle; links?: readonly GuideLink[] };
/** `summary`: khóa i18n cho dòng mô tả ở trang mục lục, thay cho danh sách tiêu đề các phần. */
type Group = { id: string; icon: typeof Puzzle; sections: readonly Section[]; summary?: string };

export const GUIDE_GROUPS: readonly Group[] = [
  {
    id: "learn",
    icon: Puzzle,
    sections: [
      {
        id: "solve",
        icon: Puzzle,
        // Người mới vào Lộ trình trước, chọn phương pháp ở trang Giải khối sau.
        links: [{ href: "/learn", label: "path" }, { href: "/learn/solve", label: "solve" }],
      },
      { id: "study", icon: BookOpenCheck, links: [{ href: "/learn/review", label: "review" }, { href: "/learn/catalog", label: "catalog" }] },
      { id: "play", icon: Rotate3D, links: [{ href: "/play", label: "play" }] },
    ],
  },
  {
    id: "practice",
    icon: Timer,
    sections: [
      { id: "timer", icon: Timer, links: [{ href: "/timer", label: "timer" }] },
      { id: "history", icon: BarChart3, links: [{ href: "/history", label: "history" }, { href: "/coach", label: "coach" }] },
      { id: "video", icon: Camera, links: [{ href: "/video", label: "video" }] },
    ],
  },
  {
    id: "compete",
    icon: Swords,
    sections: [
      { id: "rooms", icon: Swords, links: [{ href: "/rooms", label: "rooms" }] },
      { id: "daily", icon: Calendar3, links: [{ href: "/daily", label: "daily" }] },
      { id: "rankings", icon: Trophy, links: [{ href: "/competition", label: "rankings" }] },
      { id: "community", icon: Users, links: [{ href: "/community", label: "community" }] },
    ],
  },
  {
    id: "wca",
    icon: Globe,
    sections: [
      { id: "wca", icon: Globe, links: [{ href: "/wca", label: "wca" }] },
      { id: "settings", icon: Settings, links: [{ href: "/settings", label: "settings" }] },
      { id: "account", icon: PersonCircle, links: [{ href: "/profile", label: "account" }] },
    ],
  },
  {
    id: "faq",
    icon: CircleHelp,
    summary: "guide.faq.summary",
    sections: [
      { id: "faq.free", icon: CircleHelp },
      { id: "faq.account", icon: CircleHelp },
      { id: "faq.data", icon: CircleHelp, links: [{ href: "/privacy", label: "privacy" }] },
      { id: "faq.offline", icon: CircleHelp },
      { id: "faq.install", icon: CircleHelp },
      { id: "faq.solution", icon: CircleHelp },
      { id: "faq.wca", icon: CircleHelp },
      { id: "faq.delete", icon: CircleHelp, links: [{ href: "/data-deletion", label: "delete" }] },
      { id: "faq.bug", icon: CircleHelp, links: [{ href: "/report-bug", label: "bug" }] },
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

const anchorOf = (section: Section) => `guide-${section.id}`;

/** Câu hỏi đang mở, giữ tới khi tải lại trang: mở liên kết trong câu trả lời rồi quay về vẫn thấy câu đó. */
const openQuestions = new Set<string>();

function SectionLinks({ section }: { section: Section }) {
  const { t } = useLanguage();
  if (!section.links?.length) return null;
  // Ghi mục đang đọc vào địa chỉ trước khi rời trang, để bấm Quay lại về đúng chỗ.
  const remember = () => window.history.replaceState(window.history.state, "", `#${anchorOf(section)}`);
  return (
    <p className="m-0 mt-2 flex flex-wrap gap-x-5">
      {section.links.map(link => (
        <Link key={link.href} href={link.href} onClick={remember} className={INLINE_LINK_CLASS}>
          {t(`guide.link.${link.label}`)}
        </Link>
      ))}
    </p>
  );
}

function Question({ section }: { section: Section }) {
  const { t } = useLanguage();
  const [startOpen] = useState(() => openQuestions.has(section.id));
  return (
    <details
      id={anchorOf(section)}
      open={startOpen}
      onToggle={event => {
        if (event.currentTarget.open) openQuestions.add(section.id);
        else openQuestions.delete(section.id);
      }}
      className="group scroll-mt-24 rounded-card bg-surface"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <h2 className="m-0 font-display text-lg font-bold tracking-tight text-ink sm:text-xl">{t(`guide.${section.id}.title`)}</h2>
        <ChevronDown aria-hidden="true" className="shrink-0 text-base text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-5 sm:px-6">
        <p className="m-0 text-base leading-relaxed text-muted">{t(`guide.${section.id}.body`)}</p>
        <SectionLinks section={section} />
      </div>
    </details>
  );
}

function GuideGroupPage({ group }: { group: Group }) {
  const { t } = useLanguage();
  useEffect(() => {
    const target = group.sections.find(section => `#${anchorOf(section)}` === window.location.hash);
    if (target) document.getElementById(anchorOf(target))?.scrollIntoView?.({ block: "start" });
  }, [group]);
  return (
    <div className={pageContainerClass("default", "select-text max-md:pb-2")}>
      <p className="m-0 mb-2 text-sm font-semibold text-muted">{t("guide.title")}</p>
      <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl short:!text-3xl">
        {t(`guide.group.${group.id}`)}
      </h1>
      <div className="mt-5 flex flex-col gap-3 sm:mt-8 sm:gap-4">
        {group.sections.map(section => {
          const Icon = section.icon;
          if (group.id === "faq") return <Question key={section.id} section={section} />;
          return (
            <section
              key={section.id}
              aria-labelledby={`guide-${section.id}-title`}
              id={anchorOf(section)}
              className="scroll-mt-24 rounded-card bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink">
                  <Icon aria-hidden="true" className="text-xl" />
                </span>
                <h2 id={`guide-${section.id}-title`} className="m-0 max-w-full min-w-0 flex-1 basis-28 break-words font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {t(`guide.${section.id}.title`)}
                </h2>
              </div>
              <p className="m-0 mt-3 text-base leading-relaxed text-muted">{t(`guide.${section.id}.body`)}</p>
              <SectionLinks section={section} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
