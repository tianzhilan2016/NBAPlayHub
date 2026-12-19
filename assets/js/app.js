/* =========================================================================
   Shared UI runtime: icons, layout shell, formatters, charts, motion.
   No external dependencies — fully offline, Phase 1 static site.
   ========================================================================= */

(function (global) {
  'use strict';

  /* ---------------- Privacy-first analytics ----------------
     Cloudflare Web Analytics: free, no cookies, no stored IP addresses.
     Setup: Cloudflare dashboard → Web Analytics → Add a site → copy the
     token from the JS snippet (data-cf-beacon) and paste it below.
     Leave empty to disable. Local file:// previews are never tracked.
     Every page loads app.js, so one token covers the whole site. */
  var CF_BEACON_TOKEN = 'a3eb619fcdb0434db7e81ca023029a42';
  function analyticsEnabled() { return !!CF_BEACON_TOKEN; }
  if (analyticsEnabled() && location.protocol !== 'file:') {
    var beacon = document.createElement('script');
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.type = 'module'; // matches Cloudflare's official snippet
    beacon.defer = true;
    beacon.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_BEACON_TOKEN }));
    document.head.appendChild(beacon);
  }

  // Translation shorthand — i18n.js is loaded before this file.
  function I(s) { return global.I18N ? global.I18N.t(s) : s; }
  // Carry the active language in internal links so navigation never loses it.
  function navUrl(href) { return global.I18N ? global.I18N.localizeUrl(href) : href; }

  // Canonical path-style URL for a player profile. Falls back to the legacy
  // query URL only if neither SEO nor this helper's slugger is available.
  function playerHref(id) {
    var slug = String(id == null ? '' : id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return 'players/' + slug + '/';
  }

  /* ---------------- Basics ---------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getQuery(name) {
    return new URLSearchParams(location.search).get(name);
  }

  // The dated data-status note is only shown on the injury center landing
  // page. Every other page (including the home page) keeps the disclaimer but
  // drops the update date, per the site's editorial rule.
  function showDataDate() {
    var p = '';
    try { p = (location.pathname || '').toLowerCase(); } catch (e) {}
    if (/\/injuries\.html$/.test(p)) return true;
    return false;
  }
  function dataDateFootnote() {
    return showDataDate()
      ? I('COMPILED FROM PUBLIC REPORTS · UPDATED 2026-12-12 UTC · NOT LIVE')
      : I('COMPILED FROM PUBLIC REPORTS · NOT LIVE');
  }

  // Human-readable money. Chinese UI uses 万 / 亿 (e.g. 4892万, 1.5亿, 350万);
  // English keeps the standard $M / $B notation. This is the single source of
  // truth for every monetary value on the site.
  function trimNum(v, maxDec) {
    var s = Number(v).toFixed(maxDec);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function fmtMoney(n, digits) {
    if (n == null) return '—';
    var a = Math.abs(n);
    if (curLang() === 'zh') {
      if (a >= 1e8) return trimNum(n / 1e8, 1) + '亿';
      if (a >= 1e4) return trimNum(Math.round(n / 1e4), 0) + '万';
      return trimNum(n, 0);
    }
    var d = digits == null ? 1 : digits;
    if (a >= 1e9) return '$' + trimNum(n / 1e9, 2) + 'B';
    if (a >= 1e6) return '$' + (n / 1000000).toFixed(d) + 'M';
    if (a >= 1e3) return '$' + (n / 1000).toFixed(0) + 'K';
    return '$' + n;
  }
  // Chinese label for a raw dollar amount, always with the 元/亿美元 unit,
  // used where the unit should be explicit (chart tooltips, stat cards).
  function fmtMoneyFull(n, digits) {
    if (n == null) return '—';
    if (curLang() !== 'zh') return fmtMoney(n, digits);
    var a = Math.abs(n);
    if (a >= 1e8) return trimNum(n / 1e8, 1) + '亿美元';
    if (a >= 1e4) return trimNum(Math.round(n / 1e4), 0) + '万美元';
    return trimNum(n, 0) + '美元';
  }

  function fmtPct(n, digits) {
    if (n == null) return '—';
    return (n * 100).toFixed(digits == null ? 1 : digits) + '%';
  }

  function fmtNum(n, digits) {
    if (n == null) return '—';
    return Number(n).toFixed(digits == null ? 1 : digits);
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    // 中文界面统一「2026年12月12日」；英文保留 en-US 缩写（Dec 12, 2026）。
    // 用 UTC 取值，避免时区把日期整体挪到前一天。
    if (curLang() === 'zh') {
      return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }

  // 选秀顺位：中文「首轮第1顺位」，英文保留 “1st overall”。
  function fmtDraft(pick) {
    if (pick == null) return '—';
    if (curLang() !== 'zh') return pick;
    var m = String(pick).match(/^(\d+)(st|nd|rd|th)\s+overall$/i);
    return m ? ('首轮第' + m[1] + '顺位') : pick;
  }

  // 身高：数据存 “6-4”（英尺-英寸），中文界面换算为厘米。
  function fmtHeight(h) {
    if (!h) return '—';
    if (curLang() !== 'zh') return h;
    var m = String(h).match(/^(\d+)-(\d+)$/);
    if (!m) return h;
    var inches = parseInt(m[1], 10) * 12 + parseInt(m[2], 10);
    return Math.round(inches * 2.54) + '厘米';
  }

  // 体重：数据存磅（lbs），中文界面换算为公斤。
  function fmtWeight(w) {
    if (w == null) return '—';
    if (curLang() !== 'zh') return w + ' lbs';
    return Math.round(Number(w) * 0.4536) + '公斤';
  }

  function initials(name) {
    return String(name || '').split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
  }

  /* ---------------- Player name localisation ----------------
     DISPLAY RULE: surname only, in BOTH languages. Given names are dropped —
     "卢卡·东契奇" -> "东契奇", "Luka Doncic" -> "Doncic". This applies to every
     display path (tables, cards, charts, detail title, search results) because
     they all route through pname/zhName. Full names are still kept on the data
     objects for pmatch() search, so typing "Luka" or "卢卡" still finds him. */
  function curLang() {
    return global.I18N && global.I18N.lang === 'en' ? 'en' : 'zh';
  }
  /* ESPN feeds have no Chinese names; zh-names.js resolves any English name
     to a Chinese surname (exact dictionary + phonetic fallback). */
  function zhNames() { return global.ZH_NAMES || null; }
  // English family name: last token, generational suffixes removed so
  // "Jaren Jackson Jr." -> "Jackson" and "Luka Doncic" -> "Doncic".
  function lastNameEn(name) {
    var parts = String(name || '').replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, '').trim().split(/\s+/);
    return parts.length ? parts[parts.length - 1] : '';
  }
  // One canonical resolver: surname only, language-aware, string or object.
  function familyName(raw, shortZh) {
    raw = String(raw || '');
    if (!raw) return '';
    if (curLang() === 'zh') {
      if (shortZh) return shortZh;
      var Z = zhNames();
      return (Z && Z.toShort(raw)) || raw;
    }
    return lastNameEn(raw) || raw;
  }
  function zhName(name) { return familyName(name); }      // raw string in, surname out
  function zhShort(name) { return familyName(name); }
  function pname(p) {
    if (!p) return '';
    if (typeof p === 'string') return familyName(p);
    return familyName(p.name, p.shortZh);
  }
  function pshort(p) { return pname(p); }
  // Search should hit the FULL original names plus team code / Chinese team
  // name — deliberately not the surname-only display form.
  function pmatch(p, q) {
    if (!q) return true;
    var s = q.toLowerCase();
    if (!p) return false;
    var Z = zhNames();
    return String(p.name || '').toLowerCase().indexOf(s) >= 0
      || String(p.nameZh || '').indexOf(q) >= 0
      || String(p.shortZh || '').indexOf(q) >= 0
      || (curLang() === 'zh' && Z && (Z.toZh(p.name).indexOf(q) >= 0 || Z.toShort(p.name).indexOf(q) >= 0))
      || String(p.team || '').toLowerCase().indexOf(s) >= 0
      || String(teamName(p.team) || '').indexOf(q) >= 0;
  }

  /* ---------------- Team codes & positions ----------------
     zh shows the Chinese team / position name; en keeps the standard NBA codes. */
  var TEAM_ZH = {
    ATL: '老鹰', BOS: '凯尔特人', BKN: '篮网', CHA: '黄蜂', CHI: '公牛', CLE: '骑士',
    DAL: '独行侠', DEN: '掘金', DET: '活塞', GSW: '勇士', HOU: '火箭', IND: '步行者',
    LAC: '快船', LAL: '湖人', MEM: '灰熊', MIA: '热火', MIL: '雄鹿', MIN: '森林狼',
    NOP: '鹈鹕', NYK: '尼克斯', OKC: '雷霆', ORL: '魔术', PHI: '76人', PHX: '太阳',
    POR: '开拓者', SAC: '国王', SAS: '马刺', TOR: '猛龙', UTA: '爵士', WAS: '奇才',
    SEA: '超音速', NJN: '篮网', NOH: '鹈鹕', VAN: '灰熊', CHH: '黄蜂',
    // ESPN feed abbreviations (leagueInjuries / leaguePlayers) differ from the
    // curated seed codes above; map them so Chinese UI never leaks raw codes.
    GS: '勇士', NO: '鹈鹕', NY: '尼克斯', SA: '马刺', UTAH: '爵士', WSH: '奇才'
  };
  var POS_ZH = {
    PG: '控球后卫', SG: '得分后卫', SF: '小前锋', PF: '大前锋', C: '中锋',
    G: '后卫', F: '前锋', 'G-F': '锋卫', 'F-C': '前锋/中锋'
  };
  var POS_SHORT_ZH = { PG: '控卫', SG: '分卫', SF: '小前', PF: '大前', C: '中锋', G: '后卫', F: '前锋' };
  function teamName(code) {
    if (!code) return '—';
    if (curLang() !== 'zh') return code;
    return TEAM_ZH[code] || code;
  }
  function posName(pos) {
    if (!pos) return '—';
    if (curLang() !== 'zh') return pos;
    return POS_ZH[pos] || pos;
  }
  function posShort(pos) {
    if (!pos) return '—';
    if (curLang() !== 'zh') return pos;
    return POS_SHORT_ZH[pos] || posName(pos);
  }

  var STATUS = {
    OUT: 'var(--accent-rose)',
    DOUBTFUL: 'var(--accent-amber)',
    QUESTIONABLE: 'var(--accent-amber)',
    PROBABLE: 'var(--accent-cyan)',
    DAY_TO_DAY: 'var(--accent-blue)',
    HEALTHY: 'var(--accent-cyan)',
    ACTIVE: 'var(--accent-cyan)'
  };
  function statusColor(s) { return STATUS[s] || 'var(--text-tertiary)'; }
  function statusPill(s) {
    var raw = s || 'UNKNOWN';
    // The ZH dictionary holds the raw uppercase keys (OUT / QUESTIONABLE / DAY_TO_DAY ...).
    // The old .replace('_',' ') only replaced the FIRST underscore, turning DAY_TO_DAY
    // into "DAY TO_DAY" — no dictionary key, so English leaked into the Chinese UI.
    // Translate the raw value in zh; in en show a readable hyphenated label.
    var label = curLang() === 'zh' ? I(raw) : raw.replace(/_/g, '-');
    return '<span class="pill" style="--pill-color:' + statusColor(s) + '">' + esc(label) + '</span>';
  }

  var MODULE = {
    injury: 'var(--mod-injury)',
    transactions: 'var(--mod-transaction)',
    contracts: 'var(--mod-contract)',
    stats: 'var(--mod-stats)'
  };

  /* ---------------- Icons (lucide-style thin stroke) ---------------- */
  var PATHS = {
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22v-8h6v8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    gitBranch: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M6 9v6"/><circle cx="18" cy="18" r="3"/><path d="M18 9V8a3 3 0 0 0-3-3H9"/>',
    wallet: '<path d="M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h16a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h.01"/>',
    barChart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    columns: '<path d="M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M8 3v18M16 3v18M3 9h18"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    arrowUpRight: '<path d="M7 17 17 7M7 7h10v10"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    alert: '<path d="m10.3 3.9-8.2 14A2 2 0 0 0 3.8 21h16.4a2 2 0 0 0 1.7-3.1l-8.2-14a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    trendUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    external: '<path d="M15 3h6v6M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    filter: '<path d="M4 5h16M7 12h10M10 19h4"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.2v2.4M12 19.4v2.4M4.4 4.4l1.7 1.7M17.9 17.9l1.7 1.7M2.2 12h2.4M19.4 12h2.4M4.4 19.6l1.7-1.7M17.9 6.1l1.7-1.7"/>',
    moon: '<path d="M20.6 13.3A8.4 8.4 0 1 1 10.7 3.4a6.6 6.6 0 0 0 9.9 9.9z"/>'
  };

  function icon(name, size) {
    var s = size || 18;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || PATHS.info) + '</svg>';
  }

  function brandMark() {
    return '<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
      '<defs><linearGradient id="bg1" x1="0" y1="0" x2="32" y2="32">' +
        '<stop style="stop-color:var(--accent-cyan)"/><stop offset=".5" style="stop-color:var(--accent-blue)"/><stop offset="1" style="stop-color:var(--accent-violet)"/>' +
      '</linearGradient></defs>' +
      '<circle cx="16" cy="16" r="13" stroke="url(#bg1)" stroke-width="1.3" opacity=".5"/>' +
      '<ellipse cx="16" cy="16" rx="13" ry="5" stroke="url(#bg1)" stroke-width="1.3" transform="rotate(-35 16 16)" opacity=".9"/>' +
      '<ellipse cx="16" cy="16" rx="13" ry="5" stroke="url(#bg1)" stroke-width="1.3" transform="rotate(35 16 16)" opacity=".65"/>' +
      '<circle cx="16" cy="16" r="3" fill="url(#bg1)"/>' +
      '<circle cx="27" cy="10" r="1.5" style="fill:var(--accent-cyan)"/></svg>';
  }

  /* ---------------- Layout shell ---------------- */
  var NAV_ITEMS = [
    { href: 'index.html', label: 'Home', icon: 'home', key: 'home' },
    { href: 'players.html', label: 'Players', icon: 'users', key: 'players' },
    { href: 'injuries.html', label: 'Injuries', icon: 'activity', key: 'injuries' },
    { href: 'transactions.html', label: 'Transactions', icon: 'gitBranch', key: 'transactions' },
    { href: 'contracts.html', label: 'Contracts', icon: 'wallet', key: 'contracts' },
    { href: 'stats.html', label: 'Data', icon: 'barChart', key: 'stats' },
    { href: 'compare.html', label: 'Compare', icon: 'columns', key: 'compare' }
  ];
  // Labels stay as source (English) keys; translate at render time so a
  // language switch / bfcache restore can never leave stale nav text.

  function currentKey() {
    var path = location.pathname || '';
    // Path-style player pages: /players/<slug>/ — highlight Players and show
    // the back button, same as the legacy player.html?id= pages.
    if (/\/players\/[^/]+\/?$/.test(path)) return 'players';
    var page = path.split('/').pop() || 'index.html';
    if (page === 'index.html' || page === '') return 'home';
    if (page.indexOf('player.html') === 0 || page.indexOf('players.html') === 0) return 'players';
    var found = NAV_ITEMS.filter(function (i) { return page.indexOf(i.href) === 0; })[0];
    return found ? found.key : '';
  }

  // First-level pages are the tab targets; everything else (player detail,
  // about / methodology / disclaimer / privacy / cookies / contact) is a
  // second-level page and gets a back button in the top-left of the nav.
  var TOP_LEVEL = ['index.html', 'players.html', 'injuries.html', 'transactions.html', 'contracts.html', 'stats.html', 'compare.html', ''];
  function isMobileViewport() {
    return !!(global.matchMedia && global.matchMedia('(max-width: 760px), (pointer: coarse)').matches);
  }
  function isSubPage() {
    var path = location.pathname || '';
    if (/\/players\/[^/]+\/?$/.test(path)) return true;
    var page = path.split('/').pop() || 'index.html';
    return TOP_LEVEL.indexOf(page) === -1;
  }
  // Full app feel on phones: EVERY page gets a top-left back button (including
  // the five bottom-tab destinations and Home), so navigation never depends on
  // the browser's back gesture. Desktop keeps the back button on sub-pages only.
  function showBackButton() {
    return isMobileViewport() || isSubPage();
  }

  function renderShell() {
    var key = currentKey();

    var navEl = $('#site-nav');
    if (navEl) {
      navEl.innerHTML =
        '<nav class="nav" id="topnav"><div class="nav-inner">' +
          (showBackButton() ? '<button class="nav-back" id="nav-back" aria-label="' + I('Back') + '">' + icon('arrowLeft', 18) + '<span data-i18n="Back">' + I('Back') + '</span></button>' : '') +
          '<a href="index.html" class="brand">' + brandMark() +
            '<span class="brand-name">PLAYER<span>HUB</span></span><span class="brand-tag">BETA</span></a>' +
          '<div class="nav-links">' +
            NAV_ITEMS.map(function (i) {
              return '<a href="' + i.href + '" class="nav-link' + (key === i.key ? ' active' : '') + '">' + icon(i.icon, 15) + I(i.label) + '</a>';
            }).join('') +
          '</div>' +
          '<div class="nav-actions">' +
            '<span id="lang-slot"></span>' +
            '<button class="icon-btn" id="search-trigger" aria-label="Open search">' + icon('search', 17) + '</button>' +
            '<button class="icon-btn menu-btn" id="menu-trigger" aria-label="Open menu">' + icon('menu', 18) + '</button>' +
          '</div>' +
        '</div></nav>' +
        '<div class="drawer-backdrop" id="drawer-backdrop"></div>' +
        '<aside class="drawer" id="drawer" aria-label="Mobile navigation">' +
          '<div class="drawer-head"><span class="brand-name">PLAYER<span>HUB</span></span><button class="icon-btn" id="drawer-close" aria-label="Close menu">' + icon('x', 17) + '</button></div>' +
          '<div class="drawer-links">' +
            NAV_ITEMS.map(function (i) {
              return '<a href="' + i.href + '" class="drawer-link' + (key === i.key ? ' active' : '') + '">' + icon(i.icon, 17) + I(i.label) + '</a>';
            }).join('') +
          '</div>' +
          '<div class="drawer-section">' + I('Information') + '</div>' +
          '<div class="drawer-links">' +
            '<a href="about.html" class="drawer-link">' + icon('info', 17) + I('About') + '</a>' +
            '<a href="methodology.html" class="drawer-link">' + icon('fileText', 17) + I('Methodology') + '</a>' +
            '<a href="contact.html" class="drawer-link">' + icon('mail', 17) + I('Contact') + '</a>' +
          '</div>' +
          '<div class="drawer-section">' + I('Language') + '</div>' +
          '<div id="drawer-lang-slot" style="padding:0 8px"></div>' +
        '</aside>' +
        '<div class="search-overlay" id="search-overlay"><div class="search-modal">' +
          '<div class="search-modal-input">' + icon('search', 18) + '<input id="global-search" type="text" placeholder="' + I('Search players by name or team...') + '" autocomplete="off" aria-label="Search players"/>' +
          '<button class="icon-btn" id="search-close" aria-label="Close search" style="border:0">' + icon('x', 16) + '</button></div>' +
          '<div class="search-results" id="search-results"></div>' +
          '<div class="search-foot"><span>' + I('↑↓ NAVIGATE') + '</span><span>' + I('↵ OPEN') + '</span><span>' + I('ESC CLOSE') + '</span><span style="margin-left:auto">' + I('SAMPLE DATA') + '</span></div>' +
        '</div></div>';
    }

    var footerEl = $('#site-footer');
    if (footerEl) {
      footerEl.innerHTML =
        '<footer class="footer"><div class="container">' +
          '<div class="footer-grid">' +
            '<div class="footer-brand"><div class="brand">' + brandMark() + '<span class="brand-name">PLAYER<span>HUB</span></span></div>' +
              '<p>' + I('A structured data terminal for NBA players. Injuries, transactions, contracts and career production — connected in one profile.') + '</p></div>' +
            '<div class="footer-links">' +
              '<a href="players.html">' + I('All players') + '</a><a href="injuries.html">' + I('Injury center') + '</a><a href="transactions.html">' + I('Transactions') + '</a><a href="contracts.html">' + I('Contracts') + '</a><a href="stats.html">' + I('Data') + '</a><a href="compare.html">' + I('Compare players') + '</a>' +
            '</div>' +
            '<div class="footer-links">' +
              '<a href="about.html">' + I('About') + '</a><a href="methodology.html">' + I('Methodology') + '</a><a href="disclaimer.html">' + I('Disclaimer') + '</a><a href="privacy.html">' + I('Privacy policy') + '</a><a href="cookies.html">' + I('Cookie policy') + '</a>' +
            '</div>' +
            '<div class="footer-links">' +
              '<a href="contact.html">' + I('Data corrections') + '</a><a href="about.html">' + I('Data sources') + '</a>' +
            '</div>' +
          '</div>' +
          '<div class="footer-disclaimer">' +
            I('"All data on this site is provided for informational purposes only and is compiled from public sources. Injury, transaction, contract and statistical information may be delayed, incomplete or inaccurate. Contract figures are not official documents. Nothing on this site constitutes medical, financial, betting, or professional advice. This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player."') +
          '</div>' +
          '<div class="footer-bottom"><span>© 2026 PLAYER HUB · ' + I('INDEPENDENT DATA PROJECT') + '</span>' +
            '<span class="status-live"><i></i> <span id="footer-data-status">' + dataDateFootnote() + '</span></span>' +
            '<button type="button" id="analytics-opt-toggle" class="footer-opt" aria-pressed="false" title="' + I('Analytics: On') + '">' +
              '<span id="analytics-opt-label">' + I('Analytics: On') + '</span></button></div>' +
        '</div></footer>';
    }

    // App-style bottom tab bar for touch devices (shown via CSS on small
    // screens). The five destinations are HARD-CODED here (not derived via a
    // filter that can silently drop an item) so the bar is ALWAYS exactly five
    // buttons: Home / Players / Injuries / Data / Transactions. Compare and
    // Contracts stay in the top nav + drawer.
    function bottomTabs() {
      return [
        { key: 'home', href: 'index.html', label: 'Home', icon: 'home' },
        { key: 'players', href: 'players.html', label: 'Players', icon: 'users' },
        { key: 'injuries', href: 'injuries.html', label: 'Injuries', icon: 'activity' },
        { key: 'stats', href: 'stats.html', label: 'Data', icon: 'barChart' },
        { key: 'transactions', href: 'transactions.html', label: 'Transactions', icon: 'gitBranch' }
      ];
    }
    function buildBottomNav(activeKey) {
      return '<nav class="bottom-nav" aria-label="' + I('Primary') + '">' +
        bottomTabs().map(function (item) {
          var isActive = activeKey === item.key;
          return '<a href="' + navUrl(item.href) + '" class="tab' + (isActive ? ' active' : '') + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
            '<span class="tab-ico">' + icon(item.icon, 21) + '</span>' +
            '<span class="tab-lbl">' + I(item.label) + '</span>' +
          '</a>';
        }).join('') +
      '</nav>';
    }
    var tabHost = $('#bottom-tabs');
    if (!tabHost) {
      tabHost = document.createElement('div');
      tabHost.id = 'bottom-tabs';
      document.body.appendChild(tabHost);
    }
    tabHost.innerHTML = buildBottomNav(key);
  }

  /* ---------------- Theme (dark only) ----------------
     This build intentionally ships a single dark theme. The toggle has been
     removed; applyTheme/currentTheme remain as no-ops for backward compat. */
  var THEME_KEY = 'pi-theme';

  function currentTheme() { return 'dark'; }

  function applyTheme() {
    // Force dark: strip any light theme attribute and stale preference.
    document.documentElement.removeAttribute('data-theme');
    try { localStorage.removeItem(THEME_KEY); } catch (e) {}
  }

  function initTheme() {
    // Always dark, regardless of any previously stored preference.
    document.documentElement.removeAttribute('data-theme');
    try { localStorage.removeItem(THEME_KEY); } catch (e) {}
  }

  function initNav() {
    var nav = $('#topnav');
    var onScroll = function () { if (nav) nav.classList.toggle('scrolled', window.scrollY > 16); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* Keep the mobile tab bar glued to the viewport bottom on every mobile
       engine. Adaptive browsers (iOS Safari, some Android WebViews) detach a
       position:fixed bar mid-scroll or drop a button after a DOM mutation. This
       watchdog (a) re-builds the bar if it is missing or has fewer than five
       buttons, and (b) re-pins it when its bottom drifts off the viewport.
       rAF-throttled and display-guarded so desktop (bar hidden) pays no cost. */
    if (global.requestAnimationFrame) {
      var pinPending = false;
      var appKey = currentKey();
      var pinBar = function () {
        pinPending = false;
        var host = $('#bottom-tabs');
        if (!host || window.getComputedStyle(host).display === 'none') return;
        var nav = host.querySelector('.bottom-nav');
        // (a) Missing or damaged bar (e.g. an overlay script replaced innerHTML
        // with fewer than five buttons) — rebuild from the hard-coded list.
        if (!nav || nav.querySelectorAll('.tab').length !== 5) {
          host.innerHTML = buildBottomNav(appKey);
          nav = host.querySelector('.bottom-nav');
        }
        if (!nav) return;
        // (b) Unconditionally re-pin on every rAF during scroll/touch. Mobile
        // browsers can visually hide or shift a fixed compositing layer without
        // a stable bounding rect (especially on long player profiles), so a
        // drift-only check misses it. Re-asserting the same values is cheap and
        // idempotent, and guarantees the bar never detaches or disappears.
        nav.style.setProperty('bottom', '0px', 'important');
        nav.style.setProperty('position', 'fixed', 'important');
        nav.style.setProperty('transform', 'none', 'important');
        nav.style.setProperty('visibility', 'visible', 'important');
        nav.style.setProperty('opacity', '1', 'important');
        var hostStyle = host.style;
        if (hostStyle.position !== 'fixed' || hostStyle.bottom !== '0px') {
          hostStyle.setProperty('position', 'fixed', 'important');
          hostStyle.setProperty('bottom', '0px', 'important');
          hostStyle.setProperty('visibility', 'visible', 'important');
          hostStyle.setProperty('opacity', '1', 'important');
        }
      };
      var queuePin = function () {
        if (pinPending) return;
        pinPending = true;
        global.requestAnimationFrame(pinBar);
      };
      window.addEventListener('scroll', queuePin, { passive: true });
      window.addEventListener('touchmove', queuePin, { passive: true });
      window.addEventListener('touchstart', queuePin, { passive: true });
      window.addEventListener('resize', pinBar, { passive: true });
      if (global.visualViewport) {
        global.visualViewport.addEventListener('resize', pinBar);
        global.visualViewport.addEventListener('scroll', queuePin);
      }
      // Run once at startup so any damage from earlier scripts is repaired.
      global.requestAnimationFrame(pinBar);
    }

    var backBtn = $('#nav-back');
    if (backBtn) backBtn.addEventListener('click', function () {
      if (window.history.length > 1) window.history.back();
      else location.href = navUrl('index.html');
    });

    var drawer = $('#drawer');
    var backdrop = $('#drawer-backdrop');
    function closeDrawer() { if (drawer) drawer.classList.remove('open'); if (backdrop) backdrop.classList.remove('open'); }
    var menuBtn = $('#menu-trigger');
    if (menuBtn) menuBtn.addEventListener('click', function () { drawer.classList.add('open'); backdrop.classList.add('open'); });
    if (backdrop) backdrop.addEventListener('click', closeDrawer);
    var closeBtn = $('#drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

    // Global search overlay
    var overlay = $('#search-overlay');
    var input = $('#global-search');
    var results = $('#search-results');
    var focusIdx = 0;
    var matches = [];

    function renderResults() {
      var q = (input.value || '').trim();
      matches = global.MOCK_DATA.players.filter(function (p) {
        return pmatch(p, q);
      }).slice(0, 8);
      focusIdx = 0;
      if (!matches.length) {
        results.innerHTML = '<div class="search-empty">' + I('No players match that query.') + '</div>';
        return;
      }
      results.innerHTML = matches.map(function (p, i) {
        var profileHref = playerHref(p.id);
        return '<a class="search-result' + (i === 0 ? ' focused' : '') + '" href="' + profileHref + '">' +
          '<span class="sr-av">' + esc(initials(p.name)) + '</span>' +
          '<span><span class="sr-name">' + esc(pname(p)) + '</span><br><span class="sr-meta">' + esc(teamName(p.team)) + ' · ' + esc(posName(p.position)) + ' · ' + fmtMoney(p.currentSalary) + '</span></span>' +
          '<span class="sr-arrow">' + icon('arrowUpRight', 14) + '</span></a>';
      }).join('');
    }

    function openSearch() { overlay.classList.add('open'); input.value = ''; renderResults(); setTimeout(function () { input.focus(); }, 60); }
    function closeSearch() { overlay.classList.remove('open'); }

    var searchBtn = $('#search-trigger');
    if (searchBtn) searchBtn.addEventListener('click', openSearch);
    if ($('#search-close')) $('#search-close').addEventListener('click', closeSearch);
    if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSearch(); });
    if (input) input.addEventListener('input', renderResults);
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && !overlay.classList.contains('open')) { e.preventDefault(); openSearch(); }
      if (e.key === 'Escape') { closeSearch(); closeDrawer(); }
      if (overlay.classList.contains('open') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        if (!matches.length) return;
        focusIdx = (focusIdx + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        $$('.search-result', results).forEach(function (el, i) { el.classList.toggle('focused', i === focusIdx); });
      }
      if (overlay.classList.contains('open') && e.key === 'Enter' && matches.length) {
        location.href = navUrl(playerHref(matches[focusIdx].id));
      }
    });
  }

  /* ---------------- Motion ---------------- */
  var revealObserver = null;
  function observeElements(els) {
    if (!revealObserver) return;
    (els || []).forEach(function (el) { revealObserver.observe(el); });
  }

  function initMotion() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var observer = revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var delay = parseInt(el.getAttribute('data-delay') || '0', 10);
        setTimeout(function () {
          el.classList.add('in');
          if (el.classList.contains('count-up')) animateCount(el);
          if (el.classList.contains('bar-fill')) el.style.width = (el.getAttribute('data-width') || '0') + '%';
        }, reduce ? 0 : delay);
        observer.unobserve(el);
      });
    }, { threshold: 0, rootMargin: '0px' });

    $$('.reveal, .draw-path, .count-up, .bar-fill').forEach(function (el) { observer.observe(el); });

    function animateCount(el) {
      var target = parseFloat(el.getAttribute('data-count') || '0');
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var prefix = el.getAttribute('data-prefix') || '';
      var suffix = el.getAttribute('data-suffix') || '';
      var isMoney = el.getAttribute('data-money') === '1';
      // For money values, data-money-count holds the raw dollar amount so a
      // Chinese UI can render 万/亿 while an English UI keeps $M/$B.
      var rawMoney = parseFloat(el.getAttribute('data-money-count') || '0');
      // progress goes 0 -> 1; money formats rawMoney*progress, others target*progress.
      function displayAt(progress) {
        if (isMoney) return fmtMoney(rawMoney * progress, decimals);
        return prefix + (target * progress).toFixed(decimals) + suffix;
      }
      el.__displayMoney = function () { el.textContent = displayAt(1); };
      if (reduce) { el.textContent = displayAt(1); return; }
      var start = performance.now(), dur = 600;
      function tick(now) {
        var p = Math.min(1, (now - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = displayAt(eased);
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
  }

  /* ---------------- Charts (SVG, no external lib) ---------------- */
  function linePath(values, x0, y0, w, h, min, max) {
    var span = max - min || 1;
    return values.map(function (v, i) {
      var x = x0 + (w * i) / Math.max(1, values.length - 1);
      var y = y0 + h - ((v - min) / span) * h;
      return (i ? 'L' : 'M') + x.toFixed(2) + ',' + y.toFixed(2);
    }).join(' ');
  }

  function sparkline(values, opts) {
    var o = opts || {};
    var color = o.color || 'var(--accent-cyan)';
    var w = 120, h = 42, pad = 3;
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var rng = max - min || 1;
    var pts = values.map(function (v, i) {
      return [pad + (w - pad * 2) * i / Math.max(1, values.length - 1), h - pad - ((v - min) / rng) * (h - pad * 2)];
    });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var area = d + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + h + ' L' + pts[0][0].toFixed(1) + ',' + h + ' Z';
    var id = 'sp' + Math.random().toString(36).slice(2, 8);
    var last = pts[pts.length - 1];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'px" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + id + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.4" fill="' + color + '"/></svg>';
  }

  /** Multi-series line chart. series: [{name,color,values}], labels: [] */
  function lineChart(series, labels, opts) {
    var o = opts || {};
    var w = 760, h = 280, ml = 44, mr = 16, mt = 18, mb = 34;
    var iw = w - ml - mr, ih = h - mt - mb;
    var all = series.reduce(function (a, s) { return a.concat(s.values); }, []);
    var min = o.min != null ? o.min : Math.min.apply(null, all);
    var max = o.max != null ? o.max : Math.max.apply(null, all);
    var pad = (max - min) * 0.18 || 1;
    min = Math.max(0, min - pad); max = max + pad;
    var span = max - min || 1;
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var y = mt + ih * g / 4;
      grid += '<line x1="' + ml + '" y1="' + y + '" x2="' + (w - mr) + '" y2="' + y + '"/>';
      grid += '<text x="' + (ml - 10) + '" y="' + (y + 3) + '" text-anchor="end">' + (max - span * g / 4).toFixed(o.decimals == null ? 0 : o.decimals) + '</text>';
    }
    var xlabels = labels.map(function (l, i) {
      var x = ml + iw * i / Math.max(1, labels.length - 1);
      return '<text x="' + x + '" y="' + (h - 10) + '" text-anchor="middle">' + esc(l) + '</text>';
    }).join('');
    var paths = series.map(function (s, si) {
      var d = linePath(s.values, ml, mt, iw, ih, min, max);
      var area = d + ' L' + (ml + iw) + ',' + (mt + ih) + ' L' + ml + ',' + (mt + ih) + ' Z';
      var gid = 'lg' + Math.random().toString(36).slice(2, 7);
      var dots = s.values.map(function (v, i) {
        var x = ml + iw * i / Math.max(1, s.values.length - 1);
        var y = mt + ih - ((v - min) / span) * ih;
        return '<circle class="lg-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3" fill="var(--bg-node)" stroke="' + s.color + '" stroke-width="1.6" data-tip="' + esc(s.name + ' · ' + (labels[i] || '') + ': ' + v.toFixed(1)) + '"/>';
      }).join('');
      return '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + s.color + '" stop-opacity="' + (si === 0 ? 0.18 : 0.07) + '"/><stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient></defs>' +
        (si === 0 ? '<path d="' + area + '" fill="url(#' + gid + ')"/>' : '') +
        '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' + dots;
    }).join('');
    return '<div class="chart-box"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Line chart">' +
      '<g class="chart-grid">' + grid + '</g><g class="chart-axis">' + xlabels + '</g>' + paths + '</svg></div>';
  }

  /** Vertical bar chart. items: [{label, value, color}] */
  function barChart(items, opts) {
    var o = opts || {};
    var w = 760, h = 260, ml = 44, mr = 12, mt = 16, mb = 34;
    var iw = w - ml - mr, ih = h - mt - mb;
    var max = Math.max.apply(null, items.map(function (i) { return i.value; })) * 1.15 || 1;
    var bw = iw / items.length * 0.58;
    var moneyAx = o.money === true && curLang() === 'zh';
    function axisTxt(scaled) {
      if (moneyAx) return fmtMoney(scaled * 1e6, 0);
      return scaled.toFixed(o.decimals == null ? 0 : o.decimals);
    }
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var y = mt + ih * g / 4;
      grid += '<line x1="' + ml + '" y1="' + y + '" x2="' + (w - mr) + '" y2="' + y + '"/>';
      grid += '<text x="' + (ml - 10) + '" y="' + (y + 3) + '" text-anchor="end">' + axisTxt(max - max * g / 4) + '</text>';
    }
    // Money charts receive values already scaled by the caller (÷1e6 in USD
    // millions). For a Chinese UI, render the tooltip in 万/亿 by converting
    // the scaled value back to raw dollars (×1e6) and formatting with fmtMoney.
    function tipValue(it) {
      if (moneyAx) return fmtMoneyFull(it.value * 1e6, 0);
      return (o.prefix || '') + it.value.toFixed(o.decimals == null ? 1 : o.decimals);
    }
    var bars = items.map(function (it, i) {
      var colW = iw / items.length;
      var x = ml + colW * i + (colW - bw) / 2;
      var bh = (it.value / max) * ih;
      var y = mt + ih - bh;
      var color = it.color || 'var(--accent-cyan)';
      var gid = 'bg' + Math.random().toString(36).slice(2, 7);
      var tip = esc(it.tip != null ? it.tip : (it.tipLabel || it.label) + ': ' + tipValue(it));
      // Transparent full-column hit area. Bars are narrow once 10+ seasons are
      // packed into the viewBox, so the whole column (bar + empty headroom +
      // axis label) carries the tooltip and is easy to hover. data-tip-bar
      // points at the visible bar so the tooltip can hug the bar's top edge.
      var barId = 'bar-' + gid;
      var hit = '<rect class="chart-hit" x="' + (ml + colW * i).toFixed(1) + '" y="' + mt + '" width="' + colW.toFixed(1) + '" height="' + (ih + mb) + '" fill="transparent" pointer-events="all" data-tip="' + tip + '" data-tip-bar="' + barId + '"/>';
      var lblRaw = String(it.label);
      var lbl = (o.labelMax && lblRaw.length > o.labelMax) ? lblRaw.slice(0, o.labelMax - 1) + '…' : lblRaw;
      return '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + color + '" stop-opacity=".95"/><stop offset="1" stop-color="' + color + '" stop-opacity=".35"/></linearGradient></defs>' +
        '<rect id="' + barId + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="4" fill="url(#' + gid + ')" pointer-events="none"/>' +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle">' + esc(lbl) + '</text>' +
        hit;
    }).join('');
    // Rebuild grid with money-aware axis labels.
    return '<div class="chart-box"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Bar chart">' +
      '<g class="chart-grid">' + grid + '</g><g class="chart-axis">' + bars + '</g></svg></div>';
  }

  /** Radar chart. axes: ['PTS',...], datasets: [{name,color,values}] (0-100 normalized) */
  function radarChart(axes, datasets) {
    var cx = 360 / 2, cy = 300 / 2 + 4, R = 108;
    var n = axes.length;
    function pt(i, r) {
      var a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    }
    var rings = '';
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      var p = axes.map(function (_, i) { return pt(i, R * f).map(function (v) { return v.toFixed(1); }).join(','); }).join(' ');
      rings += '<polygon points="' + p + '" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>';
    });
    var spokes = axes.map(function (_, i) {
      var p = pt(i, R);
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(255,255,255,0.07)"/>';
    }).join('');
    var polys = datasets.map(function (d) {
      var p = d.values.map(function (v, i) { return pt(i, R * Math.max(0.04, Math.min(1, v / 100))).map(function (x) { return x.toFixed(1); }).join(','); }).join(' ');
      return '<polygon points="' + p + '" fill="' + d.color + '" fill-opacity="0.12" stroke="' + d.color + '" stroke-width="2" stroke-linejoin="round"/>' +
        d.values.map(function (v, i) { var q = pt(i, R * Math.max(0.04, Math.min(1, v / 100))); return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="2.4" fill="' + d.color + '"/>'; }).join('');
    }).join('');
    var labels = axes.map(function (a, i) {
      var p = pt(i, R + 22);
      return '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 3).toFixed(1) + '" text-anchor="middle">' + esc(a) + '</text>';
    }).join('');
    return '<div class="chart-box"><svg viewBox="0 0 360 300" role="img" aria-label="Radar chart" style="max-width:420px;margin:0 auto">' +
      '<g class="chart-axis">' + rings + spokes + labels + '</g>' + polys + '</svg></div>';
  }

  function legend(series) {
    return '<div class="chart-legend">' + series.map(function (s) {
      return '<span class="legend-item"><i style="--legend-color:' + s.color + '"></i>' + esc(s.name) + '</span>';
    }).join('') + '</div>';
  }

  /* ---------------- Small components ---------------- */
  function notice(text, type) {
    return '<div class="notice ' + (type || '') + '">' + icon(type === 'amber' ? 'alert' : 'info', 16) + '<span>' + text + '</span></div>';
  }

  function emptyState(title, text) {
    return '<div class="empty-state">' + icon('layers', 48) + '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  /* Async data states. Pages render their numbers only after the snapshot is
     ready; until then these placeholders replace would-be "0" / blank panels
     with an explicit, localized loading indicator. On failure they show a
     clear error instead of leaving a misleading zero on screen. */
  function loadingMarkup(text) {
    return '<div class="data-loading" role="status" aria-live="polite">' +
      '<span class="data-loading-spinner" aria-hidden="true"></span>' +
      '<span class="data-loading-text">' + esc(text || I('Loading...')) + '</span></div>';
  }
  function loadErrorMarkup(text) {
    return '<div class="data-loading data-loading-error" role="alert">' +
      icon('alert', 26) +
      '<span class="data-loading-text">' + esc(text || I('Could not load data. Please refresh the page.')) + '</span></div>';
  }
  function _asyncStateMarkup(inner, tagName) {
    // A <tbody>/<thead> can only hold rows; wrap the placeholder in a single
    // full-width cell so the markup stays valid and the spinner is centered.
    var tag = String(tagName || '').toUpperCase();
    if (tag === 'TBODY' || tag === 'THEAD' || tag === 'TR') {
      return '<tr><td colspan="99">' + inner + '</td></tr>';
    }
    return inner;
  }
  // Small inline count labels get a compact text-only state, not a big spinner.
  function _isCompact(target) {
    return !!(target.classList && (target.classList.contains('result-count') || target.classList.contains('filter-count')));
  }
  function _stateMarkup(target, text, isError) {
    if (_isCompact(target)) {
      return '<span class="data-loading-inline' + (isError ? ' is-error' : '') + '">' +
        esc(isError ? (text || I('Data unavailable')) : (text || I('Loading...'))) + '</span>';
    }
    return isError ? loadErrorMarkup(text) : loadingMarkup(text);
  }
  function _resolveTargets(el) {
    var list = Array.isArray(el) ? el : [el];
    return list.map(function (x) { return typeof x === 'string' ? $(x) : x; }).filter(Boolean);
  }
  function showLoading(el, text) {
    _resolveTargets(el).forEach(function (target) {
      target.innerHTML = _asyncStateMarkup(_stateMarkup(target, text, false), target.tagName);
    });
  }
  function showLoadError(el, text) {
    _resolveTargets(el).forEach(function (target) {
      target.innerHTML = _asyncStateMarkup(_stateMarkup(target, text, true), target.tagName);
    });
  }

  function breadcrumb(items) {
    return '<div class="breadcrumb">' + items.map(function (it, i) {
      var seg = it.href ? '<a href="' + navUrl(it.href) + '">' + esc(it.label) + '</a>' : '<span>' + esc(it.label) + '</span>';
      return (i ? icon('chevronRight', 12) : '') + seg;
    }).join('') + '</div>';
  }

  function adSlot() {
    /* Phase 1: empty placeholder container only. No ad scripts loaded. */
    return '<div class="ad-slot" aria-hidden="true">AD SLOT · RESERVED</div>';
  }

  function sortTable(table, colIndex, numeric) {
    var tbody = table.querySelector('tbody');
    var rows = Array.prototype.slice.call(tbody.rows);
    var ths = table.querySelectorAll('thead th');
    var asc = !ths[colIndex].classList.contains('asc');
    Array.prototype.forEach.call(ths, function (th) {
      th.classList.remove('sorted', 'asc');
      // Reset every header arrow to the neutral downward state.
      var ind = th.querySelector('.sort-ind');
      if (ind) ind.textContent = '↓';
    });
    ths[colIndex].classList.add('sorted');
    if (asc) ths[colIndex].classList.add('asc');
    // Active column arrow follows direction: ascending = up, descending = down.
    var curInd = ths[colIndex].querySelector('.sort-ind');
    if (curInd) curInd.textContent = asc ? '↑' : '↓';
    rows.sort(function (a, b) {
      var av = a.cells[colIndex].getAttribute('data-val') || a.cells[colIndex].textContent.trim();
      var bv = b.cells[colIndex].getAttribute('data-val') || b.cells[colIndex].textContent.trim();
      if (numeric) return (parseFloat(av) - parseFloat(bv)) * (asc ? 1 : -1);
      return String(av).localeCompare(String(bv)) * (asc ? 1 : -1);
    });
    rows.forEach(function (r) { tbody.appendChild(r); });
  }

  function initTableSort() {
    $$('table.data-table').forEach(function (table) {
      $$('thead th', table).forEach(function (th, idx) {
        if (th.classList.contains('no-sort')) return;
        // Idempotent: this is called from boot() and again from per-page render().
        // Without this guard a late boot() appends a second arrow to the same th.
        if (th.querySelector('.sort-ind')) return;
        // Single downward arrow. If the header wraps its label in .th-lbl,
        // attach the arrow there so CSS can pin it to the label's right edge.
        var host = th.querySelector('.th-lbl') || th;
        host.insertAdjacentHTML('beforeend', '<span class="sort-ind">↓</span>');
        th.addEventListener('click', function () { sortTable(table, idx, th.classList.contains('num')); });
      });
    });
  }

  function initTooltips() {
    var tip = document.createElement('div');
    tip.className = 'chart-tip';
    document.body.appendChild(tip);
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest('[data-tip]');
      if (!t) return;
      tip.textContent = t.getAttribute('data-tip');
      tip.classList.add('show');
      // data-tip-bar lets a wide hit area report the real bar, so the tooltip
      // hugs the top edge of the drawn column instead of the hover region.
      var anchor = t;
      var barId = t.getAttribute('data-tip-bar');
      if (barId) {
        var be = document.getElementById(barId);
        if (be) anchor = be;
      }
      var r = anchor.getBoundingClientRect();
      // Measure the real box (money strings can be wider than estimated).
      var tr = tip.getBoundingClientRect();
      var tw = tr.width || 200, th = tr.height || 32, gap = 4;
      var left = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
      // Sit right on top of the bar; flip below only when there is no room above.
      var top = r.top - th - gap;
      if (top < 8) top = Math.min(window.innerHeight - th - 8, r.bottom + gap);
      tip.style.left = left + 'px';
      tip.style.top = Math.max(8, top) + 'px';
    });
    document.addEventListener('mouseout', function (e) {
      if (e.target.closest('[data-tip]')) tip.classList.remove('show');
    });
  }

  /* ---------------- Custom select (progressive enhancement) ----------------
     Native <select> stays in the DOM as the data + event source, so every page's
     existing `sel.value` / `change` logic keeps working untouched. We only swap
     its visible surface for a themed trigger + panel. */
  var cselPanel = null;
  var cselOpenWrap = null, cselOpenBtn = null, cselOpenSel = null;

  function cselGetPanel() {
    if (cselPanel) return cselPanel;
    cselPanel = document.createElement('div');
    cselPanel.className = 'cselect-panel';
    cselPanel.setAttribute('role', 'listbox');
    document.body.appendChild(cselPanel);
    cselPanel.addEventListener('click', function (e) {
      var opt = e.target.closest ? e.target.closest('.cselect-option') : null;
      if (!opt || !cselOpenSel) return;
      var idx = parseInt(opt.getAttribute('data-index'), 10);
      if (isNaN(idx)) return;
      cselOpenSel.selectedIndex = idx;
      cselOpenSel.dispatchEvent(new Event('change', { bubbles: true }));
      cselClose();
    });
    cselPanel.addEventListener('keydown', cselPanelKey);
    return cselPanel;
  }

  function cselSyncLabel(wrap, sel) {
    var label = wrap.querySelector('.cselect-label');
    if (!label) return;
    var o = sel.options[sel.selectedIndex];
    label.textContent = o ? o.textContent : '—';
  }

  function cselBuild(panel, sel) {
    var html = '';
    for (var i = 0; i < sel.options.length; i++) {
      var o = sel.options[i];
      var on = i === sel.selectedIndex;
      html += '<button type="button" class="cselect-option' + (on ? ' is-selected' : '') +
        '" data-index="' + i + '" role="option" aria-selected="' + on + '">' +
        '<span>' + esc(o.textContent) + '</span>' +
        (on ? '<span class="cselect-check">' + icon('check', 13) + '</span>' : '') +
        '</button>';
    }
    panel.innerHTML = html || '<div style="padding:10px;font-size:12px;color:var(--text-tertiary)">No options</div>';
  }

  function cselPlace(btn) {
    var panel = cselGetPanel();
    var r = btn.getBoundingClientRect();
    panel.style.minWidth = r.width + 'px';
    panel.style.left = r.left + 'px';
    panel.style.top = (r.bottom + 6) + 'px';
    var pr = panel.getBoundingClientRect();
    if (pr.bottom > window.innerHeight - 8 && r.top > pr.height + 8) {
      panel.style.top = (r.top - pr.height - 6) + 'px';
    }
    if (pr.right > window.innerWidth - 8) {
      panel.style.left = Math.max(8, window.innerWidth - pr.width - 8) + 'px';
    }
  }

  function cselOpen(wrap, btn, sel) {
    if (cselOpenWrap === wrap) { cselClose(); return; }
    cselClose();
    var panel = cselGetPanel();
    cselBuild(panel, sel);
    panel.style.display = 'block';
    cselPlace(btn);
    wrap.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    cselOpenWrap = wrap; cselOpenBtn = btn; cselOpenSel = sel;

    var cur = panel.querySelector('.cselect-option.is-selected') || panel.querySelector('.cselect-option');
    if (cur) cur.focus();

    document.addEventListener('mousedown', cselOutside, true);
    window.addEventListener('scroll', cselOnScroll, true);
    window.addEventListener('resize', cselClose);
  }

  function cselClose() {
    if (!cselOpenWrap) return;
    cselOpenWrap.classList.remove('is-open');
    if (cselOpenBtn) cselOpenBtn.setAttribute('aria-expanded', 'false');
    if (cselPanel) cselPanel.style.display = 'none';
    cselOpenWrap = null; cselOpenBtn = null; cselOpenSel = null;
    document.removeEventListener('mousedown', cselOutside, true);
    window.removeEventListener('scroll', cselOnScroll, true);
    window.removeEventListener('resize', cselClose);
  }

  function cselOutside(e) {
    if (cselOpenWrap && !cselOpenWrap.contains(e.target) && cselPanel && !cselPanel.contains(e.target)) cselClose();
  }

  function cselOnScroll(e) {
    if (cselPanel && e.target && e.target.nodeType === 1 && cselPanel.contains(e.target)) return;
    cselClose();
  }

  function cselPanelKey(e) {
    var items = $$('.cselect-option', cselPanel);
    if (!items.length) return;
    var i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); var t = cselOpenBtn; cselClose(); if (t) t.focus(); }
    else if (e.key === 'Tab') { cselClose(); }
  }

  function initSelects() {
    $$('select.select').forEach(function (sel) {
      if (sel.dataset.cselectReady) return;
      sel.dataset.cselectReady = '1';

      var wrap = document.createElement('span');
      wrap.className = 'cselect';
      var grow = false;
      // Move any layout-related inline styles (flex/width/min-width) onto the wrapper
      // so flex layouts like the compare-page selectors keep stretching.
      var inlineStyle = sel.getAttribute('style');
      if (inlineStyle) {
        grow = /(^|;)\s*(flex|width|min-width)\s*:/.test(inlineStyle);
        wrap.setAttribute('style', inlineStyle);
        sel.removeAttribute('style');
      }

      sel.parentNode.insertBefore(wrap, sel);
      sel.classList.add('cselect-native');
      wrap.appendChild(sel);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cselect-trigger';
      if (grow) btn.style.width = '100%';
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
      var label = document.createElement('span');
      label.className = 'cselect-label';
      btn.appendChild(label);
      btn.insertAdjacentHTML('beforeend', icon('chevronDown', 14));
      wrap.appendChild(btn);

      btn.addEventListener('click', function (e) { e.stopPropagation(); cselOpen(wrap, btn, sel); });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault(); cselOpen(wrap, btn, sel);
        }
      });

      sel.addEventListener('change', function () { cselSyncLabel(wrap, sel); });

      // Options can be filled asynchronously by the page; keep the label + open panel in sync.
      var mo = new MutationObserver(function () {
        cselSyncLabel(wrap, sel);
        if (cselOpenSel === sel) cselBuild(cselGetPanel(), sel);
      });
      mo.observe(sel, { childList: true, subtree: true, characterData: true });

      cselSyncLabel(wrap, sel);
    });
  }

  /* ---------------- Boot ---------------- */
  function refreshDataDates() {
    // The shell and static i18n nodes render before the async data snapshot
    // arrives, so any date embedded in their copy can be stale. Now that the
    // real meta is loaded, re-apply every data-i18n node and the footer status.
    if (global.I18N && global.I18N.apply) global.I18N.apply(document);
    var el = document.getElementById('footer-data-status');
    if (el) el.textContent = dataDateFootnote();
  }

  // Mobile card-mode tables: give every <td> a data-label taken from its
  // column header, so CSS can render each row as a labeled card on phones
  // (all columns visible, no sideways scroll). Runs on DOM changes because
  // every page renders tables asynchronously from the data snapshot.
  function labelTableCells(root) {
    var scope = root || document;
    var tables = scope.querySelectorAll ? scope.querySelectorAll('table.data-table') : [];
    // If the observer fired on a container that only contains table fragments,
    // also handle the case where the target itself is a table.
    if (scope.tagName === 'TABLE' && scope.classList.contains('data-table')) {
      tables = [scope];
    }
    Array.prototype.forEach.call(tables, function (tbl) {
      var headRow = tbl.querySelector('thead tr');
      if (!headRow) return;
      var labels = Array.prototype.map.call(headRow.querySelectorAll('th'), function (th) {
        return (th.textContent || '').replace(/\s+/g, ' ').trim();
      });
      if (!labels.length) return;
      Array.prototype.forEach.call(tbl.querySelectorAll('tbody tr'), function (tr) {
        Array.prototype.forEach.call(tr.children, function (td, i) {
          if (td.tagName !== 'TD') return;
          if (!td.getAttribute('data-label') && labels[i]) td.setAttribute('data-label', labels[i]);
        });
      });
    });
  }

  function initResponsiveTables() {
    labelTableCells(document);
    if (!global.MutationObserver) return;
    var pending = false;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; labelTableCells(document); }, 0);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    renderShell();
    if (global.PlayerHubGA && global.PlayerHubGA.syncToggle) global.PlayerHubGA.syncToggle();
    initTheme();
    initNav();
    initMotion();
    initTooltips();
    initTableSort();
    initSelects();
    initResponsiveTables();
    if (global.addEventListener) global.addEventListener('playerhub:data-ready', refreshDataDates);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.UI = {
    $: $, $$: $$, esc: esc, getQuery: getQuery, I: I,
    fmtMoney: fmtMoney, fmtMoneyFull: fmtMoneyFull, fmtPct: fmtPct, fmtNum: fmtNum, fmtDate: fmtDate,
    fmtDraft: fmtDraft, fmtHeight: fmtHeight, fmtWeight: fmtWeight, initials: initials,
    pname: pname, pshort: pshort, pmatch: pmatch, curLang: curLang,
    zhName: zhName, zhShort: zhShort, navUrl: navUrl, playerHref: playerHref,
    zhInjury: function (s) { var Z = zhNames(); return curLang() === 'zh' && Z ? Z.zhInjury(s) : String(s || ''); },
    teamName: teamName, posName: posName, posShort: posShort,
    statusColor: statusColor, statusPill: statusPill, MODULE: MODULE,
    icon: icon, brandMark: brandMark,
    sparkline: sparkline, lineChart: lineChart, barChart: barChart, radarChart: radarChart, legend: legend,
    notice: notice, emptyState: emptyState, breadcrumb: breadcrumb, adSlot: adSlot,
    loadingMarkup: loadingMarkup, loadErrorMarkup: loadErrorMarkup,
    showLoading: showLoading, showLoadError: showLoadError,
    sortTable: sortTable, initTableSort: initTableSort, renderShell: renderShell, observeElements: observeElements,
    applyTheme: applyTheme, currentTheme: currentTheme, analyticsEnabled: analyticsEnabled
  };
})(window);
