import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { COMP_COMPETITOR_NAME_MAX, COMP_NAMES_PER_CALL } from "@shared/groupComp";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { Users } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

const splitNames = (text: string) => text.split(/[\n,;]/).map(name => name.trim()).filter(Boolean);

/** Thêm người thi: gõ mỗi dòng một tên, hoặc lấy tên thành viên của nhóm. Người thi không cần tài khoản. */
export function AddCompetitorsDialog({ compId, groupId, existing, onClose }: {
  compId: number;
  groupId: number;
  existing: readonly string[];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const members = useQuery(trpc.groups.members.queryOptions({ groupId }, { staleTime: 60_000 }));
  const add = useMutation(trpc.groupComps.addCompetitors.mutationOptions({
    onSuccess: result => {
      toast.success(t("groupComp.add.done", { count: result.added }));
      void queryClient.invalidateQueries(trpc.groupComps.pathFilter());
      onClose();
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const names = splitNames(text);
  const tooLong = names.some(name => name.length > COMP_COMPETITOR_NAME_MAX);
  const ready = names.length > 0 && names.length <= COMP_NAMES_PER_CALL && !tooLong;
  const addMembers = () => {
    const taken = new Set([...existing, ...names].map(name => name.toLocaleLowerCase("vi")));
    const fresh = (members.data ?? [])
      .map(row => row.person.displayName.slice(0, COMP_COMPETITOR_NAME_MAX).trim())
      .filter(name => name && !taken.has(name.toLocaleLowerCase("vi")))
      .slice(0, Math.max(0, COMP_NAMES_PER_CALL - names.length));
    setText([...names, ...fresh].join("\n"));
  };
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("groupComp.add.title")}</DialogTitle>
          <DialogDescription>{t("groupComp.add.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (ready) add.mutate({ compId, names });
          }}
        >
          <div className="flex flex-col gap-3 px-4 sm:px-6">
            <Field id="comp-names" label={t("groupComp.add.names")}>
              <Textarea id="comp-names" rows={7} value={text} onChange={event => setText(event.target.value)} />
            </Field>
            <Button type="button" variant="soft" size="sm" className="self-start" disabled={!members.data?.length} onClick={addMembers}>
              <Users className="text-base" aria-hidden="true" />
              {t("groupComp.add.members")}
            </Button>
            {tooLong || names.length > COMP_NAMES_PER_CALL ? <p className="m-0 text-xs text-danger">{t("groupComp.add.invalid")}</p> : null}
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={add.isPending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={add.isPending} disabled={!ready}>
              {t("groupComp.add.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
