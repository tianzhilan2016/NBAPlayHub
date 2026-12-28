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

  return { total, byDay, topWins, blowouts, highest, topScorers, xmas };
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

/* ---------- Article builders ---------- */
function buildZh(scores, st) {
  const { weekStart, weekEnd } = scores;
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => teamZh(x[0]));
  const blow = st.blowouts[0];
  const hi = st.highest[0];
  const hi2 = st.highest[1];
  const top = st.topScorers.slice(0, 9);
  const hiScores = [...new Set(top.map(x => x.pts))].sort((a, b) => b - a);
  const forty = top.filter(x => x.pts >= 40).map(x => `${playerZh(x.name)} ${x.pts} 分`);
  const high30 = top.filter(x => x.pts < 40).map(x => `${playerZh(x.name)} ${x.pts} 分`);
  const dayCounts = Object.entries(st.byDay).sort((a, b) => b[1] - a[1]);
  const busiest = dayCounts[0];

  const parts = [];
  parts.push(`上周美职篮战报总结（${fmtZh(weekStart)}—${fmtZh(weekEnd)}）：按美东比赛日统计，上周共结束 ${st.total} 场常规赛，其中 ${fmtZh(busiest[0])} 单日 ${busiest[1]} 场最为密集。`);
  if (st.xmas.length) {
    const xGames = st.xmas.slice(0, 3).map(g => scoreLine(g, true)).join('；');
    parts.push(`圣诞大战成为焦点，${st.xmas.length} 场对决中${xGames}等结果陆续出炉。`);
  }
  parts.push(`分差方面，${scoreLine(blow.g, true)} 的 ${blow.diff} 分差距为本周最大；进攻端 ${scoreLine(hi.g, true)} 双方合计 ${hi.pts} 分，领跑本周得分榜${hi2 ? `，${scoreLine(hi2.g, true)} 以 ${hi2.pts} 分紧随其后` : ''}。整周 ${listPhrase(bestTeams, true)} 各取 ${maxW} 胜，胜场并列最多。`);
  const perf = [];
  if (forty.length) perf.push(`砍下 40+ 的有 ${forty.join('、')}`);
  if (high30.length) perf.push(`${high30.join('、')} 等也交出高分表现`);
  if (perf.length) parts.push(`球员场上表现同样亮眼：${perf.join('；')}。以上单场得分与比分均取自公开赛事数据。`);
  parts.push(`本周战报按周日自动更新，点击上方「上周战报」可查看逐日完整比分，或进入球员档案了解本赛季数据与伤病动态。`);
  return parts.join('');
}

function buildEn(scores, st) {
  const { weekStart, weekEnd } = scores;
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => x[0]);
  const blow = st.blowouts[0];
  const hi = st.highest[0];
  const top = st.topScorers.slice(0, 8);
  const forty = top.filter(x => x.pts >= 40).map(x => `${x.name} (${x.pts})`);
  const dayCounts = Object.entries(st.byDay).sort((a, b) => b[1] - a[1]);
  const busiest = dayCounts[0];
  const parts = [];
  parts.push(`Last week's NBA recap (${fmtEn(weekStart)}–${fmtEn(weekEnd)}): ${st.total} regular-season games were completed by Eastern-Time game day, with ${busiest[1]} games on ${fmtEn(busiest[0])} making it the busiest day.`);
  if (st.xmas.length) {
    parts.push(`Christmas Day featured ${st.xmas.length} matchups, including ${st.xmas.slice(0, 2).map(g => scoreLine(g, false)).join(' and ')}.`);
  }
  parts.push(`The largest margin was ${scoreLine(blow.g, false)}, a ${blow.diff}-point blowout, while ${scoreLine(hi.g, false)} led the week with ${hi.pts} combined points. ${listPhrase(bestTeams, false)} tied for the most wins with ${maxW}.`);
  if (forty.length) parts.push(`On the player side, ${listPhrase(forty, false)} each scored 40 or more points in a single game.`);
  parts.push(`All scores and leaders come from ESPN's public data and refresh automatically every Sunday afternoon. Scroll up for the full day-by-day scoreboard, or open a player profile for season stats and injury status.`);
  return parts.join(' ');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function buildArticleHtml(scores, st) {
  const zh = buildZh(scores, st);
  const en = buildEn(scores, st);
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
  const article = buildArticleHtml(scores, st);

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
    zhText: buildZh(scores, st),
    enText: buildEn(scores, st)
  };
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  log('wrote recap article (zh chars:', cache.zhText.length, ', en words:', cache.enText.split(/\s+/).length, ')');
  log('zh sample:', cache.zhText.slice(0, 160));
})().catch(e => { console.error('[recap] FATAL', e.message); process.exit(1); });
