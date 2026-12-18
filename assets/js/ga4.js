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

  // ---- Public opt-in / opt-out API (for a future consent control) ----
  w.PlayerHubGA = {
    id: MEASUREMENT_ID,
    optOut: function () {
      try { w.localStorage.setItem(OPTOUT_KEY, '1'); } catch (e) {}
      gtag('consent', 'update', { 'analytics_storage': 'denied' });
    },
    optIn: function () {
      try { w.localStorage.setItem(OPTOUT_KEY, '0'); } catch (e) {}
      gtag('consent', 'update', { 'analytics_storage': 'granted' });
    }
  };
})(window, document);
