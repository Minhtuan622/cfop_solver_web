import { useMemo, useState } from "react";
import { Search } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { THIRD_PARTY_LICENSES as PACKAGES } from "@/features/info/data/thirdPartyLicenses";
import { EmptyState } from "@/components/ui/StudioFeedback";

/** Phần không đến từ npm: bộ giải Rust và dữ liệu bên ngoài. Viết tay vì không sinh tự động được. */
const OTHER_PARTS = ["solver", "blddb", "wca", "self"] as const;

/** Trang giấy phép bên thứ ba. Danh sách gói sinh từ dependency thật bằng `pnpm licenses:gen`. */
export default function Licenses() {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [license, setLicense] = useState<string | null>(null);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const pkg of PACKAGES)
      map.set(pkg.license, (map.get(pkg.license) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, []);
  const needle = query.trim().toLowerCase();
  const shown = PACKAGES.filter(
    pkg =>
      (license === null || pkg.license === license) &&
      (!needle ||
        pkg.name.toLowerCase().includes(needle) ||
        pkg.license.toLowerCase().includes(needle))
  );

  return (
    <div className={pageContainerClass("wide", "select-text")}>
      <PageSplit
        title={t("licenses.title")}
        description={t("licenses.subtitle", { count: PACKAGES.length })}
        side={
          <div className="flex flex-col gap-6">
            <section aria-labelledby="licenses-summary">
              <h2
                id="licenses-summary"
                className="m-0 text-sm font-semibold text-muted"
              >
                {t("licenses.summary")}
              </h2>
              <p className="m-0 mt-1 text-sm text-muted">{t("licenses.filterHint")}</p>
              <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                {counts.map(([name, count]) => (
                  <li key={name} className="max-w-full">
                    <Button
                      size="xs"
                      variant={license === name ? "selected" : "soft"}
                      aria-pressed={license === name}
                      className="max-w-full !whitespace-normal text-left !leading-snug wrap-anywhere"
                      onClick={() => setLicense(current => (current === name ? null : name))}
                    >
                      {name} · {count}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        }
      >
        <div className="flex flex-col gap-8">
          <section
            aria-labelledby="licenses-other"
            className="flex flex-col gap-4"
          >
            <h2
              id="licenses-other"
              className="m-0 font-display text-2xl font-bold tracking-tight text-ink"
            >
              {t("licenses.other.title")}
            </h2>
            {OTHER_PARTS.map(id => (
              <div key={id} className="rounded-card bg-surface p-5">
                <h3 className="m-0 text-base font-semibold text-ink wrap-anywhere">
                  {t(`licenses.other.${id}.title`)}
                </h3>
                <p className="m-0 mt-2 text-sm leading-relaxed text-muted wrap-anywhere">
                  {t(`licenses.other.${id}.body`)}
                </p>
              </div>
            ))}
          </section>

          <section
            aria-labelledby="licenses-packages"
            className="flex flex-col gap-4"
          >
            <h2
              id="licenses-packages"
              className="m-0 font-display text-2xl font-bold tracking-tight text-ink"
            >
              {t("licenses.packages.title")}
            </h2>
            <label className="block text-sm font-medium text-ink">
              <span className="sr-only">{t("licenses.search")}</span>
              <Input
                type="search"
                icon={<Search className="h-4 w-4" />}
                placeholder={t("licenses.search")}
                value={query}
                onChange={event => setQuery(event.target.value)}
              />
            </label>
            <p role="status" className="m-0 text-sm text-muted">
              {t("licenses.count", { shown: shown.length, total: PACKAGES.length })}
            </p>
            {shown.length ? (
              <ul
                className="m-0 flex list-none flex-col gap-1 p-0"
                aria-label={t("licenses.packages.title")}
              >
                {shown.map(pkg => (
                  <li
                    key={pkg.name}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-field px-3 py-2 odd:bg-surface"
                  >
                    <span className="min-w-0 break-all font-mono text-sm text-ink">
                      {pkg.homepage ? (
                        <a
                          className="text-ink underline decoration-muted underline-offset-2 hover:decoration-ink"
                          href={pkg.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {pkg.name}
                        </a>
                      ) : (
                        pkg.name
                      )}
                      {pkg.author ? (
                        <span className="ml-2 font-sans text-xs text-muted">
                          {pkg.author}
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 text-xs font-semibold text-muted wrap-anywhere">
                      {pkg.license}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact title={t("licenses.empty")} />
            )}
          </section>
        </div>
      </PageSplit>
    </div>
  );
}
