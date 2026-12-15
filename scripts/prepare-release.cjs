const fs=require('node:fs'),path=require('node:path');
const {files}=require('./build-pages.cjs'),root=path.resolve(__dirname,'..'),dest=path.join(root,'release','nijisanji-7colors');
const extras=['tests/ai.test.cjs','scripts/devil-search.cjs','scripts/devil-report.cjs','scripts/bp01-simulation.cjs','tests/bp01-effects.test.cjs','tests/bp01-integration.test.cjs','tests/helpers/effects-game.cjs','README.md','.gitignore','.github/workflows/pages.yml','scripts/build-pages.cjs','scripts/render-matching-page.cjs','scripts/serve.cjs','tests/bp01-builder.test.cjs','tests/rules.test.cjs','tests/online-engine.test.cjs','tests/online-room.test.cjs','tests/public-lobby.test.cjs','tests/helpers/peer-network.cjs'];
extras.push('scripts/card-effects-ko.json','scripts/apply-card-translations.cjs','scripts/legal-decks.cjs',
  'scripts/optimize-all-channels.cjs','scripts/refine-channel-decks.cjs','scripts/final-channel-data.cjs',
  'scripts/compare-optimized-channels.cjs','scripts/render-all-channel-report.cjs','scripts/render-tier-page.cjs',
  'scripts/apply-all-channel-decks.cjs','tests/all-channel-decks.test.cjs');
for(const rel of [...files,...extras]){const source=path.join(root,rel),target=path.join(dest,rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target)}
fs.writeFileSync(path.join(dest,'.nojekyll'),'');
console.log('GitHub release prepared: release/nijisanji-7colors');

module.exports={files:[...files,...extras,'.nojekyll']};
