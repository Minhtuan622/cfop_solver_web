# CFOP JSON report: coordinate frame

The existing `cfop-solver-studio/report@1` download keeps its original fields:
`totalMoves`, `algorithm`, `opening`, `last_layer`, `phases`, and `trace`
(and export timestamp). It uses the notation displayed in the solution report.

When a Cross colour is specified, the downloaded phase `state_after` and
trace `state` stickers now use the same held Cross-down frame as the move
notation. Colour letters remain the existing studio colour mapping. The
optional `coordinateFrame` object identifies `notation` and `stickerStates`
as `held-cross-down`, the selected `crossColor`, and the `setupRotation`
from the usual white-up/green-front scramble grip. Setup rotation is not an
execution move. Opening telemetry, phase identifiers, move indices and counts
are not renamed or changed.

Unspecified-frame studio exports retain the old field set and state
coordinates. Old held reports without the metadata may instead contain
studio-frame state snapshots with held-frame moves; do not infer an exact
frame for those files without the original context. This change only aligns
new downloads, not stored files, playback or share links.

Regression tests replay both Cross and XCross results produced by the Rust/WASM
engine for all six Cross colours, checking every downloaded trace state,
simplified phase state and full algorithm in the held frame.
