# Local video loading and cancellation

Both independent video analysis and the linked Timer preview read a local Blob.
Neither uploads a clip. The browser may expose only a generic media error: a
.mov file or a MIME type does not identify the actual codec, and a failed
decode does not prove HEVC incompatibility. Suggest local H.264 MP4 or VP8/VP9
WebM export, not a third-party converter.

- Metadata must establish a positive finite duration. A browser-recorded WebM
  may initially report Infinity; a seek is attempted, but only a finite
  positive duration reported by the browser is accepted. No invented length.
- Metadata, first decoded frame and each seek have an 8 s waiting limit;
  duration discovery after an Infinity result has a separate 8 s limit.
  The 60 s clip limit is unchanged. These are failure-detection limits, not
  claimed end-to-end performance.
- Cancel aborts a pending metadata probe, FPS measurement, initial decode and
  frame seek. The FPS sample retains the existing 1.5 s limit and 30 fps
  default. Each pending operation cleans up events, timers and Blob URLs.
- A failed standalone preflight returns to file selection; if metadata was
  readable but automatic recognition stalls, manual review remains available.
  A linked review keeps the exact Timer record without editing it or the
  standalone draft. Retry or select a new file. None of these errors is proof
  of a recognition failure rate.

Validation: controlled event tests simulate synchronous load, abort, timeout,
unknown duration, Infinity→finite duration and seek stalls. Route tests
exercise user cancel and retry and verify no history or linked-draft changes.
A corrupt-file browser E2E tests detection and return to selection. These
are synthetic failure fixtures, not real-video accuracy evidence.
