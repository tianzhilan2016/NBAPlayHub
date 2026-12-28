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
const EN_TEAM = {
  ATL: 'Hawks', BOS: 'Celtics', BKN: 'Nets', CHA: 'Hornets', CHI: 'Bulls', CLE: 'Cavaliers',
  DAL: 'Mavericks', DEN: 'Nuggets', DET: 'Pistons', GS: 'Warriors', HOU: 'Rockets', IND: 'Pacers',
  LAC: 'Clippers', LAL: 'Lakers', MEM: 'Grizzlies', MIA: 'Heat', MIL: 'Bucks', MIN: 'Timberwolves',
  NO: 'Pelicans', NY: 'Knicks', OKC: 'Thunder', ORL: 'Magic', PHI: '76ers', PHX: 'Suns',
  POR: 'Trail Blazers', SAC: 'Kings', SA: 'Spurs', TOR: 'Raptors', UTAH: 'Jazz', WSH: 'Wizards'
};
const teamEn = abbr => EN_TEAM[abbr] || abbr;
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

  // Christmas Day (12-25) games, if present — all marquee-game stats below are
  // computed ONLY from these games, so no other day's result is ever attributed
  // to Christmas Day.
  const xmas = games.filter(g => (g.day || '').slice(5) === '12-25');
  const xmasBlowouts = xmas.map(g => ({ diff: Math.abs(g.away.score - g.home.score), g })).sort((a, b) => b.diff - a.diff);
  const xmasClosest = xmas.map(g => ({ diff: Math.abs(g.away.score - g.home.score), g })).sort((a, b) => a.diff - b.diff);
  const xmasHighest = xmas.map(g => ({ pts: g.away.score + g.home.score, g })).sort((a, b) => b.pts - a.pts);

  return { total, byDay, topWins, blowouts, closest, highest, topScorers, xmas, xmasBlowouts, xmasClosest, xmasHighest };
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

/* ---------- Article builders: professional sports-desk recap, no score dumps,
   no transfers, data-driven so it refreshes with each week's real results ---------- */
function buildZh(scores, st, fsPair, fsGame) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => teamZh(x[0]));
  // When describing Christmas Day, ONLY use games played on 12-25.
  const xmas = st.xmas.length > 0;
  const blow = (xmas ? st.xmasBlowouts[0] : st.blowouts[0]).g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const blowLose = blow.winner === 'away' ? blow.home.abbr : blow.away.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);
  const range = `${fmtZh(scores.weekStart)}至${fmtZh(scores.weekEnd).replace(/^\d+年/, '')}`;

  const parts = [];
  // 导语 + 球队战绩
  parts.push(`【上周战报综述】${range}，联盟共进行 ${st.total} 场比赛。${listPhrase(bestTeams, true)}以 ${maxW} 胜并列胜场榜首，整体表现最为稳定${xmas ? `；圣诞大战中，${teamZh(blowWin)}大胜${teamZh(blowLose)}，打出当天最具统治力的一战` : `；其中${teamZh(blowWin)}一度大比分取胜，为本周最具统治力的一场`}。`);
  // 球员表现
  if (top.length) {
    const names = top.map(x => playerZh(x.name));
    let s = `${names[0]}单场砍下 ${top[0].pts} 分，领跑本周得分榜`;
    if (names.length > 1) s += `，${names.slice(1).join('、')}亦有高分进账`;
    parts.push(`球员方面，${s}。`);
  }
  // 焦点战：圣诞大战语境下只引用 12-25 当天的比赛，绝不混入其它日期
  const bits = [];
  const fsOnXmas = fsGame && fsPair && (fsGame.day || '').slice(5) === '12-25';
  if (xmas) {
    if (fsOnXmas) {
      const lebronAway = fsGame.away.abbr === fsPair.lebron;
      const visitor = teamZh(lebronAway ? fsPair.lebron : fsPair.bronny);
      const host = teamZh(lebronAway ? fsPair.bronny : fsPair.lebron);
      bits.push(`${visitor}客场挑战${host}成为圣诞大战焦点：勒布朗·詹姆斯效力${teamZh(fsPair.lebron)}，布朗尼·詹姆斯身披${teamZh(fsPair.bronny)}战袍，父子二人同场竞技，实属罕见`);
    }
    const xc = st.xmasClosest.find(x => x.g.id !== blow.id && (!fsOnXmas || x.g.id !== fsGame.id));
    if (xc) {
      bits.push(`${teamZh(xc.g.away.abbr)}与${teamZh(xc.g.home.abbr)}鏖战至最后一刻才分出胜负`);
    }
  } else {
    if (fsGame && fsPair) {
      const lebronAway = fsGame.away.abbr === fsPair.lebron;
      const visitor = teamZh(lebronAway ? fsPair.lebron : fsPair.bronny);
      const host = teamZh(lebronAway ? fsPair.bronny : fsPair.lebron);
      bits.push(`${visitor}客场挑战${host}：勒布朗·詹姆斯效力${teamZh(fsPair.lebron)}，布朗尼·詹姆斯身披${teamZh(fsPair.bronny)}战袍，父子二人同场竞技，实属罕见`);
    }
    if (!fsGame || closeG.id !== fsGame.id) {
      bits.push(`${teamZh(closeG.away.abbr)}与${teamZh(closeG.home.abbr)}鏖战至最后一刻才分出胜负`);
    }
    if (!fsGame || hi.id !== fsGame.id) {
      bits.push(`${teamZh(hi.away.abbr)}对${teamZh(hi.home.abbr)}则打出一场高比分的对攻大战`);
    }
  }
  parts.push(bits.join('；') + '。');
  return parts.join('');
}

function buildEn(scores, st, fsPair, fsGame) {
  const maxW = st.topWins[0][1];
  const bestTeams = st.topWins.filter(x => x[1] === maxW).map(x => teamEn(x[0]));
  const xmas = st.xmas.length > 0;
  const blow = (xmas ? st.xmasBlowouts[0] : st.blowouts[0]).g;
  const blowWin = blow.winner === 'away' ? blow.away.abbr : blow.home.abbr;
  const blowLose = blow.winner === 'away' ? blow.home.abbr : blow.away.abbr;
  const closeG = st.closest[0].g;
  const hi = st.highest[0].g;
  const top = st.topScorers.slice(0, 3);

  const parts = [];
  parts.push(`[Weekly Recap] ${st.total} games were completed across the league. ${listPhrase(bestTeams, false)} tied for the league lead with ${maxW} wins apiece, the most consistent teams of the week${xmas ? `, while the ${teamEn(blowWin)} routed the ${teamEn(blowLose)} on Christmas Day in the day's most dominant showing` : `, with the ${teamEn(blowWin)} posting the week's most lopsided win`}.`);
  if (top.length) {
    let s = `${top[0].name} led the week with a ${top[0].pts}-point game`;
    if (top.length > 1) s += `, while ${top.slice(1).map(x => x.name).join(' and ')} also chipped in big scoring nights`;
    parts.push(`On the individual front, ${s}.`);
  }
  const bits = [];
  const fsOnXmas = fsGame && fsPair && (fsGame.day || '').slice(5) === '12-25';
  if (xmas) {
    if (fsOnXmas) {
      const lebronAway = fsGame.away.abbr === fsPair.lebron;
      const visitor = teamEn(lebronAway ? fsPair.lebron : fsPair.bronny);
      const host = teamEn(lebronAway ? fsPair.bronny : fsPair.lebron);
      bits.push(`the ${visitor}' visit to the ${host} drew extra attention on Christmas, with LeBron James on the ${teamEn(fsPair.lebron)} and Bronny James on the ${teamEn(fsPair.bronny)} sharing the floor in a rare father-son matchup`);
    }
    const xc = st.xmasClosest.find(x => x.g.id !== blow.id && (!fsOnXmas || x.g.id !== fsGame.id));
    if (xc) {
      bits.push(`the ${teamEn(xc.g.away.abbr)} and ${teamEn(xc.g.home.abbr)} went down to the wire`);
    }
  } else {
    if (fsGame && fsPair) {
      const lebronAway = fsGame.away.abbr === fsPair.lebron;
      const visitor = teamEn(lebronAway ? fsPair.lebron : fsPair.bronny);
      const host = teamEn(lebronAway ? fsPair.bronny : fsPair.lebron);
      bits.push(`the ${visitor}' visit to the ${host} featured LeBron James on the ${teamEn(fsPair.lebron)} and Bronny James on the ${teamEn(fsPair.bronny)} sharing the floor in a rare father-son matchup`);
    }
    if (!fsGame || closeG.id !== fsGame.id) {
      bits.push(`the ${teamEn(closeG.away.abbr)} and ${teamEn(closeG.home.abbr)} went down to the wire`);
    }
    if (!fsGame || hi.id !== fsGame.id) {
      bits.push(`the ${teamEn(hi.away.abbr)} and ${teamEn(hi.home.abbr)} combined for the week's highest-scoring up-tempo battle`);
    }
  }
  const tail = bits.join('; ');
  parts.push(tail.charAt(0).toUpperCase() + tail.slice(1) + '.');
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
