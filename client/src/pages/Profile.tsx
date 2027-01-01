import { formatTime, localeOf } from "@/lib/locale";
import type { PageLayoutOptions } from "@/components/common/PageOptions";
import { StatusFeedback, EmptyState } from "@/components/ui/StudioFeedback";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { DeskLayout, type DeskPanel } from "@/components/common/DeskLayout";
import { requestSignIn } from "@/lib/signInRequest";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { FeedList } from "@/features/community";
import { ProfileEditDialog, type ProfileDetailsValues } from "@/features/profile/components/ProfileEditDialog";
import { ProfileHero } from "@/features/profile/components/ProfileHero";
import { AwardBadges } from "@/features/awards";
import { PodiumBadges } from "@/features/podium";
import { ProfileDeleteDialog } from "@/features/profile/components/ProfileDeleteDialog";
import { clearNativeSession } from "@/lib/nativeApp";
import { ProfilePasswordDialog } from "@/features/profile/components/ProfilePasswordDialog";
import { ProfileProgressCard } from "@/features/profile/components/ProfileProgressCard";
import { ProfileStudySummary } from "@/features/profile/components/ProfileStudySummary";
import { ProfileSyncCard } from "@/features/profile/components/ProfileSyncCard";
import { ProfileTimerStats } from "@/features/profile/components/ProfileTimerStats";
import { ProfileWcaSection, WcaUnlinkDialog } from "@/features/profile/components/ProfileWcaSection";
import { ProfileWcaCompetitions } from "@/features/profile/components/ProfileWcaCompetitions";
import { isProfileCompetitionsView } from "@/features/profile/lib/profileViews";
import { takeWcaReturnPath } from "@/features/profile/lib/wcaReturnPath";
import { ResetPasswordCard } from "@/features/profile/components/ResetPasswordCard";
import {
  applyCfopCloudState,
  cloudUploadState,
  createCfopCloudState,
  mergeCfopCloudStates,
  parseCfopCloudState,
} from "@/lib/cloudSync";
import {
  filterProfileProgress,
  profileProgressByDay,
  type ProfileProgressRange,
} from "@/features/profile/lib/profileProgress";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { SkeletonCard, pageContainerClass } from "@/components/ui/StudioUI";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { competitiveEntries, readStoredSessions } from "@/lib/solveSessions";
import { readSolveHistory, effectiveTime } from "@/lib/solveHistory";
import { useCloudStateVersion } from "@/lib/useCloudStateVersion";
import { rollingAverage } from "@/lib/timerRecords";
import { DEFAULT_TIMER_EVENT, normalizeTimerEventId, type TimerEventId } from "@/lib/timerEvents";
import { ProfilePbList } from "@/features/profile/components/ProfilePbList";
import { pickStatsEvent, statsEvents, writeStatsEvent } from "@/lib/statsEvent";
import {
  dueMemoRecords,
  readBldProfile,
  reviewStreak,
} from "@/features/bld/lib";
import {
  readLastLayerStudy,
  todayReviewCount,
} from "@/features/last-layer/lib";
import type { WcaProfileData } from "@/features/profile/lib/profilePresentation";
import { errorMessage } from "@/lib/apiError";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button, buttonClass } from "@/components/ui/Button";
import { AlertTriangle, CheckCircleFill } from "@/components/ui/Icon";

const PROFILE_PRESETS = ["focus", "balanced"] as const;
const PROFILE_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "stats", presets: ["focus", "balanced", "analysis"] },
  { id: "progress", presets: ["balanced", "analysis"] },
  { id: "study", presets: ["balanced", "analysis"] },
  { id: "sync", presets: ["balanced", "analysis"] },
];

const PROFILE_DESK_PANELS: readonly DeskPanelDef[] = [
  { id: "account", locked: true },
  { id: "stats" },
  { id: "progress" },
  { id: "study" },
  { id: "sync" },
];
const PROFILE_DESK_COMPETITIONS: DeskPanelDef = { id: "competitions" };
const PROFILE_DESK_POSTS: DeskPanelDef = { id: "posts" };
// Giống cách bày sẵn có: thẻ tài khoản 4 phần, các khối còn lại 8 phần.
const PROFILE_DESK_DEFAULT: readonly DeskColumn[] = [
  { span: 4, ids: ["account"] },
  { span: 8, ids: ["stats", "progress", "study", "sync", "competitions", "posts"] },
];

const hashEvents = ["hashchange", "popstate", "pushState", "replaceState"];
const subscribeHash = (notify: () => void) => {
  hashEvents.forEach(event => window.addEventListener(event, notify));
  return () => hashEvents.forEach(event => window.removeEventListener(event, notify));
};

export default function Profile() {
  const search = useSearch();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  // Open the read-only WCA list independently of the configurable dashboard.
  // This also avoids mounting dashboard/account mutations or extra profile queries.
  if (isProfileCompetitionsView(search, hash)) {
    return (
      <div className={pageContainerClass("wide", "min-w-0 pb-4")}>
        <ProfileWcaCompetitions standalone />
      </div>
    );
  }
  return <ProfileDashboard />;
}

function ProfileDashboard() {
  const featuresOff = useFeaturesOff();
  const { language, t } = useLanguage();
  const locale = localeOf(language);
  const queryClient = useQueryClient();
  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 30_000,
    retry: false,
  }));
  const account = accountQuery.data;
  // Đọc lại khi dữ liệu cloud vừa về (ngay sau khi đăng nhập), kẻo thống kê đứng ở 0 đến lúc tải lại trang.
  const cloudVersion = useCloudStateVersion();
  const entries = useMemo(() => competitiveEntries(readSolveHistory(), readStoredSessions()), [cloudVersion]);
  const bld = useMemo(() => readBldProfile(), [cloudVersion]);
  const lastLayer = useMemo(() => readLastLayerStudy(), [cloudVersion]);
  const [chosenEvent, setChosenEvent] = useState<TimerEventId | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const layoutPrefs = useLayoutPrefs("profile", PROFILE_LAYOUT_BLOCKS);
  const hasWca = Boolean(account?.wcaId);
  const deskPanelDefs = useMemo(
    () => (hasWca ? [...PROFILE_DESK_PANELS, PROFILE_DESK_COMPETITIONS, PROFILE_DESK_POSTS] : [...PROFILE_DESK_PANELS, PROFILE_DESK_POSTS]),
    [hasWca]
  );
  const desk = useDeskLayout("profile", deskPanelDefs, PROFILE_DESK_DEFAULT, layoutPrefs.isVisible);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [progressRange, setProgressRange] =
    useState<ProfileProgressRange>("30d");
  const search = useSearch();
  const [, navigate] = useLocation();
  const resetToken = new URLSearchParams(search).get("reset");
  // Cài đặt mở /profile?action=password để đổi mật khẩu ngay, khỏi phải tìm trong nút Tùy chọn.
  const wantsPassword = new URLSearchParams(search).get("action") === "password";
  useEffect(() => {
    if (!wantsPassword || !account) return;
    setError("");
    setMessage("");
    setPasswordOpen(true);
    navigate("/profile", { replace: true });
  }, [wantsPassword, account, navigate]);
  // Trang Hồ sơ cũng là trang cá nhân trong Cộng đồng: số người theo dõi, bạn bè và bài viết của mình nằm ở đây.
  const socialQuery = useQuery(trpc.social.profile.queryOptions({ accountId: account?.id ?? 0 }, {
    enabled: Boolean(account),
    staleTime: 30_000,
    retry: false,
  }));
  const syncQuery = useQuery(trpc.cfopAccount.cloudState.get.queryOptions(undefined, {
    enabled: Boolean(account),
    retry: false,
  }));
  const wcaProfileQuery = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, {
    enabled: Boolean(account?.wcaId),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }));
  const wcaOauthStatusQuery = useQuery(trpc.cfopAccount.wca.oauthStatus.queryOptions(
    undefined,
    { enabled: Boolean(account), staleTime: 60_000, retry: false }
  ));
  const updateProfile = useMutation(trpc.cfopAccount.updateProfile.mutationOptions({
    onSuccess: async () => {
      await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
      setEditOpen(false);
      setMessage(t("profile.profileSaved"));
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const [avatarError, setAvatarError] = useState("");
  const saveAvatar = useMutation(trpc.cfopAccount.avatar.save.mutationOptions());
  const removeAvatar = useMutation(trpc.cfopAccount.avatar.remove.mutationOptions());
  const saveAvatarImage = async (image: string) => {
    setAvatarError("");
    try {
      await saveAvatar.mutateAsync({ image });
      await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
      return true;
    } catch (next) {
      setAvatarError(errorMessage(next, t));
      return false;
    }
  };
  const removeAvatarImage = async () => {
    setAvatarError("");
    try {
      await removeAvatar.mutateAsync();
      await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
    } catch (next) {
      setAvatarError(errorMessage(next, t));
    }
  };
  const changePassword = useMutation(trpc.cfopAccount.changePassword.mutationOptions({
    onSuccess: () => {
      setMessage(t("profile.passwordChanged"));
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const deleteAccount = useMutation(trpc.cfopAccount.deleteAccount.mutationOptions({
    onSuccess: async () => {
      clearNativeSession();
      setDeleteOpen(false);
      await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const manualSync = useMutation(trpc.cfopAccount.cloudState.save.mutationOptions({
    onSuccess: async result => {
      await queryClient.invalidateQueries(trpc.cfopAccount.cloudState.get.queryFilter());
      setMessage(
        t("profile.syncDone", {
          time: formatTime(result.updatedAt, locale),
        })
      );
    },
    onError: async next => {
      const code = (next as { data?: { code?: string } }).data?.code;
      if (code === "PRECONDITION_FAILED") {
        setError(t("profile.syncReloadRequired"));
        return;
      }
      if (code === "CONFLICT") {
        const fresh = await syncQuery.refetch();
        const parsed = parseCfopCloudState(fresh.data?.payload);
        const local = createCfopCloudState();
        const merged = mergeCfopCloudStates(local, parsed);
        applyCfopCloudState(merged);
        manualSync.mutate({
          ...cloudUploadState(merged),
          baseVersion: fresh.data?.revision ?? null,
        });
        return;
      }
      setError(errorMessage(next, t));
    },
  }));
  // Số lượt giải trên tài khoản và trên máy này, để thấy đồng bộ đã khớp chưa.
  const localSolveCount = useMemo(() => readSolveHistory().length, [cloudVersion, manualSync.isSuccess]);
  const cloudSolveCount = useMemo(() => {
    const timer = (syncQuery.data?.payload as { timer?: unknown } | null | undefined)?.timer;
    return Array.isArray(timer) ? timer.filter(item => item && typeof item === "object" && !(item as { deletedAt?: unknown }).deletedAt).length : null;
  }, [syncQuery.data]);
  const startWcaOAuth = useMutation(trpc.cfopAccount.wca.startOAuth.mutationOptions({
    onSuccess: result => window.location.assign(result.url),
    onError: next => setError(errorMessage(next, t)),
  }));
  const unlinkWca = useMutation(trpc.cfopAccount.wca.unlink.mutationOptions({
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter()),
        queryClient.invalidateQueries(trpc.cfopAccount.wca.profile.queryFilter()),
      ]);
      setMessage(t("profile.wcaUnlinked"));
    },
    onError: next => setError(errorMessage(next, t)),
  }));

  useEffect(() => {
    const state = new URLSearchParams(search).get("wca");
    if (state === "linked") {
      void Promise.all([
        queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter()),
        queryClient.invalidateQueries(trpc.cfopAccount.wca.profile.queryFilter()),
      ]);
      setMessage(t("profile.wcaOauthLinked"));
    }
    if (state === "error") setError(t("profile.wcaOauthFailed"));
    if (state === "login") {
      void queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
      const back = takeWcaReturnPath();
      if (back) return navigate(back, { replace: true });
      setMessage(t("profile.wcaLoggedIn"));
    }
    if (state === "loginError") setError(t("profile.wcaLoginFailed"));
    if (state === "loginEmail") setError(t("profile.wcaLoginEmail"));
    if (state === "loginNoId") setError(t("profile.wcaLoginNoId"));
    if (state === "loginUnverified") setError(t("profile.wcaLoginUnverified"));
    if (state === "loginLocked") setError(t("account.error.locked"));
    if (state === "loginClosed") setError(t("features.signupClosed"));
  }, [search, queryClient, trpc, navigate]);

  const events = statsEvents(entries);
  const statsEvent = pickStatsEvent(events, chosenEvent ?? undefined);
  const timerEntries = useMemo(
    () => entries.filter(entry => normalizeTimerEventId(entry.eventId) === statsEvent),
    [entries, statsEvent]
  );
  const valid = timerEntries
    .map(effectiveTime)
    .filter((value): value is number => value !== null);
  const best = valid.length ? Math.min(...valid) : null;
  const ao5 =
    timerEntries.length >= 5 ? rollingAverage(timerEntries.slice(0, 5)) : null;
  const due = dueMemoRecords(bld).length;
  const streak = reviewStreak(bld);
  const reviewedLastLayer = todayReviewCount(lastLayer.records);
  const chart = useMemo(
    () => profileProgressByDay(timerEntries),
    [timerEntries]
  );
  const filteredChart = useMemo(
    () => filterProfileProgress(chart, progressRange),
    [chart, progressRange]
  );
  const submitProfile = ({ displayName, bio, goalSeconds }: ProfileDetailsValues) => {
    setError("");
    setMessage("");
    const parsed = goalSeconds.trim() ? Number(goalSeconds) : null;
    if (
      parsed !== null &&
      (!Number.isInteger(parsed) || parsed < 1 || parsed > 3600)
    ) {
      setError(t("profile.goalInvalid"));
      return;
    }
    updateProfile.mutate({
      displayName,
      bio,
      goalMs: parsed === null ? null : parsed * 1000,
    });
  };
  const submitPassword = (
    values: { currentPassword: string; newPassword: string },
    clear: () => void
  ) => {
    setError("");
    setMessage("");
    changePassword.mutate(values, { onSuccess: clear });
  };
  if (accountQuery.isLoading)
    return (
      <div className={pageContainerClass("default")}>
        <SkeletonCard lines={6} label={t("profile.loading")} />
      </div>
    );
  if (resetToken) return <ResetPasswordCard token={resetToken} />;
  // Không hỏi được máy chủ khác với chưa đăng nhập: đừng mời đăng nhập lại khi chỉ là mất mạng.
  if (accountQuery.isError && !account)
    return (
      <div className={pageContainerClass("narrow")}>
        <EmptyState
          title={t("profile.loadFailed")}
          description={t("profile.loadFailedHint")}
          action={<Button variant="primary" onClick={() => void accountQuery.refetch()}>{t("common.retry")}</Button>}
        />
      </div>
    );

  // Quay về từ WCA mà chưa đăng nhập được: lý do và cách đi tiếp đứng ngay dưới tiêu đề, trước phần giới thiệu.
  const wcaState = new URLSearchParams(search).get("wca");
  const signInFailed = Boolean(error) && Boolean(wcaState?.startsWith("login"));
  if (!account)
    return (
      <div className={pageContainerClass("narrow")}>
        <section className="mx-auto flex max-w-xl flex-col items-center py-6 text-center sm:py-12">
          <h1 className="m-0 text-balance font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl short:!text-3xl">{t("profile.guestTitle")}</h1>
          {error ? (
            <div className="mt-4 flex w-full flex-col items-start gap-3 rounded-panel bg-danger-soft px-4 py-3 text-left text-sm text-ink">
              <div role="alert">
                {signInFailed ? <p className="m-0 font-semibold">{t("profile.loginFailedTitle")}</p> : null}
                <p className="m-0">{error}</p>
              </div>
              {wcaState === "loginLocked" ? (
                <Link href="/contact" className={buttonClass("primary", "md")}>{t("profile.loginSupport")}</Link>
              ) : (
                <Button variant="primary" className="max-w-full whitespace-normal!" onClick={requestSignIn}>
                  {t(!signInFailed ? "account.signIn" : wcaState === "loginError" ? "profile.loginRetry" : "profile.loginOther")}
                </Button>
              )}
            </div>
          ) : null}
          <p className="mb-0 mt-3 text-base text-muted sm:text-lg">{t("profile.guestDetail")}</p>
          <ul className="mb-0 mt-6 flex w-full list-none flex-col gap-2 p-0 text-left text-sm text-ink">
            {(["sync", "goal", "wca"] as const).map(id => (
              <li key={id} className="flex items-start gap-3 rounded-panel bg-surface-2 px-4 py-3">
                <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                {t(`profile.guestBenefit.${id}`)}
              </li>
            ))}
          </ul>
          {localSolveCount > 0 ? <p className="mb-0 mt-4 text-sm text-muted">{t("profile.guestLocal", { count: localSolveCount })}</p> : null}
          {error ? null : (
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Button variant="primary" size="lg" onClick={requestSignIn}>
                {t("account.signIn")}
              </Button>
            </div>
          )}
        </section>
      </div>
    );
  const visibleProfileIds = layoutPrefs.orderedDefs.map(def => def.id).filter(id => layoutPrefs.isVisible(id));
  // Học tập và Đồng bộ nằm chung một hàng khi liền nhau; còn lại chiếm cả hàng.
  const profileBlocks = visibleProfileIds.map((id, index) => {
    const partner = id === "study" ? "sync" : id === "sync" ? "study" : null;
    const paired = partner !== null && (visibleProfileIds[index - 1] === partner || visibleProfileIds[index + 1] === partner);
    return { id, full: !paired };
  });
  const goalLabel = account.goalMs
    ? t("profile.goalFormat", { seconds: Math.round(account.goalMs / 1000) })
    : t("profile.goalUnset");
  const wcaProfile = wcaProfileQuery.data as WcaProfileData | undefined;

  const openEdit = () => {
    setError("");
    setMessage("");
    setEditOpen(true);
  };
  const openPassword = () => {
    setError("");
    setMessage("");
    setPasswordOpen(true);
  };
  const openDelete = () => {
    setError("");
    setMessage("");
    setDeleteOpen(true);
  };
  const dialogOpen = editOpen || passwordOpen || deleteOpen;

  const profileLayout: PageLayoutOptions = {
    desk,
    title: t("profile.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: PROFILE_PRESETS,
    blocks: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`profile.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  const social = socialQuery.data && !socialQuery.data.limited ? socialQuery.data : null;
  const countsNode = social ? (
    <dl className="m-0 mt-5 grid grid-cols-3 gap-2 rounded-panel bg-surface-2 p-3 text-center">
      {([
        ["followers", social.counts.followers],
        ["following", social.counts.following],
        ["friends", social.counts.friends],
      ] as const).map(([key, value]) => (
        <div key={key} className="flex min-w-0 flex-col-reverse justify-end gap-0.5">
          <dt className="text-xs leading-tight text-muted">{t(`community.profile.${key}`)}</dt>
          <dd className="m-0 font-display text-xl font-bold tabular-nums text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  ) : null;
  const postsNode = featuresOff.has("community") ? null : (
    <section aria-labelledby="profile-posts" className="flex flex-col gap-3 sm:gap-4">
      <h2 id="profile-posts" className="m-0 px-1 font-display text-xl font-bold text-ink">{t("feed.profile.title")}</h2>
      <FeedList source={{ kind: "account", accountId: account.id, self: true }} signedIn />
    </section>
  );
  const heroNode = (
    <>
      <ProfileHero
        account={account}
        goalLabel={goalLabel}
        wca={
          account.wcaId
            ? {
                id: account.wcaId,
                country: wcaProfile?.countryName || wcaProfile?.countryIso2 || undefined,
                profileUrl:
                  wcaProfile?.profileUrl ??
                  `https://www.worldcubeassociation.org/persons/${account.wcaId}`,
                unlinkPending: unlinkWca.isPending,
                onUnlink: () => setConfirmUnlink(true),
              }
            : null
        }
        onEdit={openEdit}
        onChangePassword={openPassword}
        onDelete={openDelete}
        layout={profileLayout}
      >
        <ProfileWcaSection
          wcaId={account.wcaId}
          wcaProfile={wcaProfile}
          refreshing={wcaProfileQuery.isFetching && Boolean(wcaProfileQuery.data)}
          loading={wcaProfileQuery.isLoading}
          entries={entries}
          oauthConfigured={wcaOauthStatusQuery.data?.configured}
          oauthPending={startWcaOAuth.isPending}
          onStartOAuth={() => {
            setError("");
            setMessage("");
            startWcaOAuth.mutate();
          }}
        />
      </ProfileHero>
      <AwardBadges accountId={account.id} />
      <PodiumBadges accountId={account.id} />
      {countsNode}
    </>
  );
  const feedbackNode = (
    <>
      {message ? (
        <StatusFeedback tone="success">
          <span className="flex items-start gap-2">
            <CheckCircleFill className="mt-1 shrink-0" />
            <span>{message}</span>
          </span>
        </StatusFeedback>
      ) : null}
      {error && !dialogOpen ? (
        <StatusFeedback tone="danger">
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-1 shrink-0" />
            <span>{error}</span>
          </span>
        </StatusFeedback>
      ) : null}
    </>
  );
  const chooseEvent = (event: TimerEventId) => {
    writeStatsEvent(event);
    setChosenEvent(event);
  };
  const blockNode = (id: string) => (
            id === "stats" ? (
              <div className="flex flex-col gap-3 lg:gap-4">
              <ProfileTimerStats
        solveCount={timerEntries.length}
        best={best}
        ao5={ao5}
        reviewedLastLayer={reviewedLastLayer}
        goalMs={statsEvent === DEFAULT_TIMER_EVENT ? account.goalMs : null}
        goalLabel={goalLabel}
        event={statsEvent}
        events={events}
        onEventChange={chooseEvent}
      />
              {events.length > 1 ? <ProfilePbList entries={entries} events={events} event={statsEvent} onSelect={chooseEvent} /> : null}
              </div>
            ) : id === "progress" ? (
              <PhoneCollapse title={t("profile.section.progress")}>
        <ProfileProgressCard
          progressRange={progressRange}
          onProgressRangeChange={setProgressRange}
          data={filteredChart}
        />
        </PhoneCollapse>
            ) : id === "study" ? (
              <PhoneCollapse title={t("profile.section.study")} summary={t("profile.section.studySummary", { due, streak: streak.current })}>
          <ProfileStudySummary
            dueMemoCount={due}
            streakDays={streak.current}
            bldReviewedCount={Object.keys(bld.memoRecords).length}
            lastLayerCount={Object.keys(lastLayer.records).length}
          />
          </PhoneCollapse>
            ) : (
              <PhoneCollapse title={t("profile.section.sync")}>
          <ProfileSyncCard
            cloudSolves={cloudSolveCount}
            localSolves={localSolveCount}
            connected={syncQuery.isSuccess}
            failed={syncQuery.isError}
            updatedAt={syncQuery.data?.updatedAt}
            pending={manualSync.isPending}
            onSync={() => {
              setError("");
              setMessage("");
              manualSync.mutate({
                ...cloudUploadState(createCfopCloudState()),
                baseVersion: syncQuery.data?.revision ?? null,
              });
            }}
          />
          </PhoneCollapse>
            )
  );
  const deskPanels: DeskPanel[] = [
    {
      id: "account",
      label: t("profile.layout.account"),
      locked: true,
      node: <div className="min-w-0 rounded-card bg-surface p-6">{heroNode}</div>,
    },
    ...PROFILE_LAYOUT_BLOCKS.map(def => ({
      id: def.id,
      label: t(`profile.layout.${def.id}`),
      node: <div className="min-w-0">{blockNode(def.id)}</div>,
    })),
    ...(account.wcaId
      ? [{ id: "competitions", label: t("profile.layout.competitions"), node: <ProfileWcaCompetitions /> }]
      : []),
    { id: "posts", label: t("feed.profile.title"), node: postsNode },
  ];

  const dialogs = (
    <>
      <ProfileEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        account={account}
        savePending={updateProfile.isPending}
        error={error}
        onSubmit={submitProfile}
        avatar={{ pending: saveAvatar.isPending || removeAvatar.isPending, error: avatarError, onSave: saveAvatarImage, onRemove: removeAvatarImage }}
      />
      <WcaUnlinkDialog
        open={confirmUnlink}
        onOpenChange={setConfirmUnlink}
        onConfirm={() => {
          setError("");
          setMessage("");
          unlinkWca.mutate();
        }}
      />
      <ProfileDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        pending={deleteAccount.isPending}
        error={error}
        onSubmit={confirmEmail => deleteAccount.mutate({ confirmEmail })}
      />
      <ProfilePasswordDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        pending={changePassword.isPending}
        error={error}
        onSubmit={submitPassword}
      />
    </>
  );

  if (desk.custom)
    return (
      <div className={pageContainerClass("wide", "flex h-full flex-col gap-4")}>
        {message || (error && !dialogOpen) ? <div className="flex shrink-0 flex-col gap-4">{feedbackNode}</div> : null}
        <DeskLayout controls={desk} panels={deskPanels} />
        {dialogs}
      </div>
    );

  return (
    <div className={pageContainerClass("wide", "grid items-start gap-4 lg:grid-cols-12 lg:gap-6 max-md:gap-3 desk:h-full desk:grid-rows-[minmax(0,1fr)]")}>
      <div className="min-w-0 rounded-card bg-surface p-5 sm:p-6 lg:sticky lg:top-24 sticky-column lg:col-span-4 max-md:p-4 desk:static desk:max-h-full desk:overflow-y-auto desk:scroll-hidden">
      {heroNode}
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-8 lg:gap-6 max-md:gap-3 desk:max-h-full desk:overflow-y-auto desk:pb-2 desk:scroll-hidden">
      {feedbackNode}
      <div className="grid gap-4 md:grid-cols-2 lg:gap-6 max-md:gap-3">
        {profileBlocks.map(({ id, full }) => (
          <div key={id} className={full ? "min-w-0 md:col-span-2" : "min-w-0"}>
            {blockNode(id)}
          </div>
        ))}
      </div>
      {account.wcaId ? <ProfileWcaCompetitions /> : null}
      {postsNode}
      </div>

      {dialogs}
    </div>
  );
}
