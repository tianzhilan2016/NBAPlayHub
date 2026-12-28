#!/usr/bin/env node
/* =============================================================================
   Generate the weekly NBA recap SEO article embedded in index.html.
   -----------------------------------------------------------------------------
   Reads assets/data/weekly-scores.json (real final scores, Mon-Sun ET) and
   fetches real per-game scoring leaders from the ESPN public core API. Writes
   an ~500-Chinese-character summary + English counterpart between the
   <!-- RECAP:START --> / <!-- RECAP:END --> markers in index.html, plus a
   machine-readable cache at assets/data/weekly-recap.json.

   All facts (scores, blowouts, top scorers) come from real data — nothing is
   invented. If the leader fetch fails, the previous cached leaders are reused
   so the recap always renders.
   ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json'
};
const log = (...a) => console.log('[recap]', ...a);

const SCORES_PATH = path.join(ROOT, 'assets/data/weekly-scores.json');
const CACHE_PATH = path.join(ROOT, 'assets/data/weekly-recap.json');
const INDEX_PATH = path.join(ROOT, 'index.html');
const ZHN_PATH = path.join(ROOT, 'assets/js/zh-names.js');
const APP_PATH = path.join(ROOT, 'assets/js/app.js');

/* ---------- Chinese name resolver (reuse zh-names.js, no duplicate table) ---------- */
function loadZhNames() {
  const src = fs.readFileSync(ZHN_PATH, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.ZH_NAMES || { toZh: x => x };
}
function loadTeamZh() {
  const src = fs.readFileSync(APP_PATH, 'utf8');
  const m = src.match(/var TEAM_ZH = \{([\s\S]*?)\};/);
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext('var TEAM_ZH = {' + (m ? m[1] : '') + '};', sandbox);
  return sandbox.TEAM_ZH || {};
}
const ZH = loadZhNames();
const TEAM_ZH = loadTeamZh();
const teamZh = abbr => TEAM_ZH[abbr] || abbr;
const playerZh = name => {
  const z = ZH.toZh ? ZH.toZh(name) : '';
  return z && z !== name ? z : name;
};

/* ---------- Date helpers ---------- */
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => '' + d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate());
function fmtZh(ymdStr) {
  const [y, m, d] = ymdStr.split('-');
  return y + '年' + (+m) + '月' + (+d) + '日';
}
function fmtEn(ymdStr) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][dt.getUTCMonth()];
  return mon + ' ' + d + ', ' + y;
}

/* ---------- HTTP with concurrency ---------- */
async function get(url) {
  const r = await fetch(url.replace(/^http:/, 'https:'), { headers: UA });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return r.json();
}
async function pool(items, fn, con = 14) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: con }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

/* ---------- Fetch real per-game scoring leaders for the week ---------- */
async function fetchLeaders(start, end) {
  const s = start.replace(/-/g, '');
  const e = end.replace(/-/g, '');
  const list = await get(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/events?dates=${s}-${e}&limit=500`);
  const items = list.items || [];
  if (!items.length) throw new Error('no events returned');
  const evs = await pool(items, x => get(x['$ref']), 16);
  const comps = await pool(evs, e => get(e.competitions[0]['$ref']), 16);
  const jobs = [];
  comps.forEach((comp, idx) => {
    comp.competitors.forEach(c => {
      if (c.leaders && c.leaders.$ref) {
        jobs.push({ ref: c.leaders.$ref, ev: evs[idx], homeAway: c.homeAway });
      }
    });
  });
  const leaders = await pool(jobs, j => get(j.ref), 16);
  const athleteRefs = new Set();
  leaders.forEach(L => {
    (L.categories || []).forEach(cat => {
      if (cat.name === 'points') (cat.leaders || []).slice(0, 1).forEach(ld => {
        if (ld.athlete && ld.athlete.$ref) athleteRefs.add(ld.athlete.$ref);
      });
    });
  });
  const aths = await pool([...athleteRefs], ref => get(ref), 16);
  const nameById = {};
  aths.forEach(a => { nameById[a.id] = a.displayName || a.fullName; });
  const out = [];
  leaders.forEach((L, i) => {
    const pt = (L.categories || []).find(c => c.name === 'points');
    const ld = pt && pt.leaders && pt.leaders[0];
    if (!ld) return;
    const id = (ld.athlete.$ref.match(/athletes\/(\d+)/) || [])[1];
    const name = nameById[id];
    if (!name) return;
    out.push({ pts: Number(ld.displayValue), name, homeAway: jobs[i].homeAway, gameId: jobs[i].ev.id });
  });
  return out;
}

/* ---------- Compute stats from scores + leaders ---------- */
function compute(scores, leaders) {
  const games = scores.games || [];
  const total = games.length;
  const byDay = {};
  games.forEach(g => { const d = g.day || String(g.date || '').slice(0, 10); byDay[d] = (byDay[d] || 0) + 1; });

  // wins per team
  const wins = {};
  games.forEach(g => {
    const w = g.winner === 'away' ? g.away.abbr : g.home.abbr;
    wins[w] = (wins[w] || 0) + 1;
  });
  const topWins = Object.entries(wins).sort((a, b) => b[1] - a[1]);

  // biggest blowout
  const blowouts = games.map(g => ({ diff: Math.abs(g.away.score - g.home.score), g }))
    .sort((a, b) => b.diff - a.diff);
  // closest game (most dramatic finish)
  const closest = games.map(g => ({ diff: Math.abs(g.away.score - g.home.score), g }))
    .sort((a, b) => a.diff - b.diff);
  // highest total points
  const highest = games.map(g => ({ pts: g.away.score + g.home.score, g }))
    .sort((a, b) => b.pts - a.pts);

  // top single-game scorers (dedupe by player, keep their best game)
  const bestByPlayer = {};
  (leaders || []).forEach(l => {
    if (!bestByPlayer[l.name] || l.pts > bestByPlayer[l.name].pts) bestByPlayer[l.name] = l;
  });
  const topScorers = Object.entries(bestByPlayer)
    .map(([name, v]) => ({ name, pts: v.pts }))
    .sort((a, b) => b.pts - a.pts);

  // Christmas Day (12-25) games, if present
  const xmas = games.filter(g => (g.day || '').slice(5) === '12-25');

  return { total, byDay, topWins, blowouts, closest, highest, topScorers, xmas };
}

function scoreLine(g, zh) {
  const a = zh ? teamZh(g.away.abbr) : g.away.abbr;
  const h = zh ? teamZh(g.home.abbr) : g.home.abbr;
  return zh
    ? `${a}${g.away.score}∶${g.home.score}${h}`
    : `${a} ${g.away.score}-${g.home.score} ${h}`;
}
function listPhrase(arr, zh) {
  if (zh) return arr.join('、');
  if (arr.length === 1) return arr[0];
  return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
}

/* ---------- Detect the LeBron/Bronny father-son matchup from real data ----------
   Read the two players' current teams from data.json; if they are on different
   teams and those teams met during the week, surface that game as a storyline. */
function loadFatherSonTeams() {
  const p = path.join(ROOT, 'assets/data/data.json');
  if (!fs.existsSync(p)) return null;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  const arr = Array.isArray(data.leaguePlayers) ? data.leaguePlayers : [];
  const lebron = arr.find(x => x.name === 'LeBron James');
  const bronny = arr.find(x => x.name === 'Bronny James');
  if (!lebron || !bronny || !lebron.team || !bronny.team || lebron.team === bronny.team) return null;
  return { lebron: lebron.team, bronny: bronny.team };
}
function fatherSonGame(games, pair) {
  if (!pair) return null;
  const { lebron, bronny } = pair;
  return (games || []).find(g =>
    (g.away.abbr === lebron && g.home.abbr === bronny) ||
    (g.away.abbr === bronny && g.home.abbr === lebron)
  ) || null;
}

/* ---------- Article builders: plain-spoken recap, no score dumps, no transfers ---------- */
function buildZh(scores, st, fsPair, fsGame) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => teamZh(x[0]));
  const blow = st.blowouts[0].g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const blowLose = blow.winner === 'away' ? blow.home.abbr : blow.away.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);
  const xmas = st.xmas.length > 0;

  const parts = [];
  // 球队：谁稳、谁最亮眼
  parts.push(`圣诞大战这一周打完，挺热闹。整体看，${listPhrase(bestTeams, true)}这几队最稳，一周赢的场次最多，状态也齐整${xmas ? `；不过最抢眼的还得是${teamZh(blowWin)}，节日那场赢得太干脆，${teamZh(blowLose)}基本没招架住` : `，其中${teamZh(blowWin)}有一场赢得特别干脆`}。`);
  // 球员：谁火
  if (top.length) {
    const names = top.map(x => playerZh(x.name));
    let s = `${names[0]}一场拿了 ${top[0].pts} 分，是全周最高，手感烫得不行`;
    if (names.length > 1) s += `；${names.slice(1).join('、')}也都打出过高分，状态挺火`;
    parts.push(`个人这边，${s}。`);
  }
  // 比赛：父子对决 + 胶着 + 对攻
  const bits = [];
  if (xmas) bits.push('比赛里最值得聊的还是圣诞大战');
  if (fsGame && fsPair) {
    bits.push(`${teamZh(fsPair.lebron)}对${teamZh(fsPair.bronny)}这场估计不少人专门蹲了——老詹现在在${teamZh(fsPair.lebron)}，布朗尼在${teamZh(fsPair.bronny)}，父子俩各穿一边球衣同场碰面，光这话题就够聊一阵`);
  }
  if (!fsGame || !closeG || closeG.id !== fsGame.id) {
    bits.push(`${teamZh(closeG.away.abbr)}跟${teamZh(closeG.home.abbr)}一直咬到最后一刻才分出胜负`);
  }
  if (!fsGame || !hi || hi.id !== fsGame.id) {
    bits.push(`${teamZh(hi.away.abbr)}和${teamZh(hi.home.abbr)}干脆放开对攻，看着过瘾`);
  }
  parts.push(bits.join('。') + '。');
  return parts.join('');
}

function buildEn(scores, st, fsPair, fsGame) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => x[0]);
  const blow = st.blowouts[0].g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const blowLose = blow.winner === 'away' ? blow.home.abbr : blow.away.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);
  const xmas = st.xmas.length > 0;

  const parts = [];
  parts.push(`Christmas week is done, and it was a fun one. ${listPhrase(bestTeams, false)} were the steadiest teams, winning the most games and looking the most together${xmas ? `, but ${blowWin} stole the show on Christmas with a beating of ${blowLose} that was never really close` : `, while ${blowWin} had the week's most one-sided win`}.`);
  if (top.length) {
    let s = `${top[0].name} was the hottest scorer, dropping ${top[0].pts} in a single game`;
    if (top.length > 1) s += `, with ${top.slice(1).map(x => x.name).join(' and ')} also lighting it up`;
    parts.push(`On the individual side, ${s}.`);
  }
  const bits = [];
  if (xmas) bits.push('The biggest storyline was Christmas Day');
  if (fsGame && fsPair) {
    bits.push(`${fsPair.lebron} vs ${fsPair.bronny} — LeBron is with ${fsPair.lebron} and Bronny with ${fsPair.bronny}, so father and son shared the court in different jerseys, a sight you don't see every day`);
  }
  if (!fsGame || !closeG || closeG.id !== fsGame.id) {
    bits.push(`${closeG.away.abbr} and ${closeG.home.abbr} went down to the wire`);
  }
  if (!fsGame || !hi || hi.id !== fsGame.id) {
    bits.push(`${hi.away.abbr} and ${hi.home.abbr} turned it into a fun up-tempo shootout`);
  }
  parts.push(bits.join('; ') + '.');
  return parts.join(' ');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function buildArticleHtml(scores, st, fsPair, fsGame) {
  const zh = buildZh(scores, st, fsPair, fsGame);
  const en = buildEn(scores, st, fsPair, fsGame);
  const range = fmtZh(scores.weekStart) + '—' + fmtZh(scores.weekEnd);
  return [
    '    <div class="ws-recap-head"><span class="ws-recap-bar"></span><h3><span class="recap-zh">上周战报总结</span><span class="recap-en">Weekly Recap</span></h3><span class="ws-recap-range">' + esc(range) + '</span></div>',
    '    <p class="ws-recap-body recap-zh">' + esc(zh) + '</p>',
    '    <p class="ws-recap-body recap-en">' + esc(en) + '</p>'
  ].join('\n');
}

/* ---------- Main ---------- */
(async function main() {
  const scores = JSON.parse(fs.readFileSync(SCORES_PATH, 'utf8'));
  if (!scores || !Array.isArray(scores.games) || !scores.games.length) {
    log('no scores available; skipping recap'); return;
  }
  const prev = fs.existsSync(CACHE_PATH) ? JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')) : {};
  let leaders = prev.leaders || [];
  try {
    const fresh = await fetchLeaders(scores.weekStart, scores.weekEnd);
    if (fresh.length) { leaders = fresh; log('fetched', fresh.length, 'real scoring leaders'); }
    else log('fetch returned no leaders; using cache');
  } catch (e) {
    log('leader fetch failed (' + e.message + '); using cache of', leaders.length);
  }
  const st = compute(scores, leaders);
  const fsPair = loadFatherSonTeams();
  const fsGame = fatherSonGame(scores.games, fsPair);
  const article = buildArticleHtml(scores, st, fsPair, fsGame);

  // Replace the marker-delimited block in index.html
  const idx = fs.readFileSync(INDEX_PATH, 'utf8');
  const re = /(<!-- RECAP:START -->)([\s\S]*?)(<!-- RECAP:END -->)/;
  if (!re.test(idx)) throw new Error('RECAP markers not found in index.html');
  const next = idx.replace(re, (m, s, _body, e) => s + '\n' + article + '\n    ' + e);
  fs.writeFileSync(INDEX_PATH, next, 'utf8');

  const cache = {
    updatedAt: new Date().toISOString(),
    weekStart: scores.weekStart,
    weekEnd: scores.weekEnd,
    gamesCount: st.total,
    leaders,
    zhText: buildZh(scores, st, fsPair, fsGame),
    enText: buildEn(scores, st, fsPair, fsGame)
  };
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  log('wrote recap article (zh chars:', cache.zhText.length, ', en words:', cache.enText.split(/\s+/).length, ')');
  log('zh sample:', cache.zhText.slice(0, 160));
})().catch(e => { console.error('[recap] FATAL', e.message); process.exit(1); });
