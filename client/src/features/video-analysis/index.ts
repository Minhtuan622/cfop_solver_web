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
export { DEFAULT_FLAG_THRESHOLD, RECOGNITION_GATE, scoreReconstruction, summarizeScores } from "./lib/reconstructionMetrics";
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
