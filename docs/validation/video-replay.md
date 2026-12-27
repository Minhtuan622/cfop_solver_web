# Reconstructed cube + video clock

The standalone result and linked Timer preview share a reconstructed cube
viewer. The linked initial state comes from the saved scramble and the
selected holding orientation; standalone reconstruction may infer the
scramble from its own output. Neither viewer claims that the stickers shown
were measured from the image.

- The default net follows the source clock, displaying the state after the
  last completed logged token. A positive interval displays its preceding
  state; no interpolation of physical turn or hand movement is invented.
- Distinct point marks may drive this draft cursor but do not measure
  duration. Tied end marks, overlaps, reversed/nonfinite marks or unavailable
  source clock disable synchronization: the viewer instead uses explicit
  selected token boundaries. Initial state and completed state follow the
  same bounded session replay. Changing video, orientation or moves updates
  the reconstruction; the original footage and Timer record are untouched.
- Optional 3D uses the existing lazily loaded cube guide in seek mode (no
  artificial turn animation) and falls back to 2D if the model cannot load.
  Previous/next move controls seek the attached video, or select states when
  no clock is available. With a point mark at zero the previous physical
  state is not available in that video clock.
- The clock is a draft review aid, not reviewed phase timing. Metric and
  reference-solve confirmation from earlier changes are unchanged.

Validation uses controlled cursor tests, actual route/player time events, and
a synthetic browser fixture with manually entered known point marks. It does
not establish recognition reliability or physical pause/rotation accuracy.
