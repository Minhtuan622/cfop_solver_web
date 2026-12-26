import { Camera, Dices, PencilSquare, Play, RotateCcw } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
import { PanelHeader, PillTextarea, Surface } from "@/components/ui/DesignSystem";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { ScrambleKeypad } from "./ScrambleKeypad";
import { Field, StatusFeedback } from "@/components/ui/StudioUI";
import { ReportProblemLink } from "@/components/common/ReportProblemLink";
import { CameraScanner } from "./CameraScanner";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CubeValidation } from "@/lib/solverRuntime";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import type { RecentCubeState } from "../lib/recentStates";
import { stateMessage } from "../lib/stateMessage";
import { SolverDetails } from "./SolverDetails";
import { SolverRecentStates } from "./SolverRecentStates";
import type { SolverInputMode, SolverKind } from "./SolverToolbar";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormControls";
import { buttonClass } from "@/components/ui/Button";

export type SolverInputPanelProps = {
  solverKind: SolverKind;
  mode: SolverInputMode;
  value: string;
  loading: boolean;
  status: string;
  error: string;
  stateValidation: CubeValidation | null;
  recentStates: RecentCubeState[];
  onValueChange: (value: string) => void;
  onStateEdit: (state: string) => void;
  onRandomScramble: () => void;
  onSolve: () => void;
  onCancel: () => void;
  onSelectRecentState: (state: RecentCubeState) => void;
  onRemoveRecentState: (id: string) => void;
  onCameraState: (state: string) => void;
  advancedOptions?: ReactNode;
  onResetDefaults?: () => void;
  hideCamera?: boolean;
  stateExtras?: ReactNode;
  statePainter?: ReactNode;
  scramblePlaceholder?: string;
  /** Chữ trên nút giải (mặc định "Tìm cách giải"). */
  solveLabel?: string;
  /** Gợi ý dưới bảng tô màu (mặc định "Tô đủ sáu mặt rồi bấm Tìm cách giải"). */
  stateHint?: string;
  /** Nút quét camera nổi bật hơn (dùng ở luồng người mới). */
  cameraProminent?: boolean;
  /** Trang ghi nhớ BLD: bỏ tiêu đề thẻ, khối đúng thì không báo, nút chính nằm ngay dưới bảng tô. */
  focused?: boolean;
  /** Máy tính, chế độ tô màu: bảng tô bên trái, trạng thái và các nút ở cột phải để không phải cuộn. */
  split?: boolean;
  /** Điện thoại: hiện bàn phím nước xoay R U F L D B dưới ô scramble (chỉ khối 3×3). */
  moveKeypad?: boolean;
  /**
   * Điện thoại, chế độ tô màu: các thao tác phụ (khối ngẫu nhiên, camera, Smart Cube, về khối đã giải,
   * khối gần đây, dán chuỗi) gom vào bảng trượt do trang mở bằng nút ⋯.
   */
  compactMenu?: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onTryRandom: () => void;
    onResetSolved: () => void;
  };
};

export function SolverInputPanel({
  solverKind,
  mode,
  value,
  loading,
  status,
  error,
  stateValidation,
  recentStates,
  onValueChange,
  onStateEdit,
  onRandomScramble,
  onSolve,
  onCancel,
  onSelectRecentState,
  onRemoveRecentState,
  onCameraState,
  advancedOptions,
  onResetDefaults,
  hideCamera = false,
  stateExtras,
  statePainter,
  scramblePlaceholder,
  solveLabel,
  stateHint,
  cameraProminent = false,
  moveKeypad = false,
  compactMenu,
  focused = false,
  split = false,
}: SolverInputPanelProps) {
  const { t } = useLanguage();
  const [cameraOpen, setCameraOpen] = useState(false);
  const solving = solverKind === "bld";
  const solveText = solveLabel ?? t("input.solve");
  const compact = Boolean(compactMenu) && mode === "state";
  const phone = useMediaQuery("(max-width: 767px)");
  const [systemKeyboard, setSystemKeyboard] = useState(false);
  const keypad = moveKeypad && phone && !systemKeyboard;

  const solveStateButton = (
    <button
            type="button"
            disabled={
              !value.trim() || (mode === "state" && !stateValidation?.valid)
            }
            onClick={onSolve}
            className={cn(
              "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-primary text-on-primary hover:bg-primary-hover px-6 py-3 text-base w-full mt-4",
              !focused && "sm:mt-6"
            )}
          >
            <Play className="text-lg mr-1" aria-hidden="true" />
            {solving ? t("home.buildMemo") : solveText}
          </button>
  );

  return (
    <Surface>
      {/* Trang giải từng bước đã có tiêu đề "Tô màu" phía trên. */}
      {compact || focused || (split && mode === "state") ? null : (
      <PanelHeader
        className="px-4 pt-4 pb-1 sm:px-6 sm:pt-6 sm:pb-2"
        icon={<PencilSquare />}
        title={
          mode === "scramble"
            ? t("home.inputTitle.scramble")
            : t("home.inputTitle.state")
        }
      />
      )}

      <div className={cn("px-4 pb-4 sm:px-6 sm:pb-6", compact && "pt-4", (focused || (split && mode === "state")) && "pt-4 sm:pt-6",
        split && mode === "state" && "lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:grid-rows-[repeat(5,auto)_1fr] lg:items-start lg:gap-x-8 lg:[&>*]:col-start-2 lg:[&>*]:!mt-0 lg:[&>*]:mb-3 lg:[&>[data-net]]:col-start-1 lg:[&>[data-net]]:row-span-6 lg:[&>[data-net]]:row-start-1 lg:[&>button]:-order-1")}>
        {solving ? (
          <p className="mt-0 mb-4 text-sm text-muted">
            <strong className="text-ink">Buffer UF (C)</strong> · UBL (A)
          </p>
        ) : null}

        {mode === "scramble" ? (
          <div className="flex flex-col md:flex-row gap-4 items-stretch">
            <div className="grow">
              <label htmlFor="home-scramble" className="sr-only">
                {t("home.scrambleField")}
              </label>
              <PillTextarea
                id="home-scramble"
                value={value}
                onChange={event => onValueChange(event.target.value)}
                onSubmit={() => {
                  if (!loading && value.trim()) onSolve();
                }}
                placeholder={scramblePlaceholder ?? t("home.scramblePlaceholder")}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="characters"
                enterKeyHint="go"
                // Đang dùng bàn phím nước xoay thì chạm vào ô không bật bàn phím máy che mất nửa màn hình.
                inputMode={keypad ? "none" : "text"}
                className="md:h-full"
              />
              {keypad ? <ScrambleKeypad value={value} onChange={onValueChange} disabled={loading} /> : null}
              {moveKeypad && phone ? (
                <Button
                  variant="link"
                  size="sm"
                  type="button"
                  className="mt-1 p-0 no-underline"
                  onClick={() => setSystemKeyboard(current => !current)}
                >
                  {systemKeyboard ? t("home.keypad.useKeypad") : t("home.keypad.useSystem")}
                </Button>
              ) : null}
            </div>
            {loading ? (
              <div className="flex gap-2">
                <div
                  className={`${buttonClass("primary", "plain")} px-6 py-4 grow`}
                  role="status"
                  aria-live="polite"
                >
                  <Spinner className="mr-2 inline-block size-3.5 align-[-0.125em]" />
                  {status || t("home.preparing")}
                </div>
                <Button
                  variant="danger"
                  size="md"
                  type="button"

                  onClick={onCancel}
                  aria-label={t("home.cancelSolver")}
                >
                  {t("home.cancelSolver")}
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                className="px-6 py-4"
                type="button"
                disabled={!value.trim()}
                onClick={onSolve}
              >
                <Play className="text-lg mr-1" aria-hidden="true" />
                {solving ? t("home.buildMemo") : solveText}
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Điện thoại: cách cầm phải đọc trước khi tô, dòng gợi ý phía dưới bị ẩn ở khổ này. */}
            {stateHint ? <p className="mt-0 mb-3 text-sm text-muted sm:hidden">{stateHint}</p> : null}
            <div data-net>{statePainter}</div>
            {focused && !loading ? solveStateButton : null}
            <div className={cn("mt-3 sm:mt-4", focused && stateValidation?.valid && "hidden")}>
              <StatusFeedback
                tone={
                  !stateValidation
                    ? "secondary"
                    : stateValidation.valid
                      ? "success"
                      : "danger"
                }
              >
                {stateValidation?.valid
                  ? `✓ ${stateMessage(stateValidation, t, value)}`
                  : stateValidation
                    ? stateMessage(stateValidation, t, value)
                    : t("home.waitingValidation")}
              </StatusFeedback>
            </div>
          </>
        )}

        {mode === "scramble" ? (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button
              variant="soft"
              size="sm"
              type="button"

              onClick={onRandomScramble}
              disabled={loading}
            >
              <Dices className="text-base mr-1" aria-hidden="true" />
              {t("home.randomScramble")}
            </Button>
            {onResetDefaults && !solving ? (
              <Button
                variant="link"
                size="sm"
                className="p-0 no-underline"
                type="button"

                onClick={onResetDefaults}
              >
                {t("home.resetOptions")}
              </Button>
            ) : null}
            {hideCamera ? null : (
              <Button
                variant="link"
                size="sm"
                className="p-0 no-underline"
                type="button"
                onClick={() => setCameraOpen(true)}
              >
                <Camera className="text-base mr-1" aria-hidden="true" />
                {t("home.cameraScan")}
              </Button>
            )}
          </div>
        ) : compact ? null : (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            {focused ? null : <span className="text-sm text-muted max-sm:hidden">{stateHint ?? t("home.stateHint")}</span>}
            <Button
              variant={cameraProminent ? "soft" : "link"}
              size="sm"
              className={cameraProminent ? undefined : "p-0 no-underline"}
              type="button"
              onClick={() => setCameraOpen(true)}
            >
              <Camera className="text-base mr-1" aria-hidden="true" />
              {t("home.cameraScan")}
            </Button>
            {stateExtras}
          </div>
        )}

        {mode === "state" && !compact ? (
          <>
            <SolverRecentStates
              states={recentStates}
              onSelect={onSelectRecentState}
              onRemove={onRemoveRecentState}
            />
            <SolverDetails summary={t("home.pasteState")} className="mt-4">
              <Field id="home-paste-state" label={t("home.stateField")}>
                <Textarea
                  id="home-paste-state"
                  value={value}
                  onChange={event =>
                    onStateEdit(
                      event.target.value.replaceAll(/\s/g, "").toUpperCase()
                    )
                  }
                  spellCheck={false}
                  className="font-mono"
                  rows={3}
                />
              </Field>
            </SolverDetails>
          </>
        ) : null}

        {advancedOptions ? <div className="mt-4">{advancedOptions}</div> : null}

        {compact && compactMenu ? (
          <OptionsSheet open={compactMenu.open} onOpenChange={compactMenu.onOpenChange} title={t("home.inputTitle.state")}>
            <OptionsGroup title={t("solverWizard.menu.input")}>
              <OptionsRow
                icon={<Dices aria-hidden="true" />}
                label={t("solverWizard.tryRandom")}
                onClick={() => {
                  compactMenu.onOpenChange(false);
                  compactMenu.onTryRandom();
                }}
              />
              <OptionsRow
                icon={<Camera aria-hidden="true" />}
                label={t("home.cameraScan")}
                onClick={() => {
                  compactMenu.onOpenChange(false);
                  setCameraOpen(true);
                }}
              />
              {stateExtras}
              <OptionsRow
                icon={<RotateCcw aria-hidden="true" />}
                label={t("otherPuzzles.state.reset")}
                onClick={() => {
                  compactMenu.onOpenChange(false);
                  compactMenu.onResetSolved();
                }}
              />
            </OptionsGroup>
            {recentStates.length ? (
              <OptionsGroup title={t("solverWizard.menu.recent")}>
                <SolverRecentStates
                  states={recentStates}
                  onSelect={next => {
                    compactMenu.onOpenChange(false);
                    onSelectRecentState(next);
                  }}
                  onRemove={onRemoveRecentState}
                />
              </OptionsGroup>
            ) : null}
            <OptionsGroup title={t("home.pasteState")}>
              <Field id="home-paste-state" label={t("home.stateField")}>
                <Textarea
                  id="home-paste-state"
                  value={value}
                  onChange={event =>
                    onStateEdit(event.target.value.replaceAll(/\s/g, "").toUpperCase())
                  }
                  spellCheck={false}
                  className="font-mono"
                  rows={3}
                />
              </Field>
            </OptionsGroup>
          </OptionsSheet>
        ) : null}

        <Dialog open={cameraOpen} onOpenChange={setCameraOpen}>
          <DialogContent>
            <DialogHeader>
              <div>
                <DialogTitle>{t("home.cameraScan")}</DialogTitle>
                <DialogDescription>{t("home.cameraScanHint")}</DialogDescription>
              </div>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
              {cameraOpen ? (
                <CameraScanner
                  onState={state => {
                    onCameraState(state);
                    setCameraOpen(false);
                  }}
                />
              ) : null}
            </div>
          </DialogContent>
        </Dialog>

        {error ? (
          <div className="mt-4">
            <StatusFeedback tone="danger" title={t("home.solverFailed")} action={<ReportProblemLink context="solver" />}>
              {error}
            </StatusFeedback>
          </div>
        ) : null}

        {mode === "state" && loading ? (
          <div className="flex gap-2 mt-6">
            <div
              className={`${buttonClass("primary", "plain")} px-6 py-3 text-base grow`}
              role="status"
              aria-live="polite"
            >
              <Spinner className="mr-2 inline-block size-3.5 align-[-0.125em]" />
              {status || t("home.preparing")}
            </div>
            <Button
              type="button"
              variant="danger"
              size="plain"
              className="px-6 py-3 text-base"
              onClick={onCancel}
              aria-label={t("home.cancelSolver")}
            >
              {t("home.cancelSolver")}
            </Button>
          </div>
        ) : mode === "state" && !focused ? (
          solveStateButton
        ) : null}
      </div>
    </Surface>
  );
}
