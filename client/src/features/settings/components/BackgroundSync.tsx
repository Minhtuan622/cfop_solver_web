import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import {
  blobToDataUrl,
  dataUrlToBlob,
  paletteFromBlob,
  useBackground,
  writeBackground,
  type BackgroundRecord,
} from "@/lib/backgroundImage";

/**
 * Giữ ảnh nền giống nhau giữa các máy của cùng một tài khoản.
 *
 * Thay đổi trên máy (dirty) được đẩy lên trước. Không có gì chờ đẩy thì hỏi tài khoản xem
 * ảnh có đổi từ máy khác không, gửi kèm mốc đã biết để khỏi tải lại ảnh khi không đổi.
 * Ảnh khách đặt trước khi đăng nhập chỉ được đưa lên khi tài khoản chưa có ảnh nền.
 */
export function BackgroundSync() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const background = useBackground();
  const record = background?.record;
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const accountId = accountQuery.data?.id ?? null;
  const sameAccount = Boolean(record && accountId !== null && record.accountId === accountId);
  const pushing = sameAccount && Boolean(record?.dirty);

  const remote = useQuery(
    trpc.cfopAccount.background.get.queryOptions(
      { knownUpdatedAt: sameAccount ? (record?.syncedUpdatedAt ?? null) : null },
      { enabled: accountId !== null && record !== undefined && !pushing, retry: false, staleTime: 30_000 }
    )
  );
  const save = useMutation(trpc.cfopAccount.background.save.mutationOptions());
  const remove = useMutation(trpc.cfopAccount.background.remove.mutationOptions());

  const busy = useRef(false);
  const missed = useRef(false);
  const failedRevision = useRef<number | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (accountId === null || !record) return;
    if (busy.current) {
      missed.current = true;
      return;
    }

    const markSynced = (revision: number, updatedAt: number | null) =>
      writeBackground(current => ({
        ...current,
        accountId,
        syncedUpdatedAt: updatedAt,
        // Người dùng đổi ảnh lần nữa trong lúc đang đẩy: giữ dirty để đẩy tiếp bản mới.
        dirty: current.revision === revision ? false : current.dirty,
      }));

    const adopt = async (updatedAt: number | null, image: string | null) => {
      const blob = image ? dataUrlToBlob(image) : null;
      const palette = blob ? await paletteFromBlob(blob) : null;
      await writeBackground(current => ({
        blob,
        palette,
        accountId,
        syncedUpdatedAt: updatedAt,
        dirty: false,
        revision: current.revision + 1,
      }));
    };

    const push = async (current: BackgroundRecord) => {
      if (failedRevision.current === current.revision) return;
      try {
        if (current.blob) {
          const result = await save.mutateAsync({ image: await blobToDataUrl(current.blob) });
          if (!result) throw new Error("background.save returned nothing");
          await markSynced(current.revision, result.updatedAt);
        } else {
          await remove.mutateAsync();
          await markSynced(current.revision, null);
        }
      } catch {
        // Không thử lại liên tục cùng một bản; lần đổi ảnh sau hoặc lần mở trang sau sẽ thử lại.
        failedRevision.current = current.revision;
        toast.error(t("settings.background.syncFailed"));
      }
    };

    const run = async () => {
      if (record.accountId === accountId && record.dirty) return push(record);
      const data = remote.isSuccess ? remote.data : null;
      // Máy chủ cũ chưa có thủ tục này (hoặc trả rỗng): coi như chưa biết, không làm gì.
      if (!data) return;
      if (record.accountId !== accountId) {
        if (data.updatedAt === null && record.accountId === null && record.blob) {
          // Ảnh đặt lúc chưa đăng nhập, tài khoản chưa có ảnh: đưa ảnh này lên tài khoản.
          await writeBackground(current => ({ ...current, accountId, dirty: true, revision: current.revision + 1 }));
          return;
        }
        await adopt(data.updatedAt, data.image);
        return;
      }
      if (data.updatedAt === null) {
        if (record.syncedUpdatedAt !== null) await adopt(null, null);
        return;
      }
      if (data.updatedAt !== record.syncedUpdatedAt && data.image) await adopt(data.updatedAt, data.image);
    };

    busy.current = true;
    void run().finally(() => {
      busy.current = false;
      // Có thay đổi đến trong lúc đang chạy thì xem lại một lượt.
      if (missed.current) {
        missed.current = false;
        setTick(value => value + 1);
      }
    });
    // save/remove/t đổi danh tính mỗi lần render; chỉ chạy lại khi dữ liệu thật sự đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, record, remote.data, remote.isSuccess, tick]);

  return null;
}
