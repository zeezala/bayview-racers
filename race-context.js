/* Per-run context from the official car feed. A result can only refine an
 * independently completed race. It never triggers a start or a finish. */
(function(root) {
  'use strict';
  const modes = new Set(['off', 'models', 'full']);
  const sources = new Set(['none', 'lobby', 'bigrace', 'solo', 'canyon']);
  const reasons = new Set(['line', 'outrun-win', 'outrun-loss', 'blown', 'totalled', 'timeout']);
  const missingCodes = new Set(['NOT_FOUND','NOT_READY','INVALID','LOST','UNKNOWN']);
  const missingReason = code => missingCodes.has(code) ? code : undefined;
  const maxChanges = 16;
  const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
  const num = v => Number.isFinite(v) ? v : null;
  const bool = v => typeof v === 'boolean' ? v : null;
  const factor = v => Number.isFinite(v) && v >= 0 && Number.isFinite(v * 100);

  function clean(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const {active, mode, source, engine, nos, mass, yaw, governorOff} = value;
    if (bool(active) === null || !modes.has(mode) || !sources.has(source) ||
        !factor(engine) || !factor(nos) || !factor(mass) || !mass || !factor(yaw) ||
        bool(governorOff) === null) return null;
    const changed = engine !== 1 || nos !== 1 || mass !== 1 || yaw !== 1 || governorOff;
    if ((!active && changed) || (active && mode === 'off')) return null;
    return {active, mode, source, engine, nos, mass, yaw, governorOff, changed};
  }

  const read = m => m?.car === false ? null : clean(m?.bop);
  const same = (a, b) => a && b && a.active === b.active && a.mode === b.mode &&
    a.source === b.source && a.engine === b.engine && a.nos === b.nos &&
    a.mass === b.mass && a.yaw === b.yaw && a.governorOff === b.governorOff;

  // Also used on import. Do not retain arbitrary nested feed fields.
  function history(first, values) {
    const out = [];
    if (!first?.active || !Array.isArray(values)) return out;
    let previous = first, last = -1;
    for (const entry of values.slice(0, maxChanges)) {
      const frame = count(entry?.frame), bop = clean(entry?.bop);
      if (frame === null || frame <= last || !bop?.active || same(previous, bop)) continue;
      out.push({frame, bop});
      previous = bop;
      last = frame;
    }
    return out;
  }

  const finishWait = 5; // seconds from the gate, including delayed results
  function timeSource(run) {
    if(run.pendingUntil)return 'Awaiting game time…';
    if(run.estimated)return 'Estimated finish';
    const method=run.finishMethod||'';
    if(/^Game finishTime \(gate \d+\.\d{6} s\)$/.test(method))return 'Game time';
    if(/^(Automatic|Auto-recorded|Highway automatic) finish gate\b/.test(method))return 'Backup time';
    if(method==='Confirmed official time')return 'Manual time';
    return 'Source unknown';
  }
  const gameMethod = gate => 'Game finishTime (gate ' + gate.toFixed(6) + ' s)';
  function validFinish(result, gate) {
    return !!result && count(result.previous)!==null && result.total===result.previous+1 &&
      Number.isFinite(result.seconds) && result.seconds>0 && result.seconds<=360 &&
      Math.abs(result.seconds-gate)<=0.25 && Number.isFinite(result.at) &&
      result.at>=gate-0.25 && result.at<=gate+finishWait;
  }

  function finishClock(go) {
    const {track,carModel,carKey}=go, resets=count(go.events?.resets);
    let previous=count(go.events?.raceFinishes), priorTime=go.events?.finishTime;
    let candidate=null, closed=false, frame=-1;
    function sample(m,elapsed) {
      if(closed)return;
      if(!m || m.track!==track || m.carModel!==carModel || m.carKey!==carKey ||
         m.car===false || m.state?.replay || m.race?.aborted || resets===null ||
         m.events?.resets!==resets){closed=true;return;}
      if(Number.isFinite(m.frame)){
        if(m.frame<=frame)return;
        frame=m.frame;
      }
      const total=count(m.events.raceFinishes);
      if(total===null)return;
      // The game can reset its counter mid-race. A decrease is never a finish.
      if(previous!==null && total>previous){
        const seconds=m.events.finishTime, reason=m.events.finishReason;
        if(total===previous+1 && seconds!==priorTime && (reason==null || reason==='line'))
          candidate={previous,total,seconds,at:elapsed};
        closed=true;
      }
      previous=total;
      priorTime=m.events.finishTime;
    }
    return {sample,
      waiting:(elapsed,gate)=>!closed && previous!==null && elapsed-gate<finishWait,
      result:gate=>validFinish(candidate,gate)?candidate:null};
  }

  function start(go) {
    let model = go?.carModel || null, key = num(go?.carKey);
    let finishes = count(go?.events?.raceFinishes), ended = false, lastFrame = -1;
    let first = null, current = null, pending = null;
    const changes = [];
    let missing = 'UNKNOWN';

    function sample(m) {
      if (ended || !m || m.car === false || m.state?.replay ||
          (model && m.carModel !== model) || (key !== null && m.carKey !== key)) return;
      const frame = count(m.frame);
      if (frame !== null && frame <= lastFrame) return;
      if (frame !== null) lastFrame = frame;
      if (!model && m.carModel) model = m.carModel;
      if (key === null) key = num(m.carKey);

      // finishReason and finishTime remain latched from the previous event.
      const total = count(m.events?.raceFinishes);
      if (finishes === null) finishes = total;
      if (m.state?.finished || m.race?.aborted || (total !== null && total > finishes)) {
        ended = true;
        return;
      }

      // Stable frames do not allocate a new object. A blank sample or a
      // return to free-roam defaults must never erase the race setup.
      if (same(current, m.bop)) {
        pending = null;
        return;
      }
      const bop = read(m);
      if (!bop && !first) {
        if (m.bopReady === false || m.bop?.ready === false) {
          if (missing !== 'INVALID') missing = 'NOT_READY';
        } else if (m.bop != null) missing = 'INVALID';
        else if (missing === 'UNKNOWN') missing = 'NOT_FOUND';
      }
      if (!bop || (current && !bop.active)) {
        pending = null;
        return;
      }
      // Some feeds still show 'off' at GO. Prefer the first active reading.
      if (!current?.active) {
        first = current = bop;
        return;
      }
      if (frame === null || changes.length === maxChanges) return;
      // Only record a change after a second, distinct frame confirms it.
      if (!same(pending?.bop, bop)) {
        pending = {frame, bop};
        return;
      }
      changes.push(pending);
      current = bop;
      pending = null;
    }

    function snapshot(diagnostics = false) {
      const result = {bop: first && {...first}};
      if (diagnostics && !first) result.bopReason = missing;
      if (changes.length) result.bopChanges = history(first, changes);
      return result;
    }
    sample(go);
    return {sample, snapshot};
  }

  function label(value, direction='highway') {
    const b = clean(value);
    if (!b) return 'BoP unavailable';
    if (!b.active) return 'BoP off';
    if (!b.changed) return 'BoP active · No changes';
    const parts = [];
    for (const [name, factor] of [['Engine', b.engine], ['Nitrous', b.nos], ['Weight', b.mass], ['Yaw', b.yaw]]) {
      if (factor === 1 || (name === 'Nitrous' && direction !== 'highway')) continue;
      const amount = Math.abs(factor - 1) * 100;
      const percent = amount < 0.01 ? '<0.01' : Number(amount.toFixed(2));
      parts.push(name + ' ' + (factor < 1 ? '−' : '+') + percent + '%');
    }
    if (b.governorOff) parts.push('Speed limiter off');
    return parts.join(' · ') || 'BoP active · No changes';
  }

  function diagnostic(m) {
    const race = m?.race || {}, events = m?.events || {}, canyon = m?.mode?.canyon || {};
    const route = race.routeKey;
    return {
      bop: read(m), track: num(m?.track),
      race: {
        routeKey: typeof route === 'string' && (!route || /^[\w.-]{1,48}:-?\d{1,10}:[fr]$/.test(route)) ? route : null,
        lapValid: bool(race.lapValid), aborted: bool(race.aborted), standingStart: bool(race.standingStart),
        raceTime: num(race.raceTime), lapTime: num(race.lapTime), lastLap: num(race.lastLap)
      },
      mode: {canyon: {
        on: bool(canyon.on), name: typeof canyon.name === 'string' ? canyon.name.slice(0, 80) : null,
        role: canyon.role === 'lead' || canyon.role === 'chase' ? canyon.role : null,
        score: num(canyon.score), gapM: num(canyon.gapM), progress: num(canyon.progress)
      }},
      events: {
        resets: count(events.resets), lapsCompleted: count(events.lapsCompleted),
        raceFinishes: count(events.raceFinishes), finishTime: num(events.finishTime),
        finishPlace: count(events.finishPlace), finishReason: reasons.has(events.finishReason) ? events.finishReason : null
      },
      hud: {raceHidden: bool(m?.hud?.raceHidden)},
      perf: {fps: num(m?.perf?.fps), dropped: count(m?.perf?.dropped)}
    };
  }

  const api = {start, read, clean, history, label, diagnostic, missingReason, finishClock, gameMethod, validFinish, finishWait, timeSource};
  if (typeof module !== 'undefined') module.exports = api;
  else root.DDRaceContext = api;
})(globalThis);
