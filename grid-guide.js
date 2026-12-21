// The guide runs a separate, read-only Grid with bundled samples. No IPC,
// imports, web receipts or per-player preferences enter its data source.
const GridGuide = (() => {
  'use strict';
  function open(unit) {
    const box = document.createElement('dialog');
    box.id = 'gridTour';
    box.setAttribute('aria-label', 'Database guide');
    const page = document.createElement('iframe');
    page.title = 'Database guide';
    page.src = 'database.html?guide=1' + (unit === 'mph' ? '&units=mph' : '');
    box.append(page);
    box.onclose = () => box.remove();
    document.body.append(box);
    box.showModal();
  }
  function finish() {
    const modal = window.frameElement?.closest('#gridTour');
    if (modal) modal.close();
    else location.replace('database.html');
  }

  // Existing database-demo rows store seconds, planar position, km/h and
  // pedals. Convert to Grid's in-memory format only, without synthetic IDB rows.
  async function load() {
    const [data, timing] = await Promise.all(['database-demo.json', 'timing-data.json']
      .map(path => fetch(path).then(reply => reply.json())));
    // The sample paths are planar. Project this private copy of the gates
    // onto the same plane so the usual sector and brake matching can run.
    const gates = [...timing.config.tracks.uphill.gates,...timing.layouts.uphill.flat()];
    for (const gate of gates) gate.center[2] = 0;
    const weekId = DDWeek.now();
    const runs = ['u-own', 'u-ref'].map((id,index) => {
      const row = data.runs.find(r => r.id === id);
      return {
        id, source:'own', direction:'uphill', carModel:'COROLLA', duration:row.duration,
        date:new Date(Math.max(DDWeek.start(weekId), Date.now()-index*240000)).toISOString(),
        powerW:row.power, resetCount:0, failed:false, estimated:false,
        weekId, splits:row.splits,
        bop:{active:true, mode:'full', source:'bigrace', engine:.9, mass:1.1, yaw:1, nos:1,
          governorOff:false, changed:true},
        points:row.points.map(([t,x,y,s]) => [t,x,y,0,s/3.6,0,0]),
        telemetryColumns:DDFeed.columns,
        telemetry:row.points.map(([t,x,y,s,brake,throttle]) => {
          const values = {receivedMs:t*1000,x,y,z:0,speed:s/3.6,brake,throttle,resets:0,impacts:0};
          return DDFeed.columns.map(col => values[col] ?? null);
        })
      };
    });
    return {runs, tracks:timing.config.tracks, layouts:timing.layouts};
  }
  function start({view, render, openLap, closeLap}) {
    const panel = document.createElement('aside');
    panel.id = 'tourCard';
    panel.setAttribute('aria-label','Guide controls');
    panel.innerHTML = `<div class="tourCopy" aria-live="polite">
      <div class="over cyan"></div><h2></h2><p></p></div>
      <div class="flex"><button id="skipguide" class="quiet">Exit guide</button>
      <button id="prevguide">Back</button><button id="nextguide" class="primary">Next</button></div>`;
    const ring = document.createElement('div');
    ring.id = 'tourSpot';
    ring.setAttribute('aria-hidden','true');
    document.body.append(panel,ring);
    const steps = [
      ['#periods', 'Choose Weekly', 'Try Weekly to see this week’s times for your car and route. Weeks reset Monday at 05:00 CET/CEST. Week 0 (Beta) stays out of All time.', () => view.period === 'current'],
      ['.table', 'Open a lap', 'Click a time to review it. Purple marks a personal best, WB a weekly best. Hover or tap BoP to inspect car changes.', () => !!view.id],
      ['.compare', 'Compare two laps', 'Choose the other example next to “vs”. Auto looks for your quickest matching BoP. Changing this comparison leaves your in-game reference alone.', () => !!view.ref && view.ref !== 'none'],
      ['.sectors', 'Focus on a sector', 'Select a sector to zoom in. Green means time gained, red means time lost and purple marks your best sector.', () => !!view.sector],
      ['.plot.map', 'Read the track', 'Use the map controls to zoom or select a numbered brake point. The gold line is your reference. Change the layer to see throttle or sectors.'],
      ['.plot.speed', 'Inspect a point', 'Click anywhere on the speed trace to replay that part of the lap. Cyan is your speed and gold is the reference.', () => Number.isFinite(view.inspect)],
      ['.replay', 'Replay the corner', 'Drag the timeline, pause or slow the replay. Choose Split when both cars are visible to compare them side by side.'],
      ['.advice', 'Review your braking', 'Pick a numbered point to compare inputs. Race coach needs matching BoP. Highway shows nitrous on the map and trace instead.'],
      ['.deep', 'Explore your own runs', 'Driving profile, Minisectors and All inputs show more detail. In your database use the three dots beside a time to set your next race reference. Finishing closes these examples.']
    ];
    let index = 0, pending = false;
    const back = panel.querySelector('#prevguide'), next = panel.querySelector('#nextguide');
    panel.querySelector('#skipguide').onclick = finish;
    back.onclick = () => move(index-1);
    next.onclick = () => move(index+1);
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && !document.querySelector('dialog[open]')) {
        ev.preventDefault(); ev.stopImmediatePropagation(); finish();
      }
    }, true);

    function focusStep(scroll) {
      const [selector, title, copy] = steps[index];
      const target = document.querySelector(selector);
      if (!target) return;
      panel.querySelector('.over').textContent = 'Database guide · Example laps · '+(index+1)+' / '+steps.length;
      panel.querySelector('h2').textContent = title;
      panel.querySelector('p').textContent = copy;
      next.textContent = index === steps.length-1 ? 'Finish' : 'Next';
      back.disabled = index === 0;
      // Keep Tab and touch on the highlighted controls. Database actions are
      // blocked separately even if triggered from keyboard shortcuts.
      for (const el of document.querySelectorAll('[data-tour-inert]')) {
        el.inert = false;
        delete el.dataset.tourInert;
      }
      // Disable entire branches, including clickable table rows and SVG pins.
      // Keep overlays and the step buttons outside the inert branches.
      for (let branch = target; branch !== document.body; branch = branch.parentElement) {
        for (const sibling of branch.parentElement.children) {
          if (sibling === branch || sibling === panel || sibling.matches('dialog,#hover,#toast')) continue;
          sibling.setAttribute('data-tour-inert','');
          sibling.inert = true;
        }
      }
      document.body.style.paddingBottom = (panel.offsetHeight+44)+'px';
      const rect = target.getBoundingClientRect();
      Object.assign(ring.style,{
        top:(rect.top+scrollY-3)+'px', left:(rect.left+scrollX-3)+'px',
        width:(rect.width+6)+'px', height:(rect.height+6)+'px'
      });
      if (scroll) {
        const free = panel.getBoundingClientRect().top;
        window.scrollBy(0,rect.top-Math.max(14,(free-rect.height)/2));
      }
    }
    async function move(i) {
      if (pending || i<0) return;
      if (i>=steps.length) return finish();
      pending = true;
      try {
        index = i;
        view.period = i ? 'current' : 'all';
        if (i<2) {
          if (view.id) closeLap();
          else render();
        } else if (!view.id || i===2 || (i>=3 && !view.ref)) {
          await openLap(i===2 ? '' : 'u-ref');
        } else if (i===3 && view.sector) {
          view.sector = 0;
          render();
        }
      } finally {
        pending = false;
        focusStep(true);
      }
    }
    const afterRender = () => {
      if (pending) return;
      const done = steps[index][3];
      if (done?.()) move(index+1);
      else focusStep(false);
    };
    window.addEventListener('resize',()=>focusStep(true));
    focusStep(true);
    return afterRender;
  }
  return {open,load,start,finish};
})();
