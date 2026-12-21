/* Both courses use the same visible panel observer, with distinct headings. */
(()=>{
 function watch(doc,callback,clock,report){
  return DDRaceDOM.watch(doc,callback,clock,report,DDRaceDOM.highwayPanel,DDRaceDOM.highwayWord);
 }
 globalThis.DDHighwayDOM={watch};
})();
