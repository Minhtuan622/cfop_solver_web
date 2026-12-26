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
import { SOLVE_HISTORY_TRIMMED_EVENT, type SolveHistoryEntry } from "@/lib/solveHistory";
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
    onSuccess: result => {
      revisionRef.current = result.revision;
      conflictAttemptsRef.current = 0;
    },
    onError: async error => {
      const code = (error as { data?: { code?: string } }).data?.code;
      if (code === "PRECONDITION_FAILED") {
        toast.error(t("profile.syncReloadRequired"));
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
      const remote = parseCfopCloudState(fresh.data?.payload);
      const local = createCfopCloudState();
      const merged = mergeCfopCloudStates(local, remote);
      mergedTimerRef.current = merged.timer;
      applyCfopCloudState(merged);
      revisionRef.current = fresh.data?.revision ?? null;
      save.mutate({ ...cloudUploadState(merged), baseVersion: revisionRef.current, accountId });
    },
  }));

  // `save` là object mới ở mỗi lần render: để trong deps của hẹn giờ thì render lại là huỷ lần gửi đang chờ.
  const mutateRef = useRef(save.mutate);
  mutateRef.current = save.mutate;

  useEffect(() => {
    const onTrimmed = () => { trimmedRef.current = true; };
    // Tab khác vừa đổi sang tài khoản khác: trang này đang giữ dữ liệu cũ trong bộ nhớ, tải lại.
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNT_OWNER_KEY && event.oldValue) window.location.reload();
    };
    window.addEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Chạy trước mọi lần gộp, kể cả khi chưa tải được dữ liệu mây.
  useEffect(() => {
    if (accountId && adoptAccountData(accountId) === "switched") window.location.reload();
  }, [accountId]);

  useEffect(() => {
    if (!accountId) {
      setReadyAccountId(null);
      return;
    }
    if (!remoteQuery.isSuccess || readyAccountId === accountId) return;
    // Chưa chuyển được dữ liệu sang tài khoản này thì không gộp, không gửi.
    if (!ownsLocalData(accountId)) return;
    const local = createCfopCloudState();
    const remote = parseCfopCloudState(remoteQuery.data?.payload);
    const merged = mergeCfopCloudStates(local, remote);
    mergedTimerRef.current = merged.timer;
    applyCfopCloudState(merged);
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
    let timer: number | undefined;
    const flush = () => {
      timer = undefined;
      lastAutoSaveRef.current = Date.now();
      const state = createCfopCloudState();
      if (trimmedRef.current) state.timer = keepTrimmedEntries(state.timer, mergedTimerRef.current);
      mergedTimerRef.current = state.timer;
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
