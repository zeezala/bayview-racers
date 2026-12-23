// Only an explicit click asks the worker to send eligible, previously unshared records.
// This view never prepares a run from a row in the DOM or from an imported file.
(() => {
  'use strict';
  const driver = document.getElementById('linkedDriver');
  if (driver) {
    // Keep Settings & Backup focused on local files. Website connection in the
    // in-game editor owns the single online consent and the pairing workflow.
    let revision = 0;
    async function refreshProfile() {
      const current = ++revision;
      const profile = await chrome.runtime.sendMessage({type:'dd-share-settings'}).catch(() => null);
      if (current !== revision) return;
      const linked = Boolean(profile?.link && profile.nickname);
      driver.textContent = linked ? profile.nickname : !profile || profile.error ? 'Unavailable' : 'Not connected';
      driver.classList.toggle('linked', linked);
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.bvrSeason1Offline || changes.bvrSeason1Board)) refreshProfile();
    });
    refreshProfile();
    return;
  }

  const courses = new Map([
    ['uphill', 'Deadfall · Uphill'],
    ['downhill', 'Deadfall · Downhill'],
    ['downhill-no-jump', 'Deadfall · Downhill (no jump)'],
    ['downhill-with-jump', 'Deadfall · Downhill (with jump)'],
    ['highway', 'Highway Race']
  ]);
  const errors = {
    NOT_PAIRED: 'Connect your profile in Settings → Website connection, then try again.',
    OFFLINE: 'Could not reach Bayview Racers. Check your connection and try again.',
    CLOCK_SKEW: 'The recorded race week has not started yet. Your runs are saved locally. Check your clock and try again later.',
    UPLOADS_PAUSED: 'Uploads are paused. Your runs are saved locally. Try again later.',
    PUBLIC_CONSENT_REQUIRED: 'Your runs are saved locally. Select “Allow public sharing” in your profile on the Bayview Racers website, then click Share best times again.',
    BLOCKED: 'Uploads are unavailable for this profile.'
  };
  function format(ms) {
    const pad = (n, length = 2) => String(n).padStart(length, '0');
    return pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60) + '.' + pad(ms % 1000, 3);
  }

  let pending = false;
  async function share() {
    if (pending) return;
    pending = true;
    const launch = document.getElementById('shareBestTimes');
    const box = document.createElement('dialog');
    box.id = 'ddBestTimes';
    box.setAttribute('aria-labelledby', 'ddBestTitle');
    box.innerHTML = `<div class="over">Share best times</div>
      <h2 id="ddBestTitle" role="status">Sharing available times…</h2>
      <div id="ddBestRows"></div><p hidden></p>
      <div class="confirm"><button id="ddBestClose" class="primary" autofocus>Close</button></div>`;
    const heading = box.querySelector('h2'), rows = box.querySelector('#ddBestRows');
    const note = box.querySelector('p');
    box.querySelector('button').onclick = () => box.close();
    box.onclose = () => box.remove();
    document.body.append(box);
    box.showModal();
    launch.disabled = true;
    try {
      const answer = await chrome.runtime.sendMessage({type:'dd-share-available'});
      if (!answer?.ok || !Array.isArray(answer.shared)) {
        heading.textContent = 'Sharing unavailable';
        note.textContent = errors[answer?.error] || 'Could not confirm your uploads. Check Website connection and try again.';
        note.hidden = false;
        return;
      }
      const {shared, failed, available, alreadyShared, excluded=[]} = answer;
      const count = shared.length;
      heading.textContent = count ? count + (count === 1 ? ' run shared' : ' runs shared') :
        failed || available ? 'No new uploads confirmed' :
        excluded.length ? 'No new times shared' :
        alreadyShared ? 'All available times shared' : 'No eligible times to share';
      function addRow(item,skipped) {
        const row = document.createElement('div'), label = document.createElement('span');
        const time = document.createElement('b');
        row.className = 'dd-best-row';
        label.textContent = (courses.get(item.course) || item.course) + ' · ' + (item.carName || item.carKey);
        if (Number.isSafeInteger(item.weekId)) {
          const period = document.createElement('small');
          period.textContent = item.weekId ? 'Week ' + item.weekId : 'Week 0 (Beta)';
          label.append(period);
        }
        time.textContent = Number.isSafeInteger(item.timeMs) && item.timeMs>0 ? format(item.timeMs) : '—';
        row.append(label, time);
        if (skipped) {
          const reason = document.createElement('span');
          reason.className = 'dd-best-reason';
          reason.textContent = item.reason;
          row.append(reason);
        }
        rows.append(row);
      }
      for (const item of shared) addRow(item,false);
      if (excluded.length) {
        const title = document.createElement('h3');
        title.textContent = 'Not shared · latest per car, route and week';
        rows.append(title);
        for (const item of excluded) addRow(item,true);
      }
      if (failed) {
        note.textContent = failed + (failed === 1 ? ' run could' : ' runs could') +
          ' not be confirmed. ' + (errors[answer.error] || 'Your runs are saved locally. Try again later.');
        note.hidden = false;
      }
      if (count) document.dispatchEvent(new Event('grid-uploads'));
    } catch {
      heading.textContent = 'Sharing unavailable';
      note.textContent = errors.OFFLINE;
      note.hidden = false;
    } finally {
      pending = false;
      launch.disabled = false;
    }
  }
  globalThis.DDGarageShare = Object.freeze({open:share});
})();
