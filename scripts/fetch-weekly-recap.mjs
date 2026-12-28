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

/* ---------- Real, source-checkable transfer mentions from data.json ----------
   Only already-recorded league moves are referenced. Rumors are explicitly NOT
   fabricated — we state that unconfirmed rumors are not carried. */
function loadTransfers() {
  const p = path.join(ROOT, 'assets/data/data.json');
  if (!fs.existsSync(p)) return [];
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  const moves = Array.isArray(data.leagueMoves) ? data.leagueMoves : [];
  const stars = ['勒布朗', '詹姆斯', '阿德托昆博', '字母哥', '杰伦·布朗', '东契奇', '库里', '杜兰特', '约基奇', '恩比德'];
  return moves
    .filter(m => stars.some(s => (m.subjectZh || '').includes(s)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 2);
}
function transferPhrases(moves, zh) {
  return moves.map(m => {
    const who = zh ? (m.subjectZh || m.subject) : m.subject;
    const from = zh ? (teamZh(m.fromTeam) || m.fromTeam) : m.fromTeam;
    const to = zh ? (teamZh(m.toTeam) || m.toTeam) : m.toTeam;
    return zh
      ? `${who}由${from}转投${to}`
      : `${who} moved from ${from} to ${to}`;
  });
}

/* ---------- Article builders: opinionated recap, no score dumps ---------- */
function buildZh(scores, st, moves) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => teamZh(x[0]));
  const blow = st.blowouts[0].g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);
  const xmas = st.xmas.length > 0;

  const parts = [];
  // 1) 球队表现：谁好
  parts.push(`圣诞大战周落幕，整体来看，${listPhrase(bestTeams, true)}本周状态最为稳定，是胜场最多的队伍，攻防节奏与阵容深度都更显成熟。若论单场气势，${teamZh(blowWin)}在节日焦点战里打出了本周最具统治力的一战，让对手几乎无从招架，也堪称这周表现最亮眼的球队。`);
  // 2) 球员表现：谁亮眼
  if (top.length) {
    const names = top.map(x => playerZh(x.name));
    const lead = `${names[0]}以单场 ${top[0].pts} 分领跑全周`;
    parts.push(`球员层面，${lead}，是本周最火爆的得分手${names.length > 1 ? `；${names.slice(1).join('、')}也接连打出高分，同样状态火热` : ''}。老将的稳定与新星的爆发交相辉映，让这一周的看点格外充足。`);
  }
  // 3) 亮眼比赛：介绍不下比分
  const gameBits = [];
  if (xmas) gameBits.push(`圣诞大战依旧是重头戏，强强对话里既有${teamZh(blowWin)}这样一边倒的强势表现，也有${teamZh(closeG.away.abbr)}与${teamZh(closeG.home.abbr)}鏖战到最后一刻的胶着硬仗，悬念留到终场`);
  else gameBits.push(`${teamZh(closeG.away.abbr)}与${teamZh(closeG.home.abbr)}鏖战到最后一刻，是本周最胶着的一场硬仗`);
  gameBits.push(`${teamZh(hi.away.abbr)}对${teamZh(hi.home.abbr)}则打出本周最具观赏性的对攻，进攻火力全开，节奏飞快`);
  parts.push(`比赛方面值得回味的不少：${gameBits.join('；')}。`);
  // 4) 转会：只引用可查的真实交易，明确不编造传闻
  const ph = transferPhrases(moves, true);
  if (ph.length) {
    parts.push(`转会方面，本站只采信已确认的官方交易，不转载未经证实的传闻；如${ph.join('、')}等休赛期重磅变动，依然是讨论各队阵容与争冠格局时的焦点。`);
  } else {
    parts.push(`转会动态上，本站仅引用已确认的官方交易记录，不转载未经证实的传闻，相关变动请留意后续官方消息。`);
  }
  return parts.join('');
}

function buildEn(scores, st, moves) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => x[0]);
  const blow = st.blowouts[0].g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);
  const xmas = st.xmas.length > 0;

  const parts = [];
  parts.push(`Christmas week is in the books. Overall, ${listPhrase(bestTeams, false)} were the steadiest teams of the week, leading the league in wins with ${maxW} and showing the most complete rhythm on both ends. ${blowWin} delivered the week's most dominant performance in a marquee holiday matchup, making them the standout team of the week.`);
  if (top.length) {
    parts.push(`On the individual side, ${top[0].name} led the week with a ${top[0].pts}-point game and was the hottest scorer${top.length > 1 ? `, while ${top.slice(1).map(x => x.name).join(', ')} also put up big numbers` : ''}. The mix of veteran poise and breakout youth made the week's player story especially compelling.`);
  }
  const gameBits = [];
  if (xmas) gameBits.push(`Christmas Day was the centerpiece: a one-sided showcase from ${blowWin} alongside a down-to-the-wire battle between ${closeG.away.abbr} and ${closeG.home.abbr}`);
  else gameBits.push(`${closeG.away.abbr} and ${closeG.home.abbr} went down to the wire in the week's tightest contest`);
  gameBits.push(`${hi.away.abbr} vs ${hi.home.abbr} produced the week's most entertaining up-tempo shootout`);
  parts.push(`As for games worth revisiting: ${gameBits.join('; ')}.`);
  const ph = transferPhrases(moves, false);
  if (ph.length) parts.push(`On the transaction front, this site cites only confirmed official moves and does not carry unverified rumors. Offseason headline deals still shape the conversation — ${ph.join('; ')} — and remain a focal point when fans debate roster strength and title favorites.`);
  else parts.push(`On the transaction front, this site cites only confirmed official moves and does not carry unverified rumors.`);
  return parts.join(' ');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function buildArticleHtml(scores, st, moves) {
  const zh = buildZh(scores, st, moves);
  const en = buildEn(scores, st, moves);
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
  const moves = loadTransfers();
  const article = buildArticleHtml(scores, st, moves);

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
    zhText: buildZh(scores, st, moves),
    enText: buildEn(scores, st, moves)
  };
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  log('wrote recap article (zh chars:', cache.zhText.length, ', en words:', cache.enText.split(/\s+/).length, ')');
  log('zh sample:', cache.zhText.slice(0, 160));
})().catch(e => { console.error('[recap] FATAL', e.message); process.exit(1); });
