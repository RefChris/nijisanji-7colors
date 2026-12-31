const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const SOURCE = 'https://nijinana-portal.com/tournaments';
const API_FILE = path.join(__dirname, '..', 'api', 'winner-decks.json');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const cardContext = vm.createContext({});
for (const file of ['kagami-cards.js', 'sasaki-cards.js', 'mito-cards.js', 'bp01-cards.js', 'rules.js', 'official-card-overrides.js', 'card-info.js', 'deck-builder-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), cardContext, {filename: file});
}
const cardInfo = vm.runInContext('CardInfo', cardContext);
const deckBuilderCore = vm.runInContext('DeckBuilderCore', cardContext);

function clean(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
function codeId(code) {
  let match = code.match(/^NJ-BP01-(\d{3})$/);
  if (match) return 1000 + Number(match[1]);
  match = code.match(/^NJ-SD0([1-4])-(\d{3})$/);
  if (!match) return null;
  const series = Number(match[1]), number = Number(match[2]);
  return (series === 1 ? 100 : series === 2 ? 0 : series === 3 ? 200 : 300) + number;
}
function slug(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'event';
}
function matchAllCodeIds(html) {
  return [...html.matchAll(/NJ-(?:BP01|SD0[1-4])-\d{3}/g)].map(match => match[0]);
}
async function fetchHtml(url) {
  const response = await fetch(url, {headers: {'user-agent': '7colors-tournament-deck-index/1.0 (daily public deck index)', accept: 'text/html'}});
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  return response.text();
}
async function scrapeDetail(url) {
  const html = await fetchHtml(url);
  return parseDetail(html, url);
}
function parseDetail(html, url) {
  const titleMatch = html.match(/<h1\b[^>]*class=["'][^"']*\bpage-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i);
  const event = clean(titleMatch && titleMatch[1]) || new URL(url).pathname.split('/').pop();
  const metaMatch = html.match(/<p\b[^>]*class=["'][^"']*\btour-meta\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
  const eventMeta = clean(metaMatch && metaMatch[1]);
  const headingPattern = /<h2\b[^>]*class=["'][^"']*\btour-place\b[^"']*["'][^>]*>([\s\S]*?)<\/h2>/gi;
  const headings = [...html.matchAll(headingPattern)];
  const decks = [];
  const urlSlug = new URL(url).pathname.split('/').filter(Boolean).pop();
  for (let i = 0; i < headings.length; i++) {
    const heading = clean(headings[i][1]);
    const roleMatch = heading.match(/^(優勝|準優勝|2位|３位|3位|全勝|入賞)\s*[：:]?\s*/);
    if (!roleMatch) continue;
    const role = roleMatch[1];
    const roleKo = role === '優勝' ? '우승' : role === '準優勝' ? '준우승' : role === '2位' ? '2위' : role === '３位' || role === '3位' ? '3위' : role === '全勝' ? '전승' : '입상';
    const start = headings[i].index + headings[i][0].length;
    const end = i + 1 < headings.length ? headings[i + 1].index : html.length;
    const body = html.slice(start, end);
    const channelStart = body.indexOf('tour-channel');
    const gridClass = body.indexOf('tour-grid');
    if (channelStart < 0 || gridClass < 0) continue;
    const channelArea = body.slice(channelStart, gridClass);
    const channelCode = matchAllCodeIds(channelArea)[0];
    const channel = channelCode && codeId(channelCode);
    if (!channel) continue;
    const gridStart = body.indexOf('>', gridClass) + 1;
    const gridEndCandidate = body.indexOf('<p class="tour-sec"', gridStart);
    const grid = body.slice(gridStart, gridEndCandidate < 0 ? body.length : gridEndCandidate);
    const tilePattern = /<div\b[^>]*class=["']tour-tile["'][^>]*>([\s\S]*?)(?=<div\b[^>]*class=["']tour-tile["']|$)/gi;
    const entriesById = new Map();
    for (const tileMatch of grid.matchAll(tilePattern)) {
      const tile = tileMatch[1];
      const code = matchAllCodeIds(tile)[0];
      if (!code) continue;
      const id = codeId(code);
      if (!id || id === channel) continue;
      const quantityMatch = tile.match(/class=["'][^"']*\btour-cnt\b[^>]*>\s*[×xX]\s*(\d+)/i);
      const count = quantityMatch ? Number(quantityMatch[1]) : 1;
      entriesById.set(id, (entriesById.get(id) || 0) + count);
    }
    const entries = [...entriesById].map(([id, count]) => ({id, count})).sort((a, b) => a.id - b.id);
    const total = entries.reduce((sum, entry) => sum + entry.count, 0);
    if (total !== 50 || !deckBuilderCore.validate({channel, entries}, cardInfo).valid) continue;
    const score = heading.match(/[（(]\s*(\d+)\s*勝\s*(\d+)\s*敗\s*[）)]/);
    const record = score ? score[1] + '승 ' + score[2] + '패' : roleKo;
    const player = heading.replace(roleMatch[0], '').replace(/[（(]\s*\d+\s*勝\s*\d+\s*敗\s*[）)]/g, '').trim() || '미상';
    const xMatch = body.match(/href=["'](https?:\/\/(?:www\.)?x\.com\/[^"']+)["']/i);
    const dateMatch = url.match(/(\d{4}-\d{2}-\d{2})/);
    decks.push({
      key: 'portal-' + slug(urlSlug) + '-' + String(i + 1),
      name: roleKo + ' · ' + player,
      channel,
      date: dateMatch ? dateMatch[1] : '',
      event: event + (eventMeta ? ' · ' + eventMeta : ''),
      player,
      record,
      sourceUrl: url,
      xUrl: xMatch ? xMatch[1] : '',
      entries
    });
  }
  return decks;
}
async function main() {
  const indexHtml = await fetchHtml(SOURCE);
  const links = new Set();
  for (const match of indexHtml.matchAll(/\bhref=["']([^"']+)["']/gi)) {
    try {
      const url = new URL(match[1], SOURCE);
      if (url.origin === new URL(SOURCE).origin && /^\/tournaments\/[^/?#]+\/?$/.test(url.pathname) && url.pathname !== '/tournaments/') links.add(url.href.replace(/\/$/, ''));
    } catch {}
  }
  const discovered = [];
  const errors = [];
  for (const url of links) {
    try {
      discovered.push(...await scrapeDetail(url));
    } catch (error) {
      errors.push(url + ': ' + error.message);
    }
    await delay(200);
  }
  if (!discovered.length) throw new Error('No complete 50-card decklists found from ' + links.size + ' event pages. Keeping the existing API file.');
  const previous = fs.existsSync(API_FILE) ? JSON.parse(fs.readFileSync(API_FILE, 'utf8')) : {decks: []};
  const unique = new Map();
  for (const deck of [...(Array.isArray(previous.decks) ? previous.decks : []), ...discovered]) {
    const signature = [deck.sourceUrl, deck.player, deck.channel, (deck.entries || []).map(entry => entry.id + 'x' + entry.count).sort().join(',')].join('|');
    if (!unique.has(signature) || String(deck.key || '').startsWith('portal-')) unique.set(signature, deck);
  }
  const decks = [...unique.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.key.localeCompare(b.key));
  const output = {schemaVersion: 1, source: SOURCE, refreshedAt: new Date().toISOString(), eventPagesScanned: links.size, decksFound: discovered.length, decks};
  fs.mkdirSync(path.dirname(API_FILE), {recursive: true});
  fs.writeFileSync(API_FILE, JSON.stringify(output, null, 2) + '\n');
  console.log('Tournament API refresh: ' + links.size + ' event pages, ' + discovered.length + ' complete decks, ' + decks.length + ' stored.');
  for (const error of errors) console.warn(error);
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = {codeId, parseDetail};
