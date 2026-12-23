/* Static information pages — shared renderer for Phase 1 compliance pages. */
(function (global) {
  'use strict';

  function I(s) { return global.I18N ? global.I18N.t(s) : s; }

  var PAGES = {
    about: {
      eyebrow: 'About the project',
      title: 'A clearer way to read a player.',
      intro: 'Player Hub is an independent data product that brings four dimensions of NBA player information into a single, structured profile: injuries, transactions, contracts and career production.',
      body: [
        { h: 'Why this exists', p: 'Injury status lives on one site, salary on another, career totals on a third. The connections between them — how a contract guarantee interacts with availability, or how production changes after a trade — are exactly where the interesting questions sit. This project puts those signals side by side.' },
        { h: 'Design principles', p: 'This is a data terminal, not a sports portal. No banner ads, no team logos, no player photography and no news feed. A restrained dark interface, tabular numerals, consistent color tokens and deliberate motion keep attention on the numbers.' },
        { h: 'Current phase', p: 'Phase 1 is a fully static site. All figures are a curated sample dataset used to validate structure and visual quality. There is no live data source, no backend, no user accounts and no advertising. Phase 2 will connect compliant data providers and move the data layer to server-rendered updates.' },
        { h: 'Independence', p: 'This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player. All trademarks belong to their respective owners.' }
      ]
    },
    methodology: {
      eyebrow: 'Data methodology',
      title: 'How the numbers are defined.',
      intro: 'Data is compiled from publicly available sources and updated periodically. This version uses a curated sample dataset for structural and design validation. Field definitions and calculation notes are listed below.',
      body: [
        { h: 'Availability & injury', p: 'Status values follow public reporting conventions: OUT (ruled out), DOUBTFUL (unlikely), QUESTIONABLE (uncertain), PROBABLE (likely), DAY_TO_DAY (re-evaluated daily) and HEALTHY (not listed). “Games missed” counts consecutive absences attributed to the listed injury in the sample record.' },
        { h: 'Season box-score fields', p: 'GP = games played. GS = games started. MPG / PPG / RPG / APG / SPG / BPG / TOV = per-game minutes, points, rebounds, assists, steals, blocks and turnovers. FG%, 3P% and FT% are shooting percentages stored as decimals and displayed to one decimal place.' },
        { h: 'True shooting percentage', p: 'TS% is a shooting-efficiency metric that accounts for two-pointers, three-pointers and free throws. Values in this sample are illustrative and are shown to one decimal place.' },
        { h: 'Salary & contract', p: 'All amounts are in USD and stored as integers. Annual average is total value divided by contract years. Guaranteed amount is the protected portion of the total. Option years (team or player) are labeled where present. Contract figures are compiled from public reporting and are not official contract documents.' },
        { h: 'Derived scores', p: 'Value score approximates points produced per $10M of annual salary. Risk score is an illustrative weighted estimate from annual salary (30%), availability status (30%) and injury designation (40%); the public injury feed does not publish games missed. Availability is estimated from recorded absences. All three are illustrative calculations over compiled public data, not predictive or official metrics, and may be delayed or change without notice. Compiled from public reporting, not official NBA data.' },
        { h: 'Missing data', p: 'Missing fields are rendered as an em dash (—). The sample dataset is intentionally partial in places to validate empty states.' }
      ]
    },
    disclaimer: {
      eyebrow: 'Legal',
      title: 'Disclaimer',
      intro: 'All data on this site is provided for informational purposes only and is compiled from public sources. Injury, transaction, contract and statistical information may be delayed, incomplete or inaccurate. Contract figures are not official documents.',
      body: [
        { h: 'No professional advice', p: 'Nothing on this site constitutes medical, financial, betting, or professional advice. This site does not provide odds, betting recommendations, or guaranteed returns. Users should independently verify key information before making any decision and should not use this site as the sole basis for fantasy sports, wagering, medical or financial decisions.' },
        { h: 'No affiliation', p: 'This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player. NBA, team and player names and abbreviations are used solely for factual identification; all trademarks belong to their respective owners. No official logos, player photography or protected visual assets are used.' },
        { h: 'Sample data', p: 'The current version uses a curated sample dataset. It is not a live feed and may not reflect current reality.' },
        { h: 'External sources', p: 'Where public reporting is referenced, accuracy is not guaranteed. Corrections can be requested through the contact page.' }
      ]
    },
    privacy: {
      eyebrow: 'Legal',
      title: 'Privacy policy',
      intro: 'This static site is designed to collect as little information as possible. There are no accounts and no sign-in. The only data you submit is an optional feedback message.',
      body: [
        { h: 'Information we collect', p: 'Search, filtering and language switching run entirely in your browser. If you choose to send feedback, we store the message text, the page URL it was sent from, the submission time and a one-way hash prefix of your IP address. No other personal information is collected.' },
        { h: 'Feedback messages', p: 'Feedback submitted on the feedback page is appended as plain text to a file in this project\'s public GitHub repository. Do not include private information in your message. The IP hash is irreversible and is used only to spot repeated spam; raw IP addresses are never stored in the file.' },
        { h: 'Privacy-first analytics', p: 'Traffic is measured with Cloudflare Web Analytics (cookieless) and Google Analytics 4. GA4 uses first-party _ga cookies to report aggregate page views, referrers, countries and device types; IP addresses are anonymised and Google Signals, advertising and retargeting are disabled via Consent Mode. No ad-personalisation data is collected. You can opt out of GA4 at any time; the choice is stored locally on your device.' },
        { h: 'Language preference', p: 'To keep your language choice across pages, the site saves the code "zh" or "en". It is written to localStorage, sessionStorage, a first-party cookie named playerhub-lang (one year, SameSite=Lax), window.name and the ?lang= URL parameter. This is a strictly necessary preference used only to display the site in your chosen language; it contains no personal data and is not used for tracking. Clearing browser site data removes it.' },
        { h: 'Logs', p: 'Static hosting providers may keep standard server access logs (such as IP address and user agent) as part of delivering the site. These are controlled by your hosting provider and are not used by this site for analytics.' },
        { h: 'Future changes', p: 'If data collection is introduced, this policy will be updated before it takes effect. Material changes will be clearly noted on this page.' },
        { h: 'Contact', p: 'Questions about privacy can be sent through the contact page.' }
      ]
    },
    cookies: {
      eyebrow: 'Legal',
      title: 'Cookie policy',
      intro: 'This site uses no advertising cookies. Besides the strictly necessary language-preference cookie, Google Analytics 4 may set first-party _ga cookies for aggregate traffic measurement; IP addresses are anonymised and advertising signals are disabled.',
      body: [
        { h: 'What cookies are', p: 'Cookies are small text files stored by a browser. They are commonly used for session state, preferences and analytics.' },
        { h: 'Cookies on this site', p: 'The strictly necessary cookie named playerhub-lang stores only "zh" or "en" when you switch language (one year, SameSite=Lax) and is never used for tracking or advertising. The same choice is also kept in localStorage, sessionStorage and the ?lang= URL parameter. Google Analytics 4 may set first-party _ga cookies (up to two years) for aggregate traffic statistics; IP addresses are anonymised and ad_storage / ad_user_data / ad_personalization are denied through Consent Mode. Cloudflare Web Analytics remains cookieless. No advertising or social cookies are set, and you can opt out of GA4 locally at any time.' },
        { h: 'Third-party hosting', p: 'A hosting platform may set technical cookies as part of serving a static site or enforcing security rules. Such cookies are governed by the provider’s own policy.' },
        { h: 'Managing cookies', p: 'You can block or delete cookies in your browser settings at any time. Blocking cookies will not affect the current functionality of this site.' },
        { h: 'Updates', p: 'If cookies are introduced in a later phase, this page will be updated to describe their purpose, duration and consent behavior.' }
      ]
    },
    contact: {
      eyebrow: 'Get in touch',
      title: 'Contact & corrections',
      intro: 'This is an independent, non-commercial data project. Feedback on data accuracy, structure and usability is welcome.',
      body: [
        { h: 'Data corrections', p: 'If you spot an error in the sample dataset, include the player name, the field in question and the public source you are referencing. Corrections are reviewed manually.' },
        { h: 'General feedback', p: 'Comments on layout, readability, accessibility and data organization help shape the next iteration of the site.' },
        { h: 'Email', p: '<a href="mailto:chao86825@gmail.com" style="color:var(--accent-cyan)">chao86825@gmail.com</a>' },
        { h: 'What to expect', p: 'There is no submission form on this site and no message is stored by the site. Any future contact method will be described here.' }
      ]
    }
  };

  var currentKey = 'about';

  function render(key) {
    currentKey = key || 'about';
    var page = PAGES[currentKey] || PAGES.about;
    var root = document.getElementById('info-root');
    if (!root) return;
    document.title = I(page.title) + ' — ' + I('Player Hub');
    // The static HTML already ships the full H1 + body (crawlable without JS).
    // When present, only re-apply i18n + snapshot-date normalization instead of
    // wiping the DOM and rebuilding it from scratch.
    if (root.querySelector('h1')) {
      if (global.I18N && global.I18N.apply) global.I18N.apply(root);
      return;
    }
    root.innerHTML =
      '<div class="reveal" style="max-width:820px">' +
        '<h1 style="margin-top:14px;font-size:clamp(32px,4vw,50px)" data-i18n="' + page.title.replace(/"/g,'&quot;') + '">' + I(page.title) + '</h1>' +
        '<p class="text-secondary" style="margin-top:18px;font-size:16px;line-height:1.7" data-i18n="' + page.intro.replace(/"/g,'&quot;') + '">' + I(page.intro) + '</p>' +
      '</div>' +
      '<div style="max-width:820px;margin-top:48px">' +
        page.body.map(function (b, i) {
          return '<section class="card reveal" data-delay="' + Math.min(i,8)*40 + '" style="margin-bottom:16px">' +
            '<div class="eyebrow" style="font-size:10px">' + String(i+1).padStart(2,'0') + '</div>' +
            '<h2 style="margin-top:12px;font-size:18px" data-i18n="' + b.h.replace(/"/g,'&quot;') + '">' + I(b.h) + '</h2>' +
            (/<a\b/.test(b.p)
              ? '<p class="text-secondary" style="margin-top:10px;font-size:14px;line-height:1.75">' + b.p + '</p>'
              : '<p class="text-secondary" style="margin-top:10px;font-size:14px;line-height:1.75" data-i18n="' + b.p.replace(/"/g,'&quot;') + '">' + I(b.p) + '</p>') + '</section>';
        }).join('') +
      '</div>' +
      '<div class="notice cyan reveal" style="max-width:820px;margin-top:24px">' + global.UI.icon('info',16) +
        '<span>' + I('All figures on this site are sample data, not live and not official NBA data.') + ' <a href="disclaimer.html" style="color:var(--accent-cyan)">' + I('See the full disclaimer.') + '</a></span></div>';
    global.UI.observeElements(document.querySelectorAll('#info-root .reveal'));
  }

  global.renderInfo = render;

  // Info pages render before the async data snapshot arrives, so the snapshot
  // date in their copy can be stale. Re-render once the real meta is available.
  if (global.addEventListener) {
    global.addEventListener('playerhub:data-ready', function () { render(currentKey); });
  }
})(window);
