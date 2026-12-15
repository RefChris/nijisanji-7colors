const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
function load(){
  const dir='output/all-channel-optimization',initial=JSON.parse(fs.readFileSync(dir+'/report.json','utf8'));
  const refinement=JSON.parse(fs.readFileSync(dir+'/refinement.json','utf8'));
  assert.ok(initial.finishedAt&&refinement.finishedAt);
  const old=initial.channels.map(id=>initial.search[id].selected);
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(old)).digest('hex'),refinement.fingerprint);
  const result=structuredClone(initial);
  for(const id of result.channels){
    const {before,after}=refinement.validation[id];
    const chosen=after.score>before.score?after:before;
    result.search[id].selected=chosen.deck;
    result.validation[id]={baseline:before,trial:after,selected:chosen};
  }
  result.finishedAt=refinement.finishedAt;return result;
}
module.exports={load};
