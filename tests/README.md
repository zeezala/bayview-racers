# Bayview Racers | Archiv testů

Postupy níže popisují starší vývojové verze. Některé kontroly vyžadují původní historii, diagnostiku nebo nástroje mimo veřejný repozitář.

# DD-088 až DD-091 | Highway a export

Z kořene repozitáře spustit python -B tests/highway-recorder.integration.py a python -B tests/highway-finish.integration.py. Druhý skript bez argumentů používá simulovaný dojezd. První argument je volitelná soukromá složka se čtyřmi diagnostikami z 15. prosince a souborem deadfall-diagnostic-2026-12-17T02-29-37-652Z.json. Druhý volitelný argument je cesta k rozbalené QA verzi. Vstupy zůstávají mimo projekt, komunikace se serverem je simulovaná.

Při přehrání se čekání a Get ready doplní podle snímků majitele. Původní rozšíření zaznamenalo až nulu hodin a jejich zánik. Průběžné zobrazení hodin je simulované, pohyb auta a čas počátku jsou z diagnostiky. Vyžadovat jediný start a uložení, 1:15,56 při zobrazení na setiny, trace bez sektorů s šestým polem pro NOS a shodu ručního i automatického sdílení. Šest starších průjezdů prověřuje geometrii bez potvrzení přesnosti. Před veřejným vydáním ověřit další dojezd nezávislým časem hry. Pro stažení obou typů JSON použít tools/check_beta_extension.py v kořeni studia.

# DD-066 | Záložní rozpoznání startu

Z kořene repozitáře spustit python -B tests/canyon-fallback.integration.py a python -B tests/panel-performance.integration.py 0940b18. Zvlášť spustit druhý příkaz s dalším argumentem, cestou do soukromé složky se čtyřmi diagnostikami. Případ 04:35:34 musí být bez GO, uložení a delty i při porovnání s verzí, která dříve spustila falešný start. Ostatní tři záznamy musejí zachovat jediný GO a přesně shodné výsledky. Test vrací chybu při odchylce. Původní záznamy neukládat do projektu.

# DD-064 | Výkon za závodu

Z kořene repozitáře spusť python -B tests/panel-performance.integration.py 08f43d7 pro srovnání čtyř upravovaných souborů s původním stavem. Bez revize proběhne kontrola opakovatelnosti aktuální verze. Test používá 400 prvků, z nich 12 mění text, třídu a styl v každé ze 360 dávek, 150 řádků chatu a 10 aktualizací hodin. Měří čas v obsluze změn a časovačích s virtuálním plánováním. Ověřuje také lokalizaci, nejednoznačnost, výměnu panelu, průjezdy a hodnoty delty v obou režimech.

Druhým argumentem za revizí může být složka se čtyřmi soukromými diagnostikami z 13. a 14. prosince. Tato varianta provede místo zátěžového testu porovnání přehrání telemetrie bez panelu. Nepřidávat soubory do Gitu. Shoda s výchozí verzí neprokazuje správnost každého historického startu. Viz docs/TESTING.md.

# Start detector regression tests

## DD-026 / DD-027

Run `python -B tests/canyon-fallback.integration.py` for the gear matrix and rejection cases. The optional argument is the private 2026-12-16T21-16-19-908Z diagnostic path. Do not commit the recording. The replay uses the recorded telemetry fields relevant to start and timing. It reconstructs a join and a released brake immediately before the first sample, because capture began partway through a brake lock. No panel is supplied. The first rising throttle edge is at 24588.415 ms. Expect one start, one local save request and no sharing eligibility. The mock does not persist the run.

The Spanish waiting panel is based on the owner's screenshot. The subsequent prompt, clock and other translations are synthetic examples. Exercise the Spanish panel with `python -B tests/canyon-panel.integration.py` and the 21 example layouts with `node tests/race-start-dom.test.cjs`. For an unrecognized panel check `dom-panel-health` and `panelHealth` in the diagnostic. Counts and reason labels exclude raw page text. The replay does not establish exact in-game GO or replace the archived checks below.

Run `python -B tests/canyon-panel.integration.py` with Playwright and Chrome. It compares the original and expanded panels in both directions using bundled references, simulated game UI and mock storage. Check Joining controls, Ready, visible Delta, identical GO and finish, and one save. This does not replace archived race diagnostics.

Run `node tests/race-start-dom.test.cjs` from the extension directory. Pure synthetic state-machine tests require no browser or private data. Tests cover panel grammar, near-zero clock, stale/late clock, cancel/rejoin, missing countdown, invalid feed, photo suspension and recovery. No owner fixtures included. Before releasing any timing-affecting change, re-run archived Uphill and Downhill diagnostics and both missed-start recordings (04:18:39 and 04:35:34), compare exact GO, finish and save count. Test cancel/rejoin, missing UI, held throttle, no throttle, duplicate Enter, photo return and Delta Bar visibility during reference loss. TEST-REPORT.txt distinguishes actual telemetry from synthetic DOM labels and mocked IPC.

`node tests/delta-render.test.cjs`: executes production `showDelta` in a mocked DOM for linked/detached layouts, all visibility choices, 5–10 s near-zero/unmatched/recovery sequence, and stale hidden flags. Does not simulate browser CSS; isolated Chromium verification is recorded in TEST-REPORT.txt.

`node tests/diagnostic-notify.test.cjs`: production notification callback checks iframe readiness/detachment, lifecycle inactivity, missing window, strict target origin, exception containment and recovery. The renderer test now verifies every finite delta is visible even with old nonzero deadband settings.


0.12.47: `node tests/preset-settings.test.cjs` verifies Retro 24 / user custom 100 and control availability. The detector suite also exercises hybrid ownership, missing live panel, transient absence, hidden-state suspension, fallback-only, stale clock, sustained +45 and reference ceiling. Full recorded and synthetic AFK browser replay results are in TEST-REPORT.txt; user fixtures are not included.

0.12.48: `node tests/neutral-flash.test.cjs` exercises production speed paint, 23 cases including neutral rev/recovery, invalid limits, settings, forward/reverse/top gear, stale feed and preview. Browser results in TEST-REPORT.txt.

0.12.49: `node tests/neutral-flash.test.cjs` now covers 91 cases, including all gears N/1–5, redline fallback independent of upshift hints and earlier calculated shift points.

## 0.12.50
`node tests/v1250.test.cjs` covers new telemetry, name, input-time and profile/preset helpers. Existing suites continue to exercise legacy behavior. See TEST-REPORT.txt for isolated Chromium and archived run validation; no real user data is included in this archive.

0.12.51.1: `python tests/highway-recorder.integration.py` and `python tests/popup-setup.integration.py` use isolated Chromium and mock IPC. They do not connect to the live game.

0.12.51.2: `node tests/highway-delta.test.cjs` and `python tests/highway-delta.integration.py` cover the independent positional matcher and shared renderer integration with mocked reference IPC.

## DD-002 • Playwright na Windows 10

Ověřeno na Pythonu 3.14.6 s Playwrightem 1.66.0 a instalovaným Chrome. V kořeni studia lze prostředí obnovit pomocí `python -m venv .venv` a `.\.venv\Scripts\python.exe -m pip install playwright==1.66.0`. Pro opakované spuštění z kořene repozitáře v PowerShellu stačí následující příkazy.

```powershell
..\.venv\Scripts\python.exe -B tests/highway-delta.integration.py
..\.venv\Scripts\python.exe -B tests/highway-recorder.integration.py
..\.venv\Scripts\python.exe -B tests/popup-setup.integration.py
```

Testy používají dočasný profil bez přihlášení do hry. Na ostatních systémech se standardně používá Chromium dodané přes Playwright. Pro jiný místní Chromium lze nastavit DD_CHROMIUM_PATH na cestu ke spustitelnému souboru.

## DD-005 • simulace sdílení

Z adresáře rozšíření spustit také následující tři soubory.

```powershell
node tests/share-retention.test.cjs
..\.venv\Scripts\python.exe -B tests/share-ui.integration.py
..\.venv\Scripts\python.exe -B tests/share-worker.integration.py
```

První sada ověřuje ochranu odložených rekordů při úklidu. Test UI používá dočasný profil, odpojenou síť, skutečné panely a simulované odpovědi. Test pozadí spouští kód workeru ve stránce s dočasnou IndexedDB a náhradou rozhraní Chrome. Ověřuje souhlas, lepší, shodné a pomalejší časy, modely, varianty závodu, souběžné potvrzení, výpadek, zálohu a opětovné načtení. Poslední část přehraje přibalenou stopu Uphill přes recorder.js, počká na uložení a nabídku, zvolí Later a zkusí odložené sdílení. Nepoužívá osobní jízdy ani skutečnou hru.
