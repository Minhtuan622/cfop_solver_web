import { X } from "@/components/ui/Icon";
import { Input } from "@/components/ui/FormControls";
import { IconButton } from "@/components/ui/StudioUI";
import {
  preferenceKey,
  setPreferredAlgorithm,
  type BldProfile,
} from "../lib/bldProfile";
import { Badge } from "@/components/ui/Badge";

function algorithmText(
  algorithm: string | undefined,
  loading: boolean,
  failed: boolean,
  vi: boolean,
  type: "edge" | "corner" | "parity" | "flip" | "twist"
) {
  return (
    algorithm ??
    (failed
      ? vi
        ? "Không tải được danh mục công thức."
        : "Runtime catalog unavailable."
      : loading
        ? vi
          ? "Đang đối chiếu danh mục…"
          : "Matching catalog…"
        : type === "edge" || type === "corner"
          ? vi
            ? "Kiểu lật hoặc xoắn, xem tab Đặc biệt"
            : "Flip or twist case, see the Special tab"
          : vi
            ? "Danh mục chưa có công thức cho trường hợp này."
            : "The catalog has no algorithm for this case.")
  );
}

export function BldAlgorithmRow({
  type,
  label,
  exactKey,
  catalogAlgorithm,
  profile,
  onProfile,
  loading,
  failed,
  language,
  generated = false,
}: {
  type: "edge" | "corner" | "parity" | "flip" | "twist";
  label: string;
  exactKey: string;
  catalogAlgorithm?: string;
  profile: BldProfile;
  onProfile: (profile: BldProfile) => void;
  loading: boolean;
  failed: boolean;
  language: "vi" | "en";
  generated?: boolean;
}) {
  const vi = language === "vi";
  const key = preferenceKey(type, exactKey);
  const preferred = profile.preferredAlgorithms[key]?.algorithm;
  const active = preferred ?? catalogAlgorithm;
  const missing = !preferred && !active;
  return (
    <article className="block px-3 py-2 text-sm even:bg-surface-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge tone="strong">
          {label}
        </Badge>
        <strong className="font-mono">{exactKey}</strong>
        {generated && !preferred ? (
          <Badge tone="soft" title={vi ? "Danh mục chưa có, app tự tính bằng commutator" : "Not in the catalog; generated as a commutator"}>
            {vi ? "Tự tính" : "Generated"}
          </Badge>
        ) : null}
        {missing ? <span className="min-w-0 flex-1 text-xs text-muted">{algorithmText(active, loading, failed, vi, type)}</span> : null}
        {catalogAlgorithm && (
          <details className="ml-auto text-xs" open={Boolean(preferred)}>
            <summary className="cursor-pointer select-none list-none font-semibold text-primary">{vi ? "Của tôi" : "Mine"}</summary>
            <div className="mt-2 flex w-full items-stretch">
              <Input
                aria-label={`${label} preferred algorithm`}
                value={preferred ?? ""}
                onChange={event => onProfile(setPreferredAlgorithm(profile, key, event.target.value))}
                placeholder={vi ? "Ưu tiên cá nhân (tùy chọn)" : "Personal preference (optional)"}
              />
              {preferred && (
                <IconButton
                  label={vi ? "Xóa ưu tiên" : "Clear preference"}
                  icon={<X className="text-base" />}
                  onClick={() => onProfile(setPreferredAlgorithm(profile, key, ""))}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-transparent text-danger hover:bg-danger-soft"
                />
              )}
            </div>
          </details>
        )}
      </div>
      {!missing ? (
        <p className="mb-0 mt-1 break-words font-mono text-sm leading-snug">
          {preferred ? <Badge tone="successSolid" className="mr-1">Profile</Badge> : null}
          {preferred ?? active}
        </p>
      ) : null}
    </article>
  );
}
