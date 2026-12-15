const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
test('화면 크기가 바뀌어도 두 플레이매트 전체가 배정된 공간 안에 들어간다',()=>{
  const wrappers=[0,1].map(()=>({clientWidth:1000,clientHeight:300,style:{setProperty(name,value){this[name]=Number(value)}}}));
  let resized;const observed=[];const events={};
  const context={document:{querySelectorAll:()=>wrappers},ResizeObserver:class{constructor(callback){resized=callback}observe(element){observed.push(element)}},window:{addEventListener:(name,fn)=>{events[name]=fn},visualViewport:{addEventListener:(name,fn)=>{events['visual-'+name]=fn}}}};
  vm.runInNewContext(fs.readFileSync('viewport.js','utf8'),context);
  assert.equal(observed.length,2);
  // Representative slots after the viewport grid reserves controls and hands.
  for(const [width,height] of [[1800,380],[1200,290],[780,200],[350,160],[640,70]]){
    wrappers[0].clientWidth=width;wrappers[0].clientHeight=height;
    wrappers[1].clientWidth=width;wrappers[1].clientHeight=height-10;
    resized();
    for(const slot of wrappers){const scale=slot.style['--board-scale'];assert.ok(scale>0);assert.ok(1100*scale<=slot.clientWidth-12+1e-8);assert.ok(1100/1.88*scale<=slot.clientHeight-12+1e-8)}
  }
  wrappers[0].clientHeight=0;events.resize();assert.equal(wrappers[0].style['--board-scale'],0);
  wrappers[0].clientHeight=150;events['visual-resize']();assert.ok(wrappers[0].style['--board-scale']>0);
});
