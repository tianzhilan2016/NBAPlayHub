/* =========================================================================
   DATASET — 2026-27 injury intelligence board.
   10 tracked players. Identity, career production and contract terms are
   compiled from public reporting; injury designations follow the cited
   public reports. Field names match the Phase 2 API contract.
   Not official NBA data. Not a live feed.
   ========================================================================= */

(function (global) {
  'use strict';

  // Compact row -> seasonStats contract object
  function S(playerId, season, team, gp, gs, mpg, ppg, rpg, apg, spg, bpg, tov, pf, fg, fg3, ft, ts) {
    return { playerId, season, team, gp, gs, mpg, ppg, rpg, apg, spg, bpg, tov, pf, fgPct: fg, fg3Pct: fg3, ftPct: ft, tsPct: ts };
  }

  // Compact row -> career salary row. Salary is written in 万-USD units for
  // readability (e.g. 1073 => 10,730,000). Third slot marks an option year.
  function CS(playerId, rows) {
    return rows.map(function (r) {
      return { playerId: playerId, season: r[0], salary: r[1] * 10000, option: r[2] || null };
    });
  }

  // Compact -> league-wide 2026-27 move row. `subject` is the headline player,
  // `assetsInvolved` carries the rest of the trade package.
  function LM(type, date, from, to, name, nameZh, en, zh, assets) {
    return {
      type: type, date: date, season: '2026-27', fromTeam: from || null, toTeam: to,
      subject: name, subjectZh: nameZh, desc: en, descZh: zh,
      assetsInvolved: assets || []
    };
  }

  // Compact -> 2026 draft pick row. `tradeTo` marks picks traded after selection.
  function D(pick, name, nameZh, team, pos, tradeTo) {
    return {
      season: '2026-27', draftYear: 2026, pick: pick, round: pick <= 30 ? 1 : 2,
      date: pick <= 30 ? '2026-06-24' : '2026-06-25',
      name: name, nameZh: nameZh, team: team, pos: pos || null,
      tradeTo: tradeTo || null
    };
  }

  // Compact -> top-20 scorer profile (same shape as players[]).
  function P(id, name, nameZh, shortZh, team, position, height, weight, birthDate, country, draftYear, draftPick, salary, avg, totals) {
    return {
      id, name, nameZh, shortZh, team, position, height, weight, birthDate, country,
      draftYear, draftPick, status: 'ACTIVE', currentInjuryStatus: 'HEALTHY',
      careerAvg: { ppg: avg[0], rpg: avg[1], apg: avg[2] },
      careerTotals: { games: totals[0], points: totals[1] },
      currentSalary: salary
    };
  }

  // Compact -> contract row. Years are written in 万-USD units (4600 => 46,000,000).
  function CT(id, playerId, team, type, startSeason, endSeason, years, options) {
    var total = years.reduce(function (s, y) { return s + y[1]; }, 0) * 10000;
    return {
      id: id, playerId: playerId, team: team, type: type,
      startSeason: startSeason, endSeason: endSeason,
      totalValue: total, avgAnnual: Math.round(total / years.length), guaranteed: total,
      options: options || null,
      years: years.map(function (y) { return { season: y[0], salary: y[1] * 10000, option: y[2] || null }; }),
      sourceNote: 'Compiled from public reporting. Not an official contract document.'
    };
  }

  var SNAPSHOT = '2026-12-12';

  var MOCK_DATA = {
    meta: {
      lastUpdated: SNAPSHOT,
      dataMode: 'REFERENCE',
      playerCount: 10,
      note: 'Tracked roster of 10 players with current injury designations. Identity, production and contract figures are compiled from public reporting as of ' + SNAPSHOT + '. Not live, not official NBA data.',
      season: '2026-27'
    },

    players: [
      { id: 'anthony-edwards', name: 'Anthony Edwards', nameZh: '安东尼·爱德华兹', shortZh: '爱德华兹', team: 'MIN', position: 'SG', jersey: '5', height: '6-4', weight: '225', birthDate: '2001-08-05', country: 'USA', draftYear: 2020, draftPick: '1st overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 23.9, rpg: 5.3, apg: 4.3 }, careerTotals: { games: 381, points: 9112 }, currentSalary: 48900000, impact: 90 },
      { id: 'kawhi-leonard', name: 'Kawhi Leonard', nameZh: '科怀·伦纳德', shortZh: '伦纳德', team: 'TOR', position: 'SF', jersey: '2', height: '6-7', weight: '225', birthDate: '1991-06-29', country: 'USA', draftYear: 2011, draftPick: '15th overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 19.9, rpg: 6.4, apg: 3.0 }, careerTotals: { games: 726, points: 14450 }, currentSalary: 54000000, impact: 86 },
      { id: 'cade-cunningham', name: 'Cade Cunningham', nameZh: '凯德·坎宁安', shortZh: '坎宁安', team: 'DET', position: 'PG', jersey: '2', height: '6-6', weight: '220', birthDate: '2001-09-25', country: 'USA', draftYear: 2021, draftPick: '1st overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 22.0, rpg: 5.7, apg: 7.4 }, careerTotals: { games: 216, points: 4750 }, currentSalary: 53800000, impact: 90 },
      { id: 'chet-holmgren', name: 'Chet Holmgren', nameZh: '切特·霍姆格伦', shortZh: '霍姆格伦', team: 'OKC', position: 'C', jersey: '7', height: '7-1', weight: '208', birthDate: '2002-05-01', country: 'USA', draftYear: 2022, draftPick: '2nd overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 16.0, rpg: 7.9, apg: 2.3 }, careerTotals: { games: 114, points: 1824 }, currentSalary: 45000000, impact: 86 },
      { id: 'jalen-williams', name: 'Jalen Williams', nameZh: '杰伦·威廉姆斯', shortZh: '威廉姆斯', team: 'OKC', position: 'SF', jersey: '8', height: '6-5', weight: '195', birthDate: '2001-04-14', country: 'USA', draftYear: 2022, draftPick: '12th overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 18.4, rpg: 4.6, apg: 4.3 }, careerTotals: { games: 215, points: 3956 }, currentSalary: 51600000, impact: 85 },
      { id: 'paolo-banchero', name: 'Paolo Banchero', nameZh: '保罗·班凯罗', shortZh: '班凯罗', team: 'ORL', position: 'PF', jersey: '5', height: '6-10', weight: '250', birthDate: '2002-11-12', country: 'USA', draftYear: 2022, draftPick: '1st overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 22.4, rpg: 7.1, apg: 4.6 }, careerTotals: { games: 198, points: 4435 }, currentSalary: 51600000, impact: 87 },
      { id: 'jaren-jackson', name: 'Jaren Jackson Jr.', nameZh: '小贾伦·杰克逊', shortZh: '杰克逊', team: 'UTA', position: 'PF', jersey: '13', height: '6-10', weight: '242', birthDate: '1999-09-15', country: 'USA', draftYear: 2018, draftPick: '4th overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 18.4, rpg: 5.7, apg: 2.1 }, careerTotals: { games: 445, points: 8188 }, currentSalary: 42000000, impact: 84 },
      { id: 'myles-turner', name: 'Myles Turner', nameZh: '迈尔斯·特纳', shortZh: '特纳', team: 'MIL', position: 'C', jersey: '33', height: '6-11', weight: '250', birthDate: '1996-03-24', country: 'USA', draftYear: 2015, draftPick: '11th overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 14.0, rpg: 6.9, apg: 1.4 }, careerTotals: { games: 719, points: 10100 }, currentSalary: 27500000, impact: 78 },
      { id: 'ben-simmons', name: 'Ben Simmons', nameZh: '本·西蒙斯', shortZh: '西蒙斯', team: 'SAC', position: 'PG', jersey: '25', height: '6-10', weight: '240', birthDate: '1996-07-20', country: 'AUS', draftYear: 2016, draftPick: '1st overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 13.7, rpg: 7.5, apg: 6.9 }, careerTotals: { games: 380, points: 5200 }, currentSalary: 3000000, impact: 60 },
      { id: 'jimmy-butler', name: 'Jimmy Butler', nameZh: '吉米·巴特勒', shortZh: '巴特勒', team: 'GSW', position: 'SF', jersey: '10', height: '6-7', weight: '230', birthDate: '1989-09-14', country: 'USA', draftYear: 2011, draftPick: '30th overall', status: 'ACTIVE', currentInjuryStatus: 'OUT', careerAvg: { ppg: 18.4, rpg: 5.4, apg: 4.4 }, careerTotals: { games: 907, points: 16689 }, currentSalary: 56900000, impact: 85 }
    ],

    injuries: [
      { id: 'inj-001', playerId: 'anthony-edwards', status: 'OUT', bodyPart: 'Right knee', description: 'Arthroscopic knee surgery and a long-term absence. Targeted return window is December 2026 to January 2027.', reportedAt: '2026-12-05T18:00:00Z', expectedReturn: '2027-01-15', gamesMissed: 18, history: [
        { date: '2026-12-04', status: 'OUT', note: 'Right knee arthroscopy', gamesMissed: 18 }
      ] },
      { id: 'inj-002', playerId: 'kawhi-leonard', status: 'OUT', bodyPart: 'Left knee', description: 'Left knee swelling. Played only the first two games this season and was assigned to the G League in December for ramp-up work.', reportedAt: '2026-12-12T17:00:00Z', expectedReturn: '2027-01-05', gamesMissed: 20, history: [
        { date: '2026-12-12', status: 'OUT', note: 'G League ramp-up assignment' },
        { date: '2026-10-24', status: 'OUT', note: 'Left knee swelling' },
        { date: '2023-04-22', status: 'OUT', note: 'Right knee meniscus tear', gamesMissed: 4 }
      ] },
      { id: 'inj-003', playerId: 'cade-cunningham', status: 'OUT', bodyPart: 'Right knee · patellar tendon', description: 'Right patellar tendinitis. Sidelined since Nov 22, at least two more weeks, with re-evaluation around Dec 27.', reportedAt: '2026-12-11T15:00:00Z', expectedReturn: '2026-12-27', gamesMissed: 9, history: [
        { date: '2026-12-11', status: 'OUT', note: 'Right patellar tendinitis' },
        { date: '2022-12-16', status: 'OUT', note: 'Left shin stress fracture', gamesMissed: 57 }
      ] },
      { id: 'inj-004', playerId: 'chet-holmgren', status: 'OUT', bodyPart: 'Right knee · patellar tendon', description: 'Small tear in the right patellar tendon. Projected 8-10 weeks, with a return around December to January.', reportedAt: '2026-11-20T20:00:00Z', expectedReturn: '2027-01-10', gamesMissed: 12, history: [
        { date: '2026-11-20', status: 'OUT', note: 'Right patellar tendon tear' },
        { date: '2022-08-25', status: 'OUT', note: 'Right foot Lisfranc injury', gamesMissed: 82 }
      ] },
      { id: 'inj-005', playerId: 'jalen-williams', status: 'OUT', bodyPart: 'Left fibula / ankle', description: 'Left fibula fracture with ankle dislocation, surgically repaired. Could miss most or all of the season.', reportedAt: '2026-11-02T19:00:00Z', expectedReturn: null, gamesMissed: 20, history: [
        { date: '2026-11-02', status: 'OUT', note: 'Left fibula fracture with ankle dislocation', gamesMissed: 20 }
      ] },
      { id: 'inj-006', playerId: 'paolo-banchero', status: 'OUT', bodyPart: 'Right ankle', description: 'High right ankle sprain. Projected 4-6 weeks, on track for a mid-December return.', reportedAt: '2026-11-25T21:00:00Z', expectedReturn: '2026-12-18', gamesMissed: 11, history: [
        { date: '2026-11-25', status: 'OUT', note: 'High right ankle sprain', gamesMissed: 11 }
      ] },
      { id: 'inj-007', playerId: 'jaren-jackson', status: 'OUT', bodyPart: 'Right knee · MCL', description: 'Right knee MCL tear, treated without surgery. Projected 6-8 weeks, with a mid-to-late December return.', reportedAt: '2026-11-30T18:00:00Z', expectedReturn: '2026-12-22', gamesMissed: 10, history: [
        { date: '2026-11-30', status: 'OUT', note: 'Right knee MCL tear', gamesMissed: 10 },
        { date: '2024-02-02', status: 'OUT', note: 'Left knee soreness', gamesMissed: 3 }
      ] },
      { id: 'inj-008', playerId: 'myles-turner', status: 'OUT', bodyPart: 'Right knee · MCL', description: 'Right knee MCL sprain. At least six weeks, with re-evaluation in mid-January.', reportedAt: '2026-12-02T19:30:00Z', expectedReturn: '2027-01-15', gamesMissed: 9, history: [
        { date: '2026-12-02', status: 'OUT', note: 'Right knee MCL sprain', gamesMissed: 9 }
      ] },
      { id: 'inj-009', playerId: 'ben-simmons', status: 'OUT', bodyPart: 'Right Achilles', description: 'Ruptured right Achilles, surgically repaired. Out for the season.', reportedAt: '2026-10-25T16:00:00Z', expectedReturn: null, gamesMissed: 22, history: [
        { date: '2026-10-25', status: 'OUT', note: 'Right Achilles rupture', gamesMissed: 22 },
        { date: '2024-03-14', status: 'OUT', note: 'Back nerve impingement', gamesMissed: 18 }
      ] },
      { id: 'inj-010', playerId: 'jimmy-butler', status: 'OUT', bodyPart: 'Right knee · ACL', description: 'Right ACL tear sustained in January 2026. Still rehabbing, with a targeted return around January to February 2027.', reportedAt: '2026-10-01T17:00:00Z', expectedReturn: '2027-02-01', gamesMissed: 22, history: [
        { date: '2026-10-01', status: 'OUT', note: 'Right ACL rehabilitation', gamesMissed: 22 },
        { date: '2026-01-19', status: 'OUT', note: 'Right ACL tear · season-ending' },
        { date: '2026-01-01', status: 'QUESTIONABLE', note: 'Illness' },
        { date: '2025-12-04', status: 'DAY_TO_DAY', note: 'Right knee soreness' },
        { date: '2025-11-20', status: 'DAY_TO_DAY', note: 'Lower back soreness' },
        { date: '2025-10-18', status: 'DAY_TO_DAY', note: 'Left ankle sprain' },
        { date: '2025-04-25', status: 'DAY_TO_DAY', note: 'Pelvic contusion' },
        { date: '2025-03-01', status: 'DAY_TO_DAY', note: 'Back spasms' },
        { date: '2024-12-20', status: 'DAY_TO_DAY', note: 'Right ankle sprain' },
        { date: '2024-11-10', status: 'OUT', note: 'Right ankle sprain · missed 8 games' },
        { date: '2024-04-22', status: 'OUT', note: 'Right knee MCL sprain · missed first round' },
        { date: '2024-03-17', status: 'DAY_TO_DAY', note: 'Foot injury' },
        { date: '2023-12-30', status: 'OUT', note: 'Toe injury · missed 6 games' },
        { date: '2023-11-26', status: 'DAY_TO_DAY', note: 'Right ankle sprain' },
        { date: '2018-02-24', status: 'OUT', note: 'Right knee meniscus tear · surgery' },
        { date: '2016-02-05', status: 'OUT', note: 'Left knee sprain' }
      ] }
    ],

    // League-wide injury board (Scheme A). Populated by scripts/update-data.mjs
    // from the ESPN public injuries feed. Kept EMPTY in the seed on purpose:
    // the injury-center page falls back to the curated 10-player `injuries`
    // table above whenever this array is empty or the snapshot is missing.
    // Each row is self-contained (name/team/status/...) because these players
    // are NOT in the 30-player `players` table and must render without it.
    leagueInjuries: [],

    // Full league directory (Scheme A). Populated by scripts/update-data.mjs
    // from the 30 ESPN team roster feeds. Empty in the seed on purpose: the
    // player index falls back to the curated tracked roster when unavailable.
    // Rows are self-contained (name/team/position/jersey/status/salary).
    leaguePlayers: [],

    // League-wide season stats (Scheme A). Populated by scripts/update-data.mjs
    // from ESPN's qualified-player statistics feed: the top 100 scorers of the
    // current season, one self-contained row per player. Empty in the seed so
    // the career-data page falls back to leaderSeasonStats when missing.
    leagueSeasonStats: [],

    transactions: [
      { id: 'tr-001', playerId: 'anthony-edwards', type: 'DRAFT', date: '2020-11-18', fromTeam: null, toTeam: 'MIN', season: '2020-21', details: 'Selected 1st overall in the 2020 NBA Draft.', assetsInvolved: [], timeline: [{ team: 'MIN', start: '2020', end: 'Present', ppg: 23.9, sign: 'DRAFT' }] },
      { id: 'tr-002', playerId: 'anthony-edwards', type: 'EXTENSION', date: '2024-07-01', fromTeam: 'MIN', toTeam: 'MIN', season: '2024-25', details: 'Five-year rookie maximum extension signed.', assetsInvolved: [], timeline: [] },
      { id: 'tr-003', playerId: 'kawhi-leonard', type: 'DRAFT', date: '2011-06-23', fromTeam: null, toTeam: 'IND', season: '2011-12', details: 'Selected 15th overall; draft rights traded to San Antonio.', assetsInvolved: [], timeline: [
        { team: 'SAS', start: '2011', end: '2018', ppg: 16.3, sign: 'DRAFT' }, { team: 'TOR', start: '2018', end: '2019', ppg: 26.6, sign: 'TRADE' }, { team: 'LAC', start: '2019', end: '2026', ppg: 24.8, sign: 'FREE_AGENCY' }, { team: 'TOR', start: '2026', end: 'Present', ppg: 19.9, sign: 'TRADE' }
      ] },
      { id: 'tr-004', playerId: 'kawhi-leonard', type: 'TRADE', date: '2018-07-18', fromTeam: 'SAS', toTeam: 'TOR', season: '2018-19', details: 'Traded to Toronto; won the 2019 championship in his only season there.', assetsInvolved: ['DeMar DeRozan', 'Jakob Poeltl'], timeline: [] },
      { id: 'tr-005', playerId: 'kawhi-leonard', type: 'FREE_AGENCY_SIGNING', date: '2019-07-10', fromTeam: 'TOR', toTeam: 'LAC', season: '2019-20', details: 'Signed with the Clippers as a free agent.', assetsInvolved: [], timeline: [] },
      { id: 'tr-006', playerId: 'kawhi-leonard', type: 'TRADE', date: '2026-07-01', fromTeam: 'LAC', toTeam: 'TOR', season: '2026-27', details: 'Traded to Toronto for Gradey Dick and Brandon Ingram.', assetsInvolved: ['Gradey Dick', 'Brandon Ingram'], timeline: [] },
      { id: 'tr-007', playerId: 'cade-cunningham', type: 'DRAFT', date: '2021-07-29', fromTeam: null, toTeam: 'DET', season: '2021-22', details: 'Selected 1st overall in the 2021 NBA Draft.', assetsInvolved: [], timeline: [{ team: 'DET', start: '2021', end: 'Present', ppg: 22.0, sign: 'DRAFT' }] },
      { id: 'tr-008', playerId: 'cade-cunningham', type: 'EXTENSION', date: '2025-07-01', fromTeam: 'DET', toTeam: 'DET', season: '2025-26', details: 'Five-year rookie maximum extension signed.', assetsInvolved: [], timeline: [] },
      { id: 'tr-009', playerId: 'chet-holmgren', type: 'DRAFT', date: '2022-06-23', fromTeam: null, toTeam: 'OKC', season: '2022-23', details: 'Selected 2nd overall in the 2022 NBA Draft.', assetsInvolved: [], timeline: [{ team: 'OKC', start: '2022', end: 'Present', ppg: 16.0, sign: 'DRAFT' }] },
      { id: 'tr-010', playerId: 'chet-holmgren', type: 'EXTENSION', date: '2025-07-01', fromTeam: 'OKC', toTeam: 'OKC', season: '2025-26', details: 'Five-year rookie extension signed.', assetsInvolved: [], timeline: [] },
      { id: 'tr-011', playerId: 'jalen-williams', type: 'DRAFT', date: '2022-06-23', fromTeam: null, toTeam: 'OKC', season: '2022-23', details: 'Selected 12th overall in the 2022 NBA Draft.', assetsInvolved: [], timeline: [{ team: 'OKC', start: '2022', end: 'Present', ppg: 18.4, sign: 'DRAFT' }] },
      { id: 'tr-012', playerId: 'jalen-williams', type: 'EXTENSION', date: '2025-07-01', fromTeam: 'OKC', toTeam: 'OKC', season: '2025-26', details: 'Five-year rookie maximum extension signed.', assetsInvolved: [], timeline: [] },
      { id: 'tr-013', playerId: 'paolo-banchero', type: 'DRAFT', date: '2022-06-23', fromTeam: null, toTeam: 'ORL', season: '2022-23', details: 'Selected 1st overall in the 2022 NBA Draft.', assetsInvolved: [], timeline: [{ team: 'ORL', start: '2022', end: 'Present', ppg: 22.4, sign: 'DRAFT' }] },
      { id: 'tr-014', playerId: 'paolo-banchero', type: 'EXTENSION', date: '2025-07-01', fromTeam: 'ORL', toTeam: 'ORL', season: '2025-26', details: 'Five-year rookie maximum extension signed.', assetsInvolved: [], timeline: [] },
      { id: 'tr-015', playerId: 'jaren-jackson', type: 'DRAFT', date: '2018-06-21', fromTeam: null, toTeam: 'MEM', season: '2018-19', details: 'Selected 4th overall in the 2018 NBA Draft.', assetsInvolved: [], timeline: [
        { team: 'MEM', start: '2018', end: '2026', ppg: 18.4, sign: 'DRAFT' }, { team: 'UTA', start: '2026', end: 'Present', ppg: 22.2, sign: 'TRADE' }
      ] },
      { id: 'tr-016', playerId: 'jaren-jackson', type: 'TRADE', date: '2026-07-01', fromTeam: 'MEM', toTeam: 'UTA', season: '2026-27', details: 'Offseason move to Utah.', assetsInvolved: [], timeline: [] },
      { id: 'tr-017', playerId: 'myles-turner', type: 'DRAFT', date: '2015-06-25', fromTeam: null, toTeam: 'IND', season: '2015-16', details: 'Selected 11th overall in the 2015 NBA Draft.', assetsInvolved: [], timeline: [
        { team: 'IND', start: '2015', end: '2025', ppg: 14.0, sign: 'DRAFT' }, { team: 'MIL', start: '2025', end: 'Present', ppg: 15.6, sign: 'FREE_AGENCY' }
      ] },
      { id: 'tr-018', playerId: 'myles-turner', type: 'FREE_AGENCY_SIGNING', date: '2025-07-01', fromTeam: 'IND', toTeam: 'MIL', season: '2025-26', details: 'Signed with Milwaukee in free agency.', assetsInvolved: [], timeline: [] },
      { id: 'tr-019', playerId: 'ben-simmons', type: 'DRAFT', date: '2016-06-23', fromTeam: null, toTeam: 'PHI', season: '2016-17', details: 'Selected 1st overall in the 2016 NBA Draft.', assetsInvolved: [], timeline: [
        { team: 'PHI', start: '2016', end: '2022', ppg: 15.9, sign: 'DRAFT' }, { team: 'BKN', start: '2022', end: '2025', ppg: 6.4, sign: 'TRADE' }, { team: 'SAC', start: '2026', end: 'Present', ppg: 5.0, sign: 'FREE_AGENCY' }
      ] },
      { id: 'tr-020', playerId: 'ben-simmons', type: 'FREE_AGENCY_SIGNING', date: '2026-07-01', fromTeam: null, toTeam: 'SAC', season: '2026-27', details: 'Signed with Sacramento as a free agent.', assetsInvolved: [], timeline: [] },
      { id: 'tr-021', playerId: 'jimmy-butler', type: 'DRAFT', date: '2011-06-23', fromTeam: null, toTeam: 'CHI', season: '2011-12', details: 'Selected 30th overall in the 2011 NBA Draft.', assetsInvolved: [], timeline: [
        { team: 'CHI', start: '2011', end: '2017', ppg: 15.6, sign: 'DRAFT' }, { team: 'MIN', start: '2017', end: '2018', ppg: 22.0, sign: 'TRADE' }, { team: 'PHI', start: '2018', end: '2019', ppg: 18.2, sign: 'TRADE' }, { team: 'MIA', start: '2019', end: '2025', ppg: 21.3, sign: 'SIGN_AND_TRADE' }, { team: 'GSW', start: '2025', end: 'Present', ppg: 17.5, sign: 'TRADE' }
      ] },
      { id: 'tr-022', playerId: 'jimmy-butler', type: 'TRADE', date: '2025-02-05', fromTeam: 'MIA', toTeam: 'GSW', season: '2024-25', details: 'Traded to Golden State.', assetsInvolved: [], timeline: [] },
      { id: 'tr-023', playerId: 'jimmy-butler', type: 'EXTENSION', date: '2025-08-01', fromTeam: 'GSW', toTeam: 'GSW', season: '2025-26', details: 'Two-year veteran maximum extension signed.', assetsInvolved: [], timeline: [] }
    ],

    leagueMoves:     [
      /* ---------- Draft week (late June 2026) ---------- */
      LM('TRADE', '2026-06-24', 'DET', 'MEM', 'Isaiah Stewart', '以赛亚·斯图尔特',
        'Pistons send Isaiah Stewart to Memphis in a draft-week deal.',
        '选秀周交易：活塞将斯图尔特送至灰熊。'),
      LM('TRADE', '2026-06-24', 'IND', 'CHI', 'Kam Jones', '卡姆·琼斯',
        'Pacers trade Kam Jones to Chicago for a second-round pick.',
        '步行者将卡姆·琼斯送至公牛，换回一个次轮签。'),
      LM('TRADE', '2026-06-25', 'SAC', 'ATL', 'Devin Carter', '德文·卡特',
        'Kings trade Devin Carter to Atlanta.',
        '国王将德文·卡特交易至老鹰。'),
      LM('TRADE', '2026-06-25', 'PHI', 'LAC', 'Johni Broome', '约翰尼·布鲁姆',
        '76ers send Johni Broome to the Clippers.',
        '76人将布鲁姆送至快船。'),
      LM('TRADE', '2026-06-25', 'OKC', 'ATL', 'Luguentz Dort', '卢根茨·多特',
        'Three-team deal: Dort to Atlanta, Zaccharie Risacher to Dallas.',
        '三方交易：多特加盟老鹰，里萨谢转投独行侠。',
        ['Zaccharie Risacher']),
      LM('TRADE', '2026-06-26', 'OKC', 'ATL', 'Aaron Wiggins', '阿隆·威金斯',
        'Thunder send Aaron Wiggins to Atlanta.',
        '雷霆将阿隆·威金斯送至老鹰。'),
      LM('TRADE', '2026-06-26', 'CHA', 'MIN', 'LaMelo Ball', '拉梅洛·鲍尔',
        'Four-team blockbuster: LaMelo Ball and Josh Green to Minnesota, Naz Reid to Charlotte, Julius Randle to Brooklyn, Nic Claxton to Chicago.',
        '四方重磅交易：拉梅洛与约什·格林赴森林狼，纳兹·里德去黄蜂，兰德尔赴篮网，克拉克斯顿去公牛。',
        ['Josh Green', 'Naz Reid', 'Julius Randle', 'Nic Claxton']),

      /* ---------- Free agency opens (July 1-6) ---------- */
      LM('TRADE', '2026-07-01', 'MIL', 'MIA', 'Giannis Antetokounmpo', '扬尼斯·阿德托昆博',
        'Blockbuster: Giannis Antetokounmpo and Bobby Portis to Miami for Tyler Herro, Jaime Jaquez Jr., Kel\'el Ware, Kasparas Jakučionis plus three first-round picks and a swap.',
        '重磅：雄鹿送出字母哥与波蒂斯，换回希罗、小哈克斯、威尔、雅库乔尼斯，外加三个无保护首轮签与互换权。',
        ['Bobby Portis', 'Tyler Herro', 'Jaime Jaquez Jr.', 'Kel\'el Ware', 'Kasparas Jakučionis']),
      LM('TRADE', '2026-07-01', 'BOS', 'PHI', 'Jaylen Brown', '杰伦·布朗',
        'Celtics trade Jaylen Brown to Philadelphia for Paul George, two first-round picks and two second-round picks.',
        '凯尔特人送出杰伦·布朗，换回保罗·乔治、两个首轮签与两个次轮签。',
        ['Paul George']),
      LM('TRADE', '2026-07-01', 'MEM', 'POR', 'Ja Morant', '贾·莫兰特',
        'Grizzlies trade Ja Morant to Portland for Jerami Grant and Kris Murray; no picks involved.',
        '灰熊送出莫兰特，换回杰拉米·格兰特与克里斯·穆雷，不涉及选秀权。',
        ['Jerami Grant', 'Kris Murray']),
      LM('SIGN_AND_TRADE', '2026-07-02', 'UTA', 'LAL', 'Walker Kessler', '沃克·凯斯勒',
        'Sign-and-trade to the Lakers for two unprotected first-round picks and two swaps; Kessler signs a four-year, $130M deal.',
        '先签后换加盟湖人，爵士得到两个无保护首轮签与两个互换权；凯斯勒签下 4 年 1.3 亿合同。'),
      LM('SIGN_AND_TRADE', '2026-07-01', 'LAC', 'DET', 'John Collins', '约翰·科林斯',
        'Sign-and-trade to Detroit; Collins signs a three-year, $51M deal with only the first year fully guaranteed.',
        '先签后换加盟活塞，签下 3 年 5100 万合同，仅首年全额保障。'),
      LM('TRADE', '2026-07-01', 'MEM', 'DAL', 'Santi Aldama', '桑蒂·阿尔达马',
        'Grizzlies send Santi Aldama to Dallas for AJ Johnson.',
        '灰熊将阿尔达马送至独行侠，换回 AJ·约翰逊。',
        ['AJ Johnson']),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'LAL', 'PHI', 'LeBron James', '勒布朗·詹姆斯',
        'LeBron James leaves the Lakers and signs a two-year deal with Philadelphia.',
        '詹姆斯离开湖人，与 76 人签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-06', 'LAL', 'LAC', 'Rui Hachimura', '八村塁',
        'Hachimura stays in Los Angeles but moves to the Clippers on a two-year, $28M deal.',
        '八村塁留在洛杉矶但转投快船，签下 2 年 2800 万合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'DAL', 'MIA', 'Klay Thompson', '克莱·汤普森',
        'Klay Thompson signs a two-year deal with Miami.',
        '克莱·汤普森与热火签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'MIA', 'CHI', 'Norman Powell', '诺曼·鲍威尔',
        'Norman Powell joins Chicago on a two-year deal — his fifth NBA team.',
        '诺曼·鲍威尔与公牛签下 2 年合同，这是他生涯第五支球队。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'CHI', 'PHI', 'Anfernee Simons', '安芬尼·西蒙斯',
        'Anfernee Simons signs a two-year deal with Philadelphia.',
        '安芬尼·西蒙斯与 76 人签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'CHI', 'LAL', 'Collin Sexton', '科林·塞克斯顿',
        'Collin Sexton signs a two-year deal with the Lakers.',
        '塞克斯顿与湖人签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-02', 'PHI', 'LAL', 'Quentin Grimes', '昆汀·格莱姆斯',
        'Quentin Grimes signs a four-year deal with the Lakers.',
        '格莱姆斯与湖人签下 4 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'PHI', 'IND', 'Kelly Oubre Jr.', '小凯利·乌布雷',
        'Kelly Oubre Jr. signs a two-year deal with Indiana.',
        '小乌布雷与步行者签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'MIN', 'BOS', 'Mike Conley', '迈克·康利',
        'Mike Conley signs a one-year deal with Boston.',
        '康利与凯尔特人签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-03', 'NYK', 'BOS', 'Mitchell Robinson', '米切尔·罗宾逊',
        'Mitchell Robinson signs a three-year deal with Boston.',
        '米切尔·罗宾逊与凯尔特人签下 3 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'CLE', 'BKN', 'Keon Ellis', '基昂·埃利斯',
        'Keon Ellis signs a two-year deal with Brooklyn.',
        '埃利斯与篮网签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'ORL', 'BKN', 'Moritz Wagner', '莫里茨·瓦格纳',
        'Moritz Wagner signs a two-year deal with Brooklyn.',
        '莫里茨·瓦格纳与篮网签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'DET', 'SAS', 'Tobias Harris', '托拜厄斯·哈里斯',
        'Tobias Harris signs a two-year, $31M fully guaranteed deal with San Antonio.',
        '哈里斯与马刺签下 2 年 3100 万全额保障合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'GSW', 'MEM', 'Quinten Post', '昆汀·波斯特',
        'Quinten Post signs a three-year deal with Memphis.',
        '波斯特与灰熊签下 3 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'ATL', 'MIN', 'Jonathan Kuminga', '乔纳森·库明加',
        'Jonathan Kuminga signs a two-year deal with Minnesota.',
        '库明加与森林狼签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-02', 'NOP', 'LAL', 'Kevon Looney', '凯文·卢尼',
        'Kevon Looney signs a one-year deal with the Lakers.',
        '卢尼与湖人签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'TOR', 'LAL', 'Sandro Mamukelashvili', '桑德罗·穆凯拉什维利',
        'Sandro Mamukelashvili signs a four-year deal with the Lakers.',
        '穆凯拉什维利与湖人签下 4 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-05', 'POR', 'LAL', 'Matisse Thybulle', '马蒂斯·泰布尔',
        'Matisse Thybulle signs a one-year deal with the Lakers.',
        '泰布尔与湖人签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'LAL', 'UTA', 'Jaxson Hayes', '贾克森·海斯',
        'Jaxson Hayes signs a two-year deal with Utah.',
        '海斯与爵士签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'HOU', 'UTA', 'Josh Okogie', '约什·奥科吉',
        'Josh Okogie signs a two-year deal with Utah.',
        '奥科吉与爵士签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-08', 'CHI', 'DEN', 'DeMar DeRozan', '德马尔·德罗赞',
        'DeMar DeRozan signs a one-year deal with Denver.',
        '德罗赞与掘金签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'MIN', 'TOR', 'Kyle Anderson', '凯尔·安德森',
        'Kyle Anderson signs a one-year deal with Toronto.',
        '凯尔·安德森与猛龙签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'BOS', 'ORL', 'Nikola Vučević', '尼古拉·武切维奇',
        'Nikola Vučević returns to Orlando on a one-year deal.',
        '武切维奇以 1 年合同重返魔术。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-03', 'LAC', 'NOP', 'Bennedict Mathurin', '本内迪克特·马瑟林',
        'Bennedict Mathurin signs a two-year deal with New Orleans.',
        '马瑟林与鹈鹕签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'DEN', 'MIA', 'Tim Hardaway Jr.', '小蒂姆·哈达威',
        'Tim Hardaway Jr. signs a one-year deal with Miami to add shooting.',
        '小哈达威以 1 年合同加盟热火补强外线。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-02', 'CHI', 'MIA', 'Nick Richards', '尼克·理查兹',
        'Nick Richards signs a one-year deal with Miami.',
        '理查兹与热火签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'PHI', 'NYK', 'Andre Drummond', '安德烈·德拉蒙德',
        'Andre Drummond signs a one-year deal with the Knicks.',
        '德拉蒙德与尼克斯签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-06', 'LAL', 'PHX', 'Luke Kennard', '卢克·肯纳德',
        'Luke Kennard signs a two-year deal with Phoenix.',
        '肯纳德与太阳签下 2 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'NYK', 'POR', 'Jeremy Sochan', '杰里米·索汉',
        'Jeremy Sochan signs a one-year deal with Portland.',
        '索汉与开拓者签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'OKC', 'POR', 'Branden Carlson', '布兰登·卡尔森',
        'Branden Carlson signs a one-year deal with Portland.',
        '卡尔森与开拓者签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'CLE', 'IND', 'Larry Nance Jr.', '小拉里·南斯',
        'Larry Nance Jr. signs a one-year deal with Indiana.',
        '小南斯与步行者签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'CLE', 'PHI', 'Dean Wade', '迪恩·韦德',
        'Dean Wade signs a four-year deal with Philadelphia.',
        '迪恩·韦德与 76 人签下 4 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-08-25', 'CLE', 'GSW', 'Georges Niang', '乔治斯·尼昂',
        'Georges Niang signs a one-year deal with Golden State.',
        '尼昂与勇士签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-08-26', 'DAL', 'GSW', 'Brandon Williams', '布兰登·威廉姆斯',
        'Brandon Williams signs a one-year deal with Golden State.',
        '布兰登·威廉姆斯与勇士签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'NOP', 'BKN', 'Ziaire Williams', '齐艾尔·威廉姆斯',
        'Ziaire Williams signs a one-year deal with the Lakers.',
        '齐艾尔·威廉姆斯与湖人签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'NYK', 'PHI', 'Ariel Hukporti', '阿里尔·胡克波蒂',
        'Ariel Hukporti signs a one-year deal with Philadelphia.',
        '胡克波蒂与 76 人签下 1 年合同。'),
      LM('FREE_AGENCY_SIGNING', '2026-07-01', 'MEM', 'PHI', 'Kentavious Caldwell-Pope', '肯塔维奥斯·考德威尔-波普',
        'KCP signs a one-year deal with Philadelphia after a Memphis buyout.',
        '波普在灰熊买断后与 76 人签下 1 年合同。'),

      /* ---------- Mid-to-late July trades ---------- */
      LM('TRADE', '2026-07-15', 'CLE', 'CHA', 'Dennis Schröder', '丹尼斯·施罗德',
        'Five-team deal: Schröder to Charlotte, Tre Mann to Washington, Cam Whitmore to Cleveland, Max Strus to the Clippers.',
        '五方交易：施罗德去黄蜂，特雷·曼恩去奇才，惠特莫尔去骑士，斯特鲁斯去快船。',
        ['Tre Mann', 'Cam Whitmore', 'Max Strus']),
      LM('SIGN_AND_TRADE', '2026-07-20', 'DEN', 'CLE', 'Peyton Watson', '佩顿·沃特森',
        'Five-team sign-and-trade; Watson signs a four-year deal with Cleveland.',
        '五方先签后换，沃特森与骑士签下 4 年合同。'),
      LM('TRADE', '2026-07-01', 'CHA', 'CHI', 'Buddy Hield', '巴迪·希尔德',
        'Hield moves from Charlotte to Chicago; Rob Dillingham heads back to the Hornets.',
        '希尔德转投公牛，迪林厄姆回到黄蜂。',
        ['Rob Dillingham']),
      LM('TRADE', '2026-07-01', 'CHA', 'PHX', 'Miles Bridges', '迈尔斯·布里奇斯',
        'Hornets trade Miles Bridges to Phoenix for Grayson Allen and Royce O\'Neale.',
        '黄蜂送出布里奇斯，换回格雷森·阿伦与罗伊斯·奥尼尔。',
        ['Grayson Allen', 'Royce O\'Neale']),
      LM('TRADE', '2026-07-01', 'CHA', 'ATL', 'Dorian Finney-Smith', '多里安·芬尼-史密斯',
        'Finney-Smith is routed from Houston to Charlotte and then to Atlanta; Buddy Hield lands in Charlotte.',
        '芬尼-史密斯由火箭经黄蜂转投老鹰，希尔德加盟黄蜂。',
        ['Buddy Hield']),
      LM('TRADE', '2026-07-01', 'DET', 'MIL', 'Caris LeVert', '卡里斯·勒维尔',
        'Bucks acquire Caris LeVert; Taurean Prince and Gary Harris go to Detroit.',
        '雄鹿得到勒维尔，普林斯与加里·哈里斯加盟活塞。',
        ['Taurean Prince', 'Gary Harris']),
      LM('TRADE', '2026-07-01', 'OKC', 'DET', 'Isaiah Joe', '以赛亚·乔',
        'Thunder trade Isaiah Joe to Detroit.',
        '雷霆将以赛亚·乔交易至活塞。'),
      LM('TRADE', '2026-07-05', 'LAL', 'WAS', 'Deandre Ayton', '德安德烈·艾顿',
        'Lakers trade Deandre Ayton to Washington for Jaden Hardy.',
        '湖人送出艾顿，换回杰登·哈迪。',
        ['Jaden Hardy']),
      LM('SIGN_AND_TRADE', '2026-07-22', 'DAL', 'WAS', 'Khris Middleton', '克里斯·米德尔顿',
        'Six-team sign-and-trade; Middleton lands in Washington and Marcus Sasser goes to Dallas.',
        '六方先签后换，米德尔顿加盟奇才，萨瑟去独行侠。',
        ['Marcus Sasser']),
      LM('TRADE', '2026-07-10', 'UTA', 'MIN', 'Cody Williams', '科迪·威廉姆斯',
        'Jazz trade Cody Williams to Minnesota for Josh Green.',
        '爵士送出科迪·威廉姆斯，换回约什·格林。',
        ['Josh Green', 'John Konchar']),
      LM('TRADE', '2026-07-08', 'NOP', 'MEM', 'Jordan Hawkins', '乔丹·霍金斯',
        'Pelicans send Jordan Hawkins and Micah Peavy to Memphis for AJ Johnson and Taj Gibson.',
        '鹈鹕送出霍金斯与皮维，换回 AJ·约翰逊与泰·吉布森。',
        ['Micah Peavy', 'AJ Johnson', 'Taj Gibson']),
      LM('WAIVER', '2026-07-01', 'IND', 'POR', 'Micah Potter', '迈卡·波特',
        'Trail Blazers claim Micah Potter off waivers from Indiana.',
        '开拓者从步行者认领被裁的迈卡·波特。')
    ],

    // 2026 NBA Draft — all 60 picks, newest class. English spellings are
    // transliterations of the published Chinese-language draft reports.
    draftPicks: [
      D(1, 'AJ Dybantsa', 'AJ·迪班萨', 'WAS', 'SF'),
      D(2, 'Darryn Peterson', '达林·彼得森', 'UTA', 'SG'),
      D(3, 'Cameron Boozer', '卡梅隆·布泽尔', 'MEM', 'PF'),
      D(4, 'Caleb Wilson', '凯莱布·威尔逊', 'CHI', 'PF'),
      D(5, 'Keaton Wagler', '基顿·瓦格勒', 'LAC', 'G'),
      D(6, 'Michael Brown Jr.', '小迈克尔·布朗', 'BKN', 'SG'),
      D(7, 'Darius Acuff Jr.', '小达里乌斯·阿卡夫', 'SAC', 'PG'),
      D(8, 'Kingston Flemings', '金斯顿·弗莱明斯', 'ATL', 'PG'),
      D(9, 'Morez Johnson Jr.', '小莫雷兹·约翰逊', 'DAL', 'PF'),
      D(10, 'Brayden Burries', '布雷登·伯里斯', 'MIL', 'SG'),
      D(11, 'Yaxel Lendeborg', '亚克塞尔·伦德博格', 'GSW', 'PF'),
      D(12, 'Aday Mara', '阿代·马拉', 'OKC', 'C'),
      D(13, 'Nate Ament', '内特·阿门特', 'MIA', 'SF', 'MIL'),
      D(14, 'Hannes Steinbach', '汉内斯·施泰因巴赫', 'CHA', 'F'),
      D(15, 'Dailyn Swain', '戴林·斯温', 'CHI', 'SF'),
      D(16, 'Bennett Stirtz', '本内特·斯特茨', 'MEM', 'G', 'OKC'),
      D(17, 'Ebuka Okorie', '埃布卡·奥科里', 'OKC', 'G', 'DET'),
      D(18, 'Christian Anderson', '克里斯蒂安·安德森', 'CHA', 'G'),
      D(19, 'Allen Graves', '艾伦·格雷夫斯', 'TOR', 'C'),
      D(20, 'Jayden Quaintance', '杰登·昆坦斯', 'SAS', 'C'),
      D(21, 'Karim Lopez', '卡里姆·洛佩斯', 'DET', 'F', 'MEM'),
      D(22, 'Labaron Philon Jr.', '小拉巴伦·菲隆', 'PHI', 'G'),
      D(23, 'Zuby Ejiofor', '祖比·埃吉奥福尔', 'ATL', 'C'),
      D(24, 'Cameron Carr', '卡梅隆·卡尔', 'NYK', 'SF', 'LAL'),
      D(25, 'Sergio de Larrea', '塞尔吉奥·德拉雷亚', 'LAL', 'G', 'DAL'),
      D(26, 'Tarris Reed Jr.', '小塔里斯·里德', 'DEN', 'C', 'SAS'),
      D(27, 'Chris Cenac Jr.', '小克里斯·塞纳克', 'BOS', 'C'),
      D(28, 'Joshua Jefferson', '乔舒亚·杰弗森', 'MIN', 'F', 'BKN'),
      D(29, 'Alex Karaban', '亚历克斯·卡拉班', 'CLE', 'F', 'SAC'),
      D(30, 'Koa Peat', '科阿·皮特', 'DAL', 'F', 'PHX'),
      D(31, 'Bruce Thornton', '布鲁斯·桑顿', 'NYK', 'PG', 'HOU'),
      D(32, 'Richie Saunders', '里奇·桑德斯', 'MEM', 'SG'),
      D(33, 'Isaiah Evans', '以赛亚·埃文斯', 'BKN', 'SG', 'MIN'),
      D(34, 'Malik Thomas', '马利克·托马斯', 'SAC', 'G', 'CLE'),
      D(35, 'Trevon Brazile', '特雷冯·布拉齐尔', 'SAS', 'F', 'DEN'),
      D(36, 'Baba Miller', '巴巴·米勒', 'LAC', 'F'),
      D(37, 'Ryan Conwell', '瑞安·康韦尔', 'OKC', 'G', 'MIA'),
      D(38, 'Braden Smith', '布雷登·史密斯', 'CHI', 'PG', 'IND'),
      D(39, 'Jack Kayil', '雅克·卡伊尔', 'HOU', 'G', 'NYK'),
      D(40, 'Dillon Mitchell', '狄龙·米切尔', 'BOS', 'F'),
      D(41, 'Otega Oweh', '奥泰加·奥韦', 'MIA', 'G', 'OKC'),
      D(42, "Ja'Kobi Gillespie", '贾科比·吉莱斯皮', 'SAS', 'PG'),
      D(43, 'Tyler Bilodeau', '泰勒·比洛多', 'BKN', 'F'),
      D(44, 'Malik Brown', '马利克·布朗', 'SAS', 'F'),
      D(45, 'Emanuel Sharp', '伊曼纽尔·夏普', 'SAC', 'SG'),
      D(46, 'Felix Okpara', '费利克斯·奥克帕拉', 'ORL', 'C', 'WAS'),
      D(47, 'Tyler Nickel', '泰勒·尼克尔', 'NYK', 'F'),
      D(48, 'Toby Lawal', '托比·拉瓦尔', 'DAL', 'F'),
      D(49, 'Bryce Hopkins', '布莱斯·霍普金斯', 'DEN', 'SF'),
      D(50, 'Jaden Bradley', '杰登·布拉德利', 'TOR', 'PG'),
      D(51, 'Isaiah Nelson', '伊扎亚·纳尔逊', 'WAS', 'C', 'ORL'),
      D(52, 'Henri Veesaar', '亨利·维萨尔', 'LAC', 'C', 'ATL'),
      D(53, 'Ugonna Onyenso', '乌贡纳·奥尼恩索', 'NYK', 'C', 'DET'),
      D(54, 'Raje Jones', '拉杰·琼斯', 'GSW', 'F'),
      D(55, 'Nick Martinelli', '尼克·马丁内利', 'HOU', 'F', 'LAC'),
      D(56, 'Vsevolod Ishchenko', '弗谢沃洛德·伊先科', 'LAL', 'G', 'DAL'),
      D(57, 'Narcisse Ngoy', '纳西斯·恩戈伊', 'ATL', 'C', 'LAC'),
      D(58, 'Jalon Pierre', '小杰隆·皮埃尔', 'NOP', 'PG'),
      D(59, 'Trey Kaufman-Renn', '特雷·考夫曼-雷恩', 'MIN', 'F'),
      D(60, 'Malik Lewis', '马利克·刘易斯', 'MIL', 'G')
    ],

    contracts: [
      { id: 'ct-001', playerId: 'anthony-edwards', team: 'MIN', type: 'ROOKIE_MAX', startSeason: '2024-25', endSeason: '2028-29', totalValue: 244600000, avgAnnual: 48920000, guaranteed: 244600000, options: null, years: [
        { season: '2024-25', salary: 42000000, option: null }, { season: '2025-26', salary: 45400000, option: null }, { season: '2026-27', salary: 48900000, option: null }, { season: '2027-28', salary: 52700000, option: null }, { season: '2028-29', salary: 55600000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-002', playerId: 'kawhi-leonard', team: 'TOR', type: 'VETERAN_MAX', startSeason: '2024-25', endSeason: '2026-27', totalValue: 153000000, avgAnnual: 51000000, guaranteed: 153000000, options: null, years: [
        { season: '2024-25', salary: 49000000, option: null }, { season: '2025-26', salary: 50000000, option: null }, { season: '2026-27', salary: 54000000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-003', playerId: 'cade-cunningham', team: 'DET', type: 'ROOKIE_MAX', startSeason: '2025-26', endSeason: '2029-30', totalValue: 269000000, avgAnnual: 53800000, guaranteed: 269000000, options: null, years: [
        { season: '2025-26', salary: 46400000, option: null }, { season: '2026-27', salary: 50000000, option: null }, { season: '2027-28', salary: 53800000, option: null }, { season: '2028-29', salary: 57600000, option: null }, { season: '2029-30', salary: 61200000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-004', playerId: 'chet-holmgren', team: 'OKC', type: 'ROOKIE_EXTENSION', startSeason: '2026-27', endSeason: '2030-31', totalValue: 250000000, avgAnnual: 50000000, guaranteed: 250000000, options: null, years: [
        { season: '2026-27', salary: 45000000, option: null }, { season: '2027-28', salary: 47500000, option: null }, { season: '2028-29', salary: 50000000, option: null }, { season: '2029-30', salary: 52500000, option: null }, { season: '2030-31', salary: 55000000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-005', playerId: 'jalen-williams', team: 'OKC', type: 'ROOKIE_MAX', startSeason: '2026-27', endSeason: '2030-31', totalValue: 287000000, avgAnnual: 57400000, guaranteed: 287000000, options: null, years: [
        { season: '2026-27', salary: 51600000, option: null }, { season: '2027-28', salary: 54500000, option: null }, { season: '2028-29', salary: 57400000, option: null }, { season: '2029-30', salary: 60300000, option: null }, { season: '2030-31', salary: 63200000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-006', playerId: 'paolo-banchero', team: 'ORL', type: 'ROOKIE_MAX', startSeason: '2026-27', endSeason: '2030-31', totalValue: 287000000, avgAnnual: 57400000, guaranteed: 287000000, options: null, years: [
        { season: '2026-27', salary: 51600000, option: null }, { season: '2027-28', salary: 54500000, option: null }, { season: '2028-29', salary: 57400000, option: null }, { season: '2029-30', salary: 60300000, option: null }, { season: '2030-31', salary: 63200000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-007', playerId: 'jaren-jackson', team: 'UTA', type: 'MAX', startSeason: '2026-27', endSeason: '2029-30', totalValue: 180000000, avgAnnual: 45000000, guaranteed: 180000000, options: 'PLAYER', years: [
        { season: '2026-27', salary: 42000000, option: null }, { season: '2027-28', salary: 44000000, option: null }, { season: '2028-29', salary: 46000000, option: null }, { season: '2029-30', salary: 48000000, option: 'PLAYER' }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-008', playerId: 'myles-turner', team: 'MIL', type: 'VETERAN', startSeason: '2025-26', endSeason: '2028-29', totalValue: 107000000, avgAnnual: 26750000, guaranteed: 107000000, options: null, years: [
        { season: '2025-26', salary: 24000000, option: null }, { season: '2026-27', salary: 25500000, option: null }, { season: '2027-28', salary: 27500000, option: null }, { season: '2028-29', salary: 30000000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-009', playerId: 'ben-simmons', team: 'SAC', type: 'MINIMUM', startSeason: '2026-27', endSeason: '2026-27', totalValue: 3000000, avgAnnual: 3000000, guaranteed: 3000000, options: null, years: [
        { season: '2026-27', salary: 3000000, option: null }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' },
      { id: 'ct-010', playerId: 'jimmy-butler', team: 'GSW', type: 'VETERAN_MAX', startSeason: '2025-26', endSeason: '2026-27', totalValue: 111000000, avgAnnual: 55500000, guaranteed: 111000000, options: 'PLAYER', years: [
        { season: '2025-26', salary: 54100000, option: null }, { season: '2026-27', salary: 56900000, option: 'PLAYER' }
      ], sourceNote: 'Compiled from public reporting. Not an official contract document.' }
    ],

    seasonStats: [
      // Anthony Edwards — MIN
      S('anthony-edwards','2022-23','MIN',79,79,36.0,24.6,5.8,4.4,1.6,0.7,3.1,2.4,0.459,0.369,0.756,0.564),
      S('anthony-edwards','2023-24','MIN',79,78,35.1,25.9,5.4,5.1,1.3,0.5,3.1,2.0,0.461,0.357,0.836,0.583),
      S('anthony-edwards','2024-25','MIN',79,79,36.3,27.6,5.7,4.5,1.2,0.6,3.1,1.9,0.447,0.395,0.837,0.588),
      // Kawhi Leonard — LAC (2019-26), TOR from 2026-27
      S('kawhi-leonard','2022-23','LAC',52,50,33.6,23.8,6.5,3.9,1.4,0.5,2.1,1.6,0.512,0.416,0.871,0.622),
      S('kawhi-leonard','2023-24','LAC',68,68,34.1,23.7,6.1,3.6,1.6,0.9,1.8,1.7,0.525,0.417,0.885,0.626),
      S('kawhi-leonard','2024-25','LAC',37,37,31.8,21.5,6.1,3.4,1.6,0.5,1.9,1.5,0.485,0.397,0.810,0.589),
      // Cade Cunningham — DET
      S('cade-cunningham','2022-23','DET',12,12,33.3,19.9,6.2,6.0,0.8,0.6,3.0,2.8,0.415,0.281,0.837,0.494),
      S('cade-cunningham','2023-24','DET',62,62,33.5,22.7,4.3,7.5,0.9,0.4,3.4,1.9,0.449,0.355,0.858,0.539),
      S('cade-cunningham','2024-25','DET',70,70,35.0,26.1,6.1,9.1,1.0,0.8,3.9,2.0,0.469,0.356,0.846,0.554),
      // Chet Holmgren — OKC (missed 2022-23 with a foot injury)
      S('chet-holmgren','2023-24','OKC',82,82,29.4,16.5,7.9,2.4,0.6,2.3,1.7,2.7,0.530,0.370,0.793,0.632),
      S('chet-holmgren','2024-25','OKC',32,32,28.5,15.0,8.0,2.2,0.6,2.2,1.6,2.5,0.489,0.314,0.754,0.606),
      // Jalen Williams — OKC
      S('jalen-williams','2022-23','OKC',75,62,30.3,14.1,4.5,3.3,0.8,0.4,1.6,2.3,0.530,0.356,0.812,0.572),
      S('jalen-williams','2023-24','OKC',71,71,31.3,19.1,4.0,4.5,1.1,0.6,2.0,2.4,0.540,0.427,0.818,0.622),
      S('jalen-williams','2024-25','OKC',69,69,32.4,21.6,5.3,5.1,1.5,0.7,2.2,2.3,0.544,0.365,0.801,0.617),
      // Paolo Banchero — ORL
      S('paolo-banchero','2022-23','ORL',72,72,33.8,20.0,6.9,3.7,0.9,0.5,2.8,2.2,0.427,0.298,0.738,0.504),
      S('paolo-banchero','2023-24','ORL',80,80,35.0,22.6,6.9,5.4,0.9,0.6,3.5,2.0,0.455,0.345,0.748,0.546),
      S('paolo-banchero','2024-25','ORL',46,46,34.6,25.9,7.5,4.8,1.1,0.6,3.6,2.2,0.452,0.321,0.762,0.549),
      // Jaren Jackson Jr. — MEM (2018-26), UTA from 2026-27
      S('jaren-jackson','2022-23','MEM',63,63,28.4,18.6,6.8,1.0,1.0,3.0,1.6,3.0,0.506,0.355,0.769,0.611),
      S('jaren-jackson','2023-24','MEM',66,66,32.2,22.5,5.5,2.3,1.2,1.6,2.4,2.8,0.504,0.320,0.789,0.604),
      S('jaren-jackson','2024-25','MEM',74,74,33.0,22.2,5.6,2.0,1.5,1.5,2.2,2.6,0.488,0.371,0.803,0.596),
      // Myles Turner — IND (2015-25), MIL from 2025-26
      S('myles-turner','2022-23','IND',62,62,29.5,18.0,7.5,1.4,0.6,2.3,1.4,2.5,0.491,0.373,0.788,0.584),
      S('myles-turner','2023-24','IND',77,77,27.0,17.1,6.9,1.3,0.5,1.8,1.4,2.6,0.524,0.358,0.773,0.615),
      S('myles-turner','2024-25','IND',72,72,30.2,15.6,6.5,1.5,0.7,2.0,1.4,2.5,0.481,0.396,0.766,0.597),
      // Ben Simmons — PHI / BKN (2024-25)
      S('ben-simmons','2022-23','BKN',42,42,26.3,6.9,6.3,6.1,0.9,0.6,2.4,3.3,0.566,0.000,0.439,0.534),
      S('ben-simmons','2023-24','BKN',15,12,23.9,6.1,7.9,5.7,0.8,0.6,2.3,2.8,0.581,0.000,0.400,0.549),
      S('ben-simmons','2024-25','BKN',51,22,22.0,5.0,4.7,5.6,0.7,0.5,2.0,2.7,0.596,0.000,0.500,0.552),
      // Jimmy Butler — full career arc: CHI (2011-17) → MIN (2017-18) → PHI (2018-19) → MIA (2019-25) → GSW (2025-26).
      // 2018-19 and 2024-25 are season totals across both teams (PHI / GSW shown as closing team).
      // Compiled from public per-game season tables; shooting percentages stored as decimals.
      S('jimmy-butler','2011-12','CHI',42,0,8.5,2.6,1.3,0.3,0.3,0.1,0.3,0.5,0.405,0.182,0.768,0.526),
      S('jimmy-butler','2012-13','CHI',82,20,26.0,8.6,4.0,1.4,1.0,0.4,0.8,1.2,0.467,0.381,0.803,0.579),
      S('jimmy-butler','2013-14','CHI',67,67,38.7,13.1,4.9,2.6,1.9,0.5,1.5,1.6,0.397,0.283,0.769,0.524),
      S('jimmy-butler','2014-15','CHI',65,65,38.7,20.0,5.8,3.3,1.8,0.6,1.4,1.7,0.462,0.378,0.834,0.584),
      S('jimmy-butler','2015-16','CHI',67,67,36.9,20.9,5.3,4.8,1.6,0.6,2.0,1.9,0.454,0.312,0.832,0.564),
      S('jimmy-butler','2016-17','CHI',76,76,37.0,23.9,6.2,5.5,1.9,0.4,2.1,1.5,0.455,0.367,0.865,0.585),
      S('jimmy-butler','2017-18','MIN',59,59,36.7,22.2,5.3,4.9,2.0,0.4,1.8,1.3,0.474,0.350,0.854,0.591),
      S('jimmy-butler','2018-19','PHI',65,65,33.6,18.7,5.3,4.0,1.9,0.6,1.5,1.7,0.462,0.347,0.855,0.571),
      S('jimmy-butler','2019-20','MIA',58,58,33.8,19.9,6.7,6.0,1.8,0.6,2.2,1.4,0.455,0.244,0.834,0.582),
      S('jimmy-butler','2020-21','MIA',52,52,33.6,21.5,6.9,7.1,2.1,0.3,2.1,1.4,0.497,0.245,0.863,0.607),
      S('jimmy-butler','2021-22','MIA',57,57,33.9,21.4,5.9,5.5,1.6,0.5,2.1,1.5,0.480,0.233,0.870,0.594),
      S('jimmy-butler','2022-23','MIA',64,64,33.4,22.9,5.9,5.3,1.8,0.3,1.6,1.3,0.539,0.350,0.850,0.646),
      S('jimmy-butler','2023-24','MIA',60,60,34.0,20.8,5.3,5.0,1.3,0.3,1.7,1.1,0.499,0.414,0.858,0.627),
      S('jimmy-butler','2024-25','GSW',55,55,31.7,17.5,5.4,5.4,1.4,0.3,1.3,0.9,0.504,0.308,0.842,0.624),
      S('jimmy-butler','2025-26','GSW',38,38,31.1,20.0,5.6,4.9,1.4,0.2,1.6,1.2,0.519,0.376,0.864,0.643)
    ],

    /* Career year-by-year base salary for EVERY season since entering the league.
       Values in 万 USD. Figures are compiled/approximated from public reporting
       for illustration; current-contract seasons mirror contracts[].years exactly
       (kept in sync so the bar chart and the contract table never disagree). */
    careerSalaries: [].concat(
      CS('anthony-edwards', [
        ['2020-21',1073],['2021-22',1127],['2022-23',1181],['2023-24',1353],
        ['2024-25',4200],['2025-26',4540],['2026-27',4890],['2027-28',5270],['2028-29',5560]
      ]),
      CS('kawhi-leonard', [
        ['2011-12',146],['2012-13',157],['2013-14',167],['2014-15',255],
        ['2015-16',1640],['2016-17',1764],['2017-18',1887],['2018-19',2010],
        ['2019-20',3274],['2020-21',3438],['2021-22',3934],['2022-23',4249],
        ['2023-24',4564],['2024-25',4900],['2025-26',5000],['2026-27',5400]
      ]),
      CS('cade-cunningham', [
        ['2021-22',1005],['2022-23',1055],['2023-24',1106],['2024-25',1394],
        ['2025-26',4640],['2026-27',5000],['2027-28',5380],['2028-29',5760],['2029-30',6120]
      ]),
      CS('chet-holmgren', [
        ['2022-23',910],['2023-24',956],['2024-25',1001],['2025-26',1090],
        ['2026-27',4500],['2027-28',4750],['2028-29',5000],['2029-30',5250],['2030-31',5500]
      ]),
      CS('jalen-williams', [
        ['2022-23',434],['2023-24',456],['2024-25',477],['2025-26',660],
        ['2026-27',5160],['2027-28',5450],['2028-29',5740],['2029-30',6030],['2030-31',6320]
      ]),
      CS('paolo-banchero', [
        ['2022-23',1070],['2023-24',1124],['2024-25',1177],['2025-26',1500],
        ['2026-27',5160],['2027-28',5450],['2028-29',5740],['2029-30',6030],['2030-31',6320]
      ]),
      CS('jaren-jackson', [
        ['2018-19',694],['2019-20',730],['2020-21',766],['2021-22',805],
        ['2022-23',2800],['2023-24',2700],['2024-25',2600],['2025-26',2340],
        ['2026-27',4200],['2027-28',4400],['2028-29',4600],['2029-30',4800,'PLAYER']
      ]),
      CS('myles-turner', [
        ['2015-16',244],['2016-17',255],['2017-18',266],['2018-19',341],
        ['2019-20',1800],['2020-21',1750],['2021-22',1700],['2022-23',1750],
        ['2023-24',2000],['2024-25',1990],
        ['2025-26',2400],['2026-27',2550],['2027-28',2750],['2028-29',3000]
      ]),
      CS('ben-simmons', [
        ['2016-17',593],['2017-18',619],['2018-19',644],['2019-20',817],
        ['2020-21',2925],['2021-22',3159],['2022-23',3393],['2023-24',3627],
        ['2024-25',3861],['2025-26',300],['2026-27',300]
      ]),
      CS('jimmy-butler', [
        ['2011-12',110],['2012-13',112],['2013-14',116],['2014-15',200],
        ['2015-16',1640],['2016-17',1755],['2017-18',1870],['2018-19',2000],
        ['2019-20',3274],['2020-21',3536],['2021-22',3602],['2022-23',3765],
        ['2023-24',4518],['2024-25',4880],['2025-26',5410],['2026-27',5690,'PLAYER']
      ])
    ),

    /* =====================================================================
       2026-27 SCORING LEADERBOARD — top 20 scorers this season.
       Isolated from players[] on purpose: the injury board and the home
       dashboard stay on the 10-player tracked roster, while the salary and
       career modules run on this 20-player pool.
       Per-game figures for 2026-27 are through 2026-12-12 (project snapshots
       date); earlier seasons are public season summaries shown for context.
       ===================================================================== */
    scoringLeaders: [
      P('luka-doncic','Luka Dončić','卢卡·东契奇','东契奇','LAL','PG','6-6','230','1999-02-28','SVN',2018,'3rd overall',53000000,[28.6,8.7,8.3],[470,13400]),
      P('victor-wembanyama','Victor Wembanyama','维克托·文班亚马','文班亚马','SAS','C','7-4','210','2004-01-04','FRA',2023,'1st overall',13700000,[24.0,11.0,3.6],[180,4320]),
      P('shai-gilgeous-alexander','Shai Gilgeous-Alexander','谢伊·吉尔杰斯-亚历山大','亚历山大','OKC','PG','6-6','195','1998-07-12','CAN',2018,'11th overall',40800000,[27.0,5.1,5.6],[480,12960]),
      P('scottie-barnes','Scottie Barnes','斯科蒂·巴恩斯','巴恩斯','TOR','SF','6-7','225','2001-08-01','USA',2021,'4th overall',41000000,[19.5,7.6,5.6],[340,6630]),
      P('giannis-antetokounmpo','Giannis Antetokounmpo','扬尼斯·阿德托昆博','字母哥','MIA','PF','6-11','243','1994-12-06','GRE',2013,'15th overall',57600000,[24.5,11.0,5.6],[830,20335]),
      P('jayson-tatum','Jayson Tatum','杰森·塔图姆','塔图姆','BOS','SF','6-8','210','1998-03-03','USA',2017,'3rd overall',57000000,[23.5,7.3,3.7],[600,14100]),
      P('jamal-murray','Jamal Murray','贾马尔·穆雷','穆雷','DEN','PG','6-4','207','1997-02-23','CAN',2016,'7th overall',50200000,[18.5,4.0,4.5],[530,9805]),
      P('donovan-mitchell','Donovan Mitchell','多诺万·米切尔','米切尔','CLE','SG','6-3','215','1996-09-07','USA',2017,'13th overall',50100000,[24.5,4.3,4.5],[570,13965]),
      P('jalen-brunson','Jalen Brunson','杰伦·布伦森','布伦森','NYK','PG','6-2','190','1996-08-31','USA',2018,'33rd overall',37700000,[17.5,3.3,5.0],[500,8750]),
      P('cooper-flagg','Cooper Flagg','库珀·弗拉格','弗拉格','DAL','SF','6-9','205','2006-12-21','USA',2025,'1st overall',14500000,[20.0,8.0,6.0],[22,554]),
      P('darius-acuff','Darius Acuff Jr.','达里厄斯·阿卡夫','阿卡夫','SAC','PG','6-3','180','2006-11-08','USA',2026,'8th overall',11000000,[25.1,4.0,6.9],[23,577]),
      P('franz-wagner','Franz Wagner','弗朗茨·瓦格纳','瓦格纳','ORL','SF','6-10','220','2001-08-27','GER',2021,'8th overall',40000000,[20.5,5.6,3.9],[320,6560]),
      P('tyrese-maxey','Tyrese Maxey','泰雷斯·马克西','马克西','PHI','PG','6-2','200','2000-11-04','USA',2020,'21st overall',42600000,[22.0,3.7,5.0],[400,8800]),
      P('austin-reaves','Austin Reaves','奥斯汀·里夫斯','里夫斯','LAL','SG','6-5','197','1998-05-29','USA',2021,'Undrafted',28000000,[15.0,4.1,4.3],[300,4500]),
      P('devin-booker','Devin Booker','德文·布克','布克','PHX','SG','6-5','210','1996-10-30','USA',2015,'13th overall',57000000,[24.5,4.2,5.2],[690,16905]),
      P('anthony-davis','Anthony Davis','安东尼·戴维斯','戴维斯','WAS','PF','6-10','253','1993-03-11','USA',2012,'1st overall',57600000,[24.0,10.5,2.6],[780,18720]),
      P('deni-avdija','Deni Avdija','德尼·阿夫迪亚','阿夫迪亚','POR','SF','6-9','210','2001-01-03','ISR',2020,'9th overall',15600000,[13.5,7.0,3.8],[340,4590]),
      P('nikola-jokic','Nikola Jokić','尼古拉·约基奇','约基奇','DEN','C','6-11','284','1995-02-19','SRB',2014,'41st overall',58400000,[21.5,11.0,7.0],[760,16340]),
      P('zion-williamson','Zion Williamson','锡安·威廉森','锡安','NOP','PF','6-6','284','2000-07-06','USA',2019,'1st overall',42000000,[24.5,6.8,3.8],[260,6370]),
      P('julius-randle','Julius Randle','朱利叶斯·兰德尔','兰德尔','BKN','PF','6-8','250','1994-11-29','USA',2014,'7th overall',33000000,[19.0,9.2,4.0],[700,13300])
    ],

    leaderContracts: [
      CT('ct-L01','luka-doncic','LAL','VETERAN_MAX','2026-27','2028-29',[['2026-27',5300],['2027-28',5500],['2028-29',5700]],'PLAYER'),
      CT('ct-L02','victor-wembanyama','SAS','ROOKIE','2023-24','2026-27',[['2023-24',1220],['2024-25',1280],['2025-26',1330],['2026-27',1370]]),
      CT('ct-L03','shai-gilgeous-alexander','OKC','ROOKIE_MAX','2022-23','2026-27',[['2022-23',3090],['2023-24',3340],['2024-25',3590],['2025-26',3830],['2026-27',4080]]),
      CT('ct-L04','scottie-barnes','TOR','ROOKIE_MAX','2025-26','2029-30',[['2025-26',3800],['2026-27',4100],['2027-28',4400],['2028-29',4700],['2029-30',5000]]),
      CT('ct-L05','giannis-antetokounmpo','MIA','VETERAN_MAX','2026-27','2028-29',[['2026-27',5760],['2027-28',6150],['2028-29',6690]],'PLAYER'),
      CT('ct-L06','jayson-tatum','BOS','VETERAN_MAX','2025-26','2029-30',[['2025-26',5410],['2026-27',5700],['2027-28',6090],['2028-29',6480],['2029-30',6870]],'PLAYER'),
      CT('ct-L07','jamal-murray','DEN','VETERAN_MAX','2025-26','2028-29',[['2025-26',4640],['2026-27',5020],['2027-28',5400],['2028-29',5740]]),
      CT('ct-L08','donovan-mitchell','CLE','VETERAN_MAX','2025-26','2027-28',[['2025-26',4640],['2026-27',5010],['2027-28',5380]],'PLAYER'),
      CT('ct-L09','jalen-brunson','NYK','VETERAN','2025-26','2028-29',[['2025-26',3490],['2026-27',3770],['2027-28',4050],['2028-29',4340]],'PLAYER'),
      CT('ct-L10','cooper-flagg','DAL','ROOKIE','2025-26','2028-29',[['2025-26',1380],['2026-27',1450],['2027-28',1520],['2028-29',1920]]),
      CT('ct-L11','darius-acuff','SAC','ROOKIE','2026-27','2029-30',[['2026-27',1100],['2027-28',1160],['2028-29',1220],['2029-30',1320]]),
      CT('ct-L12','franz-wagner','ORL','ROOKIE_MAX','2025-26','2029-30',[['2025-26',3800],['2026-27',4000],['2027-28',4300],['2028-29',4900],['2029-30',5400]]),
      CT('ct-L13','tyrese-maxey','PHI','VETERAN_MAX','2025-26','2029-30',[['2025-26',3800],['2026-27',4260],['2027-28',4140],['2028-29',4000],['2029-30',4200]]),
      CT('ct-L14','austin-reaves','LAL','VETERAN','2026-27','2029-30',[['2026-27',2800],['2027-28',2800],['2028-29',2800],['2029-30',2800]],'PLAYER'),
      CT('ct-L15','devin-booker','PHX','VETERAN_MAX','2024-25','2027-28',[['2024-25',4940],['2025-26',5370],['2026-27',5700],['2027-28',6100]]),
      CT('ct-L16','anthony-davis','WAS','VETERAN_MAX','2025-26','2027-28',[['2025-26',5360],['2026-27',5760],['2027-28',6210]],'PLAYER'),
      CT('ct-L17','deni-avdija','POR','VETERAN','2024-25','2027-28',[['2024-25',1250],['2025-26',1400],['2026-27',1560],['2027-28',1290]]),
      CT('ct-L18','nikola-jokic','DEN','VETERAN_MAX','2023-24','2027-28',[['2023-24',4660],['2024-25',5030],['2025-26',5400],['2026-27',5840],['2027-28',5470]]),
      CT('ct-L19','zion-williamson','NOP','VETERAN_MAX','2023-24','2027-28',[['2023-24',3400],['2024-25',3600],['2025-26',3800],['2026-27',4200],['2027-28',4700]]),
      CT('ct-L20','julius-randle','BKN','VETERAN','2025-26','2027-28',[['2025-26',3100],['2026-27',3300],['2027-28',3600]],'PLAYER')
    ],

    leaderSeasonStats: [
      // ---- 2024-25 ----
      S('luka-doncic','2024-25','LAL',50,50,35.0,28.2,8.2,7.7,1.6,0.5,3.5,2.4,0.450,0.368,0.782,0.578),
      S('victor-wembanyama','2024-25','SAS',46,46,33.0,24.3,11.0,3.7,1.1,3.8,3.2,2.3,0.475,0.352,0.836,0.595),
      S('shai-gilgeous-alexander','2024-25','OKC',76,76,34.2,32.7,5.0,6.4,1.7,1.0,2.4,2.0,0.519,0.375,0.898,0.638),
      S('scottie-barnes','2024-25','TOR',65,65,34.0,19.3,7.7,5.8,1.4,0.9,2.5,2.1,0.478,0.302,0.745,0.556),
      S('giannis-antetokounmpo','2024-25','MIL',67,67,34.0,30.4,11.9,6.5,0.9,1.2,3.1,2.4,0.601,0.222,0.615,0.648),
      S('jayson-tatum','2024-25','BOS',72,72,35.5,26.8,8.7,5.9,1.2,0.7,3.0,2.2,0.452,0.342,0.815,0.590),
      S('jamal-murray','2024-25','DEN',67,67,34.5,21.4,4.0,6.0,1.4,0.4,2.2,2.0,0.477,0.393,0.865,0.598),
      S('donovan-mitchell','2024-25','CLE',71,71,34.0,24.0,4.5,5.0,1.4,0.4,2.5,2.2,0.443,0.368,0.830,0.560),
      S('jalen-brunson','2024-25','NYK',65,65,35.0,26.0,3.0,7.3,0.9,0.2,2.2,2.0,0.488,0.400,0.810,0.605),
      S('franz-wagner','2024-25','ORL',60,60,33.5,24.2,5.8,5.6,1.3,0.5,2.7,2.2,0.465,0.296,0.858,0.570),
      S('tyrese-maxey','2024-25','PHI',52,52,35.0,26.3,3.3,6.1,1.8,0.4,2.2,2.1,0.445,0.337,0.868,0.575),
      S('austin-reaves','2024-25','LAL',73,73,34.0,20.2,4.5,5.8,1.1,0.3,2.4,2.0,0.460,0.377,0.878,0.610),
      S('devin-booker','2024-25','PHX',75,75,37.0,25.6,4.1,7.1,1.0,0.3,2.7,2.6,0.461,0.332,0.898,0.598),
      S('anthony-davis','2024-25','LAL',51,51,34.0,24.7,11.6,3.5,1.2,2.2,2.1,2.3,0.524,0.283,0.802,0.604),
      S('deni-avdija','2024-25','POR',70,70,30.0,12.3,6.5,3.5,0.9,0.5,2.0,2.2,0.470,0.330,0.700,0.540),
      S('nikola-jokic','2024-25','DEN',70,70,36.0,29.6,12.7,10.2,1.8,0.6,3.1,2.4,0.583,0.417,0.800,0.687),
      S('zion-williamson','2024-25','NOP',30,30,28.0,24.6,7.2,5.3,1.2,0.9,2.4,2.2,0.565,0.300,0.700,0.610),
      S('julius-randle','2024-25','MIN',71,71,33.5,18.7,7.1,4.7,0.7,0.3,2.5,2.3,0.475,0.345,0.800,0.565),
      // ---- 2025-26 ----
      S('luka-doncic','2025-26','LAL',66,66,35.8,33.5,8.3,8.0,1.6,0.5,4.0,2.2,0.475,0.368,0.868,0.615),
      S('victor-wembanyama','2025-26','SAS',58,58,32.5,25.0,11.8,3.8,1.1,3.4,2.8,2.4,0.512,0.332,0.782,0.612),
      S('shai-gilgeous-alexander','2025-26','OKC',76,76,34.0,31.1,5.4,6.3,1.7,1.0,2.3,2.0,0.512,0.375,0.895,0.638),
      S('scottie-barnes','2025-26','TOR',70,70,34.5,20.5,7.8,6.2,1.4,1.0,2.7,2.2,0.502,0.312,0.760,0.578),
      S('giannis-antetokounmpo','2025-26','MIL',62,62,33.0,30.0,11.8,6.0,1.1,1.2,3.1,2.6,0.605,0.245,0.640,0.652),
      S('jayson-tatum','2025-26','BOS',18,18,33.0,18.0,7.0,4.5,0.9,0.6,2.5,2.0,0.420,0.310,0.820,0.530),
      S('jamal-murray','2025-26','DEN',72,72,35.0,25.4,4.2,6.2,1.3,0.4,2.2,2.0,0.498,0.412,0.882,0.615),
      S('donovan-mitchell','2025-26','CLE',71,71,33.5,27.9,4.8,5.0,1.5,0.4,2.6,2.3,0.485,0.368,0.800,0.598),
      S('jalen-brunson','2025-26','NYK',74,74,35.0,26.0,3.2,7.2,0.9,0.2,2.3,2.1,0.462,0.372,0.820,0.585),
      S('cooper-flagg','2025-26','DAL',70,70,33.0,19.5,7.8,5.8,1.3,1.3,3.0,2.2,0.455,0.295,0.850,0.565),
      S('franz-wagner','2025-26','ORL',60,60,34.0,24.0,5.6,5.5,1.3,0.5,2.6,2.2,0.475,0.300,0.860,0.582),
      S('tyrese-maxey','2025-26','PHI',70,70,36.0,28.3,3.8,6.5,1.7,0.4,2.4,2.1,0.470,0.352,0.880,0.598),
      S('austin-reaves','2025-26','LAL',68,68,34.0,20.5,4.8,5.2,1.1,0.4,2.3,2.0,0.478,0.365,0.885,0.625),
      S('devin-booker','2025-26','PHX',72,72,35.0,26.1,4.5,6.3,1.0,0.3,2.7,2.4,0.462,0.338,0.892,0.602),
      S('anthony-davis','2025-26','WAS',55,55,33.0,24.0,10.2,3.4,1.3,2.2,2.2,2.4,0.520,0.300,0.800,0.600),
      S('deni-avdija','2025-26','POR',74,74,32.0,24.2,7.2,4.3,1.0,0.5,2.6,2.4,0.492,0.375,0.720,0.595),
      S('nikola-jokic','2025-26','DEN',76,76,36.0,27.7,12.0,9.0,1.6,0.7,3.0,2.5,0.560,0.395,0.880,0.665),
      S('zion-williamson','2025-26','NOP',45,45,30.0,21.0,6.5,4.5,1.0,0.7,2.6,2.4,0.585,0.300,0.720,0.610),
      S('julius-randle','2025-26','MIN',72,72,33.0,21.1,7.0,4.8,0.9,0.4,2.7,2.4,0.492,0.345,0.810,0.575),
      // ---- 2026-27 (through 2026-12-12) ----
      S('luka-doncic','2026-27','LAL',21,21,36.5,35.9,8.2,7.9,1.6,0.5,4.1,2.3,0.454,0.352,0.862,0.605),
      S('victor-wembanyama','2026-27','SAS',24,24,31.7,32.2,12.3,4.0,1.2,3.5,3.0,2.4,0.536,0.338,0.786,0.640),
      S('shai-gilgeous-alexander','2026-27','OKC',24,24,34.4,31.3,5.5,6.5,1.7,1.0,2.4,2.0,0.474,0.369,0.838,0.625),
      S('scottie-barnes','2026-27','TOR',18,18,35.3,28.7,8.0,6.5,1.4,1.0,2.8,2.2,0.509,0.295,0.736,0.575),
      S('giannis-antetokounmpo','2026-27','MIA',22,22,32.2,27.9,12.6,6.5,1.0,1.2,3.2,2.5,0.601,0.267,0.622,0.645),
      S('jayson-tatum','2026-27','BOS',23,23,35.0,26.7,8.0,5.5,1.1,0.7,2.6,2.1,0.429,0.345,0.837,0.560),
      S('jamal-murray','2026-27','DEN',22,22,36.2,25.9,4.3,6.0,1.2,0.4,2.1,2.0,0.507,0.445,0.892,0.620),
      S('donovan-mitchell','2026-27','CLE',24,24,33.8,25.6,5.0,5.0,1.5,0.4,2.6,2.3,0.494,0.356,0.795,0.600),
      S('jalen-brunson','2026-27','NYK',25,25,35.0,25.6,3.2,7.2,0.9,0.2,2.3,2.1,0.427,0.362,0.805,0.585),
      S('cooper-flagg','2026-27','DAL',22,22,34.5,25.2,8.0,7.0,1.3,1.4,3.1,2.2,0.476,0.306,0.869,0.600),
      S('darius-acuff','2026-27','SAC',23,23,36.9,25.1,4.0,6.9,1.2,0.3,3.4,2.4,0.406,0.321,0.857,0.570),
      S('franz-wagner','2026-27','ORL',23,23,35.6,24.7,5.5,7.7,1.3,0.5,2.7,2.2,0.476,0.243,0.856,0.585),
      S('tyrese-maxey','2026-27','PHI',25,25,35.3,24.6,4.0,6.5,1.6,0.4,2.5,2.1,0.462,0.313,0.892,0.595),
      S('austin-reaves','2026-27','LAL',18,18,36.0,24.5,5.0,5.5,1.1,0.4,2.4,2.0,0.488,0.372,0.899,0.660),
      S('devin-booker','2026-27','PHX',24,24,35.1,24.5,4.5,6.5,1.0,0.3,2.8,2.4,0.457,0.329,0.898,0.600),
      S('anthony-davis','2026-27','WAS',22,22,34.5,24.5,10.8,3.4,1.3,2.3,2.2,2.4,0.527,0.318,0.809,0.605),
      S('deni-avdija','2026-27','POR',23,23,32.6,24.0,7.5,4.5,1.0,0.5,2.6,2.4,0.495,0.388,0.700,0.605),
      S('nikola-jokic','2026-27','DEN',23,23,36.3,23.8,10.7,8.9,1.4,0.8,3.0,2.5,0.531,0.319,0.895,0.650),
      S('zion-williamson','2026-27','NOP',22,22,33.3,23.1,7.0,5.0,1.1,0.8,2.8,2.4,0.601,0.440,0.743,0.640),
      S('julius-randle','2026-27','BKN',24,24,33.9,22.6,7.5,5.0,0.8,0.4,2.9,2.4,0.488,0.333,0.824,0.580)
    ]
  };

  global.MOCK_DATA = MOCK_DATA;
})(window);
