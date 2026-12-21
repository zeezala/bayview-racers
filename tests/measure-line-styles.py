"""Paired CPU comparison in the browser (no game or GPU timing).
Use the same 480 bumper views from each example lap for each style.
Rotate batches for 12 paired passes after one warm-up, without network.
"""
import argparse
import json
from pathlib import Path
import statistics

from playwright.sync_api import sync_playwright
from browser_setup import launch_browser

PAIRED_RENDER = r"""async ref=>{
   const core=DDRacingLine,canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
   const path=core.prepare(core.compact(ref));
   const camera=[];
   let index=0;
   for(let i=1;i<ref.points.length-2;i++){
    const a=ref.points[i],b=ref.points[i+1];
    if(a[0]<10||a[0]>61)continue;
    const dx=b[1]-a[1],dy=b[2]-a[2],len=Math.hypot(dx,dy)||1;
    const u=dx/len,v=dy/len,x=a[1],y=a[2],z=a[3];
    const view={view:[v,0,u,0,-u,0,v,0,0,1,0,0,y*u-x*v,-z-.22,-1.55-x*u-y*v,1],
       proj:[.9,0,0,0,0,1.6,0,0,0,0,1,1,0,0,-.5,0]};
    const j=core.locate(path,[x,y,z],index,a[0]);
    if(j<0)continue;
    index=j;camera.push({view,index,progress:DDBrakeBar.progress(path[index],[x,y,z]),speed:a[4]});
   }
   const result={};const len=480,wait=()=>new Promise(r=>requestAnimationFrame(r));
   for(const mode of ['Eco','High']){
    const cfg={...core.settings(),...DDPerformance.presets[mode]};
    const c=cfg.lineResolution/100;
    canvas.width=1920*c;canvas.height=1080*c;
    const samples=Array.from({length:len},(_,i)=>camera[Math.floor(i*camera.length/len)]);
    for(const f of samples){
     f.limit=core.visibleDistance(path,f.index,f.view.view,cfg);
     f.alpha=core.brightness(path[f.index],f.speed,cfg)*.8;
    }
    const artists=[cfg,{...cfg,lineStyle:'Arrows'},{...cfg,lineStyle:'Dynamic dashes'},{...cfg,lineColorMode:'Predictive speed'}].map(opts=>DDLinePainter.create(path,opts));
    const t=[];
    function block(artist,start,end){
     const x=performance.now();
     for(let i=start;i<end;i++){
      const f=samples[i];
      ctx.clearRect(0,0,canvas.width,canvas.height);
      artist.draw(ctx,f.view,canvas.width,canvas.height,f.index,f.progress,f.alpha,f.limit,f.speed);
     }
     return performance.now()-x;
    }
    for(let k=0;k<13;k++){
     let elapsed=[0,0,0,0];
     for(let j=0;j<len;j+=16){
      await wait();
      for(let m=0;m<4;m++){
       const p=(j/16+k+m)&3;
       elapsed[p]+=block(artists[p],j,j+16);
      }
     }
     if(k>0)t.push(elapsed.map(x=>+((x*1000)/len).toFixed(2)));
    }
    result[mode]=t;
   }
   return result;
  }"""


def measure(browser, folder):
    page = browser.new_page(viewport={"width":1920, "height":1080})
    headers = {"Content-Type":"text/html", "Cross-Origin-Opener-Policy":"same-origin",
               "Cross-Origin-Embedder-Policy":"require-corp"}
    page.route("**/*", lambda route: route.fulfill(headers=headers,
               body='<body style="margin:0"><canvas></canvas></body>'))
    page.goto("https://local.invalid/")
    for name in ("hud-performance.js","racing-line.js","brake-bar.js","racing-line-paint.js"):
        page.add_script_tag(path=str(folder/name))
    for run in json.loads((folder/"default-references.json").read_bytes()):
        for mode, rows in page.evaluate(PAIRED_RENDER, run).items():
            assert len(rows)==12 and all(len(row)==4 and min(row)>0 for row in rows)
            medians = [round(statistics.median(col), 2) for col in zip(*rows)]
            ratios = [round(statistics.median(r[i]/r[0] for r in rows), 3) for i in (1,2,3)]
            print(run["direction"], mode, "median us/paint (solid, arrows, dashes, speed)",
                  medians, "paired ratios to solid", ratios, flush=True)
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path, default=Path(__file__).resolve().parents[1])
    path = parser.parse_args().folder.resolve()
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        try:
            measure(browser, path)
        finally:
            browser.close()
