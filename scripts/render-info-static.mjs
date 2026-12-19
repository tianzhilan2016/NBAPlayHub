#!/usr/bin/env node
/* =============================================================================
 * Inject static, crawlable HTML into the 6 compliance/info pages.
 *
 * The info pages previously shipped an empty <div id="info-root"></div> and
 * relied entirely on info.js to build the H1 + body at runtime. Search engines
 * that inspect initial HTML (or users with JS disabled) saw no heading and no
 * content. This script renders the exact same content from the single source
 * of truth (PAGES in assets/js/info.js) into each HTML file as static markup:
 *   - <h1> + intro + <h2> sections (no H1->H3 skip)
 *   - every text node carries data-i18n so client-side language switching and
 *     snapshot-date normalization still work
 *   - no .reveal class (opacity:0 would hide content without JS)
 *
 * info.js render() detects the pre-rendered H1 and only syncs i18n/date, so the
 * static markup is never wiped on load. Re-run after editing info.js PAGES.
 * ============================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const infoSrc = fs.readFileSync(path.join(ROOT, 'assets/js/info.js'), 'utf8');
const m = infoSrc.match(/var PAGES = (\{[\s\S]*?\n  \});/);
if (!m) throw new Error('Could not extract PAGES from assets/js/info.js');
const PAGES = vm.runInNewContext('(' + m[1] + ')');

function attr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function staticMarkup(page) {
  const eyebrow = '<div class="eyebrow" style="font-size:11px;margin-top:14px" data-i18n="' + attr(page.eyebrow) + '">' + attr(page.eyebrow) + '</div>';
  const h1 = '<h1 style="margin-top:12px;font-size:clamp(32px,4vw,50px)" data-i18n="' + attr(page.title) + '">' + attr(page.title) + '</h1>';
  const intro = '<p class="text-secondary" style="margin-top:18px;font-size:16px;line-height:1.7" data-i18n="' + attr(page.intro) + '">' + attr(page.intro) + '</p>';
  const sections = page.body.map(function (b, i) {
    const idx = '<div class="eyebrow" style="font-size:10px">' + String(i + 1).padStart(2, '0') + '</div>';
    const h2 = '<h2 style="margin-top:12px;font-size:18px" data-i18n="' + attr(b.h) + '">' + attr(b.h) + '</h2>';
    // Email entry contains an <a> link; emit its HTML verbatim without data-i18n
    // so I18N.apply() does not replace child nodes with plain text.
    const p = /<a\b/.test(b.p)
      ? '<p class="text-secondary" style="margin-top:10px;font-size:14px;line-height:1.75">' + b.p + '</p>'
      : '<p class="text-secondary" style="margin-top:10px;font-size:14px;line-height:1.75" data-i18n="' + attr(b.p) + '">' + attr(b.p) + '</p>';
    return '<section class="card" style="margin-bottom:16px">' + idx + h2 + p + '</section>';
  }).join('');
  const noticeText = 'All figures on this site are sample data, not live and not official NBA data.';
  const disclaimerText = 'See the full disclaimer.';
  const notice =
    '<div class="notice cyan" style="margin-top:24px"><span data-i18n="' + attr(noticeText) + '">' + attr(noticeText) +
    '</span> <a href="disclaimer.html" style="color:var(--accent-cyan)" data-i18n="' + attr(disclaimerText) + '">' + attr(disclaimerText) + '</a></div>';
  return (
    '<div style="max-width:820px">' + eyebrow + h1 + intro + '</div>' +
    '<div style="max-width:820px;margin-top:48px">' + sections + '</div>' +
    notice
  );
}

let changed = 0;
for (const [key, page] of Object.entries(PAGES)) {
  const file = path.join(ROOT, key + '.html');
  if (!fs.existsSync(file)) throw new Error('Missing page: ' + file);
  let html = fs.readFileSync(file, 'utf8');
  const marker = '<main class="main"><div class="container" id="info-root"></div></main>';
  if (html.includes(marker)) {
    html = html.replace(marker, '<main class="main"><div class="container" id="info-root">' + staticMarkup(page) + '</div></main>');
  } else {
    // Idempotent re-run: replace existing content inside #info-root
    const re = /(<main class="main"><div class="container" id="info-root">)[\s\S]*?(<\/div><\/main>)/;
    if (!re.test(html)) throw new Error('Could not locate #info-root in ' + file);
    html = html.replace(re, '$1' + staticMarkup(page) + '$2');
  }
  fs.writeFileSync(file, html, 'utf8');
  changed++;
}
console.log('Rendered static content into ' + changed + ' info pages.');
