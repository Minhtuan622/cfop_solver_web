import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import {
  applyCfopCloudState,
  cloudUploadState,
  createCfopCloudState,
  mergeCfopCloudStates,
  parseCfopCloudState,
  keepTrimmedEntries,
} from "@/lib/cloudSync";
import { ACCOUNT_OWNER_KEY, adoptAccountData, ownsLocalData } from "@/lib/accountData";
import { SOLVE_HISTORY_TRIMMED_EVENT, SolveHistoryStorageError, type SolveHistoryEntry } from "@/lib/solveHistory";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

const MAX_CONFLICT_RETRIES = 3;
/** Giữa hai lần tự đồng bộ cách nhau ít nhất chừng này, để giải liên tục không phải gửi cả lịch sử sau mỗi lượt. */
const AUTO_SAVE_MIN_GAP_MS = 15_000;

export function CfopCloudSync() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 60_000,
    retry: false,
  }));
  const accountId = accountQuery.data?.id;
  const accountRef = useRef(accountId);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);
  const reloadPendingRef = useRef(false);
  if (accountRef.current !== accountId) {
    accountRef.current = accountId;
    generationRef.current += 1;
  }
  const isCurrentOwner = (id: number | undefined, generation = generationRef.current) =>
    mountedRef.current && !reloadPendingRef.current && accountRef.current === id && Boolean(id) &&
    generationRef.current === generation && ownsLocalData(id!);
  const remoteQuery = useQuery(trpc.cfopAccount.cloudState.get.queryOptions(undefined, {
    enabled: Boolean(accountId),
    retry: false,
  }));
  const revisionRef = useRef<number | null>(null);
  const conflictAttemptsRef = useRef(0);
  const lastAutoSaveRef = useRef(0);
  const trimmedRef = useRef(false);
  /** Lượt giải trong bản gộp gần nhất, để còn gửi lại những lượt bộ nhớ máy không chứa nổi. */
  const mergedTimerRef = useRef<SolveHistoryEntry[]>([]);
  const [readyAccountId, setReadyAccountId] = useState<number | null>(null);

  const save = useMutation(trpc.cfopAccount.cloudState.save.mutationOptions({
    // Mạng chập chờn hay máy chủ lỗi thì gửi lại; lỗi 4xx (xung đột, cần tải lại) xử lý ở onError.
    retry: (failures, error) => {
      const status = (error as { data?: { httpStatus?: number } }).data?.httpStatus ?? 500;
      return status >= 500 && failures < 3;
    },
    onMutate: () => ({ generation: generationRef.current }),
    onSuccess: (result, variables, context) => {
      if (!isCurrentOwner(variables?.accountId ?? accountId, context?.generation)) return;
      revisionRef.current = result.revision;
      conflictAttemptsRef.current = 0;
    },
    onError: async (error, variables, context) => {
      const owner = variables?.accountId ?? accountId;
      const generation = context?.generation ?? generationRef.current;
      if (!isCurrentOwner(owner, generation)) return;
      const code = (error as { data?: { code?: string } }).data?.code;
      if (code === "PRECONDITION_FAILED") {
        toast.error(t("profile.syncReloadRequired"));
        return;
      }
      // Phiên vừa hết: nói đúng việc cần làm, đừng đổ cho đồng bộ.
      if (code === "UNAUTHORIZED") {
        toast.error(t("account.error.required"));
        return;
      }
      if (code !== "CONFLICT" || !accountId) {
        toast.error(t("profile.syncFailed"));
        return;
      }
      if (conflictAttemptsRef.current >= MAX_CONFLICT_RETRIES) {
        conflictAttemptsRef.current = 0;
        toast.error(t("profile.syncConflict"));
        return;
      }
      conflictAttemptsRef.current += 1;
      const fresh = await remoteQuery.refetch();
      if (!isCurrentOwner(owner, generation) || fresh.isError) return;
      const remote = parseCfopCloudState(fresh.data?.payload);
      const local = createCfopCloudState();
      if (trimmedRef.current) local.timer = keepTrimmedEntries(local.timer, mergedTimerRef.current);
      const merged = mergeCfopCloudStates(local, remote);
      mergedTimerRef.current = merged.timer;
      applyLocally(merged);
      if (!isCurrentOwner(owner, generation)) return;
      revisionRef.current = fresh.data?.revision ?? null;
      save.mutate({ ...cloudUploadState(merged), baseVersion: revisionRef.current, accountId: owner });
    },
  }));

  // If a merged snapshot cannot fit, keep the in-memory copy for subsequent saves.
  const applyLocally = (state: ReturnType<typeof createCfopCloudState>) => {
    try {
      applyCfopCloudState(state);
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      trimmedRef.current = true;
      toast.error(t("timer.historySaveFailed"));
    }
  };

  // `save` là object mới ở mỗi lần render: để trong deps của hẹn giờ thì render lại là huỷ lần gửi đang chờ.
  const mutateRef = useRef(save.mutate);
  mutateRef.current = save.mutate;

  useEffect(() => {
    mountedRef.current = true;
    const onTrimmed = () => { trimmedRef.current = true; };
    // Tab khác vừa đổi sang tài khoản khác: trang này đang giữ dữ liệu cũ trong bộ nhớ, tải lại.
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNT_OWNER_KEY && event.oldValue) {
        generationRef.current += 1;
        reloadPendingRef.current = true;
        window.location.reload();
      }
    };
    window.addEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
    window.addEventListener("storage", onStorage);
    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      window.removeEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Chạy trước mọi lần gộp, kể cả khi chưa tải được dữ liệu mây.
  useEffect(() => {
    revisionRef.current = null;
    conflictAttemptsRef.current = 0;
    trimmedRef.current = false;
    mergedTimerRef.current = [];
    if (accountId && adoptAccountData(accountId) === "switched") {
      reloadPendingRef.current = true;
      window.location.reload();
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) {
      setReadyAccountId(null);
      return;
    }
    if (!remoteQuery.isSuccess || readyAccountId === accountId) return;
    // Chưa chuyển được dữ liệu sang tài khoản này thì không gộp, không gửi.
    if (!isCurrentOwner(accountId)) return;
    const local = createCfopCloudState();
    const remote = parseCfopCloudState(remoteQuery.data?.payload);
    const merged = mergeCfopCloudStates(local, remote);
    mergedTimerRef.current = merged.timer;
    applyLocally(merged);
    if (!isCurrentOwner(accountId)) return;
    revisionRef.current = remoteQuery.data?.revision ?? null;
    setReadyAccountId(accountId);
    save.mutate({ ...cloudUploadState(merged), baseVersion: revisionRef.current, accountId });
  }, [
    accountId,
    readyAccountId,
    remoteQuery.data,
    remoteQuery.isSuccess,
    save,
  ]);

  useEffect(() => {
    if (!accountId || readyAccountId !== accountId) return;
    const generation = generationRef.current;
    let timer: number | undefined;
    const flush = () => {
      timer = undefined;
      if (!isCurrentOwner(accountId, generation)) return;
      lastAutoSaveRef.current = Date.now();
      const state = createCfopCloudState();
      if (trimmedRef.current) state.timer = keepTrimmedEntries(state.timer, mergedTimerRef.current);
      mergedTimerRef.current = state.timer;
      if (!isCurrentOwner(accountId, generation)) return;
      mutateRef.current({ ...cloudUploadState(state), baseVersion: revisionRef.current, accountId });
    };
    const scheduleSave = () => {
      if (timer) window.clearTimeout(timer);
      const wait = Math.max(900, lastAutoSaveRef.current + AUTO_SAVE_MIN_GAP_MS - Date.now());
      timer = window.setTimeout(flush, wait);
    };
    // Rời trang hay chuyển ứng dụng thì gửi ngay phần còn chờ.
    const flushWhenHidden = () => {
      if (document.visibilityState !== "hidden" || !timer) return;
      window.clearTimeout(timer);
      flush();
    };
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, scheduleSave);
    // Có mạng lại thì gửi ngay phần đã không gửi được, không đợi tới lần đổi sau.
    window.addEventListener("online", scheduleSave);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, scheduleSave);
      window.removeEventListener("online", scheduleSave);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      if (timer) window.clearTimeout(timer);
    };
  }, [accountId, readyAccountId]);

  return null;
}
