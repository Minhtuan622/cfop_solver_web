export { FACELETS, faceletIndex, layerTurnFor } from "./lib/moveGeometry";
export type { Axis, Face, Facelet, LayerTurn, Vec3 } from "./lib/moveGeometry";
export { alignMoveSequences, countAlignmentErrors } from "./lib/moveSequence";
export type { AlignmentOp } from "./lib/moveSequence";
export {
  checkReconstruction,
  findLabelProblems,
  labelMoveSchema,
  MOVE_TOKEN_PATTERN,
  reconstructedMoveSchema,
  solveStartState,
  videoLabelSchema,
  videoReconstructionSchema,
} from "./lib/reconstruction";
export type {
  LabelMove,
  LabelProblem,
  ReconstructedMove,
  ReconstructionCheck,
  VideoLabel,
  VideoReconstruction,
} from "./lib/reconstruction";
export { DEFAULT_FLAG_THRESHOLD, RECOGNITION_GATE, scoreMissingPrediction, scoreReconstruction, summarizeScores } from "./lib/reconstructionMetrics";
export type { ReconstructionScore, ScoreSummary } from "./lib/reconstructionMetrics";
export {
  createRandom,
  createSyntheticLabel,
  planTimeline,
  randomMoveScramble,
  randomRenderSettings,
} from "./lib/syntheticPlan";
export type { Random, SolutionPhase, SolveSpeed, SyntheticLabelInput, SyntheticRenderSettings } from "./lib/syntheticPlan";
export { createRecordedLabel, renderRecordingKit, scrambleNetSvg } from "./lib/recordingKit";
export type { KitItem, RecordingKitOptions } from "./lib/recordingKit";
export { muxWebm } from "./lib/webmMuxer";
export type { EncodedVideoFrameData, WebmVideoTrack } from "./lib/webmMuxer";
export { VideoPlayer, MAX_VIDEO_SECONDS } from "./components/VideoPlayer";
export type { VideoPlayerHandle } from "./components/VideoPlayer";
export { MovePad } from "./components/MovePad";
export { EMPTY_SESSION, MAX_SESSION_MOVES, compactInferredScramble, manualSessionSchema, scrambleProblem, sessionIssues, sessionReducer, sessionFromReconstruction, toReconstruction, viewSession, BLOCKING_ISSUES } from "./lib/manualSession";
export type { ManualSession, SessionAction, SessionIssue } from "./lib/manualSession";
export { parseMoveInput } from "./lib/moveInput";
export { clearVideoDraft, isEmptyDraft, readVideoDraft, writeVideoDraft } from "./lib/sessionDraft";
export type { VideoDraft } from "./lib/sessionDraft";
export { sessionToHistoryEntry } from "./lib/historyAdapter";
export { YouTubePlayer } from "./components/YouTubePlayer";
export { RecorderPanel } from "./components/RecorderPanel";
export { parseYouTubeId } from "./lib/youtubeLink";
export { ColorPalette, fitCubePose, sampleVisibleStickers } from "./reader";
export type { CubePose, FrameImage, StickerSample } from "./reader";
export { FLAG_BELOW, isFlagged, nextFlaggedIndex } from "./lib/flaggedMoves";
export { decodeShareHash, encodeShareHash } from "./lib/shareLink";
export { ChooseVideo } from "./components/ChooseVideo";
export { SolveResult } from "./components/SolveResult";
export { ManualEditor } from "./components/ManualEditor";
export { groupMovesByPhase } from "./lib/phaseGroups";
export { detectFps, probeDurationMs } from "./lib/detectFps";

export { KnownSolveVideoPreview } from "./components/KnownSolveVideoPreview";

export { VideoReplayPanel } from "./components/VideoReplayPanel";
