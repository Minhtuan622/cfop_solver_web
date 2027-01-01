import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Search } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useTRPC } from "@/lib/trpc";
import { focusDestination } from "@/lib/focusDestination";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { cn } from "@/lib/utils";
import { filterFinderGroups, visibleFinderGroups } from "./featureFinderDestinations";

/** The phone More sheet embeds this catalogue; desktop and tablet open the same list in one step. */
export function FeatureFinder({
  signedIn = false, admin = false, wide = false, onNavigate, onClose, extras,
}: {
  signedIn?: boolean;
  admin?: boolean;
  wide?: boolean;
  onNavigate: () => void;
  onClose: () => void;
  /** Keep account and notification shortcuts near the top on mobile, without crowding search results. */
  extras?: ReactNode;
}) {
  const { t } = useLanguage();
  const [location, navigate] = useLocation();
  const search = useSearch();
  const [query, setQuery] = useState("");
  const off = useFeaturesOff();
  const groups = filterFinderGroups(visibleFinderGroups({ signedIn, admin, wide, off }), query, t);
  const results = groups.flatMap(group => group.entries);
  const currentHref = search ? `${location}?${search}` : location;
  const follow = (href: string) => {
    // Liên kết tới một mục (#…) thì để trang tự đưa tới mục đó.
    if (!href.includes("#")) focusDestination();
    onNavigate();
  };
  return (
    <div className="flex min-w-0 flex-col gap-4" data-feature-finder>
      <div className="sticky top-0 z-10 flex min-w-0 items-center gap-2 bg-surface pb-2 pt-1">
        <div className="min-w-0 flex-1">
          <Input
            type="search"
            aria-label={t("nav.finder.search")}
            placeholder={t("nav.finder.search")}
            icon={<Search aria-hidden="true" />}
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Enter" || results.length !== 1 || event.nativeEvent.isComposing) return;
              event.preventDefault();
              navigate(results[0].href);
              follow(results[0].href);
            }}
            className="min-h-11"
          />
        </div>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={onClose}>{t("common.close")}</Button>
      </div>
      {query.trim() ? (
        <p className="m-0 px-1 text-xs text-muted" role="status">
          {results.length ? t("nav.finder.count", { count: results.length }) : t("nav.finder.empty")}
        </p>
      ) : null}
      {!query.trim() ? extras : null}
      {groups.map(group => (
        <section key={group.id} aria-label={t(group.labelKey)} className="min-w-0">
          <h3 className="m-0 px-1 pb-2 text-xs font-semibold text-muted">{t(group.labelKey)}</h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {group.entries.map(item => {
              const Icon = item.icon;
              const active = currentHref === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  // Ctrl/⌘ bấm là mở tab mới, trang đang xem không đổi.
                  onClick={event => (event.metaKey || event.ctrlKey || event.shiftKey ? onNavigate() : follow(item.href))}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 min-w-0 scroll-mt-16 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold leading-snug focus-visible:ring-4 focus-visible:ring-primary/20 sm:text-sm",
                    active ? "bg-primary-soft text-primary" : "bg-surface-2 text-ink hover:bg-surface-3"
                  )}
                >
                  <Icon className="shrink-0 text-lg" aria-hidden="true" />
                  <span className="min-w-0 break-words">{t(item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function FeatureFinderButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const trpc = useTRPC();
  const { data: account } = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const [location] = useLocation();
  useEffect(() => { setOpen(false); }, [location]);
  return (
    <>
      <Button
        variant="ghost"
        size="plain"
        className="size-11 shrink-0"
        aria-label={t("nav.finder.title")}
        title={t("nav.finder.title")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden="true" className="text-xl" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={t("nav.finder.title")} className="animate-none sm:max-w-3xl" quietOpen>
        <FeatureFinder signedIn={Boolean(account)} admin={Boolean(account?.isAdmin)} wide onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
