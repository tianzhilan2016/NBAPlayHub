/* =============================================================================
 * Google Analytics 4 bootstrap (shared across every page)
 *
 * Measurement ID lives in ONE place so it is easy to rotate. All HTML pages
 * load this file from <head>; generated player pages resolve it through their
 * <base href="../../"> to the same root-relative path.
 *
 * Consent Mode v2 is used to keep the site's privacy promise:
 *   - analytics_storage : granted  (aggregate traffic measurement)
 *   - ad_storage        : denied   (no advertising / retargeting cookies)
 *   - ad_user_data      : denied
 *   - ad_personalization: denied
 * No Google Signals / ads personalisation data is collected.
 *
 * Visitors who do not want analytics can opt out; the choice is stored in
 * localStorage and replayed before gtag.js initialises on the next load:
 *   PlayerHubGA.optOut()  /  PlayerHubGA.optIn()
 * ============================================================================= */
(function (w, d) {
  'use strict';

  var MEASUREMENT_ID = 'G-KRC22RXTKK';
  var OPTOUT_KEY = 'ph-analytics-optout';

  // ---- Consent state (read before gtag.js loads) ----
  var optedOut = false;
  try { optedOut = w.localStorage.getItem(OPTOUT_KEY) === '1'; } catch (e) {}

  var analyticsState = optedOut ? 'denied' : 'granted';

  // ---- dataLayer + gtag stub ----
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  w.gtag = gtag;
  gtag('js', new Date());

  // Consent Mode v2 defaults — must be queued BEFORE the config/load call.
  gtag('consent', 'default', {
    'analytics_storage': analyticsState,
    'ad_storage': 'denied',
    'ad_user_data': 'denied',
    'ad_personalization': 'denied',
    'wait_for_update': 500
  });

  gtag('config', MEASUREMENT_ID, {
    'send_page_view': true,
    'anonymize_ip': true
  });

  // ---- Load gtag.js asynchronously ----
  var s = d.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  var first = d.getElementsByTagName('script')[0];
  if (first && first.parentNode) first.parentNode.insertBefore(s, first);
  else (d.head || d.documentElement).appendChild(s);

  // ---- Public opt-in / opt-out API + custom event helper ----
  function readOptOut() {
    var v = false;
    try { v = w.localStorage.getItem(OPTOUT_KEY) === '1'; } catch (e) {}
    return v;
  }

  w.PlayerHubGA = {
    id: MEASUREMENT_ID,
    isOptedOut: readOptOut,
    optOut: function () {
      try { w.localStorage.setItem(OPTOUT_KEY, '1'); } catch (e) {}
      gtag('consent', 'update', { 'analytics_storage': 'denied' });
      syncToggle();
    },
    optIn: function () {
      try { w.localStorage.setItem(OPTOUT_KEY, '0'); } catch (e) {}
      gtag('consent', 'update', { 'analytics_storage': 'granted' });
      syncToggle();
    },
    // Fire a custom GA4 event (no-op while the visitor has opted out).
    event: function (name, params) {
      if (readOptOut() || !name) return;
      gtag('event', name, params || {});
    },
    // Called by app.js when a player profile is displayed.
    playerView: function (name, id) {
      this.event('player_view', { player_name: name || '', player_id: id || '' });
    },
    syncToggle: syncToggle
  };

  // ---- Keep the visible footer analytics toggle in sync with consent ----
  function syncToggle() {
    try {
      var btn = d.getElementById('analytics-opt-toggle');
      if (!btn) return;
      var off = readOptOut();
      btn.setAttribute('aria-pressed', off ? 'true' : 'false');
      btn.setAttribute('data-optout', off ? '1' : '0');
      var label = d.getElementById('analytics-opt-label');
      if (label) {
        label.textContent = off
          ? (w.I18N ? w.I18N.t('Analytics: Off') : 'Analytics: Off')
          : (w.I18N ? w.I18N.t('Analytics: On') : 'Analytics: On');
      }
    } catch (e) {}
  }

  // ---- Delegate a few low-risk custom events without touching app logic ----
  d.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-share],[data-lang]') : null;
    if (!t) return;
    if (t.hasAttribute('data-share')) {
      w.PlayerHubGA.event('share', { method: t.getAttribute('data-share'), content_type: 'page' });
    } else if (t.hasAttribute('data-lang')) {
      w.PlayerHubGA.event('language_switch', { language: t.getAttribute('data-lang') });
    }
  });

  // Search queries submitted via Enter in the global search box.
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var box = e.target && e.target.id === 'global-search' ? e.target : null;
    if (box && box.value && box.value.trim()) {
      w.PlayerHubGA.event('search', { search_term: box.value.trim().slice(0, 100) });
    }
  });

  // Toggle button (rendered in the shared footer by app.js).
  d.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('#analytics-opt-toggle') : null;
    if (!btn) return;
    if (readOptOut()) w.PlayerHubGA.optIn();
    else w.PlayerHubGA.optOut();
  });

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', syncToggle);
  else syncToggle();
})(window, document);
