/* Downhill route classification based on ordered measured geometry. */
(function(root){'use strict';
function classify(r,strict=false){
  if(r?.direction!=='downhill')return null;
  let entered=false,road=false,shortcut=false,returning=false;
  for(const [,x,y,z] of r.points||[]){
    if(!entered){
      if(Math.hypot(x+795,y-310)<45)entered=true;
      continue;
    }
    if(Math.hypot(x+945,y-328)<49)road=true;

    // The lower switchback returns through the west edge of the jump box.
    // Require the road bend and then its descending exit in this order.
    // Never erase a previous shortcut hit or assume a missing height is low.
    if(road && x>-995 && x< -932 && y>355 && y<410 && z>481 && z<508)
      returning=true;
    if(x> -930 && x< -860 && y>430 && y<475){
      const lowerRoad=returning && x< -905 && z>470 && z<500;
      if(!lowerRoad)shortcut=true;
    }
    if(Math.hypot(x+1030,y-330)<55){
      if(strict===true && road && shortcut)return 'unknown';
      if(road)return 'road';
      return shortcut?'jump':'unknown';
    }
  }
  return 'unknown';
}
const allowed=(r,include=true)=>include||r.direction!=='downhill'||classify(r)==='road';const api={classify,allowed};if(typeof module!=='undefined')module.exports=api;else root.DDRoute=api;
})(globalThis);
