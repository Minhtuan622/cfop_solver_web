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
} from "@/lib/cloudSync";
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
  const [readyAccountId, setReadyAccountId] = useState<number | null>(null);

  const save = useMutation(trpc.cfopAccount.cloudState.save.mutationOptions({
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
      applyCfopCloudState(merged);
      revisionRef.current = fresh.data?.revision ?? null;
      save.mutate({ ...cloudUploadState(merged), baseVersion: revisionRef.current });
    },
  }));

  useEffect(() => {
    if (!accountId) {
      setReadyAccountId(null);
      return;
    }
    if (!remoteQuery.isSuccess || readyAccountId === accountId) return;
    const local = createCfopCloudState();
    const remote = parseCfopCloudState(remoteQuery.data?.payload);
    const merged = mergeCfopCloudStates(local, remote);
    applyCfopCloudState(merged);
    revisionRef.current = remoteQuery.data?.revision ?? null;
    setReadyAccountId(accountId);
    save.mutate({ ...cloudUploadState(merged), baseVersion: revisionRef.current });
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
      save.mutate({
        ...cloudUploadState(createCfopCloudState()),
        baseVersion: revisionRef.current,
      });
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
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, scheduleSave);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      if (timer) window.clearTimeout(timer);
    };
  }, [accountId, readyAccountId, save]);

  return null;
}
