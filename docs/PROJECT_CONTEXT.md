# 0.12.51.1 hotfix — current release

0.12.51.1 — Highway detection hotfix / popup previews / compact setup
Base: 0.12.51 community beta, no minimap. Four-part manifest version for safe upgrade.

FIXED
- Highway installer and Settings shortcut handler moved inside the recorder scope owning Canyon mode and editor state. The original handler could throw ReferenceError: mode is not defined on telemetry processing. Highway remains a separate observer and capture; Canyon detector, timing engine and geometry unchanged.
- Popup preference changes include normalized Ready/Analysis positions and survive Done, independently of car HUD presets.

CHANGED
- Pop-up Windows settings show a draggable on-screen design preview for Race Notification or Run Analysis launcher. Select either preview or change its own controls; opacity, lock, position, reset, safe-zone bounds and key hints preview immediately. Hide automatic analysis is reflected by an Auto-show OFF hint; the sample remains editable. Settings apply on Done. Only the launcher (not the full analysis panel) is covered.
- Default popup key F retained. Best/Optimal B, Settings K, recovery Ctrl+Shift+K. F8–F12 are rejected when binding and fall back to safe defaults for legacy stored/imported settings; existing valid custom keys preserved. New letter defaults not verified against all game bindings.
- Initial setup has shorter copy and fewer options; Units has its visibility switch beside the label, and KM/H / MPH remains selectable. Detailed controls stay in Settings. On-screen puzzle attach/detach remains available; analysis demo is optional rather than an automatic multi-step tour.

VERIFICATION
- All seven existing Node test suites passed, JavaScript syntax checked. Canyon timing-engine.js, timing-data.json, race-start-dom.js, route-classify.js, background.js, run-db.js and database-live.js byte-identical to base.
- Full recorder loaded in isolated Chromium with mocked extension IPC, synthetic official telemetry and visible Highway HTML: waiting -> Get ready -> live clock produces highway-go and loads reference without page errors. This regression previously produced mode is not defined. No live-game finish verification.
- Isolated Chromium editor test: draggable preview, normalized position payload, opacity, lock, hide hint, rejected F10, legacy F8/F9 displayed as B/K, unit toggle changes HUD, no page errors. Parent IPC is mocked; not a persistent storage/restart test.
- Live game, actual extension persistence, Highway official finish calibration and complete Canyon race replay were not re-tested. Keep 0.12.50 as rollback. Prior release limitations still apply.

--- Previous release notes (historical) ---

# 0.12.51 update — see cumulative CHANGELOG.txt

0.12.51 — Canyon-safe Highway beta / interface / Downhill route filtering
Base: supplied 0.12.50 community beta; no minimap branch merged.

ADDED / CHANGED
- Optimal Lap card: stacked label and time, explanation tooltip.
- Speed left/center/right alignment; Digital Arcade visible-glyph centering. Nitro percentage position, six existing digit fonts, size, offset, color, opacity, glow and outline controls. Optional vertical NOS lettering.
- Global top-center menu toolbar and movable race/analysis launchers; central 4:3 mouse safe zone by default, configurable. Popup opacity and lock, hide automatic Run Analysis launcher without disabling manual access. Shared F key (Downhill Ready toggles jump inclusion; after a race opens analysis); F8 reference selection, F9 settings, Ctrl+Shift+F9 recover interface positions. Key remapping in Pop-up Windows. Menu drag handle. Initial setup units and attachment controls; puzzle controls in editor header and on editable HUD widgets.
- Downhill Include runs with jump is on by default; geometry classifies old and new downhill runs (Jump, No Jump, Unknown). Off excludes jump/unknown from valid runs, PB, sectors, Optimal and eligible references. Filter synchronized with Ready; saving itself unchanged. History not rewritten.
- Highway Race beta: own location-scoped HTML observer, queue -> ready -> near-zero clock gate, five broad ordered route checks, estimated finish line near (-1191,-309,25) plus panel end. Both supplied lane variants allowed. Independent storage direction, Best/Custom reference, 1–200 km/h launch, weighted average and peak speed, detailed nitrous map, activation duration/count/longest and comparison. Highway F opens its database analysis. No Highway Optimal Lap or sector boxes. No minimap.
- Full backup includes global popup preferences, jump setting and Highway custom references. Highway retained conservatively by storage retention. No new permissions.

CANYON PROTECTION
- timing-engine.js, timing-data.json and race-start-dom.js byte-identical to 0.12.50; Highway has separate observer and capture, only active in its own start area / active run. Canyon feed callbacks execute first; Highway exceptions are contained. Existing Canyon run timing, fallback, finish and sector geometry not rewritten. Existing HUD style order preserved.

VERIFICATION
- Seven Node suites (including original six) passed: 91 production speed flash cases, 40 delta render states, legacy presets, Canyon panel/gate/RunGuard, 0.12.50 functions and new Highway/route tests. JS syntax checks passed.
- All 31 archived Canyon runs: baseline vs candidate sector outputs and per-run Best/Optimal comparison outputs equal. 15 archived Downhill traces classified Jump; separately supplied 125.97s road trace classified No Jump. No claim that every possible historical route is classified.
- Chromium isolated mock HTML + recorded telemetry: both Highway variants saved exactly once through production Highway state machine, 76.46s / 77.68s estimated using simulated clock origin. Peak 365.58 / 356.14 km/h; nitrous 6.92s across 6 bursts / 0s. UI smoke checks: host initialization, settings sections, DB filter and Highway category, no JS errors in blank-page harness (mock IPC, one test-only postMessage origin adjustment).

LIMITATIONS / RELEASE GATE
- Real game and actual installed extension service worker unavailable in this environment; browser tests use mocked IPC and simulated DOM clock/finish. Real Canyon and Highway start/finish, persistent IDB storage/restore, live delta and FPS require game beta verification. Complete end-to-end Canyon replay was not completed; only the unchanged pure engine, archived comparison checks and original tests were verified. Keep 0.12.50 as rollback and use full backup first.
- Highway estimated finish is not a verified official game time. Manual correction within one second is supported; exact finish calibration and real panel-end behavior need live verification. Inactive map connector is schematic. Highway currently displays its own elapsed/reference window and database analysis, not Canyon-style live delta/sector HUD or the full in-game Run Analysis panel. Run Analysis opacity/position affects the launcher, not the full analysis panel. The 4:3 safe zone assumes a centered game viewport. Menu icon sizing/spacing and exact in-game pointer behavior not independently verified.


---

# 0.12.50 — HUD Profiles / Nitrous / Wheel Slip / Database expansion
Base: exact supplied 0.12.49 community beta archive; no 0.12.6/minimap files merged.

ADDED
- Canonical display-name catalogue for all 34 requested cars, plus aliases and reported-name/unknown-model fallback. Raw carModel still keys database, records and HUD profiles; no stored run renamed. Dots additionally allowed in validated model identifiers and matching backup keys (e.g. Subaru Impreza 2.5).
- Nitrous HUD after Speed/Gear: Classic Double Bar, Segmented Double Bar, Dual Layer, Minimal Line, Retro Segments, Vertical Bar, Ring around speed, Bottle icon. Two bottle layers from documented nitrous/nitrousMax; nitrousOn for active glow. Layout, colors, opacity, effects, independent segment count, reverse fill, percentages, hide when unequipped. Ring is speed-attached. Nitro disabled by default to preserve existing HUD layouts.
- Per-model HUD profiles: global mode default; individual cars inherit global appearance, then save independently by carModel, not tune carKey. Global mode retains individual profiles; reset current car to global; profiles included in full backups. Profile changes apply outside armed/running races. Local single-game-tab persistence, not account/cloud synchronization.
- Wheel Slip HUD: Dual GT LED Bar, Speed Side LEDs, Dual Minimal Segments, Four Wheel Monitor, Traction Warning Icon. OFF by default; separate left/right maxima, adjustable thresholds, wheel selection, colors, effects, resting states, severe-slip/traction icon flash. Uses grounded wheels and documented slip velocities, not traction-control intervention. Default cyan/purple/blue.
- Digital RPM (six existing speed digit styles), Minimal LED Row and Arc appended after legacy styles. Independent new LED count (4–40, default 12); configurable all-LED redline flash, default 4 Hz in new LED styles, digital redline color/optional flash. Legacy RPM behavior unchanged.
- Run Database Most Recent (descending recording date), three visible run actions (reference/export/delete with confirmation), Set Optimal as Reference on home, Ready Best/Optimal controls that update the pending comparison, No Time Recorded when none available.
- Run overview: throttle/brake active duration as share of lap, hover actual duration and reference, nitrous active seconds and signed reference differences; nitro track overlays in Overview/Gains/Losses and Nitrous layer. Calculated on demand from existing telemetry, including older supported recordings. Pedal threshold >5%; integration uses sample timestamps and excludes gaps >250 ms; below 95% channel coverage shown unavailable. Differences are percentage points displayed with % suffix (tooltip explains). Optimal statistics combine recorded sector intervals. Usage difference colors are not claims of better performance.

COMPATIBILITY
- Existing speed flash behavior, legacy RPM style order and defaults, Retro/Clean Racing and custom preset values retained. Added settings only, new optional HUDs off by default. Timing-engine.js, race-start-dom.js, join-input.js, gear-assist.js, feed-schema.js, timing-data.json, default-references.json and background.js byte-identical to base. Run DB schema unchanged; model validation only extended to dots. No new permissions or external services. No migration of old runs.

VERIFICATION
- All existing Node regression suites passed (40 delta renderer states, 91 speed paint cases incl. neutral/all gears, diagnostic notification, legacy presets, Canyon detector/fallback/run invalidation). New unit suite covers 34 canonical names and six representative aliases, unknown fallback, bottle layers, grounded/selected wheels, active-time integration, coverage/missing channels, optimal sector stats and profile/preset backup sanitation.
- All 31 archived JPTTK runs validated through production cleaner, identical IDs/model/direction/duration/source/points/telemetry/columns; input stats calculable for all, nitrous usage 0 for all. No actual writes to user DB.
- Isolated Chromium renderer: 48 states (8 nitrous styles x 5 fill levels, 5 slip styles, 3 new RPM styles; LED flash on/off/recovery assertions). Production database UI fixture with mocked extension IPC: Hummer name, recent sort, Optimal reference request, visible actions, nitrous map layer, synthetic 5.6 s vs 4.4 s reference displayed +1.2 s. Recorder fixture with mocked local storage and official-format synthetic own-car telemetry: global -> Corolla -> Hummer -> Corolla -> Hummer -> global, independent color/HUD settings, stored profile, optional HUD visibility; Ready No Time Recorded and Best/Optimal selection. No page errors in those fixtures.
- All JS syntax checks passed; archive integrity and manifest resource existence verified.

LIMITATIONS / BETA
- Canonical names are defined, but actual carModel IDs for the entire game roster were not captured; aliases beyond observed models are best-effort. No live Hummer/Subaru test. Slip thresholds are initial adjustable defaults, not calibrated for every handling model. Speed flash phase synchronization option shares frequency, not guaranteed phase alignment between CSS speed animation and LED renderer.
- Environment prevented installed-extension service-worker/browser testing. Isolated Chromium uses mocked IPC/storage and test-only instrumentation; not live gameplay, actual installed extension lifecycle, full timed race replay, true IDB restore, real FPS, or cross-device persistence. HUD editor iframe end-to-end and real backup import/export still need community beta verification. Profile switching intended for one active game tab. Take backup before upgrading; retain 0.12.49 as stable fallback.

--- Previous versions (historical) ---

# 0.12.49 — All-gear RPM warning hotfix

Base: 0.12.48. Fixed missing speed-digit redline flash in forward gears, including top gear. The prior neutral-only redline branch did not cover forward gears when Gear Assist had no upshift recommendation (for example top gear, lifted throttle, clutch depressed, automatic). Now neutral and all nonnegative integer gears share the live-car redline warning (valid rpmRedline, otherwise valid rpmMax), OR the unchanged calculated upshift recommendation. No fabricated shift target or shift arrow; reverse remains excluded. Existing Gear Assist / Upshift switches, warning color, frequency, visibility and preview behavior are respected. No settings migration. Exact live user trigger was not captured; forward-gear absence reproduced with synthetic lifted-throttle redline telemetry.

Verification: 91 production paintSpeed cases including all N/1–5 low/redline/limiter/recovery, clutch, lift, automatic, toggles, invalid values and an earlier calculated shift point. All other Node regression suites passed. Isolated Chromium: 108 live DOM paints per build (0.12.48 and 0.12.49), all six fonts and N/1–5 at idle, redline/limiter and recovery; reproduced missing forward-gear animation with lifted throttle in 0.12.48; verified actual white/red computed animated colors in 0.12.49. Complete archived Uphill replay fallback 131.55386077603274 s and simulated Canyon panel 131.55387077603274 s, each 5833 points, 5858 telemetry samples, exactly one mocked save, no page errors; rejected-entry replay stayed idle, zero saves, no errors. Timing, detector, geometry, gear-assist calculations, database, backup and other HUD modules unchanged. No live installed game, full Downhill finish, actual FPS or real IDB restore tested in this hotfix.

--- Previous versions (historical) ---

# 0.12.48 — Neutral RPM warning hotfix

Base: 0.12.47. The existing speed flash was gated on gear >= 1. Neutral now flashes the speed digits at or above the live car's valid rpmRedline (rpmMax only if redline unavailable), including zero speed and a depressed clutch. It stops below the threshold; uses existing Gear Assist/Upshift toggles, warning color, frequency and animation. No fake shift target or shift arrow in neutral. Reverse, top gear, regular automatic shift points, RPM gauge and editor preview behavior unchanged. No new settings or migrations.

Verification: 23 production paintSpeed cases, all existing Node regression tests. Isolated Chromium on about:blank with mocked extension IPC, synthetic neutral telemetry and actual recorded car-info: 30 renders per build across six fonts reproduced missing animation in 0.12.47 and confirmed normal/red computed animated color in 0.12.48, neutral recovery, first gear and top gear. Complete recorded Uphill fallback 131.55386077603274 s and panel with synthetic HTML 131.55387077603274 s, each exactly one mocked save, 5833 points and 5858 telemetry samples, no page errors. Both equal 0.12.47. Recorded rejected-entry replay stayed idle, zero saves, no errors. No live installed game, actual Downhill finish, actual frame rate or real IDB write/restore tested. Timing engine, detector, reference, database, backup, lifecycle and gear-assist calculations unchanged byte-for-byte.

--- Previous versions (historical) ---

# 0.12.47 — Hybrid race detection, invalidation and HUD settings

Base: 0.12.46. Operator approval for visible Canyon panel detection is reported by the project owner. The panel watcher is automatically active each page load; no opt-in dialog or persisted mode switch. Scope is the visible Canyon race panel, not game internals, network, or injected input. The original guarded v11 neutral-lock telemetry/GPS detector is available for a fresh attempt without recognized panel evidence; it cannot override waiting, cancelled, ambiguous or claimed panel attempts. Both converge to one live timing state. A panel appearing during a fallback arm preempts that arm; no double GO. The fallback is heuristic, not authoritative, and cannot prove server acceptance when no panel signal is available.

Run invalidation: after GO, a panel-confirmed run (or fallback run with a subsequently time-correlated visible clock) that loses the live panel for 2 continuous seconds is discarded. Menu/photo/drone/paused/game HUD hidden or hidden-tab signals suspend this missing-panel check. A valid matched delta >= +45 s held for at least 1 s with contiguous samples also discards the run. With a known reference, an unfinished elapsed time >= reference duration +45 s is a final lower-bound guard even without a match (including stationary launch). Existing hard timeout remains 360 s. A confirmed finish gate takes precedence. Invalidation clears the active run and HUD, returns to idle, blocks stale restart evidence, records live-invalidated/lastInvalidation, and does not call autosave or alter previous results. Manual diagnostic recording remains independent. These thresholds intentionally exclude very slow unfinished runs; they are not a server-enforced disqualification and do not change the game itself. A stock race panel hidden without a recognized HUD-state signal may still appear to be a lost panel; live game validation required.

HUD: built-in Retro now 24 RPM segments (previously 100); user presets retain their selected segment count. Segments description/help warns of potential FPS loss at high counts. System presets Clean Racing and Retro only; dedicated Export Retro button removed, personal preset import/export retained. Global Colors has its own General navigation section; existing color/effect sync retained. Diagnostics now reports both detector sources/fallback eligibility and last invalidation reason, not mode buttons.

Testing: Node production regression suite for panel/fallback/termination, 40 delta renderer cases, diagnostic notification and preset/settings passed. Isolated Chromium on about:blank with real recorded telemetry, simulated HTML panel and mocked extension IPC: complete Uphill fallback 131.55386077603274 s, panel 131.55387077603274 s (both 02:11.55, one mocked save, 5833 points/5858 telemetry samples); Downhill archived partial fallback and prior missed first-gear start with panel both started; rejected entry, cancelled panel and waiting panel had zero starts/saves. Lost clock scenario invalidated after ~2.05 s with zero saves; 1 s transient clock loss completed at original time with one save. Simulated AFK after movement invalidated at +46.0254 s (1 s confirmation), no save; simulated stationary launch with zero displayed delta invalidated at reference+45 s, no save. No page errors reported by the replay harness. JPTTK backup parser and cleaner verified 31 runs (16 uphill/15 downhill), identical identifiers, durations, directions, ownership and original point/telemetry arrays. No real IDB write/restore, live game DOM/GO, full Downhill finish, actual FPS or real user install verified. No changes to timing-engine.js, reference files, geometry, run-db.js, backup.js, background.js, join-input.js, lifecycle.js or post-run.js. Older documentation below is historical; current behavior is specified above.

--- Previous versions ---

# 0.12.46 update

Current release 0.12.46. Delta number deadband retired; valid zero/sub-threshold values always displayed when text enabled. Diagnostic notification guarded.

# Current hotfix — 0.12.45

0.12.45 — Delta HUD visibility hotfix (base 0.12.44; no race-detector changes)
- Kasme's 0.12.44 late diagnostic shows running/finished Downhill 117.520531s and `barHidden:true` during an unmatched state at elapsed 117.784495s. It lacks the first 65s. His report: visible for first 5s, absent for next 5s, then normal. Exact original cause not established: no early render state or preset available. In 0.12.44, hidden graphical bar plus enabled text and deadband 0.2s reproduces complete HUD disappearance when delta becomes small. This is a confirmed code defect independently of the unconfirmed attribution to Kasme's early gap.
- Running paint now keeps text visible if it is the only enabled delta element, including zero and real sub-threshold values. Unmatched text is a dash, not a fabricated zero. With graphical bar enabled, deadband still hides the number only; neutral track is dark with contrasting outline and every live paint restores configured hidden flags. Both explicit hide choices, global mute, opacity, positioning and preset settings retained; no storage migration or forced preset reset. The contrasting running rail is a deliberate visual change.
- Adds `delta-render-state` transition diagnostics with actual computed display/visibility/geometry, flags, delta/deadband and reason. Up to 64 transitions during first 30s of latest run retained in `status.deltaHUDStart` independently of 60s rolling buffer, reset at next GO; not a full telemetry history. Local RAM only; no upload. Diagnostic layout reads only on render-state transition and guarded against exceptions.
- Isolated Chromium on about:blank, production code with mock Chrome IPC and test clock: reproduced 0.12.44 text-only disappearance at -0.04 and 0, recovered at +0.45; same values in 0.12.45 visible throughout, including unmatched dash. Linked/detached text-only, graphical-only, combined, both intentionally hidden passed. No page errors. Node production-paint test covers 40 render states and stale hidden flags. Existing race-start DOM pure tests pass. Real Uphill replay in default mode 131.55386077603274s, one mocked save, 5833 points/5858 telemetry samples, editor Record/Export/Stop/Report passed; experimental mode with synthetic panel 131.55388077603274s, one mocked save, no hidden graphical bar sampled during running. Actual rejected join trace with synthetic empty panel: no start/save. No game installation, live HTML, or full Kasme start trace tested. Original 31-run JPTTK backup check and cleaner exact settings and rows, not real IDB restore.
- No changes to timing engine, race-start-dom.js, join-input, geometry, reference files, background, run-db, backup, lifecycle, HUD editor or post-run. No live guarantee; verify with Kasme's actual preset and new diagnostics. Experiment remains opt-in and requires game operator permission.

---

# v0.12.44 update

0.12.44 is the current beta branch from 0.12.43. It adds an opt-in Canyon race panel adapter and photo-mode recovery; v0.12.5 minimap remains shelved. Default official-feed detector retains v11 neutral qualification; HTML mode is not permitted by the published API without operator authorization.

---

# v0.12.43 update

Current build v0.12.43, base 0.12.42. User identified visible YOU'RE IN and Canyon timer 4–1/START. Actual v0.12.42 false start on refused join reproduced; unsafe first-gear shortcut removed. User requests multi-signal fail-safe. Game doc requires feeds only; experimental UI mode explicitly gated, off by default. Keep 0.12.5 deferred.

---

# v0.12.42 update

Current version 0.12.42, based on 0.12.41. Stability first; 0.12.5 deferred. User reported READY without split bar and another tester +40 s after rejoin. Actual missed-start confirmed first gear lock and repeated lobby toggles.

---

# Deadfall Delta — project context

Current owner-test branch: v0.12.41 based on v0.12.4. v0.12.5 minimap is separate and intentionally not included. Priority is diagnosing intermittent missed starts before UI expansion.

Current code: v0.12.2, based on the actual v0.12.1 community beta ZIP. Browser extension (Manifest V3) for the read-only car feed of nfsu2.xyz. Goal: customizable racing HUD and local performance analysis for the Deadfall Junction community. UI is in English; collaboration is generally in Czech.

## Non-negotiable priorities
- Existing automatic race detection, timing, auto-save, sectors, minisectors, telemetry, stored user data and settings must not regress. Preserve previous extension directory/ID and IndexedDB name/version. Never erase data to implement a UI change.
- Fully offline by default. No gameplay automation, simulated controls, game memory access, automatic uploads or undocumented game access. Only official read-only feed and observed player join intent.
- Never invent missing telemetry, perfect-shift thresholds, run records, or verified leaderboard results. Missing means unavailable.
- New UI should be minimalist, modern, clear and faithful to approved designs. Preview and actual game HUD are separate; verify both.
- Gather feedback as numbered notes. Implement only after explicit GO. Update documentation with every release. Test a real build before widespread release.

## Current feature set
Speed and gear HUD, automatic shift advice from actual car-info/torque curves and ratios, optional rev meter (radial ticks, radial needle, retro rising bar), color/size/effect settings, separate timing HUD, race auto-detection (Enter/ArrowUp/standard D-pad UP), early Ready status, +0.01 s timing calibration, automatic save, F shortcut and post-run analysis, 45 s unopened popup expiry, approximate next-run reminder at +50 s, Database with separate Uphill/Downhill top 5, optimal lap, colored sectors, comparison, A/B replay, brake/throttle, speed trace, backups and isolated tutorials. Corolla default references are not personal records. Reference selection is independent per car/track/direction.

v0.12.2 focuses on Rev Meter visibility, Settings recovery and preview sizing, adding Rev Meter setup, and visual comparison readability. The previously delivered 0.12.1 already contains glow/outline, upper-left stopwatch launchers and integrity digest groundwork. Do not duplicate or redesign them unnecessarily.

Current build: 0.12.4, lifecycle-only hotfix on 0.12.3. Preset library, synchronized colors, fixed Speed/Gear anchors, active-race Settings and interactive analysis-map fixes are current scope. Native holographic minimap is a concept only, not a feature.
