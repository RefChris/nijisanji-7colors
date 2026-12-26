// Construction and turn rules from Comprehensive Rules 1.00.
(function(root){
  const rules=Object.freeze({
    deck:Object.freeze({mainCount:50,maxCopies:4,maxIrisOne:1}),
    initialHand:role=>role==='second'?7:5,
    startDraw:count=>count>=5?1:Math.max(0,5-count),
    nextPhase:(phase,turn,role)=>phase===1&&turn===1&&role==='first'?3:phase+1,
    canSet:(phase,used,fromHand)=>phase===3&&!used&&fromHand
  });
  if(typeof module!=='undefined'&&module.exports)module.exports=rules;else root.NijiRules=rules;
})(globalThis);
