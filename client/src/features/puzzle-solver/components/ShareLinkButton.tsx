import { useCopy } from "@/lib/useCopy";
import { Button } from "@/components/ui/Button";
import { ClipboardCopy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

export function ShareLinkButton({ url }: { url: string | null }) {
  const { t } = useLanguage();
  const { copied, copy } = useCopy();
  const copyLink = () => {
    if (url) void copy(url, t("share.manual"));
  };
  return (
    <Button
      variant="soft"
      size="sm"
      disabled={!url}
      onClick={() => copyLink()}
      data-share-url={url ?? undefined}
    >
      <ClipboardCopy className="mr-1 text-base" aria-hidden="true" />
      {copied ? t("share.copied") : t("share.copy")}
    </Button>
  );
}
