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
  try {
    const rows = await fetchEspnInjuries();
    if (!rows.length) throw new Error('EMPTY_FEED');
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
  const tmp = OUT_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, OUT_FILE);

  const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  log('WROTE ' + path.relative(ROOT, OUT_FILE) + ' (' + kb + ' KB) mode=' + data.meta.dataMode);
  if (!API_KEY) log('TIP: set BALLDONTLIE_API_KEY to enable live refresh (current run wrote seed snapshot).');
}

main().catch((e) => {
  console.error('[update-data] FATAL: ' + e.stack);
  process.exit(1);
});
