/* =============================================================================
 * Build SEO-ready injury topic pages from assets/data/data.json.
 *
 *   node scripts/build-injury-pages.mjs
 *
 * Produces path-style, prerendered static pages (crawlers see full content
 * without JS) that reuse the site's shell, CSS variables, i18n and share bar:
 *
 *   injuries/teams/<slug>/index.html    — 5 team injury pages
 *   injuries/players/<slug>/index.html  — 8 high-search-volume player injury pages
 *   injury-report.html                  — "Today / This Week" NBA injury report
 *   faq.html                            — site FAQ (FAQPage JSON-LD)
 *   injury-data-guide.html              — injury data guide / status definitions
 *
 * Every page carries original prose, a last-updated stamp, related links,
 * canonical + hreflang (en / zh-CN / x-default), OG/Twitter tags and a
 * structured-data @graph. New URLs are merged into sitemap.xml idempotently.
 *
 * Regenerated automatically by .github/workflows/update-data.yml after each
 * data refresh so rosters, statuses and timestamps stay in sync.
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
const SITE = 'https://tianzhilan2016.github.io/NBAPlayHub/';
const NOW = new Date().toISOString();

/* ----------------------------- helpers ----------------------------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
/* Bilingual span pair: CSS shows .i18n-en or .i18n-zh depending on <html lang>.
   The topic pages are prerendered static HTML, so this is how they follow the
   site's ?lang=zh switch without rebuilding dictionary keys per data value. */
function bi(en, zh) {
  const e = esc(en);
  if (zh == null || zh === '' || zh === en) return e;
  return '<span class="i18n-en">' + e + '</span><span class="i18n-zh">' + esc(zh) + '</span>';
}
function fmtDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
function fmtDateZh(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
}
function dateBi(v) { return bi(fmtDate(v), fmtDateZh(v)); }
function statusColor(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'OUT') return 'var(--accent-rose)';
  if (s === 'DOUBTFUL' || s === 'QUESTIONABLE') return 'var(--accent-amber)';
  if (s === 'DAY_TO_DAY') return 'var(--accent-blue)';
  return 'var(--accent-cyan)';
}
function statusLabel(status) {
  return String(status || 'UNKNOWN').replace(/_/g, ' ').toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
const STATUS_ZH = {
  OUT: '缺阵', DOUBTFUL: '大概率缺阵', QUESTIONABLE: '出场存疑',
  DAY_TO_DAY: '每日观察', PROBABLE: '可能出场', HEALTHY: '健康',
  ACTIVE: '现役', UNKNOWN: '未知'
};
function statusLabelZh(status) {
  return STATUS_ZH[String(status || '').toUpperCase()] || statusLabel(status);
}
function pill(status) {
  return '<span class="pill" style="--pill-color:' + statusColor(status) + '">' + bi(statusLabel(status), statusLabelZh(status)) + '</span>';
}

/* ----------------------------- data ----------------------------- */
const TEAMS = [
  { slug: 'lakers',  codes: ['LAL'],       code: 'LAL', en: 'Los Angeles Lakers',    zh: '湖人',     short: 'Lakers' },
  { slug: 'celtics', codes: ['BOS'],       code: 'BOS', en: 'Boston Celtics',        zh: '凯尔特人', short: 'Celtics' },
  { slug: 'warriors',codes: ['GS', 'GSW'], code: 'GSW', en: 'Golden State Warriors', zh: '勇士',     short: 'Warriors' },
  { slug: 'thunder', codes: ['OKC'],       code: 'OKC', en: 'Oklahoma City Thunder', zh: '雷霆',     short: 'Thunder' },
  { slug: '76ers',   codes: ['PHI'],       code: 'PHI', en: 'Philadelphia 76ers',    zh: '76人',     short: '76ers' }
];
const PLAYERS = [
  { slug: 'anthony-edwards', match: 'Anthony Edwards', zh: '安东尼·爱德华兹', profile: true },
  { slug: 'anthony-davis',   match: 'Anthony Davis',   zh: '安东尼·戴维斯',   profile: true },
  { slug: 'jimmy-butler',    match: 'Jimmy Butler',    zh: '吉米·巴特勒',     profile: true },
  { slug: 'kawhi-leonard',   match: 'Kawhi Leonard',   zh: '科怀·伦纳德',     profile: true },
  { slug: 'chet-holmgren',   match: 'Chet Holmgren',   zh: '切特·霍姆格伦',   profile: true },
  { slug: 'jalen-williams',  match: 'Jalen Williams',  zh: '杰伦·威廉姆斯',   profile: true },
  { slug: 'paolo-banchero',  match: 'Paolo Banchero',  zh: '保罗·班切罗',     profile: true },
  { slug: 'kyrie-irving',    match: 'Kyrie Irving',    zh: '凯里·欧文',       profile: false }
];

const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const LEAGUE = d.leagueInjuries || [];
const META = d.meta || {};
const UPDATED = META.lastUpdated || NOW;
const UPDATED_DAY = String(UPDATED).slice(0, 10);
const UPDATED_EN = fmtDate(UPDATED);
const UPDATED_ZH = fmtDateZh(UPDATED);

function teamRows(codes) { return LEAGUE.filter((x) => codes.includes(x.team)); }
function playerRow(match) { return LEAGUE.find((x) => String(x.name).toLowerCase().includes(match.toLowerCase())) || null; }
const TEAM_ZH = {
  ATL: '老鹰', BOS: '凯尔特人', BKN: '篮网', CHA: '黄蜂', CHI: '公牛', CLE: '骑士',
  DAL: '独行侠', DEN: '掘金', DET: '活塞', GSW: '勇士', HOU: '火箭', IND: '步行者',
  LAC: '快船', LAL: '湖人', MEM: '灰熊', MIA: '热火', MIL: '雄鹿', MIN: '森林狼',
  NOP: '鹈鹕', NYK: '尼克斯', OKC: '雷霆', ORL: '魔术', PHI: '76人', PHX: '太阳',
  POR: '开拓者', SAC: '国王', SAS: '马刺', TOR: '猛龙', UTA: '爵士', WAS: '奇才',
  SEA: '超音速', NJN: '篮网', NOH: '鹈鹕', VAN: '灰熊', CHH: '黄蜂',
  GS: '勇士', NO: '鹈鹕', NY: '尼克斯', SA: '马刺', UTAH: '爵士', WSH: '奇才'
};
function teamZh(code) {
  const t = TEAMS.find((x) => x.codes.includes(code) || x.code === code);
  return t ? t.zh : (TEAM_ZH[code] || SEO.teamFull(code));
}

/* Load the browser zh-names resolver in an isolated sandbox so generated
   featured-injury pages and cards use the exact same Chinese names/injury
   translations as the live UI. */
const ZH_NAMES = (() => {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'assets/js/zh-names.js'), 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(src, sandbox);
    return sandbox.window.ZH_NAMES || null;
  } catch (e) { return null; }
})();
function slug(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
const PROFILE_DIR = path.join(ROOT, 'players');
const PROFILE_SLUGS = new Set(
  fs.existsSync(PROFILE_DIR)
    ? fs.readdirSync(PROFILE_DIR).filter((x) => fs.existsSync(path.join(PROFILE_DIR, x, 'index.html')))
    : []
);
// A few ESPN names carry generational suffixes not present in the curated
// player slugs (e.g. "Jimmy Butler III" -> "jimmy-butler").
const PROFILE_ALIAS = { 'jimmy-butler-iii': 'jimmy-butler' };
function resolveProfile(row) {
  const s = slug(row.name);
  const alias = PROFILE_ALIAS[s] || s;
  return PROFILE_SLUGS.has(alias) ? alias : null;
}
function zhShortName(name) {
  return (ZH_NAMES && ZH_NAMES.toShort(name)) || '';
}
function zhBodyPart(part) {
  return (ZH_NAMES && ZH_NAMES.zhInjury(part)) || '';
}

/* ----------------------------- shell ----------------------------- */
const ASSET_VER = '20261223c';

function head(cfg) {
  const { title, desc, canonical, base, graph, titleZh, descZh } = cfg;
  const baseTag = base ? '<base href="' + base + '">' + '\n' : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
${baseTag}<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#08090c">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="PlayerHub">
<meta name="mobile-web-app-capable" content="yes">
<meta name="format-detection" content="telephone=no">
<link rel="apple-touch-icon" href="assets/img/og-image.png">
<link rel="manifest" href="manifest.json">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="i18n-title-zh" content="${esc(titleZh || '')}">
<meta name="i18n-desc-zh" content="${esc(descZh || '')}">
<link rel="stylesheet" href="assets/css/style.css">
<script defer src="assets/js/ga4.js?v=20261223c"></script>
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" hreflang="en" href="${esc(canonical)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(canonical)}?lang=zh">
<link rel="alternate" hreflang="x-default" href="${esc(canonical)}">
${SEO.jsonLdScript(graph)}
<meta property="og:site_name" content="Player Hub">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="en_US">
<meta property="og:locale:alternate" content="zh_CN">
<meta property="og:image" content="${SITE}assets/img/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Player Hub - NBA Player Data Terminal">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}assets/img/og-image.png">
</head>
<body>
<div id="site-nav"></div>
<main class="main"><div class="container">
`;
}
function foot(shareJs) {
  return `</div></main>
<div id="site-footer"></div>
<script src="assets/js/i18n.js?v=20261223c"></script><script src="assets/js/data.js?v=20261223c"></script>
<script src="assets/js/api.js?v=20261223c"></script>
<script src="assets/js/zh-names.js?v=20261223c"></script><script src="assets/js/app.js?v=20261223c"></script>
<script src="assets/js/share.js?v=20261223c"></script>
<script>
(function () {
  if (window.Share) window.Share.setContext(${shareJs});
  // Switch <title> and social/meta copy to Chinese when ?lang=zh is active.
  try {
    if (window.I18N && window.I18N.lang === 'zh') {
      var tZh = document.querySelector('meta[name="i18n-title-zh"]');
      var dZh = document.querySelector('meta[name="i18n-desc-zh"]');
      if (tZh && tZh.content) {
        document.title = tZh.content;
        ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(function (sel) {
          var el = document.querySelector(sel); if (el) el.setAttribute('content', tZh.content);
        });
      }
      if (dZh && dZh.content) {
        ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach(function (sel) {
          var el = document.querySelector(sel); if (el) el.setAttribute('content', dZh.content);
        });
      }
    }
  } catch (e) {}
})();
</script>
</body>
</html>
`;
}
// Bilingual-aware component helpers. Each accepts either a plain string
// (English only) or a [en, zh] pair so the prerendered pages switch with ?lang=.
function b(x) { return Array.isArray(x) ? bi(x[0], x[1]) : esc(x); }
function crumb(items) {
  return '<div class="breadcrumb">' + items.map((it, i) =>
    (i ? '<span style="opacity:.4">›</span>' : '') +
    (it.href ? '<a href="' + it.href + '">' + b(it.label) + '</a>' : '<span>' + b(it.label) + '</span>')
  ).join('') + '</div>';
}
function panel(title, subtitle, body, color) {
  return '<section class="module-panel reveal"><div class="module-panel-head"><div class="module-panel-title" style="--module-color:' + (color || 'var(--mod-injury)') + '">' +
    '<h2>' + b(title) + '</h2></div>' + (subtitle ? '<span class="module-index">' + b(subtitle) + '</span>' : '') + '</div>' +
    body + '</section>';
}
function table(head, body, footNote) {
  return '<div class="table-wrap"><div class="table-scroll"><table class="data-table"><thead><tr>' +
    head.map((h) => '<th class="no-sort">' + b(h) + '</th>').join('') +
    '</tr></thead><tbody>' + body + '</tbody></table></div>' +
    (footNote ? '<div class="tbl-foot"><span>' + b(footNote) + '</span></div>' : '') + '</div>';
}
function updatedStamp() {
  return '<div class="notice cyan" style="margin-bottom:20px">' +
    bi('Last updated ' + UPDATED_EN + ' UTC', '最后更新 ' + UPDATED_ZH + '（UTC）') +
    bi(' · Source: ESPN public injury feed & curated seed · Independent compiled data, not official NBA data.',
       ' · 来源：ESPN 公开伤病数据及精选记录 · 独立汇编数据，非 NBA 官方数据。') + '</div>';
}
function relatedLinks(items) {
  return '<div class="grid-3">' + items.map((x) =>
    '<a href="' + esc(x.href) + '" class="card"><div class="eyebrow" style="color:var(--accent-cyan)">' + b(x.tag || 'RELATED') + '</div>' +
    '<div style="font-weight:700;margin-top:10px;font-size:15px;color:var(--text-primary)">' + b(x.title) + '</div>' +
    '<div class="muted-sm" style="margin-top:6px">' + b(x.sub || '') + '</div></a>'
  ).join('') + '</div>';
}
function faqBlock(faqs) {
  return '<div class="card">' + faqs.map((f) =>
    '<details style="margin:10px 0"><summary style="cursor:pointer;font-weight:600;color:var(--text-primary)">' + b(f.q) + '</summary>' +
    '<p class="text-secondary" style="margin:10px 0 4px;font-size:13px;line-height:1.7">' + b(f.a) + '</p></details>'
  ).join('') + '</div>';
}
function graphFor(cfg) {
  const { url, name, desc, crumbs, faqs, extra } = cfg;
  // JSON-LD is crawled in English; unwrap any [en, zh] bilingual pairs.
  const en = (v) => Array.isArray(v) ? v[0] : v;
  const graph = [
    { '@type': 'WebSite', '@id': SITE + '#website', 'url': SITE, 'name': 'Player Hub',
      'description': 'An independent NBA player data terminal: injuries, transactions, contracts and season-by-season production.',
      'inLanguage': 'en', 'publisher': { '@type': 'Organization', 'name': 'Player Hub', 'url': SITE } },
    { '@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': name, 'description': desc,
      'inLanguage': 'en', 'dateModified': UPDATED, 'isPartOf': { '@id': SITE + '#website' },
      'breadcrumb': { '@id': url + '#breadcrumb' },
      'primaryImageOfPage': { '@type': 'ImageObject', 'url': SITE + 'assets/img/og-image.png' } },
    { '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', 'itemListElement': crumbs.map((c, i) =>
      ({ '@type': 'ListItem', 'position': i + 1, 'name': en(c.label), 'item': c.href.startsWith('http') ? c.href : SITE + c.href })) }
  ];
  if (extra) graph.push(...extra);
  if (faqs && faqs.length) graph.push({ '@type': 'FAQPage', '@id': url + '#faq',
    'mainEntity': faqs.map((f) => ({ '@type': 'Question', 'name': en(f.q), 'acceptedAnswer': { '@type': 'Answer', 'text': en(f.a) } })) });
  return { '@context': 'https://schema.org', '@graph': graph };
}
function write(rel, content) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

/* =========================================================================
 * 1) Team injury pages
 * ========================================================================= */
function buildTeamPage(t) {
  const rows = teamRows(t.codes).sort((a, b) => String(b.reportedAt).localeCompare(String(a.reportedAt)));
  const out = rows.filter((r) => r.status === 'OUT').length;
  const dtd = rows.filter((r) => r.status === 'DAY_TO_DAY').length;
  const slugUrl = 'injuries/teams/' + t.slug + '/';
  const url = SITE + slugUrl;
  const title = t.en + ' Injury Report — Current Status & Expected Return | Player Hub';
  const titleZh = t.zh + '伤病报告 — 当前状态与预计复出 | 球员数据中心';
  const desc = t.en + ' (' + t.zh + ') injury update as of ' + UPDATED_EN + ': ' + rows.length +
    ' players listed, ' + out + ' Out, ' + dtd + ' Day-to-day. Compiled from ESPN public reporting, not official NBA data.';
  const descZh = '截至 ' + UPDATED_ZH + '，' + t.zh + '伤病更新：' + rows.length + ' 名球员上榜，' + out +
    ' 人确定缺阵，' + dtd + ' 人每日观察。整理自 ESPN 公开报道，非 NBA 官方数据。';

  const top = rows.find((r) => r.status === 'OUT') || rows[0];
  const proseEn = 'As of ' + UPDATED_EN + ', the ' + t.en + ' have ' + rows.length +
    ' players on the injury report tracked by Player Hub, with ' + out + ' listed as Out and ' + dtd +
    ' as Day-to-day' + (top ? '. The most significant absence is ' + top.name + ' (' + String(top.bodyPart || 'injury').toLowerCase() +
      ', expected return ' + fmtDate(top.expectedReturn) + ')' : '') +
    '. This page collects the current designation, body part, report date and expected return for every ' + t.short +
    ' player on the board, and is refreshed automatically as the underlying snapshot updates.';
  const proseZh = '截至 ' + UPDATED_ZH + '，' + t.zh + '共有 ' + rows.length + ' 名球员列在伤病名单中，其中 ' +
    out + ' 人确定缺阵（Out）、' + dtd + ' 人每日观察（Day-to-day）' +
    (top ? '；最受关注的缺阵是 ' + top.name + '（' + String(top.bodyPart || '伤病') + '，预计 ' + fmtDateZh(top.expectedReturn) + ' 复出）' : '') +
    '。本页汇总 ' + t.zh + ' 全部伤员的当前状态、伤病部位、报告时间与预计复出，并随数据快照每日自动更新。';

  const tableBody = rows.map((r) =>
    '<tr><td class="strong">' + bi(r.name, ZH_NAMES ? (ZH_NAMES.toZh(r.name) || r.name) : r.name) + '</td><td>' + pill(r.status) + '</td><td>' + bi(r.bodyPart || '—', ZH_NAMES ? (ZH_NAMES.zhInjury(r.bodyPart) || r.bodyPart || '—') : (r.bodyPart || '—')) +
    '</td><td data-val="' + esc(r.reportedAt) + '">' + dateBi(r.reportedAt) + '</td><td>' + dateBi(r.expectedReturn) + '</td></tr>'
  ).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary)">' + bi('No players currently listed as injured.', '当前暂无列入伤病名单的球员。') + '</td></tr>';

  const faqs = [
    { q: ['How many ' + t.short + ' players are currently injured?', t.zh + '目前有多少球员受伤？'],
      a: ['As of ' + UPDATED_EN + ', ' + rows.length + ' ' + t.short + ' players appear on the injury report (' + out + ' Out, ' + dtd + ' Day-to-day).',
          '截至 ' + UPDATED_ZH + '，' + t.zh + '共有 ' + rows.length + ' 名球员列入伤病名单（' + out + ' 人确定缺阵，' + dtd + ' 人每日观察）。'] },
    { q: ['When is the ' + t.short + ' injury report updated?', t.zh + '伤病报告多久更新一次？'],
      a: ['The underlying ESPN public injury snapshot is refreshed daily; this page rebuilds automatically with the latest date stamp shown above.',
          '底层的 ESPN 公开伤病快照每日刷新，本页会随上方最新日期自动重建。'] },
    { q: ['Is this an official NBA or ' + t.short + ' injury report?', '这是 NBA 或' + t.zh + '官方伤病报告吗？'],
      a: ['No. Player Hub is an independent data project compiling public reporting. Nothing here is an official team announcement or medical advice.',
          '不是。球员数据中心是汇编公开报道的独立数据项目，本站内容既非球队官方通告，也不构成医疗建议。'] }
  ];

  const related = [];
  related.push({ href: 'injury-report.html', tag: ['REPORT', '报告'], title: ['NBA Injury Report — This Week', '本周 NBA 伤病报告'], sub: ['League-wide status and notable absences', '全联盟状态与重点缺阵'] });
  related.push({ href: 'injuries.html', tag: ['HUB', '中心'], title: ['Full Injury Center', '伤病中心'], sub: ['All ' + LEAGUE.length + ' active designations', '全部 ' + LEAGUE.length + ' 项当前状态'] });
  related.push({ href: 'faq.html', tag: ['FAQ', '问答'], title: ['Injury FAQ', '伤病常见问题'], sub: ['Status meanings, sources and update cadence', '状态含义、数据来源与更新'] });
  TEAMS.filter((x) => x.slug !== t.slug).forEach((x) =>
    related.push({ href: 'injuries/teams/' + x.slug + '/', tag: ['TEAM', '球队'], title: [x.en + ' Injuries', x.zh + '伤病报告'], sub: [x.zh + ' · ' + teamRows(x.codes).length + ' listed', x.zh + ' · ' + teamRows(x.codes).length + ' 人上榜'] }));

  const extra = [
    { '@type': 'SportsTeam', '@id': SITE + '#team-' + t.slug, 'name': t.en, 'alternateName': t.zh, 'sport': 'Basketball', 'url': url },
    { '@type': 'ItemList', 'name': t.en + ' injury report', 'numberOfItems': rows.length,
      'itemListElement': rows.map((r, i) => ({ '@type': 'ListItem', 'position': i + 1, 'name': r.name + ' — ' + statusLabel(r.status) + ' (' + (r.bodyPart || 'Injury') + ')' })) }
  ];

  const crumbs = [
    { label: ['Home', '首页'], href: 'index.html' },
    { label: ['Injuries', '伤病'], href: 'injuries.html' },
    { label: [t.en + ' Injury Report', t.zh + '伤病报告'], href: '' }
  ];

  let h = head({ title, titleZh, desc, descZh, canonical: url, base: '../../../', graph: graphFor({ url, name: title, desc, crumbs, faqs, extra }) });
  h += crumb(crumbs);
  h += '<div class="detail-hero reveal"><div class="detail-identity"><div class="detail-avatar">' + esc(t.code) + '</div>' +
    '<div><h1 style="font-size:clamp(28px,4vw,44px)">' + bi(t.en + ' Injury Report', t.zh + '伤病报告') + '</h1>' +
    '<div class="detail-chips"><span class="chip">' + esc(t.zh) + '</span><span class="chip">' + esc(t.code) + '</span>' +
    '<span class="chip" style="color:var(--accent-rose)">' + rows.length + bi(' listed', ' 人上榜') + '</span><span class="chip">' + dateBi(UPDATED) + '</span></div></div></div>' +
    '<div class="detail-kpis">' +
    '<div class="detail-kpi"><b>' + rows.length + '</b><span>' + bi('On report', '上榜人数') + '</span></div>' +
    '<div class="detail-kpi"><b style="color:var(--accent-rose)">' + out + '</b><span>' + bi('Out', '确定缺阵') + '</span></div>' +
    '<div class="detail-kpi"><b style="color:var(--accent-blue)">' + dtd + '</b><span>' + bi('Day-to-day', '每日观察') + '</span></div>' +
    '<div class="detail-kpi"><b>' + esc(UPDATED_DAY) + '</b><span>' + bi('Snapshot date', '快照日期') + '</span></div>' +
    '</div></div>';
  h += updatedStamp();
  h += panel(['Original overview · ' + t.short, '原创解读 · ' + t.zh], ['editorial', '编辑综述'],
    '<div class="card"><p class="text-secondary" style="font-size:14px;line-height:1.8">' + bi(proseEn, proseZh) + '</p></div>');
  h += panel(['Current ' + t.short + ' injury list', t.zh + '当前伤病名单'], [rows.length + ' players', rows.length + ' 名球员'],
    table([['Player', '球员'], ['Status', '状态'], ['Body part', '伤病部位'], ['Reported', '报告时间'], ['Expected return', '预计复出']], tableBody,
      ['Source: ESPN public injury feed · Compiled ' + UPDATED_EN + ' · Not official NBA data',
       '来源：ESPN 公开伤病数据 · 汇编于 ' + UPDATED_ZH + ' · 非 NBA 官方数据']),
    'var(--accent-rose)');
  h += panel(['Frequently asked questions', '常见问题'], '', faqBlock(faqs), 'var(--accent-violet)');
  h += '<section class="module-panel reveal"><div class="eyebrow">' + bi('Related', '相关') + '</div><h2 style="font-size:22px;margin:8px 0 16px">' + bi('Explore more injury pages', '浏览更多伤病页面') + '</h2>' +
    relatedLinks(related.slice(0, 6)) + '</section>';
  h += foot(JSON.stringify({ kind: 'team', name: t.en + ' Injury Report', team: t.zh + ' / ' + t.code,
    statusText: rows.length + ' active designations', bodyPart: out + ' Out · ' + dtd + ' Day-to-day',
    updated: UPDATED_EN, url: url }));
  write(slugUrl + 'index.html', h);
  return { url, slugUrl, title, desc, rows: rows.length };
}

/* =========================================================================
 * 2) High-search-volume player injury pages
 * ========================================================================= */
function buildPlayerPage(p, forcedRow) {
  const r = forcedRow !== undefined ? forcedRow : playerRow(p.match);
  const slugUrl = 'injuries/players/' + p.slug + '/';
  const url = SITE + slugUrl;
  const display = r ? r.name : p.match;
  const teamCode = r ? r.team : '';
  const teamEn = teamCode ? SEO.teamFull(teamCode) : 'NBA';
  const teamZhName = teamCode ? teamZh(teamCode) : '';
  const status = r ? r.status : 'HEALTHY';
  const part = r ? (r.bodyPart || 'Injury') : 'No active designation';
  const partZh = r ? (ZH_NAMES ? (ZH_NAMES.zhInjury(r.bodyPart) || r.bodyPart) : r.bodyPart) : '无伤病记录';
  const reported = r ? r.reportedAt : '';
  const expected = r ? r.expectedReturn : '';
  const title = display + ' Injury Status — ' + teamEn + ', Expected Return & Updates | Player Hub';
  const titleZh = p.zh + '（' + display + '）伤病状态 — ' + teamZhName + '、预计复出与更新 | 球员数据中心';
  const desc = display + ' (' + p.zh + ') of the ' + teamEn + ' is listed as ' + statusLabel(status) +
    (r ? ' with ' + part + '. Reported ' + fmtDate(reported) + ', expected return ' + fmtDate(expected) : '.') +
    ' Independent compiled data, not official NBA data.';
  const descZh = teamZhName + '的 ' + p.zh + '（' + display + '）当前伤病状态为「' + statusLabelZh(status) + '」' +
    (r ? '，伤病部位：' + partZh + '，报告时间 ' + fmtDateZh(reported) + '，预计复出 ' + fmtDateZh(expected) : '') +
    '。独立汇编数据，非 NBA 官方数据。';

  const proseEn = r
    ? (display + ' of the ' + teamEn + ' (' + teamZhName + ') is currently listed as ' + statusLabel(status).toLowerCase() +
      ' on the injury report, with a ' + String(part).toLowerCase() + ' issue reported on ' + fmtDate(reported) +
      '. The expected return is listed as ' + fmtDate(expected) +
      '. Player Hub compiles this designation from public reporting and refreshes it daily as the snapshot updates; it is not an official team announcement and does not constitute medical advice.')
    : (display + ' (' + p.zh + ') is not currently listed on the injury report tracked by Player Hub as of ' + UPDATED_EN +
      '. This page is refreshed automatically when the underlying public injury snapshot changes. Compiled data, not official NBA data.');
  const proseZh = r
    ? ('截至 ' + UPDATED_ZH + '，' + teamZhName + ' 的 ' + p.zh + '（' + display + '）伤病状态为「' + statusLabelZh(status) +
      '」，伤病部位：' + partZh + '，报告时间 ' + fmtDateZh(reported) + '，预计复出 ' + fmtDateZh(expected) +
      '。本页数据来自公开报道汇编，每日自动更新，非球队官方通告，也不构成医疗建议。')
    : ('截至 ' + UPDATED_ZH + '，' + p.zh + ' 目前未出现在 Player Hub 追踪的伤病名单中。数据随公开伤病快照自动更新，非 NBA 官方数据。');

  const faqs = r ? [
    { q: ['What is ' + display + "'s current injury status?", p.zh + '当前的伤病状态是什么？'],
      a: [display + ' is listed as ' + statusLabel(status) + ' (' + part + ') as of ' + UPDATED_EN + '.',
          '截至 ' + UPDATED_ZH + '，' + p.zh + '的状态为「' + statusLabelZh(status) + '」（' + partZh + '）。'] },
    { q: ['When is ' + display + ' expected to return?', p.zh + '预计什么时候复出？'],
      a: ['The expected return listed in the public snapshot is ' + fmtDate(expected) + '. Dates can change as teams update designations.',
          '公开快照中列出的预计复出日期为 ' + fmtDateZh(expected) + '。球队更新状态后日期可能变化。'] },
    { q: ['Which team does ' + display + ' play for?', p.zh + '效力于哪支球队？'],
      a: [display + ' plays for the ' + teamEn + ' (' + teamCode + ').',
          p.zh + '效力于' + teamZhName + '（' + teamCode + '）。'] }
  ] : [
    { q: ['Is ' + display + ' injured right now?', p.zh + '目前有伤病吗？'],
      a: ['No active designation appears in the current public injury snapshot as of ' + UPDATED_EN + '.',
          '截至 ' + UPDATED_ZH + '，当前公开伤病快照中没有该球员的伤病状态。'] }
  ];

  const related = [
    { href: 'injury-report.html', tag: ['REPORT', '报告'], title: ['NBA Injury Report — This Week', '本周 NBA 伤病报告'], sub: ['League-wide status and notable absences', '全联盟状态与重点缺阵'] },
    { href: 'injuries.html', tag: ['HUB', '中心'], title: ['Full Injury Center', '伤病中心'], sub: ['All ' + LEAGUE.length + ' active designations', '全部 ' + LEAGUE.length + ' 项当前状态'] },
    { href: 'faq.html', tag: ['FAQ', '问答'], title: ['Injury FAQ', '伤病常见问题'], sub: ['Status meanings, sources and update cadence', '状态含义、数据来源与更新'] },
    { href: 'injury-data-guide.html', tag: ['DATA', '数据'], title: ['Injury Data Guide', '伤病数据说明'], sub: ['Sources, definitions and disclaimers', '来源、名词解释与免责声明'] }
  ];
  const teamT = TEAMS.find((x) => x.codes.includes(teamCode));
  if (teamT) related.push({ href: 'injuries/teams/' + teamT.slug + '/', tag: ['TEAM', '球队'], title: [teamT.en + ' Injuries', teamT.zh + '伤病报告'], sub: [teamT.zh + ' injury report', teamT.zh + '伤病报告'] });
  if (p.profile) related.push({ href: 'players/' + p.slug + '/', tag: ['PROFILE', '档案'], title: [display + ' Player Profile', p.zh + '球员档案'], sub: ['Career stats, contract & transactions', '生涯数据、合同与交易'] });

  const extra = [
    { '@type': 'SportsPerson', '@id': url + '#person', 'name': display, 'alternateName': p.zh, 'sport': 'Basketball', 'url': url },
    { '@type': 'SportsTeam', '@id': url + '#team', 'name': teamEn, 'alternateName': teamCode, 'sport': 'Basketball', 'url': SITE + 'players.html' }
  ];
  const crumbs = [
    { label: ['Home', '首页'], href: 'index.html' },
    { label: ['Injuries', '伤病'], href: 'injuries.html' },
    { label: [display + ' Injury', p.zh + '伤病'], href: '' }
  ];

  let h = head({ title, titleZh, desc, descZh, canonical: url, base: '../../../', graph: graphFor({ url, name: title, desc, crumbs, faqs, extra }) });
  h += crumb(crumbs);
  h += '<div class="detail-hero reveal"><div class="detail-identity"><div class="detail-avatar">' +
    esc(display.split(/\s+/).slice(0, 2).map((x) => x.charAt(0)).join('').toUpperCase()) + '</div>' +
    '<div><h1 style="font-size:clamp(28px,4vw,44px)">' + bi(display + ' Injury Status', p.zh + ' · 伤病状态') + '</h1>' +
    '<div class="detail-chips"><span class="chip">' + esc(p.zh) + '</span><span class="chip">' + bi(teamEn, teamZhName || teamEn) + '</span>' +
    '<span class="chip">' + esc(teamCode || '—') + '</span>' + pill(status) + '</div></div></div>' +
    '<div class="detail-kpis">' +
    '<div class="detail-kpi"><b>' + bi(statusLabel(status), statusLabelZh(status)) + '</b><span>' + bi('Current designation', '当前状态') + '</span></div>' +
    '<div class="detail-kpi"><b>' + dateBi(expected) + '</b><span>' + bi('Expected return', '预计复出') + '</span></div>' +
    '<div class="detail-kpi"><b>' + dateBi(reported) + '</b><span>' + bi('Reported', '报告时间') + '</span></div>' +
    '<div class="detail-kpi"><b>' + esc(UPDATED_DAY) + '</b><span>' + bi('Snapshot date', '快照日期') + '</span></div>' +
    '</div></div>';
  h += updatedStamp();
  h += panel(['Original overview · ' + display, '原创解读 · ' + p.zh], ['editorial', '编辑综述'],
    '<div class="card"><p class="text-secondary" style="font-size:14px;line-height:1.8">' + bi(proseEn, proseZh) + '</p></div>');
  h += panel(['Injury details', '伤病详情'], ['current snapshot', '当前快照'],
    '<div class="card"><div class="grid-2" style="gap:16px">' +
    '<div><div class="kpi-label">' + bi('Player', '球员') + '</div><div style="font-size:15px;font-weight:700;margin-top:6px">' + esc(display) + ' · ' + esc(p.zh) + '</div></div>' +
    '<div><div class="kpi-label">' + bi('Team', '球队') + '</div><div style="font-size:15px;font-weight:700;margin-top:6px">' + esc(teamEn) + ' · ' + esc(teamZhName) + '</div></div>' +
    '<div><div class="kpi-label">' + bi('Status', '状态') + '</div><div style="margin-top:6px">' + pill(status) + '</div></div>' +
    '<div><div class="kpi-label">' + bi('Body part', '伤病部位') + '</div><div style="font-size:15px;font-weight:700;margin-top:6px">' + bi(part, partZh) + '</div></div>' +
    '<div><div class="kpi-label">' + bi('Reported', '报告时间') + '</div><div class="mono" style="font-size:14px;margin-top:6px">' + dateBi(reported) + '</div></div>' +
    '<div><div class="kpi-label">' + bi('Expected return', '预计复出') + '</div><div class="mono" style="font-size:14px;margin-top:6px">' + dateBi(expected) + '</div></div>' +
    '</div>' + (r && r.description ? '<p class="muted-sm" style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border-subtle)">' + esc(r.description) + '</p>' : '') + '</div>');
  h += panel(['Frequently asked questions', '常见问题'], '', faqBlock(faqs), 'var(--accent-violet)');
  h += '<section class="module-panel reveal"><div class="eyebrow">' + bi('Related', '相关') + '</div><h2 style="font-size:22px;margin:8px 0 16px">' + bi('Explore more injury pages', '浏览更多伤病页面') + '</h2>' +
    relatedLinks(related) + '</section>';
  h += foot(JSON.stringify({ kind: 'player', name: display + ' (' + p.zh + ')', team: teamEn,
    status: status, statusText: statusLabel(status), bodyPart: part, expectedReturn: fmtDate(expected),
    updated: UPDATED_EN, url: url }));
  write(slugUrl + 'index.html', h);
  return { url, slugUrl, title, desc };
}

/* =========================================================================
 * 3) "Today / This Week" NBA injury report article
 * ========================================================================= */
function buildReport() {
  const slugUrl = 'injury-report.html';
  const url = SITE + slugUrl;
  const out = LEAGUE.filter((r) => r.status === 'OUT');
  const dtd = LEAGUE.filter((r) => r.status === 'DAY_TO_DAY');
  const q = LEAGUE.filter((r) => r.status === 'QUESTIONABLE' || r.status === 'DOUBTFUL');
  const teamCount = new Set(LEAGUE.map((r) => r.team).filter(Boolean)).size;
  const title = 'NBA Injury Report Today & This Week — ' + UPDATED_EN + ' | Player Hub';
  const titleZh = '今日 / 本周 NBA 伤病报告 — ' + UPDATED_ZH + ' | 球员数据中心';
  const desc = 'Today and this week\'s NBA injury report (' + UPDATED_EN + '): ' + LEAGUE.length +
    ' active designations across ' + teamCount + ' teams, ' + out.length +
    ' Out. Notable absences, status breakdown and expected returns. Independent compiled data, not official NBA data.';
  const descZh = '今日及本周 NBA 伤病报告（' + UPDATED_ZH + '）：覆盖 ' + teamCount + ' 支球队的 ' + LEAGUE.length +
    ' 条伤病记录，' + out.length + ' 人确定缺阵。重点缺阵、状态分布与预计复出。独立汇编数据，非 NBA 官方数据。';

  const notable = PLAYERS.map((p) => ({ p, r: playerRow(p.match) })).filter((x) => x.r);
  const proseEn = 'This week\'s NBA injury report, compiled on ' + UPDATED_EN +
    ', tracks ' + LEAGUE.length + ' active designations across ' + teamCount + ' teams: ' + out.length +
    ' players listed as Out, ' + q.length + ' as Questionable or Doubtful, and ' + dtd.length +
    ' as Day-to-day. High-profile names on the board include ' +
    notable.slice(0, 5).map((x) => x.r.name + ' (' + x.r.team + ', ' + statusLabel(x.r.status) + ')').join(', ') +
    '. Statuses and expected-return dates reflect the latest public injury snapshot and can change as teams issue updates. ' +
    'Player Hub is an independent data project; this report is informational only, not an official NBA release or medical advice.';
  const proseZh = '本周 NBA 伤病报告（汇编于 ' + UPDATED_ZH + '）覆盖 ' + teamCount + ' 支球队的 ' + LEAGUE.length +
    ' 条伤病记录：' + out.length + ' 人确定缺阵（Out）、' + q.length + ' 人存疑（Questionable / Doubtful）、' + dtd.length +
    ' 人每日观察（Day-to-day）。名单中的高关注球员包括 ' +
    notable.slice(0, 5).map((x) => x.p.zh + '（' + x.r.team + '，' + statusLabelZh(x.r.status) + '）').join('、') +
    '。状态与预计复出日期来自最新公开伤病快照，会随球队更新而变化。本站为独立数据项目，仅作信息参考，非 NBA 官方发布或医疗建议。';

  const notableBody = notable.map((x) =>
    '<tr><td class="strong">' + bi(x.r.name, x.p.zh) + '</td>' +
    '<td>' + bi(SEO.teamFull(x.r.team), teamZh(x.r.team)) + '</td><td>' + pill(x.r.status) + '</td>' +
    '<td>' + bi(x.r.bodyPart || '—', ZH_NAMES ? (ZH_NAMES.zhInjury(x.r.bodyPart) || x.r.bodyPart || '—') : (x.r.bodyPart || '—')) + '</td><td>' + dateBi(x.r.expectedReturn) + '</td></tr>'
  ).join('');

  const byTeam = TEAMS.map((t) => ({ t, rows: teamRows(t.codes) })).sort((a, b) => b.rows.length - a.rows.length);
  const teamBody = byTeam.map((x) =>
    '<tr><td class="strong">' + bi(x.t.en, x.t.zh) + '</td>' +
    '<td class="num">' + x.rows.length + '</td><td class="num" style="color:var(--accent-rose)">' + x.rows.filter((r) => r.status === 'OUT').length + '</td>' +
    '<td><a class="dt-link" href="injuries/teams/' + x.t.slug + '/">' + bi('View team report →', '查看球队报告 →') + '</a></td></tr>'
  ).join('');

  const faqs = [
    { q: ['How often is this NBA injury report updated?', '这份 NBA 伤病报告多久更新一次？'],
      a: ['The underlying public injury snapshot refreshes daily; this report and all topic pages rebuild automatically on each refresh (last updated ' + UPDATED_EN + ').',
          '底层公开伤病快照每日刷新，本报告及全部专题页会随之自动重建（最后更新 ' + UPDATED_ZH + '）。'] },
    { q: ['What does "Out" mean on the injury report?', '伤病报告中的「Out（缺阵）」是什么意思？'],
      a: ['"Out" means the player is ruled out for the relevant game. See the injury data guide for all five designations.',
          '「Out」指球员确定缺席对应场次。五种状态的完整定义见伤病数据说明页。'] },
    { q: ['Is this an official NBA injury report?', '这是 NBA 官方伤病报告吗？'],
      a: ['No. Player Hub independently compiles public reporting (ESPN feed plus curated seed) and is not affiliated with the NBA or any team.',
          '不是。球员数据中心独立汇编公开报道（ESPN 数据源及精选记录），与 NBA 或任何球队均无关联。'] }
  ];

  const related = [
    { href: 'injuries.html', tag: ['HUB', '中心'], title: ['Full Injury Center', '伤病中心'], sub: ['Filter all ' + LEAGUE.length + ' designations', '筛选全部 ' + LEAGUE.length + ' 项状态'] },
    { href: 'injury-data-guide.html', tag: ['DATA', '数据'], title: ['Injury Data Guide', '伤病数据说明'], sub: ['Status definitions and sources', '状态定义与数据来源'] },
    { href: 'faq.html', tag: ['FAQ', '问答'], title: ['Injury FAQ', '伤病常见问题'], sub: ['Common questions answered', '常见问题解答'] }
  ];
  TEAMS.slice(0, 3).forEach((t) => related.push({ href: 'injuries/teams/' + t.slug + '/', tag: ['TEAM', '球队'], title: [t.short + ' Injury Report', t.zh + '伤病报告'], sub: [t.zh + ' · ' + teamRows(t.codes).length + ' listed', t.zh + ' · ' + teamRows(t.codes).length + ' 人上榜'] }));

  const extra = [
    { '@type': 'Article', '@id': url + '#article', 'headline': title, 'description': desc,
      'datePublished': UPDATED, 'dateModified': UPDATED,
      'author': { '@type': 'Organization', 'name': 'Player Hub' },
      'publisher': { '@type': 'Organization', 'name': 'Player Hub', 'url': SITE },
      'mainEntityOfPage': { '@id': url + '#webpage' },
      'about': 'NBA injuries and player availability' }
  ];
  const crumbs = [ { label: ['Home', '首页'], href: 'index.html' }, { label: ['Injuries', '伤病'], href: 'injuries.html' }, { label: ['Weekly Injury Report', '本周伤病报告'], href: '' } ];

  let h = head({ title, titleZh, desc, descZh, canonical: url, base: '', graph: graphFor({ url, name: title, desc, crumbs, faqs, extra }) });
  h += crumb(crumbs);
  h += '<div class="detail-hero reveal"><div class="detail-identity"><div><div class="eyebrow" style="color:var(--accent-rose)">' + bi('WEEKLY REPORT', '本周报告') + ' · ' + dateBi(UPDATED) + '</div>' +
    '<h1 style="font-size:clamp(28px,4vw,44px);margin-top:10px">' + bi('NBA Injury Report — Today & This Week', 'NBA 伤病报告 — 今日与本周') + '</h1>' +
    '<div class="detail-chips"><span class="chip">' + LEAGUE.length + bi(' designations', ' 项状态') + '</span><span class="chip">' + teamCount + bi(' teams', ' 支球队') + '</span><span class="chip">' + dateBi(UPDATED) + '</span></div></div></div>' +
    '<div class="detail-kpis">' +
    '<div class="detail-kpi"><b>' + LEAGUE.length + '</b><span>' + bi('On report', '上榜人数') + '</span></div>' +
    '<div class="detail-kpi"><b style="color:var(--accent-rose)">' + out.length + '</b><span>' + bi('Out', '确定缺阵') + '</span></div>' +
    '<div class="detail-kpi"><b style="color:var(--accent-amber)">' + q.length + '</b><span>' + bi('Q / D', '存疑 / 大概率缺阵') + '</span></div>' +
    '<div class="detail-kpi"><b style="color:var(--accent-blue)">' + dtd.length + '</b><span>' + bi('Day-to-day', '每日观察') + '</span></div>' +
    '</div></div>';
  h += updatedStamp();
  h += panel(['This week in review · original summary', '本周综述 · 原创摘要'], ['editorial', '编辑综述'],
    '<div class="card"><p class="text-secondary" style="font-size:14px;line-height:1.8">' + bi(proseEn, proseZh) + '</p></div>');
  h += panel(['Notable absences', '重点缺阵'], [notable.length + ' players', notable.length + ' 名球员'],
    table([['Player', '球员'], ['Team', '球队'], ['Status', '状态'], ['Body part', '伤病部位'], ['Expected return', '预计复出']], notableBody,
      ['High-search-volume players currently on the injury report · ' + UPDATED_EN,
       '当前伤病名单中的高关注球员 · ' + UPDATED_ZH]), 'var(--accent-rose)');
  h += panel(['Featured teams by injury count', '重点球队伤病统计'], [TEAMS.length + ' teams', TEAMS.length + ' 支球队'],
    table([['Team', '球队'], ['Listed', '上榜'], ['Out', '缺阵'], ['Detail', '详情']], teamBody,
      ['Five featured teams · see each team\'s dedicated injury page for the full list',
       '五支重点球队 · 完整名单见各队专属伤病页']), 'var(--accent-blue)');
  h += panel(['Frequently asked questions', '常见问题'], '', faqBlock(faqs), 'var(--accent-violet)');
  h += '<section class="module-panel reveal"><div class="eyebrow">' + bi('Related', '相关') + '</div><h2 style="font-size:22px;margin:8px 0 16px">' + bi('Explore more injury pages', '浏览更多伤病页面') + '</h2>' +
    relatedLinks(related) + '</section>';
  h += foot(JSON.stringify({ kind: 'board', name: 'NBA Injury Report', team: 'All teams',
    statusText: LEAGUE.length + ' active designations', bodyPart: out.length + ' Out · ' + teamCount + ' teams',
    updated: UPDATED_EN, url: url }));
  write(slugUrl, h);
  return { url, slugUrl, title, desc };
}

/* =========================================================================
 * 4) FAQ page
 * ========================================================================= */
function buildFaq() {
  const slugUrl = 'faq.html';
  const url = SITE + slugUrl;
  const title = 'NBA Injury Report FAQ — Status Meanings, Sources & Updates | Player Hub';
  const titleZh = 'NBA 伤病报告常见问题 — 状态含义、数据来源与更新 | 球员数据中心';
  const desc = 'Frequently asked questions about NBA injury statuses (Out, Doubtful, Questionable, Day-to-day, Probable), data sources, update frequency and how Player Hub compiles injury reports.';
  const descZh = '关于 NBA 伤病状态（Out、Doubtful、Questionable、Day-to-day、Probable）、数据来源、更新频率以及球员数据中心如何汇编伤病报告的常见问题。';
  const faqs = [
    { q: ['What do the NBA injury status labels mean?', 'NBA 伤病状态标签分别是什么意思？'],
      a: ['Out = ruled out of the game; Doubtful = unlikely to play (roughly 25% chance); Questionable = uncertain, roughly 50/50; Day-to-day = decision closer to tip-off; Probable = expected to play (roughly 75%). These are standard public reporting labels, not guarantees.',
          'Out = 确定缺阵；Doubtful = 大概率缺阵（约 25% 出场可能）；Questionable = 出场存疑（约五五开）；Day-to-day = 接近开赛时决定；Probable = 预计出场（约 75%）。这些是公开报道的通用标签，并非保证。'] },
    { q: ['Where does Player Hub get injury data?', '球员数据中心的伤病数据来自哪里？'],
      a: ['The league-wide injury board is compiled from the ESPN public injury feed, supplemented by a curated set of tracked player records. See the injury data guide for full details.',
          '全联盟伤病榜整理自 ESPN 公开伤病数据源，并补充精选追踪球员记录。详见伤病数据说明页。'] },
    { q: ['How often is the injury report updated?', '伤病报告多久更新一次？'],
      a: ['The underlying snapshot is refreshed daily by an automated job, and every injury topic page rebuilds with the latest timestamp shown at the top of the page.',
          '底层快照由自动化任务每日刷新，所有伤病专题页都会随页面顶部的最新时间戳自动重建。'] },
    { q: ['Is Player Hub an official NBA website?', '球员数据中心是 NBA 官方网站吗？'],
      a: ['No. Player Hub is an independent data project and is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player.',
          '不是。球员数据中心是独立数据项目，与 NBA、任何球队或任何球员均无关联、未获认可或赞助。'] },
    { q: ['Does "expected return" mean the player will definitely play that day?', '「预计复出」是否意味着球员当天一定出战？'],
      a: ['No. Expected return is a date reported in public sources and often represents an earliest target or re-evaluation window. It can move as teams update the designation.',
          '不是。预计复出是公开来源报告的日期，通常代表最早目标或复查窗口，会随球队更新状态而变动。'] },
    { q: ['Can I use this data for Fantasy basketball?', '这些数据能用于梦幻篮球（Fantasy）吗？'],
      a: ['The injury board is useful context for Fantasy planning, but all figures are informational only and are not predictions, lineup recommendations, or professional advice.',
          '伤病榜可作为梦幻篮球规划的参考背景，但所有数据仅供参考，不构成预测、阵容建议或专业意见。'] },
    { q: ['What happened to a player who is no longer on the report?', '从伤病榜移除的球员去哪了？'],
      a: ['When a player is removed from the public injury snapshot, their status updates accordingly on the next rebuild. Dedicated player injury pages remain live so historical links keep working.',
          '当球员从公开伤病快照中移除时，其状态会在下次重建时相应更新。专属球员伤病页仍会保留，确保历史链接可用。'] },
    { q: ['How do I report a data error?', '如何反馈数据错误？'],
      a: ['Use the contact page to send a correction request. We review public-source discrepancies and refresh the snapshot on the next scheduled run.',
          '可通过联系页提交更正请求。我们会核对公开来源差异，并在下次定时任务中刷新快照。'] }
  ];
  const crumbs = [ { label: ['Home', '首页'], href: 'index.html' }, { label: ['Injuries', '伤病'], href: 'injuries.html' }, { label: ['FAQ', '常见问题'], href: '' } ];
  const related = [
    { href: 'injury-data-guide.html', tag: ['DATA', '数据'], title: ['Injury Data Guide', '伤病数据说明'], sub: ['Sources, fields and definitions', '来源、字段与名词解释'] },
    { href: 'injury-report.html', tag: ['REPORT', '报告'], title: ['NBA Injury Report — This Week', '本周 NBA 伤病报告'], sub: ['Current league-wide summary', '当前全联盟汇总'] },
    { href: 'injuries.html', tag: ['HUB', '中心'], title: ['Full Injury Center', '伤病中心'], sub: ['Filter all injuries by team and status', '按球队与状态筛选全部伤病'] }
  ];

  let h = head({ title, titleZh, desc, descZh, canonical: url, base: '', graph: graphFor({ url, name: title, desc, crumbs, faqs }) });
  h += crumb(crumbs);
  h += '<div class="detail-hero reveal"><div class="detail-identity"><div><div class="eyebrow" style="color:var(--accent-cyan)">' + bi('HELP CENTER', '帮助中心') + '</div>' +
    '<h1 style="font-size:clamp(28px,4vw,44px);margin-top:10px">' + bi('Injury Report FAQ', '伤病报告常见问题') + '</h1>' +
    '<p class="text-secondary" style="margin-top:10px;font-size:14px;max-width:640px">' + bi('Status meanings, data sources, update cadence and common questions about Player Hub injury pages.', '状态含义、数据来源、更新频率以及球员数据中心伤病页面的常见问题。') + '</p></div></div></div>';
  h += updatedStamp();
  h += panel(['Frequently asked questions', '常见问题'], [faqs.length + ' answers', faqs.length + ' 条解答'], faqBlock(faqs), 'var(--accent-violet)');
  h += '<section class="module-panel reveal"><div class="eyebrow">' + bi('Related', '相关') + '</div><h2 style="font-size:22px;margin:8px 0 16px">' + bi('Keep exploring', '继续浏览') + '</h2>' + relatedLinks(related) + '</section>';
  h += foot(JSON.stringify({ kind: 'site', name: 'Injury Report FAQ', updated: UPDATED_EN, url: url }));
  write(slugUrl, h);
  return { url, slugUrl, title, desc };
}

/* =========================================================================
 * 5) Injury data guide page
 * ========================================================================= */
function buildDataGuide() {
  const slugUrl = 'injury-data-guide.html';
  const url = SITE + slugUrl;
  const title = 'NBA Injury Data Guide — Sources, Status Definitions & Updates | Player Hub';
  const titleZh = 'NBA 伤病数据说明 — 来源、状态定义与更新 | 球员数据中心';
  const desc = 'How Player Hub compiles NBA injury data: ESPN public injury feed and curated records, status definitions, expected-return semantics, update schedule and disclaimers.';
  const descZh = '球员数据中心如何汇编 NBA 伤病数据：ESPN 公开伤病数据源与精选记录、状态定义、预计复出口径、更新计划与免责声明。';
  const defRows = [
    ['OUT', ['Ruled out', '确定缺阵'], ['Player will not play in the referenced game.', '球员将缺席对应场次。']],
    ['DOUBTFUL', ['Doubtful', '大概率缺阵'], ['Unlikely to play, roughly 25% chance.', '出场可能性低，约 25%。']],
    ['QUESTIONABLE', ['Questionable', '出场存疑'], ['Uncertain, roughly 50/50 decision.', '出场不确定，约五五开。']],
    ['DAY_TO_DAY', ['Day-to-day', '每日观察'], ['Status evaluated close to game time.', '接近开赛时评估状态。']],
    ['PROBABLE', ['Probable', '可能出场'], ['Expected to play, roughly 75% chance.', '预计出场，约 75%。']]
  ].map(([code, label, meaning]) =>
    '<tr><td>' + pill(code) + '</td><td class="strong">' + b(label) + '</td><td>' + b(meaning) + '</td></tr>'
  ).join('');
  const faqs = [
    { q: ['What is the primary source for the injury board?', '伤病榜的主要数据来源是什么？'],
      a: ['The league-wide injury board comes from the ESPN public injury feed, refreshed daily by an automated job. A curated set of tracked player records supplements the dashboard and profile pages.',
          '全联盟伤病榜来自 ESPN 公开伤病数据源，由自动化任务每日刷新，并补充精选追踪球员记录以支撑首页与球员档案页。'] },
    { q: ['Why do names and injury details sometimes appear in English?', '为什么部分姓名与伤病描述会显示英文？'],
      a: ['Injury descriptions are localized where a reliable translation exists; some source text is kept as published by ESPN to preserve accuracy.',
          '有可靠译名时会对伤病描述做本地化；部分原文为避免失真，沿用 ESPN 发布时的英文表述。'] },
    { q: ['Are these official NBA injury reports?', '这些是 NBA 官方伤病报告吗？'],
      a: ['No. Player Hub independently compiles public reporting and is not affiliated with the NBA or any team.',
          '不是。球员数据中心独立汇编公开报道，与 NBA 或任何球队均无关联。'] },
    { q: ['Does injury information constitute medical advice?', '伤病信息是否构成医疗建议？'],
      a: ['No. Injury details are provided for informational purposes only and are not medical advice.',
          '不是。伤病详情仅作信息参考，不构成医疗建议。'] }
  ];
  const crumbs = [ { label: ['Home', '首页'], href: 'index.html' }, { label: ['Injuries', '伤病'], href: 'injuries.html' }, { label: ['Injury Data Guide', '伤病数据说明'], href: '' } ];
  const related = [
    { href: 'faq.html', tag: ['FAQ', '问答'], title: ['Injury Report FAQ', '伤病报告常见问题'], sub: ['Common questions answered', '常见问题解答'] },
    { href: 'injury-report.html', tag: ['REPORT', '报告'], title: ['NBA Injury Report — This Week', '本周 NBA 伤病报告'], sub: ['Current league-wide summary', '当前全联盟汇总'] },
    { href: 'methodology.html', tag: ['METHOD', '方法'], title: ['Site Methodology', '站点数据说明'], sub: ['Data pipeline and scoring notes', '数据管线与评分说明'] }
  ];

  let h = head({ title, titleZh, desc, descZh, canonical: url, base: '', graph: graphFor({ url, name: title, desc, crumbs, faqs }) });
  h += crumb(crumbs);
  h += '<div class="detail-hero reveal"><div class="detail-identity"><div><div class="eyebrow" style="color:var(--accent-cyan)">' + bi('DATA DOCUMENTATION', '数据文档') + '</div>' +
    '<h1 style="font-size:clamp(28px,4vw,44px);margin-top:10px">' + bi('Injury Data Guide', '伤病数据说明') + '</h1>' +
    '<p class="text-secondary" style="margin-top:10px;font-size:14px;max-width:640px">' + bi('Sources, status definitions, fields and update cadence behind the Player Hub injury pages.', '球员数据中心伤病页面背后的数据来源、状态定义、字段与更新机制。') + '</p></div></div></div>';
  h += updatedStamp();
  h += panel(['Sources & update cadence', '来源与更新机制'], ['transparency', '透明说明'],
    '<div class="card"><p class="text-secondary" style="font-size:14px;line-height:1.8">' +
    bi('Player Hub compiles its league-wide injury board from the ESPN public injury feed (' + LEAGUE.length +
      ' active designations in the current snapshot), supplemented by a curated set of tracked player profiles, contracts and transactions. The snapshot is refreshed daily by an automated GitHub Actions job that writes assets/data/data.json and rebuilds every static page with the new date stamp (' +
      UPDATED_EN + '). When a source is temporarily unavailable, the previous successful snapshot is retained rather than showing empty or zero values.',
      '球员数据中心从 ESPN 公开伤病数据源汇编全联盟伤病榜（当前快照含 ' + LEAGUE.length +
      ' 项伤病状态），并补充精选追踪球员档案、合同与交易记录。快照由 GitHub Actions 自动化任务每日刷新，写入 assets/data/data.json 并以新日期戳（' +
      UPDATED_ZH + '）重建所有静态页面。当数据源暂时不可用时，系统会保留上次成功的快照，而非显示空白或 0。') +
    '</p></div>');
  h += panel(['Status definitions', '状态定义'], ['5 designations', '5 种状态'],
    table([['Status', '状态'], ['Label', '标签'], ['Meaning', '含义']], defRows, ['Standard public reporting labels · not guarantees', '公开报道通用标签 · 非保证']), 'var(--accent-amber)');
  h += panel(['Fields on the injury board', '伤病榜字段'], ['schema', '字段说明'],
    table([['Field', '字段'], ['Description', '说明']], [
      [['Player', '球员'], ['Player name, localized where a Chinese name is available.', '球员姓名，有中文译名时显示中文。']],
      [['Team', '球队'], ['Team abbreviation and full name.', '球队缩写与全称。']],
      [['Status', '状态'], ['Current designation (Out / Doubtful / Questionable / Day-to-day / Probable).', '当前伤病状态（缺阵 / 大概率缺阵 / 存疑 / 每日观察 / 可能出场）。']],
      [['Body part', '伤病部位'], ['Injured area or description as reported by the source.', '数据源报告的受伤部位或描述。']],
      [['Reported', '报告时间'], ['Date the designation was reported.', '该状态被报告的日期。']],
      [['Expected return', '预计复出'], ['Reported target or re-evaluation date, when available.', '公开报告的目标复出或复查日期（如有）。']]
    ].map(([fld, desc]) => '<tr><td class="strong">' + b(fld) + '</td><td>' + b(desc) + '</td></tr>').join(''),
      ['Compiled ' + UPDATED_EN + ' · not official NBA data', '汇编于 ' + UPDATED_ZH + ' · 非 NBA 官方数据']), 'var(--accent-blue)');
  h += panel(['Frequently asked questions', '常见问题'], '', faqBlock(faqs), 'var(--accent-violet)');
  h += '<section class="module-panel reveal"><div class="eyebrow">' + bi('Related', '相关') + '</div><h2 style="font-size:22px;margin:8px 0 16px">' + bi('Keep exploring', '继续浏览') + '</h2>' + relatedLinks(related) + '</section>';
  h += foot(JSON.stringify({ kind: 'site', name: 'Injury Data Guide', updated: UPDATED_EN, url: url }));
  write(slugUrl, h);
  return { url, slugUrl, title, desc };
}

/* =========================================================================
 * 6) Featured-team injury rails (rendered on injuries.html)
 * =========================================================================
 * For each of the 5 featured teams, resolve every injured player on the
 * current league snapshot to their player profile page: /players/<slug>/.
 * Curated profiles match by name slug (with generational-suffix aliases);
 * the remaining players are synthesized as full profiles by
 * scripts/build-player-pages.mjs, which runs before this script.
 * Writes assets/data/featured-injuries.js (window.__FEATURED_INJURIES__) so
 * injuries.html can render the horizontal player rails on both http:// and
 * file:// without an extra fetch, and keeps every card link live.
 * ========================================================================= */
function buildFeaturedInjuries() {
  const STATUS_ORDER = { OUT: 0, DOUBTFUL: 1, QUESTIONABLE: 2, DAY_TO_DAY: 3, PROBABLE: 4, HEALTHY: 5 };
  const teams = TEAMS.map((t) => {
    const rows = teamRows(t.codes).slice().sort((a, b) =>
      (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) ||
      String(b.reportedAt).localeCompare(String(a.reportedAt)));
    const players = rows.map((r) => {
      const s = slug(r.name);
      const profile = resolveProfile(r) || s;
      return {
        name: r.name,
        // Full Chinese name for the card title: two different players can
        // share a surname-based short name (LeBron / Bronny James both map to
        // "詹姆斯"), and a Lakers row reading "詹姆斯" looks like the wrong
        // player is still on the Lakers.
        zh: (ZH_NAMES && ZH_NAMES.toZh(r.name)) || r.name,
        zhShort: zhShortName(r.name) || r.name,
        slug: s,
        status: r.status || 'QUESTIONABLE',
        bodyPart: r.bodyPart || '',
        bodyPartZh: zhBodyPart(r.bodyPart),
        expectedReturn: r.expectedReturn || '',
        // Explicit index.html so both file:// previews and static hosts resolve
        // the page (a bare directory URL is not auto-indexed under file://).
        href: 'players/' + profile + '/index.html'
      };
    });
    return {
      slug: t.slug,
      en: t.short,
      fullEn: t.en,
      zh: t.zh,
      code: t.code,
      teamHref: 'injuries/teams/' + t.slug + '/',
      players: players
    };
  });
  const payload = { updated: UPDATED_DAY, teams: teams };
  write('assets/data/featured-injuries.js',
    '/* Auto-generated by scripts/build-injury-pages.mjs — do not edit by hand. */\n' +
    'window.__FEATURED_INJURIES__ = ' + JSON.stringify(payload) + ';\n');
  return [];
}

/* =========================================================================
 * sitemap merge (idempotent)
 * ========================================================================= */
function updateSitemap(entries) {
  const file = path.join(ROOT, 'sitemap.xml');
  let xml = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const managed = new Set(entries.map((e) => e.loc));
  // Remove any prior <url> block whose loc we manage (or that lives under injuries/).
  xml = xml.replace(/  <url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>\n?/g, (block, loc) => {
    if (managed.has(loc) || loc.indexOf(SITE + 'injuries/') === 0) return '';
    return block;
  });
  const blocks = entries.map((e) => '  <url>\n' +
    '    <loc>' + e.loc + '</loc>\n' +
    '    <lastmod>' + UPDATED_DAY + '</lastmod>\n' +
    '    <xhtml:link rel="alternate" hreflang="en" href="' + e.loc + '" />\n' +
    '    <xhtml:link rel="alternate" hreflang="zh-CN" href="' + e.loc + '?lang=zh" />\n' +
    '    <xhtml:link rel="alternate" hreflang="x-default" href="' + e.loc + '" />\n' +
    '    <changefreq>' + e.changefreq + '</changefreq>\n' +
    '    <priority>' + e.priority + '</priority>\n' +
    '  </url>').join('\n');
  xml = xml.replace('</urlset>', blocks + '\n</urlset>');
  fs.writeFileSync(file, xml, 'utf8');
}

/* --------------------------- main --------------------------- */
function main() {
  const entries = [];
  TEAMS.forEach((t) => {
    const r = buildTeamPage(t);
    entries.push({ loc: r.url, changefreq: 'daily', priority: '0.8' });
  });
  PLAYERS.forEach((p) => {
    const r = buildPlayerPage(p);
    entries.push({ loc: r.url, changefreq: 'daily', priority: '0.8' });
  });
  [buildReport(), buildFaq(), buildDataGuide()].forEach((r) => {
    entries.push({ loc: r.url, changefreq: r.slugUrl === 'faq.html' ? 'monthly' : 'daily',
      priority: r.slugUrl === 'faq.html' ? '0.5' : '0.7' });
  });
  const generated = buildFeaturedInjuries();
  entries.push(...generated);
  updateSitemap(entries);
  console.log('[build-injury-pages] wrote ' + entries.length + ' injury topic pages + sitemap.xml');
}

try { main(); }
catch (e) { console.error('[build-injury-pages] FATAL: ' + e.stack); process.exit(1); }
