# 0.12.51.2 update

0.12.51.2 — Highway Live Delta / popup font isolation
Base: 0.12.51.1, no minimap.

ADDED / FIXED
- Highway Best/Custom reference IPC now includes a compact time-position trace; no run data is migrated or rewritten. An independent ordered spatial matcher interpolates reference time from 3D position, allows lane offsets, rejects unmatched geometry and limits recovery to plausible lap progress. The reference is frozen at GO. Live delta is elapsed minus reference time, with exact estimate-vs-estimate difference at the provisional finish; no reference means no live delta. The existing shared Delta Bar is reused with all current styles, hide/opacity settings, positions and presets. No Highway sector box or Optimal Lap. The separate Highway timer popup hides during matched runs to avoid covering the Delta Bar; the native game timer remains visible. The standalone timer remains for first runs.
- Popup placement explicitly selects system-ui/sans-serif on the bound host and drag handle; Run Analysis shadow host also uses an explicit system font. This removes inheritance of a remote game font in these elements, without bypassing CSP or introducing external assets or permissions.
- Capture version bumped. Canyon takes priority if its own race is armed/running; Highway reset, feed loss or completion releases the shared delta display. Canyon timing engine, timing data, race-start DOM detector, route classifier, run database, database-live, HUD presets, visual HUD, editor, backup and Highway detector/geometry byte-identical to base.

VERIFICATION
- Eight Node test suites passed, including 91 production speed paint cases and 40 existing delta render cases. All top-level JS syntax checks passed.
- New Highway matcher tests passed: compact trace, self/offset route, signed delta, start/finish ambiguity, missing/off-route/stale samples.
- Isolated Chromium recorder tests (mocked IPC, simulated HTML/feed): no-reference start works, reference start displays 0.00 then +0.50 and -1.00 on the real shared HUD, no sectors, reset hides delta. Popup/initial setup integration passed. Popup computed fonts verified under a strict font-src self test with a local Mulish alias; no errors in this fixture. A remote-font declaration itself triggers CSP in the isolated Chromium fixture even without the extension, so removal of actual game-origin warnings is not claimed.
- Recorded Highway geometry replay (23:34 and 23:36 diagnostics, motion start and geometric finish, not official HTML times): 3144/3144 and 3230/3230 points matched in both self and cross-reference tests. Self-match max deviations 0.0715/0.0838 s from decimation/projection; cross-reference end errors <0.008 s before finish override. These are geometry estimates, not official lap-time verification.
- Actual live gameplay, exact live delta accuracy across all cars/lines, genuine IndexedDB, FPS and Canyon full race replay not retested for this hotfix. Existing automated Canyon regression suites passed. Keep 0.12.51.1 backup.

---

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

Node tests/delta-render.test.cjs and tests/diagnostic-notify.test.cjs; legacy preset/backup deadband migration; isolated Chromium full Uphill both modes passed.

# Current hotfix — 0.12.45

0.12.45 — Delta HUD visibility hotfix (base 0.12.44; no race-detector changes)
- Kasme's 0.12.44 late diagnostic shows running/finished Downhill 117.520531s and `barHidden:true` during an unmatched state at elapsed 117.784495s. It lacks the first 65s. His report: visible for first 5s, absent for next 5s, then normal. Exact original cause not established: no early render state or preset available. In 0.12.44, hidden graphical bar plus enabled text and deadband 0.2s reproduces complete HUD disappearance when delta becomes small. This is a confirmed code defect independently of the unconfirmed attribution to Kasme's early gap.
- Running paint now keeps text visible if it is the only enabled delta element, including zero and real sub-threshold values. Unmatched text is a dash, not a fabricated zero. With graphical bar enabled, deadband still hides the number only; neutral track is dark with contrasting outline and every live paint restores configured hidden flags. Both explicit hide choices, global mute, opacity, positioning and preset settings retained; no storage migration or forced preset reset. The contrasting running rail is a deliberate visual change.
- Adds `delta-render-state` transition diagnostics with actual computed display/visibility/geometry, flags, delta/deadband and reason. Up to 64 transitions during first 30s of latest run retained in `status.deltaHUDStart` independently of 60s rolling buffer, reset at next GO; not a full telemetry history. Local RAM only; no upload. Diagnostic layout reads only on render-state transition and guarded against exceptions.
- Isolated Chromium on about:blank, production code with mock Chrome IPC and test clock: reproduced 0.12.44 text-only disappearance at -0.04 and 0, recovered at +0.45; same values in 0.12.45 visible throughout, including unmatched dash. Linked/detached text-only, graphical-only, combined, both intentionally hidden passed. No page errors. Node production-paint test covers 40 render states and stale hidden flags. Existing race-start DOM pure tests pass. Real Uphill replay in default mode 131.55386077603274s, one mocked save, 5833 points/5858 telemetry samples, editor Record/Export/Stop/Report passed; experimental mode with synthetic panel 131.55388077603274s, one mocked save, no hidden graphical bar sampled during running. Actual rejected join trace with synthetic empty panel: no start/save. No game installation, live HTML, or full Kasme start trace tested. Original 31-run JPTTK backup check and cleaner exact settings and rows, not real IDB restore.
- No changes to timing engine, race-start-dom.js, join-input, geometry, reference files, background, run-db, backup, lifecycle, HUD editor or post-run. No live guarantee; verify with Kasme's actual preset and new diagnostics. Experiment remains opt-in and requires game operator permission.

---

# v0.12.44 update

0.12.44 — Canyon panel and Delta Bar reliability (base 0.12.43; 0.12.5 deferred)
- Experimental mode remains off by default, page-session only, operator permission required. Official API documentation limits extensions to its feeds; the user confirmed that Canyon race panel is HTML and provided screenshots, not actual DOM markup or live game access. Adapter recognizes scoped visible panel grammar (Starts in / Get ready / live M:SS.d), requires fresh waiting + near-zero clock + valid Deadfall telemetry and countdown corroboration, no legacy fallback. Never treats mere Enter or brake release as start. Initial existing panel is baseline-blocked; first clock above 0.5s is rejected. Timing origin is approximate from displayed clock and observation timestamp; actual server GO synchronization unverified.
- Photo/drone suspension in panel mode: no starts while suspended; fresh visible waiting/ready confirmation restores READY, with 3s grace after return for panel appearance. No live-clock recovery during photo mode. Legacy detector untouched. If photo state is unavailable and waiting panel does not reappear, no safe restoration is guaranteed.
- Delta Bar: neutral track opacity strengthened at GO and while unmatched/near-zero; existing hide choices/master opacity/deadband retained. No changes to reference matcher, geometry, calculated delta, finish calibration or autosave algorithm. New diagnostic events delta-visibility at GO and delta-reference-state at transitions; include visibility settings/host state, not raw page text. Kasme's particular shortcut issue remains unconfirmed without his diagnostic.
- Final production source replay in isolated Chromium with mocked Chrome IPC/storage, virtual clock, test-only open shadows and opaque-origin adaptation: 17 scenarios passed (valid first gear, photo, photo-ready, held throttle, coast, duplicate Enter, missed Get ready, delayed initial clock 0:00.2, no key, rejoin, actual rejected join without confirmation in panel and legacy modes, cancelled panel, stale initial panel, standalone live clock, late 0:40 clock, full Uphill). Actual first-gear missed-start trace 04:18:39 plus synthetic panel starts once at 41554.255ms (clock anchor 41550ms). Delayed clock starts with same anchor. Rejected trace 04:35:34 zero starts/saves in both modes. Actual full Uphill 15:31 plus synthetic panel at original GO: 131.55388077603274s, one mock save (legacy 131.55386077603274s, both 02:11.55). Browser checks confirmed nonzero bar width and visibility at GO, no hidden bar on sampled running frames. Separate offset scenario using synthetic +100m position perturbation during actual partial Downhill telemetry: 68 unmatched samples, neutral visible track and dash, recovery to matched, zero hidden-bar samples. Separate photo/ready scenarios checked that READY event returned before GO without extra Enter. No JS errors in final successful replays. Test-only DOM labels and photo state are synthesized, not live captures.
- Legacy full Uphill replay 131.55386077603274s and one mock save; real editor Diagnostics Record/Export/Stop/Report controls tested in isolated browser. Partial legacy Downhill original neutral GO at 27402.655ms and reset trace, no finish. Those legacy replays ran before the final neutral-track/photo-only patch; final rejected-legacy case and full experimental Uphill rechecked. Pure tests included under tests/race-start-dom.test.cjs (node). No private fixtures in release.
- JPTTK backup check and cleaner: 31 runs (15 downhill, 16 uphill), exact original ID/duration/direction/source/points/telemetry/telemetry columns/estimated flags and settings. Not real IDB restore. JS syntax checks passed for all top-level JS and test cjs.
- Live game selectors, operator authorization, real GO synchronization and late/dropped text, complete Downhill finish, actual installed extension/persistence/download/controller/FPS are not verified. Do not claim stable release. Legacy default can still miss a genuine neutral-free external race; cannot prove server join from physics alone. Confirm live with operator permission before distributing.

---

# v0.12.43 update

0.12.43 — Dual start detection (base 0.12.42; 0.12.5 deferred)
- Game documentation explicitly limits extensions to the official car/view feeds. Experimental visible UI detector is off by default, session-only, and requires operator permission before enabling. No implicit DOM observation in default mode; no gameplay automation, network or internal-state access. User-reported label patterns implemented without live selector verification. No raw page text exported.
- Restored v11 neutralSeen requirement for the external telemetry fallback; removed 0.12.42 first-gear-only shortcut. Retained existing repeat-input/cancel behavior and official-feed branch. A heuristic Join is visually provisional; READY reflects confirmation or arm. First-gear-only genuine race remains undetectable by default legacy heuristic when the game reports no official race state.
- Experimental mode: fresh YOU'RE IN following user join input mandatory; two of terminal descending countdown (at least two adjacent ticks incl 1), scoped START/GO, timely brake release with launch evidence. No legacy fallback. New Enter before GO creates fresh attempt; stale pre-existing labels ignored. Cancel/timeout/feed lost/left start/game menu invalidation clears observer. DOM watches only while pending, bounded scans, normalized token diagnostics. Starts on first eligible car-feed frame after corroboration; label/physics delay not calibrated live.
- Executed isolated Chromium on actual production content-script source with mock Chrome IPC/storage, test clock, open shadows and opaque-origin adaptation. Default mode actual Uphill replay 131.55386077603274 s, one simulated dd-save, 5833 points, 5858 telemetry samples; diagnostic Record before race, Export/Stop/Report during race; no page errors. Default Downhill neutral GO at original 27402.655 ms; partial trace with reset, no finish. Actual false-start diagnostic 04:35:34, zero GO and zero saves both modes without UI confirmation. Actual first-gear missed-start 04:18:39 plus SYNTHETIC labels: one GO at 41554.255 ms (simulated START 41550 ms; first recorded release 41597.8 ms), no early GO; no START fallback GO at 41597.8 ms. Synthetic labels plus actual telemetry: zero GO for stale initial label, visible cancel; one GO despite duplicate Enter during running, throttle held, or no throttle. Full original Uphill with synthetic UI labels at original start time: one save and identical 131.55386077603274 s, no JS errors. These are not live UI captures. Test harness used direct internal mode-enable instrumentation for the DOM replay; actual editor controls are wired but not exercised in installed Chrome. Pure state-machine tests packaged: node tests/race-start-dom.test.cjs.
- JPTTK backup parser and cleaner: 31 runs (15 downhill/16 uphill), exact original ID, durations, directions, source, points, telemetry, telemetry columns, estimated flags and settings. Not genuine IDB restore.
- Timing engine, timing geometry, reference dataset, background, run-db, integrity, backup, lifecycle, join-input, visual HUD, presets and analysis files byte-identical to base. Recorder changed only start/ready/mode integration, start-method metadata, diagnostics version/status. Existing finish/save path retained, except start-method provenance passed to run. No private fixtures in release.
- Live game DOM structure, operator permission, actual GO alignment, controller behavior, full Downhill finish, actual extension install and persistence, performance not verified. Kasme's exact failure still needs his trace. Default mode is not guaranteed against all physics lookalikes. The experimental mode fails closed on missing join/corroboration; it may miss a race if labels are absent/unrecognized. Do not claim server verification or stable release.


---

# v0.12.42 update

0.12.42 — Race start stability hotfix (base 0.12.41; 0.12.5 deferred)
- Actual missed-start diagnostic 2026-12-14T04-18-39-631Z: 1354 samples, 114 events, four join/leave sequences then actual GO in first gear. Original detector rejected neutral=false at 41581.495 ms; replay starts once on the first sampled release at 41597.8 ms (40 ms sampling). No early GO or premature save. Partial recording ends before finish.
- Fresh first-gear qualification requires brake baseline <0.2, lock starts within 2500 ms of input, continuous first gear and brake >=0.98, no airborne, existing stationary/idle and 2800 ms dwell, existing release/throttle/position checks. Neutral branch retains original thresholds. Held brake before input does not qualify first-gear branch.
- Repeated input in a pending external lobby: wait for actual brake release within 750 ms; cancel prior intent if observed. If lock remains, keep evidence. Running races ignore repeated input as before. No claim to distinguish every manual brake pattern or all rapid toggles from genuine GO using external read-only telemetry.
- Executed replay on final source: original Uphill 131.553860776 s (02:11.55), one mock dd-save, 5833 points, 5858 telemetry samples; extra Enter during run and diagnostics Record/Export/Stop/Report passed; no JS errors. Actual failed-start replay repeated on final source, one GO. Simulated 41-second lock then exit with throttle, new join, GO at 49 seconds; no early timer, initial delta zero. Additional isolated tests before removal of an unused experimental official-race-only branch: Downhill neutral start identical to base 27402.655 ms; reset trace identical, zero saves in incomplete trace; held-brake, no-input and repeat-input-with-lock-retained scenarios passed. No change to official race arming path in final source.
- Backup parser and run cleaner rechecked JPTTK 31 runs (15 downhill/16 uphill), exact original ID, durations, directions, source, points, telemetry, telemetry columns, estimated flags and settings. Not real IDB restore.
- Timing engine, data geometry, default refs, autosave body, run-db, background, backup, lifecycle, join-input, visual HUD, presets, database, analysis byte-identical to base. Changes confined to recorder join handling and version metadata, documentation. No private diagnostic/backup fixtures packaged.
- Tests use actual code in isolated Chromium, simulated IPC/clock, reconstructed recorded samples, synthetic toggle sequences; not live multiplayer or actual installed Chrome persistence. Parallel rerun encountered test-driver disconnect; sequential 41-second scenario and final full Uphill / missed-start runs succeeded. Kasme's exact failure not verified without his diagnostic. Some old reset paths keep mode running until existing timeout; intentionally not changed here. Full Downhill completion not reverified; owner test before wider distribution.

---

# Testing — 0.12.4 lifecycle hotfix

## 0.12.41 — executed tests
- JS syntax all files; bounded 60s ring tested with 120 seconds of samples; cap, age expiry and throttling verified.
- Isolated Chromium on about:blank: actual production scripts and editor iframe source, simulated Chrome IPC/storage, test clock, open shadows, test-only opaque-origin adaptation and UUID stub. Actual recorded 15:31 Uphill telemetry reconstructed from diagnostic columns. Manual Record before joining, Export while recording, Stop and Report missed start during running; no page/console errors. One save request, 131.553860776 s, 5833 points, 5858 telemetry samples. Same replay with no join input produced zero save requests. This is not real IndexedDB durability or live multiplayer.
- Navigation to local test origin blocked by administrator; no installed extension test. Actual physical controller, reported failed starts, FPS overhead, and live download gesture/persistence remain owner checks. Existing 0.12.4 lifecycle test results historical; not re-executed.
- Source comparison: timing engine, track dataset, background, run-db, integrity, backup, lifecycle and post-run code unchanged.


- Source ZIP v0.12.3 compared directly. Syntax check all JavaScript files. Timing engine, track dataset, background, run-db, integrity, backup, retention, feed schema, HUD editor/presets/visuals, database and analysis sources byte-identical. `finishLive`, `saveAuto`, `confirmResult` and `makeRun` unchanged except guarded API/timer wrappers and version metadata.
- Isolated Chromium on about:blank, production content-script source with mocked Chrome APIs, open shadow roots for test access, and a test-only postMessage target adaptation for the opaque origin. Passed: invalidation during pending Settings storage read; watchdog while Settings iframe open; API invalidation rejection with runtime ID still present; no continuing IPC, all registered storage listeners removed, HUD hosts and iframe removed; no pageerror events. Ordinary temporary storage rejection leaves healthy context active and Settings retry works.
- Recovery diagnostic export with simulated official feed sample and real recorder diagnostic controls passed. Separate completed-lap export tested with actual recorded run fixture injected into pending queue (not a race replay); ID, duration and telemetry retained. No test hooks in release ZIP.
- Actual unpacked Chrome/Chromium game-origin test attempted but navigation blocked by environment administrator policy. Real extension-context invalidation, live gameplay, actual save/IndexedDB durability and full race replay not re-tested in 0.12.4. Recovery is best effort, not a durable journal. Prior version's test results below are historical, not re-executed for this hotfix.

# Testing — 0.12.3

## Completed for 0.12.3
- JS syntax checks; manifest and local asset paths; ZIP integrity.
- Original JPTTK 31-run backup parser + cleaner: exact IDs, duration, direction, source, full position/telemetry samples and telemetry columns, estimate flags; original settings exact. Best/optimal recalculation: downhill 01:55.97 / 01:54.94, uphill 02:09.10 / 02:08.43. No genuine IDB restore claimed.
- Preset library validator: Retro matches supplied JSON exactly; appearance-only filtering, duplicate/reserved names rejected, import/export round-trip, full-backup preset library sanitizer round-trip. Browser global-color UI and active-race editor state passed. Actual bridge persistence in installed extension remains owner test.
- Isolated Chromium DOM: editor vs live-renderer source at 1920x1080, 1366x768, 2560x1440, 1920x900; six styles, one/ two/ three digit transitions, matching centers and envelopes within 0.2 px. Digital SVG dimensions and gear checked for Retro. No JS page errors.
- Database UI: actual tutorial data; zoom at 1x/3x/5x constant 11/13 screen-pixel labels and marker sizes; cursor anchor, +/− controls, bounded pan without rebuilding geometry, sector toggle/reset, dropdown sync, POI keyboard selection, A/B split, resize (1920x1080, 1366x768, 2560x1440, 1024x768), guide steps. No page errors. Screenshot reviewed and stale detail on sector switch corrected/retested.
- Run Analysis tutorial UI: zoom controls, sector full lap reset, keyboard selection of brake marker, no page errors. Production post-run uses same map changes.
- Recorded real Uphill diagnostic replay in isolated Chromium with test-only clock and simulated extension messages: RPM visible in Free Roam; one auto-save 131.5538608 s, 5,833 position points, 5,859 telemetry samples, no resets, no page errors.
- Byte comparison against 0.12.2: timing-engine, timing-data, default references, run-db, retention, background, integrity, database-live, shared-analysis, join-input and feed-schema unchanged; finishLive/saveAuto unchanged. Backup whitelist changed only for presets, recorder appearance bridge/layout changed.

## Not verified here
- Actual installed unpacked Chrome/Edge extension, genuine IndexedDB restore and persistence across browser restart, live multiplayer and physical controller, fullscreen, keyboard focus while Settings open, all cars, long-session performance.
- Native game minimap redesign not implemented. No claim that all possible map problems are gone.
- Owner must test real game before community release. Back up before replacing files in same directory.

## Historical prior-build test record
### 0.12.2 historical report

## Completed on this build
- Node syntax checks on every JS source. Manifest/local asset existence and ZIP archive validation.
- Backup validation via original parser/cleaner on provided JPTTK.json.gz (format version 2, 31 runs: 15 downhill / 16 uphill). All IDs, durations, source flags, estimate flags, position samples and telemetry columns/rows match exactly. Settings match. Recomputed best/optimal Downhill 01:55.97 / 01:54.94; Uphill 02:09.10 / 02:08.43. This is parser/computation validation, not a genuine IndexedDB restore.
- Version-1 integrity seal verifies; +0.01 s edit fails digest verification. Legacy no-digest run accepted. No claim of anti-cheat authentication.
- Byte comparison: timing-engine, run-db, backup, retention, integrity, join-input, database-live, shared-analysis, timing-data and default references unchanged from v0.12.1; race finish, autosave and race detection block unchanged. Only capture-version metadata updated outside that block.
- Isolated Chromium DOM test: settings at 1366x768, RPM 2400x800 and HUD scale 250%, preview contained inside its frame, recovered from position (0.98, 0.97) to exact center (683,384); minimize kept draggable widgets; restore, header drag and new RPM setup step passed. No page errors.
- Recorded Uphill replay (diagnostic 2026-12-13T15-31-14-715Z) in Chromium with mock extension messages: free-roam RPM displayed, 42 segments, measured 800/9000 rpm. Automatic join/start and save returned 131.5538608 s (02:11.55), 5833 position points, 5859 telemetry samples, no resets, one run, no page errors.
- Database DOM test on actual backup metadata + full pair 02:09.12 vs 02:09.10: correct top 5, colored speed bubble (260 vs 256 km/h; +4 km/h), throttle bubble (100 vs 100%; 0 pp), click to map, 10-step guide and return to 31 personal runs. No page errors. Visually inspected the compact hover bubble.

## Not verified here
- Unpacked extension installation in actual Chrome/Edge, IndexedDB restore/import transaction and persistence across browser restart. Test harness uses real source and recorded data but simulated storage/IPC.
- Live game, physical controller, game fullscreen, timing across race variants, all cars, live performance or pixel-perfect visual match. Owner test is mandatory before public distribution.
- Broader stress tests: same backup twice (no duplicates), delete custom reference, export and re-import sealed run, storage cap/cleanup, reset during race, successive direction changes, opening Database repeatedly. Existing paths unchanged; these scenarios remain release checks.

## Owner checklist
Full Backup; copy files in place; reload extension and game; verify counts; enable RPM + reset position, minimize, drag, restore, Done; change car and refresh; complete both directions; verify F and auto-save; test comparison bubble and trace click; repeat Database open; controller; send diagnostic JSON if missed start. Never erase existing profile or storage for tests.
