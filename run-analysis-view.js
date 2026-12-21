/* Run analysis uses the same layout in the game and in the setup example.
 * Only static markup here. Driver names and measurements are assigned via textContent. */
globalThis.DDRunAnalysisView=(()=>{
 'use strict';
 const colors={base:'#66778a',fast:'#53e5af',slow:'#ff8688',pb:'#bf9dff',brake:'#54e6f4',impact:'#ffb363',track:'#263646'};
 function mount(host,preview=false){
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
:host{
 all:initial;position:fixed;inset:0;pointer-events:none;color-scheme:dark;
 --base:#090f16;--card:#111b27;--line:#253343;--ink:#f2f7fc;--soft:#a5b6c8;
 --cyan:#54e6f4;--gain:#53e5af;--loss:#ff8688;--violet:#bf9dff;--reference:#ffcd72;
 --display:Bahnschrift,"Segoe UI",sans-serif;
 color:var(--ink);font:500 14px/1.35 "Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums
}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,select{cursor:pointer;color:inherit;font:inherit;font-weight:600;background:#182434;
 padding:7px 10px;border:1px solid var(--line);border-radius:9px;transition:background .16s,border-color .16s,color .16s}
button:hover:enabled,select:hover{background:#22354a;border-color:#41617a}
button:focus-visible,summary:focus-visible,select:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}
small,.muted{color:var(--soft)}
.loss{color:var(--loss)}.gain{color:var(--gain)}.pb{color:var(--violet)}.neutral{color:var(--ink)}
#panel{pointer-events:auto;position:absolute;inset:12px 12px 12px auto;width:min(74vw,1000px);min-width:0;
 display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:17px;
 background:radial-gradient(ellipse at 63% 0%,#102334,transparent 58%),var(--base);box-shadow:0 12px 40px #0009}
#panel[popover]{position:fixed;margin:0;padding:0;height:auto;color:inherit}
#panel::backdrop{background:transparent;pointer-events:none}
#panel:not(.preview):not([popover]){left:12px;right:auto}
#panel.preview{inset:0;width:100%;border:0;border-radius:0;box-shadow:none}
header{display:flex;align-items:center;gap:8px;flex-shrink:0;padding:11px 16px;background:#0b121bf0;border-bottom:1px solid #223041}
header svg{width:64px;flex-shrink:0;margin-right:5px}
header strong{flex:1;font-size:17px;letter-spacing:-.3px;border-left:1px solid #314151;padding-left:13px}
header button{padding:0 9px;min-height:31px;font-size:18px;line-height:1}
#extended{font-size:12px;white-space:nowrap;color:var(--cyan);background:#193644;border-color:#285063}
#extended:enabled:hover{background:#224658}
#extended:disabled{opacity:.68;cursor:default}
#content{display:flex;flex-direction:column;gap:12px;padding:14px 16px;flex:1;min-height:0;
 overflow:auto;overscroll-behavior:contain;scrollbar-color:#33465a transparent;scrollbar-width:thin}
h3{margin:0;color:var(--soft);font-size:11px;font-weight:700;letter-spacing:1.55px;text-transform:uppercase}
.summary-grid{display:grid;grid-template-columns:1fr 1.15fr;gap:12px;flex-shrink:0}
.summary-grid>*{min-width:0}
.race-summary,.launchsummary,.map-area{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px 16px}
.race-summary{display:flex;flex-direction:column;justify-content:center;
 background:linear-gradient(112deg,#123040,#101c2a 66%);border-color:#284056}
#meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px;position:relative;font-size:12px;color:#c3d6e5}
#metaText{overflow-wrap:anywhere}
#headline,.launch-total,.launch-row{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
h2,.launch-total strong,.sector strong{font-family:var(--display);line-height:1;font-weight:600;letter-spacing:-.04em}
h2{font-size:clamp(28px,3.8vw,46px);margin:9px 0 0}
#lapDelta{font-size:18px;font-weight:700}
#status{font-size:11px;margin-top:8px}
#status:not(.pb){color:var(--soft)}
#bopBadge{padding:2px 6px;border:1px solid #347087;border-radius:5px;background:#102e40;color:var(--cyan);font:700 11px/1.3 system-ui;cursor:help}
#bopHint{display:none;position:absolute;z-index:11;left:0;top:100%;width:max-content;max-width:min(315px,100%);white-space:pre-line;
 background:#102132;border:1px solid #347087;border-radius:7px;box-shadow:0 6px 18px #0009;padding:9px 11px;
 color:#f1f8ff;text-align:left;text-transform:none;letter-spacing:normal;font:500 12px/1.5 system-ui}
#bopBadge:is(:hover,:focus) #bopHint{display:block}
.launchsummary{height:100%;position:relative}
.launch-head{display:flex;justify-content:space-between;align-items:center;gap:5px}
.launch-total{margin:7px 0}
.launch-total strong{font-size:30px}
.launch-total span{font-size:13px;font-weight:700}
.launch-stats{display:flex;gap:5px 12px;flex-wrap:wrap;font-size:12px;color:#d9e7f2}
.launchsummary small{display:block;font-size:11px}
.launchsummary>small{margin-top:5px}
.upshifts{display:inline-block;margin-top:6px;color:var(--cyan);font-size:11px}
.upshifts summary{cursor:pointer;list-style:none;padding:3px 7px;background:#193644;border-radius:6px}
.upshifts summary::before{content:'▸ '}
.upshifts[open] summary::before{content:'▾ '}
.shift-pop{display:none;position:absolute;z-index:10;top:calc(100% - 12px);left:14px;width:min(236px,calc(100% - 28px));
 padding:12px;background:#182434;border:1px solid #41617a;border-radius:9px;box-shadow:0 6px 18px #000b;color:var(--ink)}
.upshifts[open] .shift-pop,.upshifts:hover .shift-pop,.upshifts:focus-within .shift-pop{display:block}
.launch-row{font-size:12px;margin:6px 0;gap:6px}
.launch-row>span:first-child{width:44px;color:var(--soft)}
.launch-loss{color:var(--loss)}.launch-muted{color:var(--soft)}
.sector-area{flex-shrink:0}
#sectors{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin-top:7px}
.sector{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 9px;
 min-width:0;min-height:50px;padding:7px 3px;text-align:center;font-size:12px;background:#111c28}
.sector strong{font-size:18px}
.sector small{font-size:12px}
.sector[aria-pressed=true],.sector:hover:enabled{border-color:#387e88;color:var(--cyan);background:#14313c}
.sector[aria-pressed=true] small{color:inherit}
.map-area{display:flex;flex-direction:column;flex:1;min-height:306px;padding:12px 15px}
.map{position:relative;width:100%;flex:1;min-height:140px;margin:4px 0;overflow:hidden}
.map svg{width:100%;height:100%;position:absolute;inset:0;display:block;cursor:grab;touch-action:none}
.map svg:active{cursor:grabbing}
.mapzoom{margin-left:auto;color:var(--soft);font-size:12px;align-self:center}
.filters{display:flex;align-items:center;gap:3px;flex-wrap:wrap;padding:3px;background:#0b141f;
 border:1px solid var(--line);border-radius:11px;margin-top:7px}
.filters button{font-size:12px;padding:5px 9px;color:var(--soft);background:transparent;border:0;border-radius:7px}
.filters button:hover:enabled{color:var(--ink);background:#1a2938}
.filters button[aria-pressed=true]{color:var(--cyan);background:#193644}
.filters .mapzoom{padding-inline:6px}
.tooltip{position:absolute;z-index:2;pointer-events:none;max-width:min(340px,100% - 10px);padding:8px 10px;
 background:#0b141ff2;border:1px solid #41617a;border-radius:9px;box-shadow:0 8px 20px #0008;font-size:12px;line-height:1.35;white-space:pre-line}
.tooltip strong{display:block;color:var(--ink)}
.legend{display:flex;gap:6px 13px;flex-wrap:wrap;font-size:11px;color:var(--soft);margin-top:6px}
.legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;vertical-align:1px}
.legend .line{display:inline-block;vertical-align:middle;width:14px;height:0;border-top:3px solid currentColor;border-radius:2px;margin-right:6px}
.hint,#caveat{font-size:11px;color:#92a7bc;margin-top:5px}
#caveat{font-size:10px;line-height:1.25;margin-top:3px}
#confirm{display:none!important}
#launch{pointer-events:auto;position:fixed;top:16px;left:16px;display:flex;align-items:center;gap:12px;min-width:min(295px,97vw);
 padding:13px 15px 16px;border:1px solid #284056;border-radius:14px;background:#111b27;
 box-shadow:0 8px 24px #0007;text-align:left;overflow:hidden}
.keycap{background:#193644;color:var(--cyan);border:1px solid #387e88;border-radius:9px;
 min-width:48px;height:48px;display:grid;place-items:center;font-size:25px;font-weight:800}
.la{display:flex;flex-direction:column;gap:3px;flex:1}
.la small{color:var(--cyan);font-size:10px;font-weight:700;letter-spacing:.12em}
.la strong{font-size:17px}.la span{color:var(--soft);font-size:11px}
#launchProgress{position:absolute;height:3px;background:var(--cyan);bottom:0;left:0;width:100%}
#reminder{padding:9px 12px;background:#2c2517;color:#ffda65;border-bottom:1px solid #e5b64a;font-size:12px;display:flex;gap:8px;align-items:center}
#dismissReminder{margin-left:auto}
@media(max-width:1020px){#panel{width:calc(100vw - 24px)}}
@media(max-height:780px),(max-width:740px){
 header{padding:8px 11px}#content{padding:10px;gap:8px}
 .summary-grid{gap:8px}.race-summary,.launchsummary,.map-area{padding:10px 12px}
 .launch-total{margin:4px 0}.launch-total strong{font-size:24px}
 .map-area{min-height:260px}.legend,.hint,#caveat{font-size:10px}
 .filters button{font-size:11px;padding:5px 7px}
}
@media(max-width:750px){
 .sector{flex-direction:column;gap:4px}.map-area{min-height:330px}
}
@media(max-width:570px){
 .summary-grid{grid-template-columns:1fr}
 header svg{display:none}header strong{border:0;padding:0;font-size:15px}
 #sectors{gap:4px}.sector,.sector small{font-size:11px}.sector strong{font-size:15px}
 .map-area{min-height:390px}
}
@media(max-width:420px){
 header{gap:5px;flex-wrap:wrap}
 header button{min-height:28px;padding:0 7px}#extended{font-size:11px}
 .sector{padding:6px 1px}.sector strong{font-size:14px}.sector,.sector small{font-size:10px}
}
</style>
<button id="launch" hidden><span class="keycap" id="shortcut">F</span><span class="la">
<small>RUN COMPLETE</small><strong>Run Analysis</strong><span id="launchHint">Press F to open or click here</span></span><span>›</span><i id="launchProgress"></i></button>
<section id="panel" hidden>
<header><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 182 56" fill="#f5fbff" fill-rule="evenodd"><g transform="translate(15 1) skewX(-14)"><path transform="translate(0 0)" d="M0 0H43L49 6V21L44 26L49 31V48L43 54H0ZM14 11V21H34V11ZM14 32V43H35V32Z"/><path transform="translate(53 0)" d="M0 0H16L27 42H29L40 0H56L39 54H17Z"/><path fill="#4ce9f8" transform="translate(112 0)" d="M0 0H44L51 7V28L44 35H40L53 54H35L23 36H15V54H0ZM15 12V24H36V12Z"/></g></svg><strong>Run analysis</strong>
<button id="extended" disabled title="Saving run…">Open in Database ↗</button>
<button id="min" title="Minimize">−</button>
<button id="close" title="Close">×</button></header>
<div id="reminder" hidden><strong>Next run starting soon</strong> · Check the lobby <button id="dismissReminder">×</button></div>
<div id="content">
<div class="summary-grid">
<div class="race-summary">
<small id="meta"><span id="metaText"></span>
<button type="button" id="bopBadge" hidden aria-label="Balance of Performance" aria-describedby="bopHint">BoP<span id="bopHint" role="tooltip"></span></button></small>
<div id="headline"><h2 id="lap"></h2><span id="lapDelta"></span></div>
<div id="status"></div></div>
<div id="launchSummary"></div></div>
<div id="confirm" hidden></div>
<div class="sector-area">
<h3>Sector comparison</h3>
<div id="sectors"></div></div>
<div class="map-area">
<h3>Track insights</h3>
<div class="filters" id="filters"></div>
<div class="map" id="map"></div>
<div class="legend"><span><i style="background:var(--violet)"></i>personal best minisector</span><span><i style="background:var(--gain)"></i>faster than comparison</span><span><i style="background:var(--loss)"></i>slower than comparison</span><span>
<span class="line" style="color:var(--cyan)"></span>brake</span><span>
<span class="line" style="color:#ffb363"></span>crash contact</span></div>
<div class="hint">Wheel to zoom · drag to pan · hover for details · select a sector to focus · scroll out to return to full lap.</div>
<small id="caveat"></small></div></div></section>`;
  if(preview)root.getElementById('panel').classList.add('preview');
  return root;
 }
 return {mount,colors};
})();
