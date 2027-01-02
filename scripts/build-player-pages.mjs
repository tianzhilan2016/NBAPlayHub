/* =============================================================================
 * Build path-style, SEO-ready player pages.
 *
 *   node scripts/build-player-pages.mjs
 *
 * Reads assets/data/data.json and writes one static page per player to:
 *   players/<slug>/index.html     ->  /NBAPlayHub/players/<slug>/
 *
 * Each page:
 *   - unique canonical + hreflang (en / zh-CN / x-default)
 *   - full structured-data graph (Person, SportsTeam, SportsEvent, FAQPage,
 *     BreadcrumbList, WebPage, WebSite) baked into the initial HTML
 *   - PRERENDERED core data in the initial HTML (crawlers see it without JS):
 *     identity, KPIs, career-season table, contract, injury, transactions,
 *     cross-insight and a visible FAQ section matching the FAQPage graph.
 *   - <base href="../../"> so every relative link/asset resolves from root.
 *   - the full app.js runtime (sorting, share, theme, mobile nav) is preserved.
 *
 * The generated page keeps player.html's inline renderer for interactivity and
 * Chinese localisation, but the prerender snapshot is already complete, so a
 * no-JS crawler still sees every core fact.
 *
 * Regenerated automatically by .github/workflows/update-data.yml after each
 * data refresh. Run manually any time data changes.
 * ============================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SEO = require('../assets/js/seo.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'assets/data/data.json');
const TEMPLATE = path.join(ROOT, 'player.html');
const OUT_DIR = path.join(ROOT, 'players');

/* ----------------------------- helpers ----------------------------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function lastToken(name) {
  return String(name || '').replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').trim().split(/\s+/).pop() || '';
}
// English pages show the English surname (surname-only rule); the zh variant
// handled at runtime by i18n shows shortZh. Never mix the two.
function displayName(p, lang) {
  return lang === 'zh' ? (p.shortZh || lastToken(p.name)) : lastToken(p.name);
}
function slug(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// Same resolver as assets/js/zh-names.js so generated profiles match the UI.
const ZH_NAMES = (() => {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'assets/js/zh-names.js'), 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(src, sandbox);
    return sandbox.window.ZH_NAMES || null;
  } catch (e) { return null; }
})();
function money(n) { return SEO.money(n); }
function fmtPct(x) { return ((Number(x) || 0) * 100).toFixed(1) + '%'; }
function fmtDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
function statusLabel(p) {
  return p.currentInjuryStatus && p.currentInjuryStatus !== 'HEALTHY'
    ? String(p.currentInjuryStatus).replace(/_/g, ' ')
    : 'Healthy';
}
function statusColor(p) {
  const s = p.currentInjuryStatus;
  if (!s || s === 'HEALTHY') return 'var(--accent-cyan)';
  if (s === 'OUT') return 'var(--accent-rose)';
  return 'var(--accent-amber)';
}

function seasonsFor(d, id) {
  return [...(d.seasonStats || []), ...(d.leaderSeasonStats || [])]
    .filter((s) => s && s.playerId === id)
    .sort((a, b) => String(a.season).localeCompare(String(b.season)));
}
function contractFor(d, id) {
  return [...(d.contracts || []), ...(d.leaderContracts || [])].find((c) => c && c.playerId === id) || null;
}
function injuryFor(d, id) {
  const curated = (d.injuries || []).find((i) => i && i.playerId === id);
  if (curated) return curated;
  // Synthesized league-wide injured players have no curated injury row; map
  // the ESPN leagueInjuries record by name slug so the profile shows real data.
  const row = (d.leagueInjuries || []).find((i) => i && slug(i.name) === id);
  if (!row) return null;
  return {
    playerId: id, status: row.status || 'QUESTIONABLE',
    bodyPart: row.bodyPart || '', description: row.description || '',
    reportedAt: row.reportedAt || '', expectedReturn: row.expectedReturn || null,
    gamesMissed: 0, history: []
  };
}
function txFor(d, id) { return (d.transactions || []).find((t) => t && t.playerId === id) || null; }
function salariesFor(d, id) { return (d.careerSalaries || []).filter((r) => r && r.playerId === id); }

/* ---- Real career team history (ESPN) --------------------------------------
 * assets/data/player-career-teams.js holds window.__PLAYER_CAREER_TEAMS__,
 * keyed by the ESPN athlete id, with one entry per team stint:
 *   { team: 'CLE', startSeason: '2003-04', endSeason: '2009-10', ppg: 29.1 }
 * Fetched by scripts/fetch-career-teams.mjs from ESPN's public core API.
 * This replaces the hand-written timeline so the page never invents stints. */
let CAREER_TEAMS = {};
try {
  const raw = fs.readFileSync(path.join(ROOT, 'assets/data/player-career-teams.js'), 'utf8');
  const m = raw.match(/window\.__PLAYER_CAREER_TEAMS__\s*=\s*([\s\S]*?);\s*$/);
  if (m) CAREER_TEAMS = JSON.parse(m[1]);
} catch (e) {
  console.warn('[build-player-pages] career team history unavailable: ' + e.message);
}

/* Normalise a name for matching: strip diacritics ("Jokić" -> "Jokic") and
 * trailing name suffixes ("Butler III" -> "Butler"), so a curated profile can
 * be matched against the ESPN roster spelling. */
function nameKey(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+(iii|ii|iv|jr|sr)\b/g, '').trim();
}

/* Look up a player's real team stints. League players carry the ESPN athlete
 * id ("espn-1966"); curated players are matched by name slug.
 *
 * ESPN's per-season log records the team a player was on when that season
 * started, while the roster feed carries the team they are on right now. For
 * a mid-season trade the two disagree, so the current-season stint is
 * reconciled against the roster: the roster team is authoritative. */
function careerTeamsFor(d, p) {
  if (!p) return [];
  const espnId = String(p.id || '').replace(/^espn-/, '');
  let stints = (/^\d+$/.test(espnId) && CAREER_TEAMS[espnId]) ? CAREER_TEAMS[espnId] : null;

  // Curated players are matched by name against the league roster.
  if (!stints) {
    const nameSlug = slug(p.name || '');
    const wanted = nameKey(p.name);
    const rosterHit = (d.leaguePlayers || []).find((r) =>
      slug(r.name) === nameSlug || nameKey(r.name) === wanted);
    if (rosterHit) {
      const rid = String(rosterHit.id || '').replace(/^espn-/, '');
      if (/^\d+$/.test(rid) && CAREER_TEAMS[rid]) stints = CAREER_TEAMS[rid];
    }
  }
  if (!stints || !stints.length) return [];

  // Copy before reconciling — CAREER_TEAMS holds shared arrays, and mutating
  // them in place would corrupt the timeline for every other player.
  stints = stints.map((s) => Object.assign({}, s));

  // Reconcile the latest stint with the player's current roster team.
  // ESPN's log may not yet contain a row for the current season (the player
  // was traded mid-season and has no completed season on the new team). The
  // roster feed always reflects where the player is right now, so the current
  // season is appended whenever it is missing.
  const currentSeason = (d.meta && d.meta.season) || '';
  const rosterTeam = rosterTeamFor(d, p);
  if (rosterTeam && currentSeason) {
    const last = stints[stints.length - 1];
    const coversCurrent = last.startSeason <= currentSeason && last.endSeason >= currentSeason;
    if (last.team === rosterTeam) {
      // Already correct — make sure the stint reaches the current season.
      if (last.endSeason < currentSeason) last.endSeason = currentSeason;
    } else if (coversCurrent) {
      // The stint spans the current season but names the old team: the roster
      // is the truth, so rename the team for the current season.
      last.team = rosterTeam;
    } else {
      // The current season is missing entirely (mid-season move): close the
      // previous stint and open one on the player's current team.
      if (last.endSeason >= currentSeason) last.endSeason = previousSeasonLabel(currentSeason);
      stints = stints.concat([{
        team: rosterTeam, startSeason: currentSeason, endSeason: currentSeason, ppg: last.ppg
      }]);
    }
  }
  return stints;
}

/* The team a player is on right now, from the league roster feed. */
function rosterTeamFor(d, p) {
  const espnId = String(p.id || '').replace(/^espn-/, '');
  const byId = (d.leaguePlayers || []).find((r) => String(r.id).replace(/^espn-/, '') === espnId);
  if (byId && byId.team) return byId.team;
  const nameSlug = slug(p.name || '');
  const wanted = nameKey(p.name);
  const byName = (d.leaguePlayers || []).find((r) => slug(r.name) === nameSlug || nameKey(r.name) === wanted);
  return byName && byName.team ? byName.team : null;
}

/* "2026-27" -> "2025-26" */
function previousSeasonLabel(label) {
  const m = String(label).match(/^(\d{4})-(\d{2})$/);
  if (!m) return label;
  const start = parseInt(m[1], 10) - 1;
  return start + '-' + String((start + 1) % 100).padStart(2, '0');
}



function crossInsight(d, p) {
  const inj = injuryFor(d, p.id);
  const ct = contractFor(d, p.id);
  const seasons = seasonsFor(d, p.id);
  const last = seasons[seasons.length - 1] || {};
  const missed = inj ? inj.gamesMissed || 0 : 0;
  const SNAP = 22;
  const history = inj && inj.history ? inj.history.reduce((a, h) => a + (h.gamesMissed || 0), 0) : 0;
  const salary = ct ? ct.avgAnnual : p.currentSalary;
  const salaryRisk = Math.min(100, Math.round((salary || 0) / 60000000 * 100));
  const gamesRisk = Math.min(100, Math.round((1 - Math.max(0, SNAP - missed) / SNAP) * 100));
  const injuryRisk = Math.min(100, Math.round(Math.max(missed, history) / 40 * 100));
  return {
    availability: Math.max(0, Math.min(100, Math.round((1 - missed / SNAP) * 100))),
    valueScore: Math.min(100, Math.round((last.ppg || 0) / ((salary || p.currentSalary || 1) / 10000000) * 10)),
    riskScore: Math.min(100, Math.round(salaryRisk * 0.30 + gamesRisk * 0.30 + injuryRisk * 0.40))
  };
}

/* ------------------- prerendered core content ------------------- */
function renderPrerender(d, p, allPlayers) {
  const id = p.id;
  const seasons = seasonsFor(d, id);
  const ct = contractFor(d, id);
  const inj = injuryFor(d, id);
  const tx = txFor(d, id);
  const salaries = salariesFor(d, id);
  const insight = crossInsight(d, p);
  const faqs = SEO.buildFaqs(p, d, 'en', { statusText: statusLabel(p) });
  const team = SEO.teamFull(p.team);
  const pos = SEO.positionFull(p.position);
  const ca = p.careerAvg || {};
  const totals = p.careerTotals || {};
  const name = displayName(p, 'en');
  const initials = String(p.name || '').split(/\s+/).slice(0, 2).map((x) => x.charAt(0)).join('').toUpperCase();

  let h = '';

  // Breadcrumb (root-relative via <base>)
  h += '<div class="breadcrumb">' +
    '<a href="index.html">Home</a>' +
    '<a href="players.html">Players</a>' +
    '<span>' + esc(name) + '</span></div>';

  // Hero
  h += '<div class="detail-hero">' +
    '<div class="detail-identity"><div class="detail-avatar">' + esc(initials) + '</div>' +
      '<div><h1 style="font-size:clamp(30px,4vw,46px)">' + esc(name) + '</h1>' +
        '<div class="detail-chips">' +
          '<span class="chip" title="' + esc(p.position) + '">' + esc(pos) + '</span>' +
          '<span class="chip" title="' + esc(p.team) + '">' + esc(team) + '</span>' +
          '<span class="chip">' + esc(p.height || '') + ' · ' + esc(p.weight || '') + '</span>' +
          '<span class="chip" style="color:' + statusColor(p) + '">' + esc(statusLabel(p)) + '</span>' +
        '</div></div></div>' +
    '<div class="detail-kpis">' +
      '<div class="detail-kpi"><b>' + (ca.ppg || 0).toFixed(1) + '</b><span>Career PPG</span></div>' +
      '<div class="detail-kpi"><b>' + money(p.currentSalary) + '</b><span>Current annual salary</span></div>' +
      '<div class="detail-kpi"><b>' + money((totals.points || 0)) + '</b><span>Career points</span></div>' +
      '<div class="detail-kpi"><b>' + (totals.games || 0).toLocaleString('en-US') + '</b><span>Total games played</span></div>' +
    '</div></div>';

  h += '<div class="notice cyan" style="margin-bottom:8px">Drafted <b>' + esc(p.draftYear || '') + '</b> · ' +
    esc(p.draftPick || '') + ' · Born ' + fmtDate(p.birthDate) + '. Compiled from public reports, not live.</div>';

  // Career & season stats
  h += '<section class="module-panel"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:var(--mod-stats)">' +
    '<h2>Career &amp; Season Stats</h2></div><span class="module-index">' + seasons.length + ' seasons</span></div>';
  if (seasons.length) {
    const cols = ['Season', 'Team', 'GP', 'GS', 'MPG', 'PPG', 'RPG', 'APG', 'SPG', 'BPG', 'FT%', 'TS%'];
    h += '<div class="table-wrap"><div class="table-scroll"><table class="data-table stats-table"><thead><tr>' +
      cols.map((c, i) => '<th class="' + (i < 2 ? 'no-sort' : 'num') + '"><span class="th-lbl">' + esc(c) + '</span></th>').join('') +
      '</tr></thead><tbody>' +
      seasons.slice().reverse().map((s) =>
        '<tr><td class="strong" data-label="Season">' + esc(s.season) + '</td><td data-label="Team">' + esc(SEO.teamFull(s.team)) + '</td>' +
        '<td class="num" data-label="GP">' + s.gp + '</td><td class="num" data-label="GS">' + s.gs + '</td><td class="num" data-label="MPG">' + (s.mpg || 0).toFixed(1) + '</td>' +
        '<td class="num accent" data-label="PPG">' + (s.ppg || 0).toFixed(1) + '</td><td class="num" data-label="RPG">' + (s.rpg || 0).toFixed(1) + '</td>' +
        '<td class="num" data-label="APG">' + (s.apg || 0).toFixed(1) + '</td><td class="num" data-label="SPG">' + (s.spg || 0).toFixed(1) + '</td>' +
        '<td class="num" data-label="BPG">' + (s.bpg || 0).toFixed(1) + '</td><td class="num" data-label="FT%">' + fmtPct(s.ftPct) + '</td>' +
        '<td class="num" data-label="TS%">' + fmtPct(s.tsPct) + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  }
  h += '</section>';

  // Contract
  h += '<section class="module-panel"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:var(--mod-contract)">' +
    '<h2>Salary &amp; Contract</h2></div></div>';
  if (ct) {
    h += '<div class="grid-3" style="margin-bottom:20px">' +
      '<div class="card" style="--module-color:var(--mod-contract)"><div class="kpi-label">Total value</div><div class="kpi-value">' + money(ct.totalValue) + '</div><div class="kpi-sub">' + esc(ct.startSeason) + ' → ' + esc(ct.endSeason) + '</div></div>' +
      '<div class="card"><div class="kpi-label">Annual average</div><div class="kpi-value">' + money(ct.avgAnnual) + '</div><div class="kpi-sub">' + esc(String(ct.type).replace(/_/g, ' ')) + '</div></div>' +
      '<div class="card"><div class="kpi-label">Guaranteed</div><div class="kpi-value">' + money(ct.guaranteed) + '</div><div class="kpi-sub">' + (ct.guaranteed === ct.totalValue ? 'Fully guaranteed' : 'Partial guarantee') + '</div></div>' +
      '</div>';
    h += '<div class="table-wrap"><div class="table-scroll"><table class="data-table"><thead><tr>' +
      '<th class="no-sort">Season</th><th class="no-sort">Team</th><th class="num">Salary</th><th class="no-sort">Option</th>' +
      '</tr></thead><tbody>' +
      (ct.years || []).map((y) => '<tr><td class="strong" data-label="Season">' + esc(y.season) + '</td><td data-label="Team">' + esc(SEO.teamFull(ct.team)) + '</td>' +
        '<td class="num" data-label="Salary">' + money(y.salary) + '</td><td data-label="Option">' + (y.option ? esc(y.option) : '—') + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  } else {
    h += '<div class="card">No contract record in the sample dataset.</div>';
  }
  h += '</section>';

  // Injury
  h += '<section class="module-panel"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:var(--mod-injury)">' +
    '<h2>Injury Status &amp; History</h2></div></div>';
  if (inj) {
    h += '<div class="card"><div class="eyebrow" style="color:' + statusColor(p) + '">Current designation</div>' +
      '<h3 style="font-size:24px;margin:10px 0 8px">' + esc(inj.bodyPart || '') + '</h3>' +
      '<p class="text-secondary" style="font-size:13px;max-width:560px">' + esc(inj.description || '') + '</p>' +
      '<div class="grid-4" style="margin-top:24px;gap:12px">' +
        '<div><div class="kpi-label">Reported</div><div class="mono" style="font-size:14px">' + fmtDate(inj.reportedAt) + '</div></div>' +
        '<div><div class="kpi-label">Expected return</div><div class="mono" style="font-size:14px">' + fmtDate(inj.expectedReturn) + '</div></div>' +
        '<div><div class="kpi-label">Games missed</div><div class="mono" style="font-size:14px;color:var(--accent-rose)">' + (inj.gamesMissed || 0) + '</div></div>' +
        '<div><div class="kpi-label">Annual salary</div><div class="mono" style="font-size:14px">' + money(p.currentSalary) + '</div></div>' +
      '</div></div>';
    if (inj.history && inj.history.length) {
      h += '<div class="card" style="margin-top:20px"><h3 style="font-size:15px;margin-bottom:20px">Injury timeline</h3><div class="timeline">' +
        inj.history.map((x) => '<div class="tl-item" style="--tl-color:' + statusColor(p) + '">' +
          '<div class="tl-date">' + fmtDate(x.date) + '</div><div class="tl-title">' + esc(x.note || '') + '</div>' +
          '<div class="tl-note">' + esc(String(x.status || '').replace(/_/g, ' ')) + (x.gamesMissed ? ' · ' + x.gamesMissed + ' games missed' : '') + '</div></div>').join('') +
        '</div></div>';
    }
  } else {
    h += '<div class="card"><div class="eyebrow" style="color:var(--accent-cyan)">No active designation</div>' +
      '<h3 style="font-size:20px;margin:10px 0">Healthy · not currently listed</h3></div>';
  }
  h += '</section>';

  // Transactions / team timeline
  h += '<section class="module-panel"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:var(--mod-transaction)">' +
    '<h2>Transactions &amp; Teams</h2></div></div>';

  /* Team timeline comes from ESPN's per-season team history (see
   * careerTeamsFor). Never invent stints: if ESPN has no history for this
   * player, say so instead of showing a single fabricated "DRAFT" node. */
  const stints = careerTeamsFor(d, p);
  if (stints.length) {
    h += '<div class="card panel"><h3 style="font-size:16px;margin-bottom:18px">Team timeline</h3><div class="timeline-h"><div class="th-track">' +
      stints.map((s) => '<div class="th-node">' +
        '<span class="th-team">' + esc(SEO.teamFull(s.team)) + '</span>' +
        '<span class="th-year">' + esc(s.startSeason) + ' — ' + esc(s.endSeason) + '</span>' +
        '<span class="th-sign">' + (s.startSeason === s.endSeason ? '1 SEASON' : 'PLAYED') + '</span>' +
        '<span class="th-avg">' + (s.ppg != null ? s.ppg.toFixed(1) + ' PPG' : '—') + '</span></div>').join('') +
      '</div>' +
      '<p class="muted-sm" style="margin-top:18px">Team stints and season averages from ESPN player career records.</p>' +
      '</div>';
  } else {
    h += '<div class="card panel"><h3 style="font-size:16px;margin-bottom:12px">Team timeline</h3>' +
      '<p class="muted-sm">ESPN does not publish a career team history for this player yet. Current team: ' +
      esc(SEO.teamFull(p.team)) + '.</p></div>';
  }
  h += '</section>';

  // Cross insight
  h += '<section class="module-panel"><div class="card panel" style="--module-color:var(--accent-amber)">' +
    '<div class="eyebrow">Cross insight · contract risk</div>' +
    '<h2 style="font-size:22px;margin:8px 0 18px">Production, guarantee and availability in one view</h2>' +
    '<div class="grid-4">' +
      '<div><div class="kpi-label">Value score</div><div class="kpi-value" style="color:var(--accent-cyan)">' + insight.valueScore + '</div></div>' +
      '<div><div class="kpi-label">Risk score</div><div class="kpi-value" style="color:var(--accent-rose)">' + insight.riskScore + '</div></div>' +
      '<div><div class="kpi-label">Availability</div><div class="kpi-value" style="color:var(--accent-blue)">' + insight.availability + '%</div></div>' +
      '<div><div class="kpi-label">Games missed</div><div class="kpi-value" style="color:var(--accent-violet)">' + (inj ? inj.gamesMissed || 0 : 0) + '</div></div>' +
    '</div><p class="muted-sm" style="margin-top:20px">Scores are illustrative calculations over sample data and are not predictive or official metrics.</p>' +
    '</div></section>';

  // Visible FAQ (mirrors FAQPage JSON-LD — required for rich-result eligibility)
  h += '<section class="module-panel"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:var(--accent-violet)">' +
    '<h2>Frequently asked questions</h2></div></div><div class="card">' +
    faqs.map((f) => '<details style="margin:10px 0"><summary style="cursor:pointer;font-weight:600">' + esc(f.q) + '</summary>' +
      '<p class="text-secondary" style="margin:10px 0 4px">' + esc(f.a) + '</p></details>').join('') +
    '</div></section>';

  // Similar profiles
  const similar = allPlayers.filter((x) => x.id !== id && (x.position === p.position || x.draftYear === p.draftYear)).slice(0, 3);
  if (similar.length) {
    h += '<section class="module-panel"><div class="eyebrow">Related</div><h2 style="font-size:22px;margin-top:8px">Similar profiles</h2>' +
      '<div class="grid-3" style="margin-top:16px">' +
      similar.map((x) => '<a href="' + SEO.playerPath(x.id) + '" class="card"><div class="pc-head"><div class="pc-avatar">' +
        esc(String(x.name || '').split(/\s+/).slice(0, 2).map((v) => v.charAt(0)).join('').toUpperCase()) + '</div></div>' +
        '<div class="pc-name" style="margin-top:14px">' + esc(displayName(x, 'en')) + '</div>' +
        '<div class="pc-team">' + esc(SEO.teamFull(x.team)) + ' · ' + esc(SEO.positionFull(x.position)) + ' · Drafted ' + esc(x.draftYear) + '</div>' +
        '<div class="pc-foot"><span class="pc-salary">' + (x.careerAvg ? x.careerAvg.ppg : 0).toFixed(1) + ' PPG career</span>' +
        '<span class="pc-view">View →</span></div></a>').join('') +
      '</div></section>';
  }

  return h;
}

/* ------------------- build one full HTML page ------------------- */
function buildPage(template, d, p, allPlayers, forcedTitle) {
  const id = p.id;
  const url = SEO.playerUrl(id);
  // Full name keeps <title> / description unique across same-surname players
  // and consistent with the JSON-LD SportsPerson name (never surname-only).
  const fullName = String(p.name || displayName(p, 'en') || '').trim();
  const title = forcedTitle || (fullName + ' — NBA Stats, Injury & Contract | Player Hub');
  const pos = SEO.positionFull(p.position);
  const team = SEO.teamFull(p.team);
  const ca = p.careerAvg || {};
  const hasStats = Number(ca.ppg) > 0 || Number(ca.rpg) > 0 || Number(ca.apg) > 0;
  const description = fullName + ' — ' + pos + ' for the ' + team + '. ' +
    (hasStats
      ? 'Career averages: ' + (ca.ppg || 0) + ' PPG, ' + (ca.rpg || 0) + ' RPG, ' + (ca.apg || 0) + ' APG. '
      : '') +
    'Independent compiled player data, not official NBA data.';
  const graph = SEO.buildGraph(p, d, {
    lang: 'en',
    statusText: statusLabel(p),
    description,
    lastUpdated: d.meta && d.meta.lastUpdated
  });
  const jsonLd = SEO.jsonLdScript(graph);
  const prerender = renderPrerender(d, p, allPlayers);

  let html = template;

  // The template ships a noindex meta because the runtime shell (player.html)
  // must stay out of the index. Generated static pages ARE the indexed
  // profiles, so strip that meta and its comment here.
  html = html.replace(/<!-- Runtime template shell[\s\S]*?-->\s*/g, '');
  html = html.replace(/<meta name="robots" content="noindex,follow">\s*/g, '');

  // <base> so scripts, assets and nav links resolve from the site root.
  html = html.replace(/<head>\s*/, '<head>\n<base href="../../">\n');

  // Head SEO: title / description / canonical / hreflang / og / twitter / JSON-LD
  html = html.replace(/<title[^>]*>Player Profile — Player Hub<\/title>/, '<title>' + esc(title) + '</title>');
  html = html.replace(/<meta name="description"[^>]*>/,
    '<meta name="description" content="' + esc(description) + '">');
  html = html.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + url + '">');
  html = html.replace(/<link rel="alternate" hreflang="en"[^>]*>/,
    '<link rel="alternate" hreflang="en" href="' + url + '">');
  html = html.replace(/<link rel="alternate" hreflang="zh-CN"[^>]*>/,
    '<link rel="alternate" hreflang="zh-CN" href="' + url + '?lang=zh">');
  html = html.replace(/<link rel="alternate" hreflang="x-default"[^>]*>/,
    '<link rel="alternate" hreflang="x-default" href="' + url + '">');
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, jsonLd);
  html = html.replace(/<meta property="og:url"[^>]*>/, '<meta property="og:url" content="' + url + '">');
  html = html.replace(/<meta property="og:title"[^>]*>/, '<meta property="og:title" content="' + esc(title) + '">');
  html = html.replace(/<meta property="og:description"[^>]*>/, '<meta property="og:description" content="' + esc(description) + '">');
  html = html.replace(/<meta name="twitter:title"[^>]*>/, '<meta name="twitter:title" content="' + esc(title) + '">');
  html = html.replace(/<meta name="twitter:description"[^>]*>/, '<meta name="twitter:description" content="' + esc(description) + '">');

  // Prerendered core content (replace skeleton)
  const skeleton = '<div id="player-root">\n' +
    '    <div class="grid-3" style="gap:16px">\n' +
    '      <div class="skeleton skel-card"></div><div class="skeleton skel-card"></div><div class="skeleton skel-card"></div>\n' +
    '    </div>\n' +
    '    <div class="skeleton skel-card" style="height:320px;margin-top:24px"></div>\n' +
    '  </div>';
  if (html.indexOf(skeleton) === -1) throw new Error('player-root skeleton not found in template — aborting');
  html = html.replace(skeleton, '<div id="player-root">' + prerender + '</div>');

  // Bake the player id (no ?id= needed) and skip the loading skeleton so the
  // prerendered content is visible until the runtime replaces it.
  html = html.replace("var id = U.getQuery('id') || 'anthony-edwards';", "var id = '" + id + "';");
  html = html.replace("U.showLoading('#player-root');", "/* prerendered: keep initial HTML visible */");

  return html;
}

/* ------------------- sitemap synchronisation -------------------
   Replace the single generic player.html entry with one URL per player,
   drop the removed feedback.html entry, and refresh lastmod to the live
   snapshot date. Other static URLs are left untouched. */
function updateSitemap(slugs) {
  const file = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const lastmod = String((JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')).meta || {}).lastUpdated || '')
    .slice(0, 10) || new Date().toISOString().slice(0, 10);

  // Remove the feedback.html <url> block (feedback entry point was deleted).
  xml = xml.replace(/  <url>\s*<loc>[^<]*feedback\.html<\/loc>[\s\S]*?<\/url>\s*/g, '');

  // Build player <url> entries.
  const entries = slugs.map((slug) => {
    const u = SEO.playerUrl(slug);
    return '  <url>\n' +
      '    <loc>' + u + '</loc>\n' +
      '    <lastmod>' + lastmod + '</lastmod>\n' +
      '    <xhtml:link rel="alternate" hreflang="en" href="' + u + '" />\n' +
      '    <xhtml:link rel="alternate" hreflang="zh-CN" href="' + u + '?lang=zh" />\n' +
      '    <xhtml:link rel="alternate" hreflang="x-default" href="' + u + '" />\n' +
      '    <changefreq>weekly</changefreq>\n' +
      '    <priority>0.7</priority>\n' +
      '  </url>';
  }).join('\n');

  // Idempotently sync all /players/<slug>/ entries (keep injuries/players/
  // topic pages untouched — their path starts with SITE + 'injuries/').
  const playerLoc = 'https://tianzhilan2016.github.io/NBAPlayHub/players/';
  xml = xml.replace(/  <url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>\n?/g, (block, loc) =>
    loc.indexOf(playerLoc) === 0 ? '' : block);
  xml = xml.replace('</urlset>', entries + '\n</urlset>');

  fs.writeFileSync(file, xml, 'utf8');
}

/* --------------------------- main --------------------------- */
function main() {
  const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  // Normalise CRLF so the literal skeleton / head patterns match reliably.
  const template = fs.readFileSync(TEMPLATE, 'utf8').replace(/\r\n/g, '\n');
  const allPlayers = [...(d.players || []), ...(d.scoringLeaders || [])];
  const seen = new Set();
  let count = 0;

  // Include every injured player from the ESPN league-wide board as a full
  // player profile so any player clicked on the home risk card, the injury
  // center or the featured-team rails resolves to a real /players/<slug>/ page.
  // Curated profiles match by name slug (e.g. "Jimmy Butler III" -> jimmy-butler),
  // so only those without a curated profile are synthesized.
  const PROFILE_ALIAS = { 'jimmy-butler-iii': 'jimmy-butler' };
  const curatedSlugs = new Set(allPlayers.map((p) => slug(p.id)));
  const rosterByName = new Map((d.leaguePlayers || []).map((r) => [slug(r.name), r]));
  // name-slug -> canonical profile slug, shipped to the runtime so playerHref()
  // resolves ESPN names (e.g. "Jimmy Butler III") to the real page directory.
  const aliasMap = Object.assign({}, PROFILE_ALIAS);
  // Season stat rows (2026-27) carry real ppg/rpg/apg — use them so the
  // synthesized profiles are not empty shells.
  const statsByName = new Map((d.leagueSeasonStats || []).map((s) => [slug(s.name), s]));
  (d.leagueInjuries || []).forEach((i) => {
    if (!i || !i.name) return;
    const s = slug(i.name);
    const canonical = PROFILE_ALIAS[s] || s;
    aliasMap[s] = canonical;
    if (curatedSlugs.has(canonical) || seen.has(canonical)) return;
    const roster = rosterByName.get(s) || {};
    const st = statsByName.get(s) || {};
    allPlayers.push({
      id: canonical,
      name: i.name,
      nameZh: ZH_NAMES ? ZH_NAMES.toZh(i.name) : '',
      shortZh: ZH_NAMES ? ZH_NAMES.toShort(i.name) : '',
      team: i.team,
      position: i.position || roster.position || '',
      jersey: roster.jersey || '',
      status: roster.status || 'ACTIVE',
      currentInjuryStatus: i.status || 'QUESTIONABLE',
      currentSalary: typeof roster.salary === 'number' ? roster.salary : null,
      careerAvg: { ppg: st.ppg || 0, rpg: st.rpg || 0, apg: st.apg || 0 },
      careerTotals: { games: st.gp || 0, points: 0 }
    });
  });

  // Every remaining roster player also gets a profile page, so the player
  // index (530 names) has no dead rows — each one opens its own detail page.
  (d.leaguePlayers || []).forEach((r) => {
    if (!r || !r.name) return;
    const s = slug(r.name);
    const canonical = PROFILE_ALIAS[s] || s;
    aliasMap[s] = canonical;
    if (curatedSlugs.has(canonical) || seen.has(canonical)) return;
    const st = statsByName.get(s) || {};
    allPlayers.push({
      id: canonical,
      name: r.name,
      nameZh: ZH_NAMES ? ZH_NAMES.toZh(r.name) : '',
      shortZh: ZH_NAMES ? ZH_NAMES.toShort(r.name) : '',
      team: r.team,
      position: r.position || '',
      jersey: r.jersey || '',
      status: r.status || 'ACTIVE',
      currentInjuryStatus: r.status === 'HEALTHY' ? 'HEALTHY' : 'QUESTIONABLE',
      currentSalary: typeof r.salary === 'number' ? r.salary : null,
      careerAvg: { ppg: st.ppg || 0, rpg: st.rpg || 0, apg: st.apg || 0 },
      careerTotals: { games: st.gp || 0, points: 0 }
    });
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Pre-compute duplicate full-name counts so same-name roster entries
  // (e.g. "Jaren Jackson Jr." appearing under two slugs) get a disambiguated
  // <title> instead of an identical one — no duplicate titles in the sitemap.
  const nameCount = new Map();
  allPlayers.forEach((p) => {
    if (!p || !p.id || seen.has(p.id)) return;
    const nm = String(p.name || displayName(p, 'en') || '').trim();
    nameCount.set(nm, (nameCount.get(nm) || 0) + 1);
  });
  const usedTitles = new Set();
  const slugs = [];
  for (const p of allPlayers) {
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    const slug = SEO.slug(p.id);
    slugs.push(slug);
    const dir = path.join(OUT_DIR, slug);
    fs.mkdirSync(dir, { recursive: true });
    const fullName = String(p.name || displayName(p, 'en') || '').trim();
    let title = fullName + ' — NBA Stats, Injury & Contract | Player Hub';
    if (nameCount.get(fullName) > 1) {
      const team = SEO.teamFull(p.team);
      title = fullName + ' (' + team + ') — NBA Stats, Injury & Contract | Player Hub';
      if (usedTitles.has(title)) {
        title = fullName + ' (' + team + ' · ' + SEO.positionFull(p.position) + ') — NBA Stats, Injury & Contract | Player Hub';
      }
    }
    usedTitles.add(title);
    fs.writeFileSync(path.join(dir, 'index.html'), buildPage(template, d, p, allPlayers, title), 'utf8');
    count++;
  }

  // Ship the set of canonical profile slugs to the runtime so any player name
  // shown on the home page (risk card, KPI detail tables) can be turned into a
  // real link only when a profile page actually exists (no dead links).
  fs.writeFileSync(path.join(ROOT, 'assets/data/player-alias.js'),
    '/* Auto-generated by scripts/build-player-pages.mjs — do not edit by hand. */\n' +
    'window.__PLAYER_ALIAS__ = ' + JSON.stringify(aliasMap) + ';\n' +
    'window.__PLAYER_SLUGS__ = ' + JSON.stringify(slugs) + ';\n');

  // Static slug -> explicit index.html href table, identical in spirit to
  // featured-injuries.js on injuries.html. Home-page player clicks read this
  // table directly (no runtime playerHref() dependency, no cache issues with
  // app.js), so every link resolves to a real profile page under file:// too.
  const homeLinks = {};
  slugs.forEach((s) => { homeLinks[s] = 'players/' + s + '/index.html'; });
  Object.keys(aliasMap).forEach((a) => { homeLinks[a] = 'players/' + aliasMap[a] + '/index.html'; });
  fs.writeFileSync(path.join(ROOT, 'assets/data/home-player-links.js'),
    '/* Auto-generated by scripts/build-player-pages.mjs — do not edit by hand. */\n' +
    'window.__HOME_PLAYER_LINKS__ = ' + JSON.stringify(homeLinks) + ';\n');

  updateSitemap(slugs);
  console.log('[build-player-pages] wrote ' + count + ' player pages to players/<slug>/index.html + sitemap.xml');
}

try { main(); }
catch (e) { console.error('[build-player-pages] FATAL: ' + e.stack); process.exit(1); }
