/* Fetch real career team history for every player in the league snapshot.
 *
 * Source: ESPN public core API (key-free).
 *   GET .../athletes/{id}/statisticslog   -> one entry per season, each with
 *                                             the team the player was on.
 *   GET .../seasons/{year}/teams           -> team list (id -> abbreviation)
 *   GET .../seasons/{year}/types/2/teams/{teamId}/athletes/{id}/statistics
 *                                        -> that season's scoring average
 *
 * Output: assets/data/player-career-teams.js
 *   window.__PLAYER_CAREER_TEAMS__ = { "<espnAthleteId>": [ {team, startSeason, endSeason, ppg} ] }
 *
 * Run:  node scripts/fetch-career-teams.mjs
 * Env:  ESPN_ATHLETE_IDS="1966,2544"  -> limit to specific ESPN ids
 *       ESPN_CONCURRENCY="8"           -> parallel athletes (default 6)
 *       ESPN_SKIP_PPG="1"              -> team/season only, skip averages
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'assets/data/data.json');
const OUT = path.join(ROOT, 'assets/data/player-career-teams.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CORE = 'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba';
const CONCURRENCY = Math.max(1, parseInt(process.env.ESPN_CONCURRENCY || '6', 10));
const SKIP_PPG = process.env.ESPN_SKIP_PPG === '1';

async function getJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept': 'application/json' },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ctype = res.headers.get('content-type') || '';
  if (ctype.indexOf('json') === -1) throw new Error('NON_JSON_RESPONSE');
  return res.json();
}

/* ESPN numbers a season by its ENDING year: 2027 == the 2026-27 season. */
function seasonLabel(year) {
  return (year - 1) + '-' + String(year % 100).padStart(2, '0');
}

/* Team ids are stable across seasons, so one map covers every season. */
async function buildTeamMap() {
  const map = new Map();
  const years = [];
  for (let y = 2003; y <= 2027; y++) years.push(y);

  // Current-season team list gives the ids; abbreviations are then resolved
  // once per id (30 calls) and reused for every player and season.
  const list = await getJson(CORE + '/seasons/2027/teams?lang=en&region=us&limit=100');
  const ids = (list.items || [])
    .map((it) => {
      const m = String(it.$ref || '').match(/\/teams\/(\d+)/);
      return m ? m[1] : null;
    })
    .filter(Boolean);

  await Promise.all(ids.map(async (id) => {
    try {
      const t = await getJson(CORE + '/seasons/2027/teams/' + id + '?lang=en&region=us');
      if (t && t.abbreviation) map.set(id, t.abbreviation);
    } catch (e) { /* team stays unmapped; that stint is skipped */ }
  }));

  return map;
}

function readPpg(j) {
  const cats = (j && j.splits && j.splits.categories) || [];
  for (const c of cats) {
    for (const s of c.stats || []) {
      if (s.name === 'avgPoints') {
        const v = Number(s.value);
        if (Number.isFinite(v)) return Math.round(v * 10) / 10;
      }
    }
  }
  return null;
}

/* One athlete -> [{ team, startSeason, endSeason, ppg }] oldest -> newest. */
async function fetchCareerTeams(athleteId, teamMap) {
  const log = await getJson(CORE + '/athletes/' + athleteId + '/statisticslog?lang=en&region=us&limit=100');
  const entries = (log && log.entries) || [];
  const rows = [];

  for (const entry of entries) {
    const seasonRef = entry && entry.season && entry.season.$ref;
    const seasonYear = seasonRef ? Number(String(seasonRef).match(/seasons\/(\d+)/)?.[1]) : null;
    if (!seasonYear) continue;

    const teamStat = (entry.statistics || []).find((s) => s.type === 'team');
    const teamId = teamStat && teamStat.team && teamStat.team.$ref
      ? String(teamStat.team.$ref).match(/\/teams\/(\d+)/)?.[1]
      : null;
    if (!teamId) continue;

    const abbr = teamMap.get(teamId);
    if (!abbr) continue;

    let ppg = null;
    const statRef = teamStat && teamStat.statistics && teamStat.statistics.$ref;
    if (statRef && !SKIP_PPG) {
      try {
        const sj = await getJson(statRef.replace(/^http:/, 'https:'));
        ppg = readPpg(sj);
      } catch (e) { /* averages are optional; team + season drive the timeline */ }
    }

    rows.push({ team: abbr, season: seasonLabel(seasonYear), ppg: ppg });
  }

  rows.sort((a, b) => a.season.localeCompare(b.season));

  // Collapse consecutive seasons with the same team into one stint.
  const stints = [];
  for (const r of rows) {
    const last = stints[stints.length - 1];
    if (last && last.team === r.team) {
      last.endSeason = r.season;
      if (r.ppg != null) last.ppg = r.ppg;
      continue;
    }
    stints.push({ team: r.team, startSeason: r.season, endSeason: r.season, ppg: r.ppg });
  }
  return stints;
}

async function main() {
  const raw = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const roster = raw.leaguePlayers || [];

  const targets = roster
    .map((p) => ({ name: p.name, id: String(p.id || '').replace(/^espn-/, '') }))
    .filter((p) => /^\d+$/.test(p.id));

  const only = (process.env.ESPN_ATHLETE_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = only.length ? targets.filter((t) => only.includes(t.id)) : targets;

  console.log('[career-teams] resolving ESPN team ids...');
  const teamMap = await buildTeamMap();
  console.log('[career-teams] mapped ' + teamMap.size + ' teams; fetching ' + list.length + ' athletes');

  const result = {};
  const failures = [];
  let done = 0;

  const worker = async () => {
    while (true) {
      const t = list.shift();
      if (!t) break;
      try {
        const stints = await fetchCareerTeams(t.id, teamMap);
        if (stints.length) result[t.id] = stints;
      } catch (e) {
        failures.push(t.name + ' (' + e.message + ')');
      }
      done++;
      if (done % 50 === 0) console.log('  ... ' + done + ' done, ' + Object.keys(result).length + ' with history');
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  fs.writeFileSync(OUT,
    '/* Auto-generated by scripts/fetch-career-teams.mjs — ESPN career team history. */\n' +
    'window.__PLAYER_CAREER_TEAMS__ = ' + JSON.stringify(result) + ';\n');

  console.log('[career-teams] wrote ' + Object.keys(result).length + ' timelines -> assets/data/player-career-teams.js');
  if (failures.length) {
    console.log('[career-teams] ' + failures.length + ' failures (first 10):');
    failures.slice(0, 10).forEach((f) => console.log('   ' + f));
  }
}

main().catch((e) => { console.error('[career-teams] FATAL', e); process.exit(1); });
