/* =========================================================================
   SEO helpers — player URL canonicalisation + structured data (JSON-LD).
   Shared by the browser runtime (player.html) and the static build script
   (scripts/build-player-pages.mjs). No dependencies, no DOM at module load.

   Browser:  window.SEO  (loaded before app.js / player.html inline script)
   Node:     const SEO = require('./assets/js/seo.js')
   ========================================================================= */

(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SEO = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SITE = 'https://tianzhilan2016.github.io/NBAPlayHub/';

  // Full NBA team names keyed by the codes used in the dataset. Schema.org
  // SportsTeam.name should be human readable, not an abbreviation.
  var TEAM_FULL = {
    ATL: 'Atlanta Hawks', BOS: 'Boston Celtics', BKN: 'Brooklyn Nets', CHA: 'Charlotte Hornets',
    CHI: 'Chicago Bulls', CLE: 'Cleveland Cavaliers', DAL: 'Dallas Mavericks', DEN: 'Denver Nuggets',
    DET: 'Detroit Pistons', GSW: 'Golden State Warriors', HOU: 'Houston Rockets', IND: 'Indiana Pacers',
    LAC: 'Los Angeles Clippers', LAL: 'Los Angeles Lakers', MEM: 'Memphis Grizzlies', MIA: 'Miami Heat',
    MIL: 'Milwaukee Bucks', MIN: 'Minnesota Timberwolves', NOP: 'New Orleans Pelicans', NYK: 'New York Knicks',
    OKC: 'Oklahoma City Thunder', ORL: 'Orlando Magic', PHI: 'Philadelphia 76ers', PHX: 'Phoenix Suns',
    POR: 'Portland Trail Blazers', SAC: 'Sacramento Kings', SAS: 'San Antonio Spurs', TOR: 'Toronto Raptors',
    UTA: 'Utah Jazz', WAS: 'Washington Wizards',
    // ESPN feed aliases seen on the league-wide pages.
    GS: 'Golden State Warriors', NO: 'New Orleans Pelicans', NY: 'New York Knicks', SA: 'San Antonio Spurs',
    UTAH: 'Utah Jazz', WSH: 'Washington Wizards', SEA: 'Seattle SuperSonics', NJN: 'New Jersey Nets',
    NOH: 'New Orleans Hornets', VAN: 'Vancouver Grizzlies', CHH: 'Charlotte Hornets'
  };

  var POSITION_FULL = {
    PG: 'Point guard', SG: 'Shooting guard', SF: 'Small forward', PF: 'Power forward', C: 'Center',
    G: 'Guard', F: 'Forward', 'G-F': 'Guard-forward', 'F-C': 'Forward-center'
  };

  function str(v) { return String(v == null ? '' : v); }

  // IDs in the dataset are already URL-safe slugs (e.g. anthony-edwards).
  // Normalise defensively so a stray space/uppercase can never break a path.
  function slug(id) {
    return str(id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // The one canonical home for every player — path-style, language-neutral.
  function playerPath(id) { return 'players/' + slug(id) + '/'; }
  function playerUrl(id) { return SITE + playerPath(id); }
  function playerAltUrl(id, lang) {
    var u = playerUrl(id);
    return lang === 'zh' ? u + '?lang=zh' : u;
  }

  function teamFull(code) { return TEAM_FULL[str(code)] || str(code) || 'NBA'; }
  function positionFull(pos) { return POSITION_FULL[str(pos)] || str(pos); }

  function escHtml(s) {
    return str(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // JSON-LD is embedded in a <script> element: escape '<' so a data string can
  // never terminate the script tag.
  function jsonLdScript(graph) {
    var json = JSON.stringify(graph, null, 2).replace(/</g, '\\u003c');
    return '<script type="application/ld+json">\n' + json + '\n</script>';
  }

  /* ----------------------------- Formatting ----------------------------- */
  function money(n) {
    var v = Number(n) || 0;
    if (!v) return '—';
    if (v >= 100000000) return '$' + (v / 100000000).toFixed(2) + 'B';
    if (v >= 1000000) return '$' + (v / 1000000).toFixed(2) + 'M';
    return '$' + v.toLocaleString('en-US');
  }
  function pct(x) { return (Number(x) || 0).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''); }
  function seasonEnd(season) {
    var y = parseInt(String(season || '').slice(0, 4), 10);
    return isNaN(y) ? '' : (y + 1) + '-06-30';
  }

  /* ---------------------- @graph construction --------------------------
     ctx = {
       lang: 'en'|'zh',
       statusText: 'Out' etc (localised),
       description: page description,
       faqs: [{q, a}],           // optional; built from data when omitted
       lastUpdated: ISO date     // from meta
     }
  ------------------------------------------------------------------------ */
  function buildGraph(player, data, ctx) {
    if (!player) return null;
    ctx = ctx || {};
    var d = data || {};
    var id = player.id;
    var lang = ctx.lang === 'zh' ? 'zh' : 'en';
    var url = playerAltUrl(id, lang);
    var zh = lang === 'zh';
    var team = teamFull(player.team);
    var pos = positionFull(player.position);
    var name = str(player.name);
    var zhName = str(player.nameZh || '');
    var displayName = (zh && zhName) ? zhName : name;

    var seasons = []
      .concat(d.seasonStats || [], d.leaderSeasonStats || [])
      .filter(function (s) { return s && s.playerId === id; })
      .sort(function (a, b) { return str(a.season).localeCompare(str(b.season)); });
    var last = seasons[seasons.length - 1] || {};
    var contract = []
      .concat(d.contracts || [], d.leaderContracts || [])
      .find(function (c) { return c && c.playerId === id; }) || null;
    var injury = (d.injuries || []).find(function (i) { return i && i.playerId === id; }) || null;

    var websiteId = SITE + '#website';
    var teamId = SITE + '#team-' + str(player.team).toLowerCase();
    var personId = url + '#person';
    var pageId = url + '#webpage';
    var crumbId = url + '#breadcrumb';
    var faqId = url + '#faq';
    var eventId = url + '#season-' + str(last.season || 'current');

    var ca = player.careerAvg || {};
    var hasStats = Number(ca.ppg) > 0 || Number(ca.rpg) > 0 || Number(ca.apg) > 0;
    var desc = ctx.description || (
      displayName + ' — ' + pos + ' for the ' + team + '. ' +
      (hasStats
        ? 'Career averages: ' + (ca.ppg || 0) + ' PPG, ' + (ca.rpg || 0) + ' RPG, ' + (ca.apg || 0) + ' APG. '
        : '') +
      (zh ? '球员数据中心提供的独立汇编数据，非 NBA 官方数据。'
          : 'Independent compiled player data, not official NBA data.')
    );

    var faqs = ctx.faqs || buildFaqs(player, d, lang, ctx);

    var graph = [
      {
        '@type': 'WebSite', '@id': websiteId, 'url': SITE,
        'name': 'Player Hub',
        'description': 'An independent NBA player data terminal: injuries, transactions, contracts and season-by-season production.',
        'inLanguage': zh ? 'zh-CN' : 'en',
        'publisher': { '@type': 'Organization', 'name': 'Player Hub', 'url': SITE }
      },
      {
        '@type': 'WebPage', '@id': pageId, 'url': url,
        'name': displayName + ' — ' + (zh ? 'NBA 数据、伤病与合同 | Player Hub' : 'NBA Stats, Injury & Contract | Player Hub'),
        'description': desc,
        'inLanguage': zh ? 'zh-CN' : 'en',
        'isPartOf': { '@id': websiteId },
        'breadcrumb': { '@id': crumbId },
        'primaryImageOfPage': { '@type': 'ImageObject', 'url': SITE + 'assets/img/og-image.png' },
        'dateModified': ctx.lastUpdated || (d.meta && d.meta.lastUpdated) || undefined,
        'mainEntity': { '@id': personId }
      },
      {
        '@type': 'SportsPerson', '@id': personId,
        'name': name,
        'alternateName': zhName || undefined,
        'sport': 'Basketball',
        'url': url,
        'image': SITE + 'assets/img/og-image.png',
        'birthDate': player.birthDate || undefined,
        'nationality': player.country || undefined,
        'jobTitle': zh ? '职业篮球运动员' : 'Professional basketball player',
        'affiliation': { '@id': teamId },
        'memberOf': { '@id': teamId },
        'description': desc
      },
      {
        '@type': 'SportsTeam', '@id': teamId,
        'name': team,
        'alternateName': str(player.team) || undefined,
        'sport': 'Basketball',
        'url': SITE + 'players.html'
      },
      {
        '@type': 'BreadcrumbList', '@id': crumbId,
        'itemListElement': [
          { '@type': 'ListItem', 'position': 1, 'name': zh ? '首页' : 'Home', 'item': zh ? SITE + '?lang=zh' : SITE },
          { '@type': 'ListItem', 'position': 2, 'name': zh ? '球员' : 'Players', 'item': zh ? SITE + 'players.html?lang=zh' : SITE + 'players.html' },
          { '@type': 'ListItem', 'position': 3, 'name': displayName, 'item': url }
        ]
      }
    ];

    // SportsEvent: represent the latest tracked season as a sports event in
    // which this person performed for the team. Only added when season data
    // exists so the structured data always reflects a real record.
    if (last && last.season) {
      graph.push({
        '@type': 'SportsEvent', '@id': eventId,
        'name': name + ' · ' + last.season + ' ' + (zh ? '赛季' : 'season'),
        'sport': 'Basketball',
        'season': { '@type': 'SportsSeason', 'name': last.season },
        'startDate': last.season + '-10-01',
        'endDate': seasonEnd(last.season),
        'url': url,
        'performer': { '@id': personId },
        'homeTeam': { '@id': teamId },
        'description': zh
          ? (last.season + ' 场均 ' + (last.ppg || 0) + ' 分、' + (last.rpg || 0) + ' 篮板、' + (last.apg || 0) + ' 助攻。')
          : (last.season + ': ' + (last.ppg || 0) + ' PPG, ' + (last.rpg || 0) + ' RPG, ' + (last.apg || 0) + ' APG over ' + (last.gp || 0) + ' games.')
      });
    }

    if (faqs && faqs.length) {
      graph.push({
        '@type': 'FAQPage', '@id': faqId,
        'mainEntity': faqs.map(function (f) {
          return { '@type': 'Question', 'name': f.q, 'acceptedAnswer': { '@type': 'Answer', 'text': f.a } };
        })
      });
    }

    // Remove keys whose value is undefined so the emitted JSON is clean.
    return { '@context': 'https://schema.org', '@graph': clean(graph) };
  }

  function clean(value) {
    if (Array.isArray(value)) return value.map(clean).filter(function (v) { return v !== undefined && v !== null; });
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (k) {
        var v = clean(value[k]);
        if (v !== undefined && v !== null) out[k] = v;
      });
      return out;
    }
    return value;
  }

  /* ------------- FAQ content derived from the same data --------------- */
  function buildFaqs(player, data, lang, ctx) {
    var d = data || {};
    var zh = lang === 'zh';
    var team = teamFull(player.team);
    var ca = player.careerAvg || {};
    var ct = []
      .concat(d.contracts || [], d.leaderContracts || [])
      .find(function (c) { return c && c.playerId === player.id; }) || null;
    var injury = (d.injuries || []).find(function (i) { return i && i.playerId === player.id; }) || null;
    var seasons = []
      .concat(d.seasonStats || [], d.leaderSeasonStats || [])
      .filter(function (s) { return s && s.playerId === player.id; });
    var last = seasons[seasons.length - 1] || {};

    var Q = zh
      ? {
        avgs: '这位球员职业生涯场均数据是多少？',
        team: '目前效力于哪支球队？',
        contract: '当前合同情况如何？',
        status: '目前的伤病状态是什么？',
        draft: '哪一年被选中？'
      }
      : {
        avgs: 'What are ' + player.name + "'s career averages?",
        team: 'Which team does ' + player.name + ' play for?',
        contract: 'What is ' + player.name + "'s current contract?",
        status: 'What is ' + player.name + "'s current injury status?",
        draft: 'When was ' + player.name + ' drafted?'
      };

    var faqs = [
      {
        q: Q.avgs,
        a: zh
          ? ('职业生涯场均 ' + (ca.ppg || 0) + ' 分、' + (ca.rpg || 0) + ' 篮板、' + (ca.apg || 0) + ' 助攻，共出战 ' + ((player.careerTotals || {}).games || 0) + ' 场。')
          : ('Career averages of ' + (ca.ppg || 0) + ' points, ' + (ca.rpg || 0) + ' rebounds and ' + (ca.apg || 0) + ' assists per game across ' + ((player.careerTotals || {}).games || 0) + ' games.')
      },
      {
        q: Q.team,
        a: zh ? ('效力于 ' + team + '，位置是 ' + positionFull(player.position) + '。') : (player.name + ' plays for the ' + team + ' as a ' + positionFull(player.position).toLowerCase() + '.')
      },
      {
        q: Q.draft,
        a: zh ? (player.draftYear + ' 年选秀，' + (player.draftPick || '') + '。') : ('Drafted in ' + player.draftYear + (player.draftPick ? ' (' + player.draftPick + ').' : '.'))
      }
    ];

    if (ct) {
      faqs.push({
        q: Q.contract,
        a: zh
          ? ('合同总值 ' + money(ct.totalValue) + '，' + ct.startSeason + ' 至 ' + ct.endSeason + '，年均 ' + money(ct.avgAnnual) + '。数据为公开报道汇编，非官方合同。')
          : ('A ' + money(ct.totalValue) + ' deal from ' + ct.startSeason + ' to ' + ct.endSeason + ', averaging ' + money(ct.avgAnnual) + ' per season. Figures are compiled from public reporting, not an official contract document.')
      });
    }
    if (injury) {
      faqs.push({
        q: Q.status,
        a: zh
          ? ('当前状态：' + (ctx.statusText || injury.status || '') + '；' + (injury.bodyPart || '') + '，预计回归 ' + (injury.expectedReturn || '待定') + '。信息来自公开报道，不构成医疗建议。')
          : ('Currently listed as ' + (ctx.statusText || str(injury.status).replace(/_/g, ' ') || '') + ' with a ' + str(injury.bodyPart).toLowerCase() + ' issue; expected return ' + (injury.expectedReturn || 'TBD') + '. Compiled from public reports; not medical advice.')
      });
    }
    return faqs;
  }

  /* ---------------- Browser-only head application --------------------- */
  function applyPlayerSeo(player, ctx) {
    if (typeof document === 'undefined' || !player) return;
    ctx = ctx || {};
    var lang = ctx.lang === 'zh' ? 'zh' : 'en';
    var url = playerAltUrl(player.id, lang);
    var alt = playerAltUrl(player.id, lang === 'zh' ? 'en' : 'zh');

    function setAttr(sel, attr, val) {
      var el = document.querySelector(sel);
      if (el && val) el.setAttribute(attr, val);
    }
    function setContent(sel, val) { setAttr(sel, 'content', val); }

    // Canonical + hreflang. Replace any static single-page canonical with the
    // player's own path-style URL so every profile has a unique canonical.
    var link = document.querySelector('link[rel="canonical"]');
    if (link) link.setAttribute('href', url);
    setAttr('link[rel="alternate"][hreflang="en"]', 'href', playerAltUrl(player.id, 'en'));
    setAttr('link[rel="alternate"][hreflang="zh-CN"]', 'href', playerAltUrl(player.id, 'zh'));
    setAttr('link[rel="alternate"][hreflang="x-default"]', 'href', playerAltUrl(player.id, 'en'));

    var graph = buildGraph(player, ctx.data || {}, ctx);
    var tagId = 'playerhub-jsonld';
    var old = document.getElementById(tagId);
    if (old) old.parentNode.removeChild(old);
    var holder = document.createElement('div');
    holder.innerHTML = jsonLdScript(graph).replace('<script', '<script id="' + tagId + '"');
    var script = holder.firstChild;
    if (script && document.head) document.head.appendChild(script);

    setContent('meta[property="og:url"]', url);
    if (ctx.title) {
      document.title = ctx.title;
      setContent('meta[property="og:title"]', ctx.title);
      setContent('meta[name="twitter:title"]', ctx.title);
      // Remove the static data-i18n key so a later I18N.apply() cannot restore
      // the generic "Player Profile" title over the player-specific one.
      var titleEl = document.querySelector('title');
      if (titleEl) titleEl.removeAttribute('data-i18n');
    }
    if (ctx.description) {
      setContent('meta[name="description"]', ctx.description);
      setContent('meta[property="og:description"]', ctx.description);
      setContent('meta[name="twitter:description"]', ctx.description);
    }
    setContent('meta[property="og:locale"]', lang === 'zh' ? 'zh_CN' : 'en_US');
  }

  return {
    SITE: SITE,
    slug: slug,
    playerPath: playerPath,
    playerUrl: playerUrl,
    playerAltUrl: playerAltUrl,
    teamFull: teamFull,
    positionFull: positionFull,
    money: money,
    buildGraph: buildGraph,
    buildFaqs: buildFaqs,
    jsonLdScript: jsonLdScript,
    applyPlayerSeo: applyPlayerSeo
  };
});
