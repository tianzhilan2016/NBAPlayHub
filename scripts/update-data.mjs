/* =========================================================================
   update-data.mjs — Phase 2 data refresh (Scheme A: static JSON)
   -------------------------------------------------------------------------
   What it does
     1. Load assets/js/data.js as a VM module to get the curated MOCK_DATA
        seed (Chinese names, injuries, contracts, transactions, draft, etc.).
     2. Fetch live numbers from the BALLDONTLIE API (players / teams /
        season averages) using a free API key.
     3. Merge: overwrite only the fields the API can actually supply, keep
        everything else from the seed. Name-match by English name.
     4. Write assets/data/data.json in the exact MOCK_DATA shape the front
        end already expects — so no page code needs to change.

   Graceful degradation (important)
     - No API key          -> still writes a valid data.json from the seed,
                              stamped with lastUpdated = now, mode = SEED.
     - Any fetch failure   -> that section keeps seed values; the build never
                              dies and never writes a broken/corrupt file.
     - Free-tier limit     -> season averages may be unavailable on the free
                              plan; the script skips them and says so.
     - ESPN injuries is a separate, key-free feed. If it fails, the previous
                              successful leagueInjuries snapshot is retained.
     - ESPN team rosters (30 feeds, key-free) build the full league player
                              directory; on failure the previous leaguePlayers
                              snapshot is retained.

   Usage
     BALLDONTLIE_API_KEY=xxxx node scripts/update-data.mjs
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED_FILE = path.join(ROOT, 'assets', 'js', 'data.js');
const OUT_FILE = path.join(ROOT, 'assets', 'data', 'data.json');
// Same payload wrapped as JS, so file:// pages (where fetch() of a local
// JSON is blocked) can load the snapshot via a <script> tag instead.
const SNAPSHOT_FILE = path.join(ROOT, 'assets', 'data', 'snapshot.js');

const API_BASE = 'https://api.balldontlie.io/v1';
const API_KEY = process.env.BALLDONTLIE_API_KEY || process.env.BDL_KEY || '';
// ESPN public injuries feed — no API key, but needs a browser-like User-Agent.
const ESPN_INJURIES_URL = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries';
// ESPN roster feed is also key-free. 30 team abbreviations as used by ESPN;
// note these differ slightly from the curated seed codes (GS vs GSW, UTAH vs UTA).
const ESPN_TEAMS = ['ATL','BOS','BKN','CHA','CHI','CLE','DAL','DEN','DET','GS','HOU',
  'IND','LAC','LAL','MEM','MIA','MIL','MIN','NO','NY','OKC','ORL','PHI','PHX','POR',
  'SAC','SA','TOR','UTAH','WSH'];
const ESPN_ROSTER_URL = (abbr) =>
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/' + abbr + '/roster';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
// NBA season is the starting year; 2026 -> 2026-27. Override via env if needed.
const SEASON = parseInt(process.env.NBA_SEASON || '2026', 10);
// Free tier = 5 requests/minute. 12.5s spacing keeps us under that ceiling.
const REQUEST_GAP_MS = parseInt(process.env.REQUEST_GAP_MS || '12500', 10);

const report = [];
function log(msg) { console.log('[update-data] ' + msg); }
function note(section, status, detail) {
  report.push({ section, status, detail });
  log(section + ' -> ' + status + (detail ? ' (' + detail + ')' : ''));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadSeed() {
  const code = fs.readFileSync(SEED_FILE, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'data.js' });
  const seed = sandbox.window.MOCK_DATA;
  if (!seed || !Array.isArray(seed.players)) throw new Error('Seed data failed to load');
  return seed;
}

function apiGet(resource, query) {
  if (!API_KEY) return Promise.reject(new Error('NO_API_KEY'));
  const url = API_BASE + resource + (query ? '?' + query : '');
  return fetch(url, {
    headers: {
      Authorization: API_KEY,
      Accept: 'application/json'
    },
    signal: AbortSignal.timeout(20000)
  }).then((res) => {
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    return res.json();
  });
}

// English-name key used to match API players to seed players.
function nameKey(first, last) {
  return String((first || '') + ' ' + (last || '')).trim().toLowerCase().replace(/\s+/g, ' ');
}

/* ---- ESPN injuries feed ------------------------------------------------ */

// ESPN uses several status spellings; map them onto the app's enum so the
// existing i18n dictionary + statusPill() render correctly in both languages.
// App enums: OUT / QUESTIONABLE / DOUBTFUL / DAY_TO_DAY / PROBABLE / HEALTHY
function mapInjuryStatus(entry) {
  const raw = String(entry.status || '').toLowerCase();
  const type = String((entry.type && entry.type.name) || '').toLowerCase();
  const fantasy = String(((entry.details && entry.details.fantasyStatus) || {}).description || '').toLowerCase();
  const blob = raw + ' ' + type + ' ' + fantasy;
  if (/out|ir|injured reserve|suspend/.test(blob)) return 'OUT';
  if (/doubt/.test(blob)) return 'DOUBTFUL';
  if (/day.?to.?day|gtd/.test(blob)) return 'DAY_TO_DAY';
  if (/question/.test(blob)) return 'QUESTIONABLE';
  if (/probable/.test(blob)) return 'PROBABLE';
  if (/active|healthy/.test(blob)) return 'HEALTHY';
  return 'QUESTIONABLE'; // safe default for unknown designations
}

// Build a readable, language-neutral body-part label from ESPN details.
// e.g. { type:'Shoulder', side:'Left', detail:'Sprain' } -> "Left Shoulder Sprain"
function bodyPartLabel(details) {
  const d = details || {};
  const parts = [d.side, d.type, d.detail].filter(Boolean);
  return parts.join(' ').trim() || 'Injury';
}

async function fetchEspnInjuries() {
  const res = await fetch(ESPN_INJURIES_URL, {
    headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/json, text/plain, */*' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ctype = res.headers.get('content-type') || '';
  if (ctype.indexOf('json') === -1) throw new Error('NON_JSON_RESPONSE'); // e.g. HTML 403 page
  const json = await res.json();
  const teams = Array.isArray(json.injuries) ? json.injuries : [];

  const rows = [];
  teams.forEach((team) => {
    const entries = Array.isArray(team.injuries) ? team.injuries : [];
    entries.forEach((e) => {
      const athlete = e.athlete || {};
      const teamObj = athlete.team || {};
      const posObj = athlete.position || {};
      const details = e.details || {};
      const name = athlete.displayName || [athlete.firstName, athlete.lastName].filter(Boolean).join(' ');
      if (!name) return; // skip malformed rows
      rows.push({
        id: 'espn-' + (e.id || name.replace(/\s+/g, '-').toLowerCase()),
        name: name,
        nameZh: '',                                   // no Chinese name available
        team: teamObj.abbreviation || team.displayName || '',
        position: posObj.abbreviation || '',
        status: mapInjuryStatus(e),
        bodyPart: bodyPartLabel(details),
        description: e.shortComment || e.longComment || '',
        reportedAt: e.date || json.timestamp || new Date().toISOString(),
        expectedReturn: details.returnDate || null,
        gamesMissed: null,                            // ESPN does not publish this
        salary: null,                                 // no salary in this feed
        source: 'ESPN'
      });
    });
  });
  return rows;
}

// Read the previous successful snapshot so a failed run never wipes the board.
function readPreviousLeagueInjuries() {
  try {
    const prev = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    return Array.isArray(prev.leagueInjuries) ? prev.leagueInjuries : [];
  } catch (e) {
    return [];
  }
}

/* ---- ESPN league-wide rosters ------------------------------------------
   The player index page shows every player in the league. ESPN publishes one
   roster endpoint per team; on the Actions runner (outside CN) these are all
   reachable without an API key. Both response shapes are handled: the compact
   one (athletes[].status.abbreviation) and the full one (athletes[].injuries,
   .contract.salary). Only fields that actually exist are written — no invented
   names, no fabricated stats. */

function readPreviousLeaguePlayers() {
  try {
    const prev = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    return Array.isArray(prev.leaguePlayers) ? prev.leaguePlayers : [];
  } catch (e) {
    return [];
  }
}

async function fetchEspnRoster(abbr) {
  const res = await fetch(ESPN_ROSTER_URL(abbr), {
    headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/json, text/plain, */*' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ctype = res.headers.get('content-type') || '';
  if (ctype && ctype.indexOf('json') === -1) throw new Error('NON_JSON_RESPONSE');
  const json = await res.json();
  const athletes = Array.isArray(json.athletes) ? json.athletes : [];
  if (!athletes.length) throw new Error('EMPTY_ROSTER');

  return athletes.map((a) => {
    const pos = a.position || {};
    const st = a.status || {};
    const name = a.displayName || a.fullName ||
      [a.firstName, a.lastName].filter(Boolean).join(' ');
    // Injury designation: full feed carries a.injuries[]; compact feed has
    // status.abbreviation (Active). Normalise to the app's status enum.
    const latestInjury = Array.isArray(a.injuries) && a.injuries.length
      ? a.injuries[a.injuries.length - 1] : null;
    let status = String((latestInjury && latestInjury.status) || st.abbreviation || 'ACTIVE').toUpperCase();
    if (status === 'ACTIVE' || status === 'HEALTHY') status = 'HEALTHY';
    else if (/OUT|IR/.test(status)) status = 'OUT';
    else if (/DOUBT/.test(status)) status = 'DOUBTFUL';
    else if (/DAY.?TO.?DAY|GTD/.test(status)) status = 'DAY_TO_DAY';
    else if (/QUESTION/.test(status)) status = 'QUESTIONABLE';
    else if (/PROBABLE/.test(status)) status = 'PROBABLE';
    else status = 'QUESTIONABLE';

    // Base salary for the current season when ESPN exposes it (optional).
    let salary = null;
    if (a.contract && typeof a.contract.salary === 'number') salary = a.contract.salary;
    else if (Array.isArray(a.contracts) && a.contracts.length) {
      const cur = a.contracts.find((c) => c.season && c.season.year === SEASON + 1);
      if (cur && typeof cur.salary === 'number') salary = cur.salary;
    }
    return {
      id: 'espn-' + (a.id || String(name).replace(/\s+/g, '-').toLowerCase()),
      name: name,
      team: (json.team && json.team.abbreviation) || abbr,
      position: pos.abbreviation || '',
      jersey: a.jersey == null ? '' : String(a.jersey),
      status: status,
      salary: salary && salary > 0 ? salary : null,
      source: 'ESPN'
    };
  }).filter((r) => r.name);
}

async function fetchLeagueRosters() {
  const rows = [];
  let failed = 0;
  // Small concurrent batches keep the run quick without hammering ESPN.
  for (let i = 0; i < ESPN_TEAMS.length; i += 6) {
    const batch = ESPN_TEAMS.slice(i, i + 6);
    const results = await Promise.allSettled(batch.map(fetchEspnRoster));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled' && r.value.length) rows.push(...r.value);
      else {
        failed++;
        log('roster ' + batch[idx] + ' failed: ' +
          (r.status === 'rejected' ? r.reason.message : 'empty'));
      }
    });
  }
  if (!rows.length) throw new Error('ALL_ROSTERS_FAILED');
  return { rows, failed };
}

/* ---- ESPN league scoring leaders (top 100) -----------------------------
   Feeds the career-data page (charts + table). Key-free, but only reachable
   outside CN, so it runs on the Actions runner. Only fields present in the
   feed are written; Chinese names come from the curated top-20 pool where
   available, otherwise the row carries its own English name. */

const ESPN_SEASON_STATS_URL = (seasonYear) =>
  'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete' +
  '?region=us&lang=en&contentorigin=espn&isqualified=true&page=1&limit=100' +
  '&sort=offensive.avgPoints:desc&season=' + seasonYear + '&seasontype=2';

const STAT_FALLBACK_NAMES = {
  general: ['gamesPlayed','avgMinutes','avgFouls','flagrantFouls','technicalFouls','ejections','doubleDouble','tripleDouble','minutes','rebounds','fouls','avgRebounds'],
  offensive: ['avgPoints','avgFieldGoalsMade','avgFieldGoalsAttempted','fieldGoalPct','avgThreePointFieldGoalsMade','avgThreePointFieldGoalsAttempted','threePointFieldGoalPct','avgFreeThrowsMade','avgFreeThrowsAttempted','freeThrowPct','avgAssists','avgTurnovers','points','fieldGoalsMade','fieldGoalsAttempted','threePointFieldGoalsMade','threePointFieldGoalsAttempted','freeThrowsMade','freeThrowsAttempted','assists','turnovers'],
  defensive: ['avgSteals','avgBlocks','steals','blocks']
};

function slugifyName(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function foldName(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
// Same normalization as the front-end normName(): strip generational suffixes
// so "Jimmy Butler III" matches "Jimmy Butler", etc.
function normStatKey(name) {
  return foldName(name).replace(/\b(iii|ii|iv|jr|sr)$/, '').trim();
}

function readPreviousLeagueSeasonStats() {
  try {
    const prev = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    return Array.isArray(prev.leagueSeasonStats) ? prev.leagueSeasonStats : [];
  } catch (e) {
    return [];
  }
}

async function fetchEspnSeasonStats(scoringLeaders) {
  const seasonLabel = SEASON + '-' + String((SEASON + 1) % 100).padStart(2, '0');
  const res = await fetch(ESPN_SEASON_STATS_URL(SEASON + 1), {
    headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/json, text/plain, */*' },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ctype = res.headers.get('content-type') || '';
  if (ctype.indexOf('json') === -1) throw new Error('NON_JSON_RESPONSE');
  const raw = await res.json();
  const athletes = Array.isArray(raw.athletes) ? raw.athletes : [];
  if (!athletes.length) throw new Error('EMPTY_STATS');

  const catNames = {};
  (raw.categories || []).forEach((c) => { catNames[c.name] = c.names; });

  const zhBySlug = new Map();
  const zhByFold = new Map();
  (scoringLeaders || []).forEach((p) => {
    if (!p) return;
    if (p.id) zhBySlug.set(p.id, p);
    zhByFold.set(foldName(p.name), p);
  });

  const r1 = (v) => Math.round(v * 10) / 10;
  const r3 = (v) => Math.round(v * 1000) / 1000;

  const rows = athletes.map((entry) => {
    const a = entry.athlete || {};
    const byCat = {};
    (entry.categories || []).forEach((c) => { byCat[c.name] = c.values || []; });
    const stat = (cat, key) => {
      const names = (catNames[cat] && catNames[cat].length ? catNames[cat] : STAT_FALLBACK_NAMES[cat]) || [];
      const idx = names.indexOf(key);
      if (idx < 0) return null;
      const vals = byCat[cat] || [];
      if (idx >= vals.length) return null;
      const num = Number(vals[idx]);
      return Number.isFinite(num) ? num : null;
    };

    const displayName = a.displayName || [a.firstName, a.lastName].filter(Boolean).join(' ');
    if (!displayName) return null;
    const slug = a.slug || slugifyName(displayName);
    const known = zhBySlug.get(slug) || zhByFold.get(foldName(displayName));
    const playerId = known ? known.id : slug;

    const gp = stat('general', 'gamesPlayed');
    const mpg = stat('general', 'avgMinutes');
    const rpg = stat('general', 'avgRebounds');
    const ppg = stat('offensive', 'avgPoints');
    const apg = stat('offensive', 'avgAssists');
    const tov = stat('offensive', 'avgTurnovers');
    const spg = stat('defensive', 'avgSteals');
    const bpg = stat('defensive', 'avgBlocks');
    const fgPctRaw = stat('offensive', 'fieldGoalPct');
    const fg3PctRaw = stat('offensive', 'threePointFieldGoalPct');
    const ftPctRaw = stat('offensive', 'freeThrowPct');
    const pts = stat('offensive', 'points');
    const fga = stat('offensive', 'fieldGoalsAttempted');
    const fta = stat('offensive', 'freeThrowsAttempted');
    let tsPct = null;
    if (pts != null && fga != null && fta != null && (fga + 0.44 * fta) > 0) {
      tsPct = r3(pts / (2 * (fga + 0.44 * fta)));
    }

    const team = a.teamShortName || (Array.isArray(a.teams) && a.teams[0] && a.teams[0].abbreviation) || '';
    const pos = (a.position && a.position.abbreviation) || '';

    return {
      playerId,
      name: displayName,
      nameZh: known ? (known.nameZh || '') : '',
      shortZh: known ? (known.shortZh || '') : '',
      team,
      position: pos,
      season: seasonLabel,
      gp: gp == null ? null : Math.round(gp),
      gs: null, // ESPN's aggregate feed does not publish games started
      mpg: mpg == null ? null : r1(mpg),
      ppg: ppg == null ? null : r1(ppg),
      rpg: rpg == null ? null : r1(rpg),
      apg: apg == null ? null : r1(apg),
      spg: spg == null ? null : r1(spg),
      bpg: bpg == null ? null : r1(bpg),
      tov: tov == null ? null : r1(tov),
      fgPct: fgPctRaw == null ? null : r3(fgPctRaw / 100),
      fg3Pct: fg3PctRaw == null ? null : r3(fg3PctRaw / 100),
      ftPct: ftPctRaw == null ? null : r3(ftPctRaw / 100),
      tsPct: tsPct,
      source: 'ESPN'
    };
  }).filter((r) => r && r.ppg != null && r.team);

  if (!rows.length) throw new Error('EMPTY_ROWS');
  return rows;
}

/* ---- ESPN all-player season averages (unqualified, ~500 rows) ----------
   The qualified top-100 scorer feed above covers only ~1/3 of the injured
   players on the league-wide board, so most injured stars had no PPG/RPG/APG
   on the risk card. This key-free endpoint with isqualified=false returns
   every player who has appeared this season. We attach real per-game numbers
   to each leagueInjuries row by normalized name — no invented stats; players
   with no 2026-27 stat row (0 games played) keep ppg/rpg/apg = null. */

const ESPN_ALL_AVG_URL = (seasonYear) =>
  'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete' +
  '?region=us&lang=en&contentorigin=espn&isqualified=false&page=1&limit=600' +
  '&sort=offensive.avgPoints:desc&season=' + seasonYear + '&seasontype=2';

async function fetchEspnAllAverages() {
  const res = await fetch(ESPN_ALL_AVG_URL(SEASON + 1), {
    headers: { 'User-Agent': BROWSER_UA, 'Accept': 'application/json, text/plain, */*' },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ctype = res.headers.get('content-type') || '';
  if (ctype.indexOf('json') === -1) throw new Error('NON_JSON_RESPONSE');
  const raw = await res.json();
  const athletes = Array.isArray(raw.athletes) ? raw.athletes : [];
  if (!athletes.length) throw new Error('EMPTY_STATS');
  const catNames = {};
  (raw.categories || []).forEach((c) => { catNames[c.name] = c.names; });
  const r1 = (v) => Math.round(v * 10) / 10;
  const byName = {};
  athletes.forEach((entry) => {
    const a = entry.athlete || {};
    const displayName = a.displayName || [a.firstName, a.lastName].filter(Boolean).join(' ');
    const key = normStatKey(displayName);
    if (!key) return;
    const bc = {};
    (entry.categories || []).forEach((c) => { bc[c.name] = c.values || []; });
    const stat = (cat, k) => {
      const names = (catNames[cat] && catNames[cat].length ? catNames[cat] : STAT_FALLBACK_NAMES[cat]) || [];
      const idx = names.indexOf(k);
      if (idx < 0 || idx >= (bc[cat] || []).length) return null;
      const num = Number(bc[cat][idx]);
      return Number.isFinite(num) ? num : null;
    };
    const ppg = stat('offensive', 'avgPoints');
    if (ppg == null) return;
    byName[key] = {
      ppg: r1(ppg),
      rpg: stat('general', 'avgRebounds') == null ? null : r1(stat('general', 'avgRebounds')),
      apg: stat('offensive', 'avgAssists') == null ? null : r1(stat('offensive', 'avgAssists')),
      gp: stat('general', 'gamesPlayed') == null ? null : Math.round(stat('general', 'gamesPlayed'))
    };
  });
  return byName;
}

async function main() {
  const seed = loadSeed();
  // structuredClone is available in Node 17+; fall back to JSON round-trip.
  const data = typeof structuredClone === 'function'
    ? structuredClone(seed)
    : JSON.parse(JSON.stringify(seed));

  let liveMode = false;

  // ---- 1. Players: refresh team abbreviation / height / weight / position ----
  // Cursor pagination, capped so a runaway loop can't burn the rate limit.
  try {
    const byName = new Map();
    let cursor = null;
    let pageCount = 0;
    let totalFetched = 0;
    do {
      const query = 'per_page=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
      const res = await apiGet('/players', query);
      (res.data || []).forEach((p) => {
        byName.set(nameKey(p.first_name, p.last_name), p);
        totalFetched++;
      });
      cursor = res.meta && res.meta.next_cursor ? res.meta.next_cursor : null;
      pageCount++;
      if (cursor) await sleep(REQUEST_GAP_MS);
    } while (cursor && pageCount < 6);

    let matched = 0;
    const pool = data.players.concat(data.scoringLeaders || []);
    pool.forEach((sp) => {
      const hit = byName.get(nameKey(sp.name, ''));
      if (!hit) return;
      matched++;
      liveMode = true;
      sp._bdlId = hit.id; // join key for season_averages; stripped before write
      if (hit.team && hit.team.abbreviation) sp.team = hit.team.abbreviation;
      if (hit.position) sp.position = hit.position;
      if (hit.height) sp.height = hit.height;
      if (hit.weight) sp.weight = hit.weight;
    });
    note('players', 'ok', matched + '/' + pool.length + ' matched across ' + totalFetched + ' fetched');
  } catch (e) {
    note('players', e.message === 'NO_API_KEY' ? 'skip' : 'fallback',
      e.status ? 'HTTP ' + e.status : e.message);
  }

  await sleep(REQUEST_GAP_MS);

  // ---- 2. Teams: sanity check / abbreviation reference (optional) ----
  try {
    const teamsRes = await apiGet('/teams', 'per_page=100');
    note('teams', 'ok', (teamsRes.data || []).length + ' teams');
  } catch (e) {
    note('teams', e.message === 'NO_API_KEY' ? 'skip' : 'fallback',
      e.status ? 'HTTP ' + e.status : e.message);
  }

  await sleep(REQUEST_GAP_MS);

  // ---- 3. Season averages: refresh PPG / RPG / APG on the tracked & top-20 pool ----
  // Free tier often excludes stats endpoints — treated as optional.
  try {
    const ids = data.players
      .concat(data.scoringLeaders || [])
      .map((p) => p._bdlId)
      .filter((id) => id != null);
    if (!ids.length) throw new Error('NO_MATCHED_IDS');
    // Batch in chunks of 25 to stay well inside the per-request id cap.
    const avgById = new Map();
    let totalRows = 0;
    for (let i = 0; i < ids.length; i += 25) {
      const chunk = ids.slice(i, i + 25);
      const q = chunk.map((id) => 'player_ids[]=' + encodeURIComponent(id)).join('&');
      const avgRes = await apiGet('/season_averages', 'season=' + SEASON + '&' + q);
      (avgRes.data || []).forEach((r) => { avgById.set(r.player_id, r); totalRows++; });
      if (i + 25 < ids.length) await sleep(REQUEST_GAP_MS);
    }

    const applyAvg = (p) => {
      const a = avgById.get(p._bdlId);
      if (!a) return;
      liveMode = true;
      // Keep career totals; refresh per-game averages from the live season.
      if (p.careerAvg) {
        if (a.pts != null) p.careerAvg.ppg = a.pts;
        if (a.reb != null) p.careerAvg.rpg = a.reb;
        if (a.ast != null) p.careerAvg.apg = a.ast;
      }
      // Update the latest season row of seasonStats for this player.
      const seasons = (data.seasonStats || [])
        .concat(data.leaderSeasonStats || [])
        .filter((s) => s.playerId === p.id)
        .sort((x, y) => y.season.localeCompare(x.season));
      if (seasons.length) {
        const latest = seasons[0];
        if (a.pts != null) latest.ppg = a.pts;
        if (a.reb != null) latest.rpg = a.reb;
        if (a.ast != null) latest.apg = a.ast;
        if (a.gp != null) latest.gp = a.gp;
      }
    };
    data.players.forEach(applyAvg);
    (data.scoringLeaders || []).forEach(applyAvg);
    note('season_averages', 'ok', totalRows + ' rows applied (season ' + SEASON + ')');
  } catch (e) {
    note('season_averages', e.status === 402 || e.status === 403 ? 'skip' : 'fallback',
      e.message === 'NO_MATCHED_IDS' ? 'no matched player ids' : (e.status ? 'HTTP ' + e.status : e.message));
  }

  // ---- 4. League injuries: fetch ESPN public feed (key-free). ----
  // The curated 10-player `injuries` table (home dashboard risk cards) is left
  // untouched. This only fills the separate `leagueInjuries` board.
  const SEVERITY_BY_STATUS = { OUT: 100, DOUBTFUL: 80, QUESTIONABLE: 65, DAY_TO_DAY: 55, PROBABLE: 30, HEALTHY: 0 };
  try {
    const rows = await fetchEspnInjuries();
    if (!rows.length) throw new Error('EMPTY_FEED');
    // Stamp every row with a 0-100 severity so data consumers never have to
    // re-derive it from status (same mapping as api.js SEVERITY).
    rows.forEach((r) => { r.severity = SEVERITY_BY_STATUS[r.status] != null ? SEVERITY_BY_STATUS[r.status] : 50; });
    data.leagueInjuries = rows;
    liveMode = true;
    note('leagueInjuries', 'ok', rows.length + ' designations from ESPN');
  } catch (e) {
    const kept = readPreviousLeagueInjuries();
    data.leagueInjuries = kept; // keep last-good snapshot; never wipe the board
    note('leagueInjuries', kept.length ? 'keep-last' : 'fallback',
      (e.status ? 'HTTP ' + e.status : e.message) + (kept.length ? '; kept ' + kept.length + ' previous rows' : ''));
  }

  // ---- 4b. League rosters: every player on all 30 teams (ESPN, key-free) ----
  // Feeds the player index page. On failure the previous good snapshot is kept,
  // so the directory never goes empty after a temporary ESPN outage.
  try {
    const { rows, failed } = await fetchLeagueRosters();
    data.leaguePlayers = rows;
    liveMode = true;
    note('leaguePlayers', 'ok',
      rows.length + ' players / ' + (ESPN_TEAMS.length - failed) + ' teams' +
      (failed ? ' (' + failed + ' teams failed)' : ''));
  } catch (e) {
    const kept = readPreviousLeaguePlayers();
    data.leaguePlayers = kept;
    note('leaguePlayers', kept.length ? 'keep-last' : 'fallback',
      e.message + (kept.length ? '; kept ' + kept.length + ' previous rows' : ''));
  }

  // ---- 4c. League season stats: top-100 scorers (ESPN, key-free) ----
  // Feeds the career-data page. On failure the previous good snapshot is kept.
  try {
    const rows = await fetchEspnSeasonStats(data.scoringLeaders || []);
    // Carry over games-started values that exist in earlier snapshots/seed
    // (ESPN's aggregate feed doesn't publish GS).
    const seasonLabel = SEASON + '-' + String((SEASON + 1) % 100).padStart(2, '0');
    const gsMap = new Map();
    readPreviousLeagueSeasonStats().concat(data.leaderSeasonStats || []).forEach((r) => {
      if (r && r.gs != null && r.season === seasonLabel) gsMap.set(r.playerId, r.gs);
    });
    rows.forEach((r) => { if (r.gs == null && gsMap.has(r.playerId)) r.gs = gsMap.get(r.playerId); });
    data.leagueSeasonStats = rows;
    liveMode = true;
    note('leagueSeasonStats', 'ok', rows.length + ' scorers from ESPN');
  } catch (e) {
    const kept = readPreviousLeagueSeasonStats();
    data.leagueSeasonStats = kept;
    note('leagueSeasonStats', kept.length ? 'keep-last' : 'fallback',
      (e.status ? 'HTTP ' + e.status : e.message) + (kept.length ? '; kept ' + kept.length + ' previous rows' : ''));
  }

  // ---- 4d. Attach real per-game averages to every injured player --------
  // Uses the unqualified all-player season feed (key-free), so injured stars
  // outside the top-100 scorer board still show real PPG/RPG/APG on the risk
  // card. Only fields actually present in the feed are written; no invented
  // stats. On failure, previous attached values on retained injuries stay.
  try {
    const averages = await fetchEspnAllAverages();
    let matched = 0;
    (data.leagueInjuries || []).forEach((x) => {
      const a = averages[normStatKey(x.name)];
      if (!a) return;
      matched++;
      x.ppg = a.ppg;
      x.rpg = a.rpg;
      x.apg = a.apg;
      x.gp = a.gp;
    });
    note('leagueInjuries.stats', 'ok',
      matched + '/' + (data.leagueInjuries || []).length + ' injured players matched to real season averages');
  } catch (e) {
    note('leagueInjuries.stats', 'fallback', e.status ? 'HTTP ' + e.status : e.message);
  }

  // Strip internal join keys so they never reach the front end.
  const stripBdl = (rows) => (rows || []).forEach((r) => { delete r._bdlId; });
  stripBdl(data.players);
  stripBdl(data.scoringLeaders);

  // ---- 5. Stamp metadata ----
  data.meta = Object.assign({}, data.meta, {
    lastUpdated: new Date().toISOString(),
    dataMode: liveMode ? 'LIVE-MERGED' : 'SEED-SNAPSHOT',
    source: 'BALLDONTLIE API + ESPN injuries & rosters + curated seed',
    season: SEASON + '-' + String((SEASON + 1) % 100).padStart(2, '0'),
    note: 'Per-game numbers refreshed from BALLDONTLIE where available; the league-wide injury board and the 30-team player directory come from ESPN public feeds; identity, Chinese names, the 10 tracked injuries, contracts and transactions remain curated. Not official NBA data.'
  });
  data.syncReport = report;

  // ---- 6. Write atomically ----
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const payload = JSON.stringify(data);
  const tmp = OUT_FILE + '.tmp';
  fs.writeFileSync(tmp, payload);
  fs.renameSync(tmp, OUT_FILE);

  // Mirror the exact same payload as a script-tag-loadable file for offline /
  // file:// views. Both files always stay in sync.
  const snapTmp = SNAPSHOT_FILE + '.tmp';
  fs.writeFileSync(snapTmp,
    '/* Auto-generated by scripts/update-data.mjs — do not edit.\n' +
    '   Mirrors assets/data/data.json for file:// (script-tag) loading. */\n' +
    'window.__NBA_SNAPSHOT__ = ' +
    payload.replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + ';\n');
  fs.renameSync(snapTmp, SNAPSHOT_FILE);

  const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  log('WROTE ' + path.relative(ROOT, OUT_FILE) + ' + snapshot.js (' + kb + ' KB) mode=' + data.meta.dataMode);
  if (!API_KEY) log('TIP: set BALLDONTLIE_API_KEY to enable live refresh (current run wrote seed snapshot).');
}

main().catch((e) => {
  console.error('[update-data] FATAL: ' + e.stack);
  process.exit(1);
});
