import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PROVINCES, PROVINCE_ABROAD } from "@shared/provinces";
import { Select } from "@/components/ui/Select";
import { PendingButton, SectionCard, StatusFeedback, Switch } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { PersonRow } from "@/features/community/components/PersonRow";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { SettingRow } from "./SettingRow";

type Policy = "everyone" | "friends" | "nobody";
type PrivacyInput = { province: string; isPrivate: boolean; messagePolicy: Policy; activityVisibility: Policy; autoPostAchievements: boolean };

function UnblockButton({ accountId, name }: { accountId: number; name: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const unblock = useMutation(trpc.social.unblock.mutationOptions({
    onSuccess: () => {
      toast.success(t("community.toast.unblocked", { name }));
      return queryClient.invalidateQueries(trpc.social.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  return (
    <PendingButton type="button" variant="secondary" size="sm" pending={unblock.isPending} onClick={() => unblock.mutate({ accountId })}>
      {t("community.action.unblock")}
    </PendingButton>
  );
}

/** Nhóm "Riêng tư" trong Cài đặt: tài khoản riêng tư, ai nhắn tin, ai thấy hoạt động, tự đăng thành tích, tỉnh/thành và danh sách đã chặn. */
export function PrivacySettingsGroup() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const privacy = useQuery(trpc.social.privacy.queryOptions(undefined, { staleTime: 60_000 }));
  const blocked = useQuery(trpc.social.blocked.queryOptions(undefined, { staleTime: 60_000 }));
  // This endpoint writes the whole privacy snapshot. Keep the form locked
  // until the mutation and its awaited refresh settle, including remounts
  // against the same QueryClient, so an older snapshot cannot undo a new edit.
  const mutationFilter = { mutationKey: trpc.social.updatePrivacy.mutationKey() };
  const saving = useIsMutating(mutationFilter) > 0;
  const disabled = saving || privacy.isFetching;
  const update = useMutation(trpc.social.updatePrivacy.mutationOptions({
    onMutate: next => {
      queryClient.setQueryData(trpc.social.privacy.queryKey(), previous => (previous ? { ...previous, ...next, autoPostAchievements: next.autoPostAchievements ?? previous.autoPostAchievements } : previous));
    },
    onError: error => {
      toast.error(errorMessage(error, t));
      void queryClient.invalidateQueries(trpc.social.privacy.queryFilter());
    },
    onSettled: () => queryClient.invalidateQueries(trpc.social.pathFilter()),
  }));

  if (privacy.isError)
    return <StatusFeedback tone="danger" onRetry={() => void privacy.refetch()}>{errorMessage(privacy.error, t)}</StatusFeedback>;
  const current = privacy.data as PrivacyInput | undefined;
  const save = (patch: Partial<PrivacyInput>) => {
    if (!current || queryClient.isMutating(mutationFilter) > 0 ||
      queryClient.isFetching(trpc.social.privacy.queryFilter()) > 0) return;
    update.mutate({ ...current, ...patch });
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <SectionCard title={t("community.privacy.title")} description={t("community.privacy.help")}>
        {!current ? (
          <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {disabled ? <p role="status" className="m-0 text-sm text-muted">{t(saving ? "settings.saving" : "community.loading")}</p> : null}
            <Switch
              id="privacy-private"
              disabled={disabled}
              checked={current.isPrivate}
              onChange={next => save({ isPrivate: next })}
              label={t("community.privacy.private")}
              help={t("community.privacy.privateHelp")}
            />
            <SettingRow label={t("community.privacy.message")} htmlFor="privacy-message">
              <Select
                id="privacy-message"
                disabled={disabled}
                value={current.messagePolicy}
                onChange={event => save({ messagePolicy: event.target.value as Policy })}
              >
                <option value="everyone">{t("community.privacy.option.everyone")}</option>
                <option value="friends">{t("community.privacy.option.friends")}</option>
                <option value="nobody">{t("community.privacy.option.nobody")}</option>
              </Select>
            </SettingRow>
            <SettingRow label={t("community.privacy.activity")} htmlFor="privacy-activity">
              <Select
                id="privacy-activity"
                disabled={disabled}
                value={current.activityVisibility}
                onChange={event => save({ activityVisibility: event.target.value as Policy })}
              >
                <option value="everyone">{t("community.privacy.option.everyone")}</option>
                <option value="friends">{t("community.privacy.option.friends")}</option>
                <option value="nobody">{t("community.privacy.option.onlyMe")}</option>
              </Select>
            </SettingRow>
            <Switch
              id="privacy-autopost"
              disabled={disabled}
              checked={current.autoPostAchievements}
              onChange={next => save({ autoPostAchievements: next })}
              label={t("community.privacy.autoPost")}
              help={t("community.privacy.autoPostHelp")}
            />
            <SettingRow label={t("community.privacy.province")} help={t("community.privacy.provinceHelp")} htmlFor="privacy-province">
              <Select
                id="privacy-province"
                disabled={disabled}
                value={current.province}
                onChange={event => save({ province: event.target.value })}
              >
                <option value="">{t("community.privacy.provinceUnset")}</option>
                {PROVINCES.map(province => (
                  <option key={province.id} value={province.id}>{province.name}</option>
                ))}
                <option value={PROVINCE_ABROAD}>{t("community.privacy.provinceAbroad")}</option>
              </Select>
            </SettingRow>
          </div>
        )}
      </SectionCard>
      <SectionCard title={t("community.privacy.blocked")}>
        {blocked.data && blocked.data.length > 0 ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {blocked.data.map(person => (
              <PersonRow key={person.id} person={person} actions={<UnblockButton accountId={person.id} name={person.displayName} />} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">{blocked.data ? t("community.privacy.blockedEmpty") : t("community.loading")}</p>
        )}
      </SectionCard>
    </div>
  );
}
