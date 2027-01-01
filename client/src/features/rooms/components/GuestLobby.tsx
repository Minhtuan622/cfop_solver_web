import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Field } from "@/components/ui/StudioUI";
import { Swords } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";
import { roomCodeFrom } from "../lib/roomPrefs";

/** Sảnh của khách: vào phòng Multiplayer bằng mã, còn tạo phòng và thi đấu thì đăng nhập. */
export function GuestLobby({ onOpenRoom }: { onOpenRoom: (code: string) => void }) {
  const { t } = useLanguage();
  const [code, setCode] = useState("");
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <section data-theme="light" className="rounded-card bg-tile-yellow p-5 text-on-tile-light sm:p-7">
        <h2 className="mb-2 font-display text-2xl font-bold tracking-tight">{t("rooms.guest.lobbyTitle")}</h2>
        <p className="mb-5 mt-0 text-sm">{t("rooms.guest.lobbyHint")}</p>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={form => {
            form.preventDefault();
            onOpenRoom(code);
          }}
        >
          <Field id="guest-join-code" label={t("rooms.lobby.codeLabel")} required className="min-w-24 flex-1">
            <Input
              className="uppercase tracking-wide"
              id="guest-join-code"
              required
              minLength={4}
              value={code}
              onChange={input => setCode(roomCodeFrom(input.target.value))}
              placeholder="ABC123"
            />
          </Field>
          <Button type="submit" variant="primary" size="md" className="mb-px shrink-0">
            {t("rooms.lobby.join")}
          </Button>
        </form>
      </section>
      <section className="rounded-card bg-surface px-4 py-5 text-center sm:px-6 sm:py-8">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <Swords className="text-2xl" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-lg font-semibold tracking-tight">{t("rooms.signIn.title")}</h2>
        <p className="mx-auto mb-0 mt-1 max-w-sm text-sm text-muted">{t("rooms.signInHint")}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={requestSignIn} className={buttonClass("primary", "md")}>
            {t("account.signIn")}
          </button>
        </div>
      </section>
    </div>
  );
}
