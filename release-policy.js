// Only explicitly registered builds with a compatible measurement and wire format.
(function(root){
  function accepts(policy, version){
    if(policy?.schema!==1 || typeof version!=='string' || !policy.builds ||
       !Object.hasOwn(policy.builds,version))return false;
    const active=policy.active, build=policy.builds[version];
    return !!active?.competition && build?.competition===active.competition &&
      ['timing','telemetry','api'].every(k=>active[k]===1 && build[k]===active[k]);
  }
  if(typeof module!=='undefined' && module.exports)module.exports={accepts};
  else root.DDRelease={accepts};
})(globalThis);
