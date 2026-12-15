const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),registry=require('../deck-list.js'),strategy=require('../ai-strategy.js'),{duel}=require('../scripts/analyze-winrates.cjs');
const file='output/kuzuha-optimization/report.json',record=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
test('쿠즈하 재최적화 적용본은 독립 검증에서 개선되고 다른 세 덱은 보존한다',{skip:!record?.appliedAt},()=>{
 assert.ok(record.finishedAt);assert.ok(record.gainCI95PP[0]>0);assert.deepEqual(registry.getDeck('kuzuha').entries.map(e=>e.count),record.selected.counts);assert.equal(registry.createDeck('kuzuha').length,50);assert.ok(record.selected.counts.every(x=>Number.isInteger(x)&&x>=0&&x<=4));
 for(const o of record.baseline.opponents)assert.deepEqual(registry.getDeck(o.key).entries.map(e=>e.count),o.counts);
 const sets=Object.values(record.seedSets);assert.equal(new Set(sets.flat()).size,sets.flat().length,'search/selection/holdout seeds must not overlap');
 for(const v of record.validation){assert.equal(v.rows.length,6000);assert.equal(v.unfinished,0);assert.equal(v.rows.filter(x=>x.win).length/v.rows.length,v.rate);for(const o of record.baseline.opponents){const xs=v.rows.filter(x=>x.opponent===o.key);assert.equal(xs.length,2000);assert.equal(xs.filter(x=>x.firstFocus).length,1000);assert.equal(xs.filter(x=>x.seat==='player').length,1000);assert.ok(xs.every(x=>typeof x.win==='boolean'))}}
});
test('적용된 쿠즈하 AI는 선정 전술 및 실제 대전 실행과 일치한다',{skip:!record?.appliedAt},()=>{
 const selected=strategy.create(record.selected.tuning);
 for(const [seed,first,enemy] of [[89273,'player','mito'],[924816,'opponent','sasaki'],[192732,'opponent','kagami']]){const deployed=duel(seed,'kuzuha',enemy,first),expected=duel(seed,'kuzuha',enemy,first,false,{}, {strategy:selected}),native=duel(seed,'kuzuha',enemy,first,true);assert.ok(deployed.winner);assert.equal(deployed.winner,expected.winner);assert.equal(deployed.reason,expected.reason);assert.equal(deployed.winner,native.winner);assert.equal(deployed.reason,native.reason)}
});
