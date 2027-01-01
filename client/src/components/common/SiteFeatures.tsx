import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { featureOfPage } from "@shared/siteFeatures";
import { EmptyState, pageContainerClass } from "@/components/ui/StudioUI";
import { Settings } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useFeaturesOff, writeFeaturesOff } from "@/lib/siteFeatures";
import { useTRPC } from "@/lib/trpc";

/** Hỏi máy chủ tính năng nào đang tắt rồi nhớ lại cho cả trang. */
export function SiteFeatureSync() {
  const trpc = useTRPC();
  const { data } = useQuery(trpc.features.disabled.queryOptions(undefined, { staleTime: 60_000, refetchInterval: 5 * 60_000, retry: false }));
  useEffect(() => {
    if (Array.isArray(data)) writeFeaturesOff(data);
  }, [data]);
  return null;
}

/** Trang của tính năng đang tắt thì chỉ báo tạm tắt. */
export function FeatureGate({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useLanguage();
  const off = useFeaturesOff();
  const feature = featureOfPage(path);
  if (!feature || !off.has(feature)) return <>{children}</>;
  return (
    <div className={pageContainerClass("wide")}>
      <EmptyState icon={<Settings />} title={t("features.pageOffTitle", { name: t(`features.name.${feature}`) })} description={t("features.pageOffDetail")} />
    </div>
  );
}
