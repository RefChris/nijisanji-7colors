const test=require('node:test'),assert=require('node:assert/strict');
const {explainRecommendation}=require('../ai-advisor.js');
const strategy=require('../ai-strategy.js');
const base={captured:['R'],units:[],hand:[],set:null};
test('세트 피드백은 보존할 컬러의 전략적 가치를 설명한다',()=>{
  const card={token:'a',name:'리리',type:'라이버',colors:['B'],power:5000};
  const s={...base,hand:[card,{token:'b',name:'대안',colors:['R'],power:3000}]};
  const text=explainRecommendation('set',s,[{card}],{strategy}).join(' ');
  assert.match(text,/파랑.*컬러.*전개 선택지/);
  assert.doesNotMatch(text,/스타트|손패 보충|사용할 수 없|조건|Lv\./);
});
test('세트 교체는 남겨 둘 카드의 구체적인 가치를 설명한다',()=>{
  const card={token:'a',name:'교체',type:'라이버',colors:['R'],power:3000};
  const keep={token:'b',name:'수비',type:'라이버',colors:['R'],power:5000,effectSupport:'blocker'};
  const s={...base,set:{},hand:[card,keep]};
  assert.match(explainRecommendation('set',s,[{card}],{strategy:{cardPriority:c=>c.power}})[0],/블로커.*컬러 압박/);
});
test('전개 피드백은 후속 행동의 이득을 설명하고 카드 효과를 복사하지 않는다',()=>{
  const card={name:'라이버',token:'a',effect:'사용 조건을 만족해야 합니다.'};
  const text=explainRecommendation('play',base,[{card}],{strategy:{mainAnalysis:()=>({followName:'후속',followGain:4,otherFollowGain:1})}})[0];
  assert.match(text,/후속.*전개 이득/);assert.doesNotMatch(text,/사용 조건|비용 \d|필드 \d/);
});
test('강제 컬러 콜에서 근거 없는 성공 기대를 표시하지 않는다',()=>{
  const s={...base};Object.defineProperty(s,'enemyHand',{get(){throw Error('hidden')}});
  assert.deepEqual(explainRecommendation('color',s,[{card:{name:'라이버',colors:['G']}}],{strategy:{call:()=>({probability:0})}}),[]);
});
test('일치 컬러는 승리 압박을 설명한다',()=>{
  const text=explainRecommendation('call',base,[{card:{name:'라이버'}}],{strategy:{call:()=>({probability:1})}})[0];
  assert.match(text,/승리/);
});
test('정보만 반복하는 선택과 대기에는 피드백을 만들지 않는다',()=>{
  assert.deepEqual(explainRecommendation('effect',base,[{card:{name:'공개'}}],{choiceKind:'reveal'}),[]);
  assert.deepEqual(explainRecommendation('wait',base),[]);
});
