/* =========================================================================
   fetch-weekly-scores.mjs — Weekly NBA scoreboard / final scores
   -------------------------------------------------------------------------
   What it does
     - Fetches the last 7 days of NBA games from ESPN's public scoreboard API.
     - Keeps only completed games with both final scores (no zeros / TBD).
     - Writes assets/data/weekly-scores.js (and .json) so the homepage can
       render a "This week's latest scores" rail on both http:// and file://.

   Sources (both ESPN public, no API key):
     A) site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard
        -> single request, rich payload. Preferred on GitHub Actions.
     B) sports.core.api.espn.com/v2/sports/basketball/leagues/nba/events
        -> $ref graph, works even when site.api is blocked by Akamai.
        Used as an automatic fallback.

   Graceful degradation
     - If both sources fail, the previous successful weekly-scores files are
       retained so the homepage never shows broken / empty scorecards.
     - If no previous file exists, an empty games array is written.

   Usage
     node scripts/fetch-weekly-scores.mjs
     WEEKLY_SCORES_START=20261220 WEEKLY_SCORES_END=20261228 node scripts/fetch-weekly-scores.mjs
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_JS = path.join(ROOT, 'assets', 'data', 'weekly-scores.js');
const OUT_JSON = path.join(ROOT, 'assets', 'data', 'weekly-scores.json');

const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9'
};

const SITE_URL = (start, end) =>
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=' + start + '-' + end;
const CORE_URL = (start, end) =>
  'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/events?dates=' + start + '-' + end + '&limit=500';

function log(msg) { console.log('[weekly-scores] ' + msg); }

function pad2(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return '' + d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()); }

// NBA game days follow Eastern Time (a Sunday night game is UTC Monday).
// Attribute each game to its America/New_York calendar date so "Mon–Sun"
// matches the official schedule rather than drifting by a day in UTC.
const ET_TZ = 'America/New_York';
function etDateStr(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ET_TZ, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date); // en-CA => YYYY-MM-DD
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * 86400000).toISOString().slice(0, 10);
}
function dowOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun, 1=Mon, ...
}
const compact = (iso) => iso.replace(/-/g, '');

// Default window: the LAST COMPLETE calendar week (Mon–Sun, Eastern Time).
// On a Monday run (e.g. 2026-12-28) this yields 2026-12-21 .. 2026-12-27.
// On the Sunday-afternoon scheduled run it yields the week that just ended.
// ESPN's `dates` filter is UTC-based, so fetch a padded UTC range and then
// filter by each game's Eastern-Time date below.
function windowDates() {
  const todayEt = etDateStr(new Date());
  const daysSinceMonday = (dowOf(todayEt) + 6) % 7; // Mon=0 .. Sun=6
  const thisMonday = addDays(todayEt, -daysSinceMonday);
  const lastMonday = addDays(thisMonday, -7);
  const lastSunday = addDays(thisMonday, -1);

  const weekStart = compact(process.env.WEEKLY_SCORES_START || lastMonday);
  const weekEnd = compact(process.env.WEEKLY_SCORES_END || lastSunday);
  return {
    weekStartIso: weekStart.slice(0, 4) + '-' + weekStart.slice(4, 6) + '-' + weekStart.slice(6, 8),
    weekEndIso: weekEnd.slice(0, 4) + '-' + weekEnd.slice(4, 6) + '-' + weekEnd.slice(6, 8),
    start: compact(addDays(weekStart.slice(0, 4) + '-' + weekStart.slice(4, 6) + '-' + weekStart.slice(6, 8), -1)),
    end: compact(addDays(weekEnd.slice(0, 4) + '-' + weekEnd.slice(4, 6) + '-' + weekEnd.slice(6, 8), 1))
  };
}

async function getJson(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + url);
  const text = await res.text();
  if (!text) throw new Error('Empty response for ' + url);
  return JSON.parse(text);
}

function httpsRef(u) { return String(u || '').replace(/^http:/, 'https:'); }

// Normalize a competitor from either the site scoreboard or the core API.
function sideOf(c) {
  const team = c.team || {};
  const score = c.score;
  const rawScore = score && typeof score === 'object' ? score.value : score;
  const num = Number(rawScore);
  const logo = (team.logos && team.logos[0] && team.logos[0].href) || '';
  return {
    abbr: team.abbreviation || team.abbr || '',
    name: team.displayName || team.name || '',
    score: Number.isFinite(num) ? num : null,
    logo: logo ? httpsRef(logo) : '',
    homeAway: c.homeAway || '',
    winner: !!c.winner
  };
}

function finalizeGame(g) {
  if (!g.away || !g.home) return null;
  if (g.away.score == null || g.home.score == null) return null;
  if (g.away.score <= 0 && g.home.score <= 0) return null;
  // Trust explicit winner flag, else fall back to higher score.
  let winner = g.away.winner ? 'away' : (g.home.winner ? 'home' : null);
  if (!winner) {
    if (g.away.score > g.home.score) winner = 'away';
    else if (g.home.score > g.away.score) winner = 'home';
    else return null; // tie is not a final NBA game
  }
  return {
    id: g.id,
    date: g.date,
    away: { abbr: g.away.abbr, name: g.away.name, score: g.away.score, logo: g.away.logo },
    home: { abbr: g.home.abbr, name: g.home.name, score: g.home.score, logo: g.home.logo },
    winner: winner
  };
}

/* ---- Source A: site.api scoreboard (one request) ----------------------- */
async function fromSiteApi(start, end) {
  const data = await getJson(SITE_URL(start, end));
  const events = Array.isArray(data.events) ? data.events : [];
  const games = [];
  for (const e of events) {
    const comp = e.competitions && e.competitions[0];
    if (!comp) continue;
    const status = comp.status && comp.status.type;
    const completed = status && (status.completed === true || status.state === 'post');
    if (!completed) continue;
    const competitors = comp.competitors || [];
    const away = sideOf(competitors.find((c) => c.homeAway === 'away') || competitors[0]);
    const home = sideOf(competitors.find((c) => c.homeAway === 'home') || competitors[1]);
    const game = finalizeGame({ id: String(e.id), date: e.date, away, home });
    if (game) games.push(game);
  }
  if (!games.length) throw new Error('site.api returned no completed games');
  return games;
}

/* ---- Source B: sports.core.api $ref graph (concurrent) ---------------- */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function fromCoreApi(start, end) {
  const index = await getJson(CORE_URL(start, end));
  const refs = (index.items || []).map((it) => httpsRef(it.$ref));
  if (!refs.length) throw new Error('core.api returned no events');
  log('core.api events: ' + refs.length + ' — fetching box scores');
  const games = await mapLimit(refs, 10, async (eventRef) => {
    try {
      const ev = await getJson(eventRef);
      const compRef = ev.competitions && ev.competitions[0] && httpsRef(ev.competitions[0].$ref);
      if (!compRef) return null;
      const comp = await getJson(compRef);
      const status = comp.status && comp.status.type;
      const completed = status && (status.completed === true || status.state === 'post');
      // core API competition status is sometimes absent; a valid final score
      // with a winner flag still confirms the game is over.
      const competitors = comp.competitors || [];
      const awayC = competitors.find((c) => c.homeAway === 'away') || competitors[0];
      const homeC = competitors.find((c) => c.homeAway === 'home') || competitors[1];
      if (!awayC || !homeC) return null;
      if (status && status.completed === false) return null;
      const [awayTeam, awayScore, homeTeam, homeScore] = await Promise.all([
        getJson(httpsRef(awayC.team.$ref)),
        getJson(httpsRef(awayC.score.$ref)),
        getJson(httpsRef(homeC.team.$ref)),
        getJson(httpsRef(homeC.score.$ref))
      ]);
      return finalizeGame({
        id: String(ev.id),
        date: ev.date,
        away: {
          abbr: awayTeam.abbreviation, name: awayTeam.displayName,
          score: Number(awayScore.value), logo: (awayTeam.logos && awayTeam.logos[0] && awayTeam.logos[0].href) || '',
          homeAway: 'away', winner: !!awayC.winner
        },
        home: {
          abbr: homeTeam.abbreviation, name: homeTeam.displayName,
          score: Number(homeScore.value), logo: (homeTeam.logos && homeTeam.logos[0] && homeTeam.logos[0].href) || '',
          homeAway: 'home', winner: !!homeC.winner
        }
      });
    } catch (err) {
      log('skip event: ' + err.message);
      return null;
    }
  });
  const clean = games.filter(Boolean);
  if (!clean.length) throw new Error('core.api returned no completed games');
  return clean;
}

function readPrevious() {
  try {
    const raw = fs.readFileSync(OUT_JSON, 'utf8');
    const d = JSON.parse(raw);
    return Array.isArray(d.games) ? d.games : [];
  } catch (_) {
    return [];
  }
}

(async function main() {
  const w = windowDates();
  const { start, end, weekStartIso, weekEndIso } = w;
  log('week ' + weekStartIso + ' -> ' + weekEndIso + ' (Mon–Sun ET), UTC fetch ' + start + ' -> ' + end);
  let games = null;
  let source = '';

  try {
    games = await fromSiteApi(start, end);
    source = 'ESPN scoreboard';
    log('site.api -> ' + games.length + ' completed games');
  } catch (err) {
    log('site.api failed: ' + err.message + ' — trying core.api');
    try {
      games = await fromCoreApi(start, end);
      source = 'ESPN core API';
      log('core.api -> ' + games.length + ' completed games');
    } catch (err2) {
      log('core.api failed: ' + err2.message);
    }
  }

  // Keep only games whose Eastern-Time date falls in the target Mon–Sun week,
  // and tag each with its ET date so the homepage can group by day.
  games = games
    .map((g) => Object.assign({}, g, { day: etDateStr(new Date(g.date)) }))
    .filter((g) => g.day >= weekStartIso && g.day <= weekEndIso);

  // Oldest day first (Mon -> Sun), kickoff ascending within each day.
  games.sort((a, b) => String(a.day).localeCompare(String(b.day))
    || String(a.date).localeCompare(String(b.date))
    || String(a.id).localeCompare(String(b.id)));

  if (!games.length) {
    const prev = readPrevious();
    if (prev.length) {
      log('keeping previous ' + prev.length + ' games (no completed games for ' + weekStartIso + '..' + weekEndIso + ')');
      return;
    }
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    weekStart: weekStartIso,
    weekEnd: weekEndIso,
    source: source,
    games: games
  };
  const json = JSON.stringify(payload, null, 2);
  fs.writeFileSync(OUT_JSON, json + '\n', 'utf8');
  fs.writeFileSync(OUT_JS, 'window.__WEEKLY_SCORES__ = ' + JSON.stringify(payload) + ';\n', 'utf8');
  log('wrote ' + games.length + ' games to weekly-scores.js / .json (' + source + ')');
})();
