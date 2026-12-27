# D3/D4 storage candidate — CI REVIEW ONLY, DO NOT MERGE/DEPLOY

Consolidated storage, provider recovery and privacy guard on exact #609 head 3c04720dc9e85c9245a940fe5d99a83ae50b5eb1 (tree f4b7278d6ae9e86f9abc7a5605d1ce251c4a1914), including D1/D2/D5. No public ranked route, worker, real rating authority, score writer, staff review bypass or Elo mutation. All consent/ticket actions remain isolated repository primitives.

## Migration gate

Existing 0068 award migration, snapshot and journal prefix are unchanged. 0069 adds InnoDB singleton guard (seed 1), queue (one row/account, unique request), offers (unique proposal, unique consent intent); 0070 adds ticket (unique offer/intent/room), nullable account/offer references and permanent room fence. SQL only creates ranked tables/indexes/FKs and constant guard seed, no destructive or old-table DML. Static old-table equality, lineage and SQL whitelist verified. Actual Drizzle Kit 0.31.11 independently generated 0069/0070 with exact table metadata and SQL statement equivalence (except explicit InnoDB and constant guard seed); no further delta on this base. No production migration attempted. Regenerate on latest schema if another migration lands.

GitHub CI provisions mysql:8.4 with loopback cfop_test, TEST_DATABASE_URL. Existing suite now refuses any other URL; fails in GitHub Actions if missing; fresh disposable DB required, no production tunnels. First migrate 0000–0068 in temporary manifest, seed fixture accounts/group competition/result and casual room/member, then migrate full chain and assert legacy rows unchanged. Run existing nine concurrency regressions plus fifteen ranked scenarios: concurrent joins/reservations, two consent/promote workers and outsider denial/fence, cancel and expiry races/stale generation, slow rating read and changed block, late issuance rollback, deletion/privacy; failed authority cancel/accept, early/due expiry and stale generation, ticketed replay, block-first and promotion-first lock barriers/unblock; unpromoted exact expiry/replay, stale generation, promoted fence protection, bounded batch starvation. Verify all execute on actual MySQL (not skipped), exact migration chains, schema generation, typecheck/build/e2e and real lock/FK behavior. Combined review on this exact base passed isolated verified MySQL 8.4 populated upgrade and 20/20 cases, zero skipped; repeated migration left journal/queue/ticket counts unchanged. Targeted strict TypeScript 7.0.2 source and integration tests passed. Require actual full CI, zero SQL cases skipped. This is evidence of the covered invariants, not public ranked or production readiness.

**A dedicated CI-only non-mergeable Draft may be considered only after owner review and Railway preview isolation confirmed. Do not merge or deploy this candidate.** railway.json calls scripts/start.mjs, which always migrates; no branch guard. Draft status does not prevent preview deployment to shared DB. Review backup/restore, actual allocated volume (especially Free), partial DDL recovery, non-destructive rollback and isolated capacity. Ordinary casual queries now reference ticket fence, so do not run these binaries against old schema; never rollback to pre-fence code once an actual promoted room exists. No promoted production data from this work.

## Runtime protocol and remaining blockers

All ranked writers acquire singleton guard first, then exact offer/queue rows, account IDs ascending and current room/member/block/activity/rating rows. Re-read clock after constraints, recheck consent deadline after room/member inserts; rollback on late issuance. Atomic queue reservation, both accepts, stable intent, unique unfinalized ticket and exactly two new room seats. Never trust browser identity/rating/time/scramble; context is future authenticated CFOP session. Expiry/cancel only exact generations; incomplete snapshot never blind requeue. Account deletion cascades queue/offer and nulls deleted identifying refs; surviving room fence retained. Existing casual find/list/history and direct start/finish/submit/roster/delete/rematch exclude fenced rooms.

Not safe to launch: current casual create/rematch split room/member and join locks room first. READ COMMITTED absent-row reads do not exclude a waiting casual writer after promotion. Block/unblock now acquire shared guard FIRST before existing edge mutation (see below). Need same boundary in all player membership-increasing and abort paths, atomic create/rematch, eligibility recheck and actual two-connection barriers. Account lock/delete and post-promotion block must void affected rank without fake result. D3 pending cancellation/expiry provider-failure recovery now uses a new guarded transaction after rollback, exact generations and no blind requeue (see below); if recovery itself fails, explicit bounded retry/error handling remains necessary. Ticket intent/expiry/abort and surviving orphaned room cleanup required. D5 still needs durable void/round/result writer, server scramble worker, auth and rollback/deadline tests; D1 independent exact-result staff review, immutable finalization and unique ledger, played-day cap, cooldown/abuse/appeal and retention; no public competition claim before those and real MySQL verification.

### Provider-failure recovery (review-only)

Normal transition takes the singleton guard first. If an explicit cancellation or internal expiry fails, await transaction rejection/rollback, then start a separate guarded transaction with fresh offer/queue reads and server clock, no rating/constraint provider. D2 incomplete-snapshot release closes only exact still-reserved generations; no automatic requeue without validation. A cancellation after consent is not a ranked room abort. If recovery also fails, propagate both errors; no false success. Fault-injection MySQL tests cover authority throw after a real SQL read, outsider/accept rejection, exact stale generation, half-open expiry, and terminal replay. Remaining shared casual membership lock ordering, durable void/ledger, user-visible recovery UX and production gates remain.


### Shared privacy lock slice (review-only)

The singleton guard is now a common helper. Ranked writers acquire it before
queue/offer/account/room reads; block/unblock acquire it as the first lock of
their existing write transaction, before deleting follows/friendships/requests
or inserting/deleting the block. No added account/room lock or inversion of
existing social-edge ordering. A missing seed disables ranked (ranked writer
throws), but privacy write need not reject because no ranked operation can
safely proceed; migration/table must be present. Block remains available
regardless of consent/ticket. If privacy block wins, later promotion sees it
and denies. If promotion wins, later block succeeds, fence remains, no host
powers or rating. This latter case still requires future active ranked abort/
void processing before any real play: never deny a privacy block to keep a
match. No extra network calls under guard, but measure shared-lock latency
before enabling. Real MySQL barrier test intentionally locks a follow row
on another connection, verifies guard already held with NOWAIT while the
block row is absent, then releases edge and confirms promotion denied. Second
case pauses ranking authority with guard held; block waits then succeeds.
Unblock serializes and preserves behavior. Existing casual writers remain
unchanged: do not invert room-first join into room→guard; design atomic
create/rematch/membership and explicit held-ranked rejection/cancellation
UX before adding guard-first there. No public ranked endpoint or migration.


### Bounded unpromoted consent expiry (review-only; no scheduler)

D3 consent intent is not a D4 ranked ticket. Once both players consent, a
worker may attempt promotion before the half-open offer deadline. If no
durable ticket exists when deadline passes, the internal targeted expiry or
bounded sweep (1–50) acquires the singleton guard first, then exact offer
rows and seat generations. Query excludes any matching ticket by intent or
offer ID before limit; helper checks again under guard, so old promoted
holds cannot starve due unpromoted intents. Preserve unique consent intent
ID for idempotent terminal expiry; set only offer state expired and cancel
only still-reserved matching request/generation/offer rows. Do not requeue
without fully validated fresh request; explicit rejoin creates new generation.
No score, DNF, room, ticket, Elo or reviewer mutation. Multiple expiry workers
and promotion share guard. Durable promoted ticket is protected regardless
of deadline; no deletion/finish/unfence. Corruption fails closed and sweep
reports unavailable; no speculative recovery. Tests cover stale seats,
exact deadline and promotion races, protected ticket, bounded oldest-first
progress. There is no background scheduler/public route. Promoted room
abort/void and surviving room/account cleanup remain separate durable
lifecycle work before launch. No migration in this slice.


### Shared casual-player membership exclusion (private prototype)

Actual race reproduced: ranked promotion held singleton guard; existing
casual create/player join waited for account FK locks, then both succeeded
after promotion, causing overlapping active player rooms. Now casual
create/rematch acquire shared guard FIRST and atomically commit room +
membership; player join takes guard before existing room lock, player-role
increase does likewise. Check for an already promoted active ranked ticket
under guard before adding a player. Queued/unpromoted consent holds do not
block ordinary casual entry; if casual wins, existing ranked revalidation
denies promotion. If rank wins, explicit DB-only ActiveRankedPlayerRoomError
prevents a new player membership; spectator entry stays allowed. Rematch
checks whole copied player roster and fails atomically, never drops a
member silently. Finished historical room role edits do not create active
overlap. Existing player idempotent join, capacity, ordinary leave/finish,
spectator/moderator remain unchanged. No new DDL.

No public-ranked runtime or UX policy activation: future router must map
the explicit conflict and product must approve user-facing leave/abort
behavior; do not surface a generic internal error as a final public flow.
Rank guard is first in all participating writers, no room→guard inversion;
ranked/guarded writers serialized, existing room/member locks retained.
Non-guard account deletion/lock/other room mutations may still race or
deadlock; fail transaction and use bounded retry, coordinate incident
void/cleanup before launch. Guarded casual create/rematch are new atomic
transactions; measure lock latency and verify real concurrency before
any deployment. Actual isolated tests cover both winner orders with
barriers, rematch whole-transaction denial, spectator-to-player denial
and original casual capacity/rematch/room behavior.
