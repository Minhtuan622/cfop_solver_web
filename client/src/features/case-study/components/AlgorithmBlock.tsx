import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Check, Copy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";

/** Công thức của case đang xem, kèm nút sao chép. Đặt `key` theo công thức để nút về trạng thái đầu khi đổi case. */
export function AlgorithmBlock({ algorithm, className = "" }: { algorithm: string; className?: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  return (
    <div className={`flex items-center gap-2 rounded-xl bg-surface-2 py-2 pl-4 pr-2 ${className}`}>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-xs text-muted">{t("study.algorithmLabel")}</p>
        <pre className="m-0 text-wrap font-mono" data-testid="study-algorithm">
          {algorithm}
        </pre>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        icon={copied ? <Check className="text-base" /> : <Copy className="text-base" />}
        onClick={() => void copyText(algorithm).then(setCopied)}
      >
        {copied ? t("caseScramble.copied") : t("study.copyAlgorithm")}
      </Button>
    </div>
  );
}
