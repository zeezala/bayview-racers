# Bayview Racers | Backup and restore (version 0.10.6)

## Updating
Keep the original unpacked extension folder and its Chrome extension ID. Copy the new files over that folder, reload the extension in chrome://extensions, and reload the game. Do not remove the extension first. Existing IndexedDB data is migrated in place (version 1 to 2); existing run IDs and settings are retained.

## Settings & Backup
- Export full backup: compressed JSON (.json.gz) containing all saved own/imported runs, saved telemetry, driver name, selected reference IDs, timing and speed/gear HUD settings, menu positions and diagnostics preference. No account or network is required. Fixed sector geometry is bundled with the extension, not imported from a backup.
- Import runs only: accepts individual run JSON, older backup JSON or new compressed backups. Shared runs stay imported and do not replace personal settings.
- Restore my full backup (merge): restores settings and references while retaining newer existing runs. Use only your own backup. The references are mapped to matching existing runs if a duplicate has a different ID.
- Restore exact snapshot: replaces current run history with the backup and restores settings. Export your current backup first. This is intentionally a separate destructive option.
- Export/import HUD preset: shares HUD appearance, position and gear assist settings without driver name, runs, comparison choice or auto-arm preference.

Close the game before restoring or applying a preset, then reopen it. The game script reads saved settings on startup. The first version to persist the main settings menu position and diagnostics toggle is 0.10.6; values from older sessions that were never saved cannot be recovered. An unfinished run or unexported diagnostic recording held only in memory is not part of the backup.

Duplicates: same run ID or identical timing-point sequence/direction/duration are checked. The fingerprint index is verified against exact contents before skipping a match. Same ID with different content is reported as a conflict. Existing records are not silently deleted during normal import. The report lists additions, duplicates, conflicts, malformed records and unavailable references.

Legacy version 1 backup files are supported; settings absent from old backups are not reset. Backup format version 2 is independent of extension version. For very large backups available browser memory still matters.

Validation: JavaScript syntax checked; backup/restore, deduplication, reference mapping, ownership, HUD preset isolation, legacy format, exact replacement and gzip round-trip tested with an asynchronous IndexedDB/storage test double. Full Chrome extension execution and actual IndexedDB migration were not verified in the restricted test environment.

Quick Options: Master Opacity (0–100%) and the temporary HUD visibility override are included in full backups. HUD presets include master opacity but do not change Hide All state. Individual widget settings are unaffected.

### v0.10.7 – responsive layout
HUD design sizes are QHD logical pixels, scaled using min(viewport width / 2560, viewport height / 1440). Main menu uses a readability floor. Existing pixel-based timing/menu offsets are interpreted relative to QHD and migrated to normalized anchors. Backup v2 accepts both legacy and normalized positions and the new `design.orientation` setting. No database or fixed track gate changes. Use Restore My Backup (not Import Runs Only) to transfer HUD settings.

### v0.10.8 – grouped speed HUD
Speed is the anchor; unit and gear offsets are stored in QHD logical pixels (`unitDX`, `unitDY`, `gearDX`, `gearDY`). The group scales with the viewport. Existing detached gear positions are migrated from normalized positions using QHD; legacy speed anchor is adjusted for the former unit label height. Lock state and offsets are included in Full Backup and HUD presets. No track gates or run database changes.

### v0.10.9 – Delta layout
- `ddTimingHUDV1.design.dHideText` and `dHideBar` independently hide the delta number and bar.
- Optional `dtextDX` / `dtextDY` are the text center offset from the delta panel in QHD design pixels. Older backups without these fields retain the standard top/bottom layout.
- Edit locks are temporary; closing settings locks both widgets. Dragging the bar moves the group. Reset text position (or changing Text position) restores the original snapped layout.
- Full Backup and HUD Preset preserve visibility and offsets. Run-only import does not modify them.

### v0.10.10 – Quick comparison
Comparison Lap is now in Quick Options; the existing comparison setting and backup schema are unchanged. The selector is disabled while armed, running or awaiting result confirmation.

### v0.10.11 – HUD restore recovery
Select Restore my full backup for your own full backup, or Restore HUD only from full backup to leave the run database and reference choice untouched. The file preview lists saved HUD groups; missing data cannot be recovered from a file that never contained them. HUD-only recovery includes the global visibility override. Full restore and HUD restore verify the stored settings. The game content script now rereads settings on a restore revision while idle; close or reload the game if running an older content script. Keep the original backup.

### v0.10.11 – automatic external race detection
Deadfall is treated as an external free-roam event. No manual Arm control. Read-only Enter listener is installed at document start. A candidate near either start must remain at low speed and stable idle RPM with no active throttle for 1.5 seconds; then the HUD appears and waits for the existing throttle/neutral launch signal. It expires after 60 seconds of waiting, or if the vehicle leaves the start area. This is a heuristic, not a confirmed join event from the game. Native races are not implemented. Existing autoArm backup field is accepted for backwards compatibility but no longer disables detection. No game inputs are sent. Speed group custom spacing is now stored relative to element edges, with migration from prior center offsets.

## v0.10.12 — in-game post-run analysis

No change to the backup format, track gates or database schema. The analysis is a read-only view of the completed run and the comparison selected before GO (including per-sector Optimal references). It opens from the upper-left Run Analysis button, in a right-side overlay. Contact clusters do not distinguish walls from vehicles. Heavy braking means a brake onset at >=100 km/h and a speed drop of >=20 km/h; reference braking requires recorded brake telemetry. Unconfirmed results are held in a per-page queue so the next run can start; confirm them before refreshing the page. Official times only enter the database after confirmation or successful result-window read. New runs remain independent of old pending results.

## v0.10.14 — countdown stability
- Joined direction remains frozen across transient position changes and invalid countdown snapshots.
- Lobby timeout 90 s; valid telemetry timeout 20 s; sustained departure 12 s.
- GO accepts a throttle rising edge in neutral or a forward gear at low speed near the start.
- Settings focus is released when leaving the menu during a race; menu closes at GO. Settings changes cannot replace the frozen reference through preview cleanup.
- Diagnostic recording includes live mode transitions and settings open/close events.

## v0.10.15 — cleaner interactive post-run map
Overview shows colored minisectors and white main-sector boundaries only. Insight filters reveal one type of marker at a time; wheel zoom is cursor-centered, dragging pans and Reset zoom restores the current scope. Analysis opens above the race HUD. Crash contacts require a reported impact with a measured speed drop of at least 10 km/h within 200 ms, excluding detected resets. Nearby qualifying contacts are grouped and the largest abrupt loss is displayed. This is a heuristic; it cannot reliably identify the obstacle or distinguish all simultaneous hard-braking events. No changes to the backup format, database or timing gates.

## v0.10.16 — conservative external race detection
Enter and idle RPM alone no longer display the timing HUD. A fresh Deadfall UI title or associated countdown label is required. Candidate expires after 60 seconds; no saved data or HUD settings changed.

## v0.10.17 — shared crash analysis
Dashboard and in-game Run Analysis now use the same local crash detector (contact counter increase plus a measured speed loss of at least 10 km/h within 200 ms, excluding reset transitions). Counts represent grouped crash events rather than raw contacts. Previously saved runs are recomputed when opened; raw telemetry and backup format remain unchanged. Missing speed/contact telemetry is marked unavailable. These events are not confirmed wall hits.

## v0.10.18 — clean benchmark capture build
Install in a **new folder** with the existing Bayview Racers extension disabled (not removed). A fresh extension ID starts with empty My Runs and Imported Runs, no personal records, no selected comparison and no driver profile. This package never seeds historic runs. Updating an existing installation does not erase its local database. Use your existing extension folder again later and re-enable it to recover your own history and preferences.

The original fixed 5 sectors per direction and all 68 downhill / 69 uphill minisectors are preserved as geometry only. Historic run paths, recorded times and obsolete track editor assets are not distributed. No reference is available during the first run; the neutral timing engine still records the run. The ordinary first run automatically records its position/speed points and 28-column telemetry from GO until finish (up to approximately 50 Hz); diagnostics are not required for this. A separate diagnostic recording from before Enter until after results is useful for developing countdown/launch detection. RaceTime/progress can be zero in this external free-roam event, even when present.

Set Driver name before joining. Confirm the official result if automatic matching fails. In Dashboard > My Runs > time > Show details, review Benchmark capture check and use Export benchmark candidate. The normal single-run format is retained; the candidate includes a local data-quality report, checking the schema, sector coverage, GO-to-finish coverage, essential channel availability and telemetry continuity. Warnings can be exported for inspection, not automatically treated as an approved benchmark. This does not claim that every telemetry value is physically correct. A benchmark is not yet bundled in this capture build. Collect a candidate for each supported car/direction as needed. For the public build, use a separate default benchmark reference that never counts toward personal records.

## v0.10.19 — shared Brake Comparison
Both views use shared-analysis.js for significant brake events, metrics and matching. Saved runs carry the original comparison IDs; dashboard Extended Analysis opens the saved run with that snapshot. Missing/deleted references remain unavailable. Brake intensity is sampled input, not measured brake pressure.

Brake Comparison prioritizes time on brake and speed loss (onset to minimum speed during braking). Brake input samples remain in telemetry for analog controls; no input percentage is shown. Significant events start at 100 km/h or more and lose at least 20 km/h. Matched brake onsets use spatial proximity along the reference path; unmatched events are not forced into comparisons.

## v0.10.20 — brake speed display
Both analysis views show braking onset speed → minimum speed during braking, in km/h, for the run and its reference. Detection, telemetry and backup schemas are unchanged.

## v0.10.21 — Launch Reaction
Shared analysis from existing run telemetry in Dashboard and in-game Run Analysis: neutral RPM rise to 200 km/h, N→1 RPM and elapsed time, 1→2 and 2→3 speed and observed limiter dwell. Corolla calibration: 90/160 km/h nominal limits and 8850+ RPM near the limiter. Dwell is not guaranteed recoverable race time. Missing neutral onset or telemetry gaps are reported, not invented. No backup schema changes; still a clean benchmark capture build.

## v0.10.22 — storage policy and locked countdown fallback
- Settings & Backup > Data storage reports estimated serialized run-record usage in MiB, configurable soft limit (512 MiB by default). Automatic cleanup is opt-in. It runs only after a successful new live save, never during import or restore. Keeps own PB and all current Optimal sector sources per car/direction, selected reference, new run, imported/unknown-date/unknown-car runs and all runs less than 24h old; also preserves direct comparison sources of protected runs. Deletes slowest relative to matching PB first, oldest as tie-breaker. If protected data prevents meeting the limit, exceeds it instead of discarding the new run. Full backup includes storage policy, HUD presets do not.
- When the external race title is absent, a fresh stationary full-brake lock after Enter (including neutral) followed by brake release and throttle starts the run at GO. It does not show the race HUD during the unconfirmed waiting period. Finish still requires race result UI.

## v0.10.23 — feed-only benchmark capture

105 telemetry columns from the documented read-only car feed (legacy 28-column exports remain accepted). Missing fields are kept as null. Engine power in watts and the car-info snapshot are captured at GO; Garage displays kW or BHP (Settings & Backup), without inferring unique upgrades. Power unit is in full backups, not HUD presets. No game DOM scraping. External Deadfall is detected via the verified Enter + forced brake / neutral / release signature or an official race-feed signal when available. Finish-gate estimate must be manually confirmed against the official result before saving. Keep the diagnostic recorder on during benchmark attempts if desired. Historic timing data is not bundled.
