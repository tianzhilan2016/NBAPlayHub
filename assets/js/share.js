/* =========================================================================
   Share — a footer share bar present on EVERY page.
   Six actions: X / Reddit / WhatsApp / copy link / generate image / copy
   summary. Payload is page-specific (site / player / injury / stats) and set
   by each page via Share.setContext(); the default describes the site.
   Loaded after i18n.js + app.js so the footer shell already exists.
   No dependencies — works offline and on file://.
   ========================================================================= */

(function (global) {
  'use strict';

  var U = null, I = function (s) { return s; };
  function syncGlobals() {
    U = global.UI;
    if (U && U.I) I = U.I;
  }
  function esc(s) { return U ? U.esc(s) : String(s == null ? '' : s); }
  function dash(v) { return (v == null || v === '') ? '—' : String(v); }

  var ctx = null;          // current page payload (normalized)
  var booted = false;
  var imageModal = null;

  /* ---------------- Absolute URL from canonical ---------------- */
  function pageUrl(rel) {
    var base = 'https://tianzhilan2016.github.io/NBAPlayHub/';
    try {
      var link = document.querySelector('link[rel="canonical"]');
      if (link && link.href && link.href.indexOf('file:') !== 0) {
        var end = link.href.lastIndexOf('/');
        if (end > 0) base = link.href.slice(0, end + 1);
      }
    } catch (e) {}
    var r = String(rel || 'index.html');
    if (/^https?:\/\//i.test(r)) return r;
    return base + r.replace(/^\//, '');
  }
  function currentFile() {
    var p = '';
    try { p = location.pathname || ''; } catch (e) {}
    var m = p.match(/([^\/]+\.html)$/i);
    return m ? m[1] : 'index.html';
  }
  function langQuery() {
    return 'lang=' + ((global.I18N && global.I18N.lang === 'en') ? 'en' : 'zh');
  }

  /* ---------------- Normalize + default context ---------------- */
  function normalize(data) {
    data = data || {};
    return {
      kind: data.kind || 'site',
      title: data.title || (data.name || I('Player Hub')),
      name: dash(data.name || I('Player Hub')),
      team: dash(data.team),
      status: data.status || '',
      statusText: dash(data.statusText),
      bodyPart: dash(data.bodyPart),
      expectedReturn: dash(data.expectedReturn),
      updated: dash(data.updated),
      url: data.url || pageUrl(currentFile() + '?' + langQuery()),
      brand: data.brand || I('Player Hub'),
      extra: data.extra || []
    };
  }
  function siteContext() {
    return normalize({
      kind: 'site',
      name: I('Player Hub'),
      title: document.title || I('Player Hub'),
      url: pageUrl(currentFile() + '?' + langQuery())
    });
  }
  function setContext(payload) {
    ctx = normalize(payload);
    return ctx;
  }
  function getContext() {
    if (!ctx) ctx = siteContext();
    return ctx;
  }

  /* ---------------- Colors ---------------- */
  function statusHex(code) {
    var map = {
      OUT: '#fb7185', DOUBTFUL: '#fbbf24', QUESTIONABLE: '#fbbf24',
      PROBABLE: '#5eead4', DAY_TO_DAY: '#60a5fa', HEALTHY: '#5eead4', ACTIVE: '#5eead4'
    };
    return map[String(code || '').toUpperCase().replace(/-/g, '_')] || '#5eead4';
  }

  /* ---------------- Summary text ---------------- */
  function buildSummary(d) {
    var lines = [d.title];
    var first = [];
    if (d.team !== '—') first.push(I('Team') + ': ' + d.team);
    if (d.statusText !== '—') first.push(I('Status') + ': ' + d.statusText);
    if (first.length) lines.push(first.join(' · '));
    var second = [];
    if (d.bodyPart !== '—') second.push(I('Body part') + ': ' + d.bodyPart);
    if (d.expectedReturn !== '—') second.push(I('Expected return') + ': ' + d.expectedReturn);
    d.extra.forEach(function (x) { second.push(x.label + ': ' + x.value); });
    if (second.length) lines.push(second.join(' · '));
    if (d.updated !== '—') lines.push(I('Updated') + ': ' + d.updated);
    lines.push(d.brand + ' · ' + d.url);
    return lines.join('\n');
  }

  /* ---------------- Icons ---------------- */
  function glyph(kind) {
    var s = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    if (kind === 'x') {
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.3l-4.9-6.4L6.1 22H3l7.3-8.4L2.8 2h6.5l4.5 5.9L18.9 2zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20z"/></svg>';
    }
    if (kind === 'reddit') {
      return s + '<circle cx="12" cy="13.5" r="8"/><circle cx="12" cy="13.5" r="3.2"/>' +
        '<circle cx="9.2" cy="12.6" r=".7" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.6" r=".7" fill="currentColor" stroke="none"/>' +
        '<path d="M15 7.2 16.2 3l3 1"/><circle cx="19.2" cy="4" r="1.1" fill="currentColor" stroke="none"/></svg>';
    }
    if (kind === 'whatsapp') {
      return s + '<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3 20l1.1-4.7A8.5 8.5 0 1 1 20.5 11.6z"/>' +
        '<path d="M9 8.4c.2 3 2.6 5.5 5.6 5.6l1-1.3-1.8-.9-1 1c-1.3-.6-2.3-1.6-2.9-2.9l1-1-.9-1.8L9 8.4z"/></svg>';
    }
    if (kind === 'link') {
      return s + '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
    }
    if (kind === 'image') {
      return s + '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
    }
    return s + '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  }

  /* ---------------- Footer share bar ---------------- */
  function buttonMarkup(key, label) {
    return '<button type="button" class="share-fb" data-share="' + key + '">' + glyph(key) + '<span>' + esc(label) + '</span></button>';
  }
  function buildBar() {
    var host = document.querySelector('#site-footer .container');
    if (!host || document.getElementById('share-strip')) return;
    var strip = document.createElement('div');
    strip.id = 'share-strip';
    strip.className = 'share-strip';
    strip.innerHTML =
      '<div class="share-strip-head">' +
        '<span class="share-strip-title">' + esc(I('Share this page')) + '</span>' +
        '<span class="share-strip-sub">' + esc(I('Spread the data · X · Reddit · WhatsApp')) + '</span>' +
      '</div>' +
      '<div class="share-strip-actions">' +
        buttonMarkup('x', I('Share on X')) +
        buttonMarkup('reddit', I('Share on Reddit')) +
        buttonMarkup('whatsapp', I('Share on WhatsApp')) +
        buttonMarkup('copy-link', I('Copy link')) +
        buttonMarkup('image', I('Generate image')) +
        buttonMarkup('copy-summary', I('Copy summary')) +
      '</div>';
    // Place the share bar ABOVE the footer link grid (the "All players /
    // About / Data corrections" link columns), not at the very bottom.
    var anchor = host.querySelector('.footer-grid');
    if (anchor) host.insertBefore(strip, anchor);
    else host.appendChild(strip);
    strip.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-share]') : null;
      if (!b || !strip.contains(b)) return;
      handle(b.getAttribute('data-share'));
    });
  }

  /* ---------------- Clipboard ---------------- */
  function toast(text) {
    var t = document.createElement('div');
    t.className = 'share-toast';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }, 1900);
  }
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      toast(ok ? okMsg : I('Copy failed'));
    }
    if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  /* ---------------- Actions ---------------- */
  function handle(key) {
    var d = getContext();
    var summary = buildSummary(d);
    if (key === 'x') {
      window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(summary) + '&url=' + encodeURIComponent(d.url), '_blank', 'noopener,noreferrer');
    } else if (key === 'reddit') {
      window.open('https://www.reddit.com/submit?title=' + encodeURIComponent(d.title) + '&url=' + encodeURIComponent(d.url), '_blank', 'noopener,noreferrer');
    } else if (key === 'whatsapp') {
      window.open('https://wa.me/?text=' + encodeURIComponent(summary + '\n' + d.url), '_blank', 'noopener,noreferrer');
    } else if (key === 'copy-link') {
      copyText(d.url, I('Link copied'));
    } else if (key === 'copy-summary') {
      copyText(summary, I('Summary copied'));
    } else if (key === 'image') {
      showImage(d);
    }
  }

  /* ---------------- Canvas card (1200x630) ---------------- */
  function wrapLines(c, text, maxWidth) {
    var tokens = String(text).match(/[\u4e00-\u9fff]|[^\u4e00-\u9fff\s]+|\s+/g) || [];
    var lines = [], line = '';
    tokens.forEach(function (tok) {
      var trial = line + tok;
      if (c.measureText(trial).width > maxWidth && line) { lines.push(line.trim()); line = tok.replace(/^\s+/, ''); }
      else line = trial;
    });
    if (line.trim()) lines.push(line.trim());
    return lines;
  }
  function renderCanvas(d) {
    var canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 630;
    var c = canvas.getContext('2d');
    var W = 1200, H = 630, pad = 64, accent = statusHex(d.status);

    var bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a0d15'); bg.addColorStop(1, '#101a2b');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var glow = c.createRadialGradient(W - 120, 40, 10, W - 120, 40, 520);
    glow.addColorStop(0, 'rgba(94,234,212,0.16)'); glow.addColorStop(1, 'rgba(94,234,212,0)');
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 2;
    c.strokeRect(18, 18, W - 36, H - 36);
    c.fillStyle = accent; c.fillRect(pad, pad, 64, 5);

    c.textBaseline = 'top';
    c.fillStyle = '#5eead4'; c.font = '600 25px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText(d.brand, pad, pad + 22);
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.font = '500 21px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText(document.title || '', W - pad - c.measureText(document.title || '').width, pad + 24);

    c.fillStyle = '#ffffff'; c.font = '700 66px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
    var nameLines = wrapLines(c, d.name, W - pad * 2);
    var ny = pad + 82;
    nameLines.slice(0, 2).forEach(function (ln) { c.fillText(ln, pad, ny); ny += 76; });

    c.fillStyle = 'rgba(255,255,255,0.62)'; c.font = '500 26px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText(d.title, pad, ny + 6);

    var fields = [];
    if (d.team !== '—') fields.push([I('Team'), d.team]);
    if (d.statusText !== '—') fields.push([I('Status'), d.statusText]);
    if (d.bodyPart !== '—') fields.push([I('Body part'), d.bodyPart]);
    if (d.expectedReturn !== '—') fields.push([I('Expected return'), d.expectedReturn]);
    d.extra.forEach(function (x) { fields.push([x.label, x.value]); });
    if (d.updated !== '—') fields.push([I('Updated'), d.updated]);
    var fy = ny + 58, colW = (W - pad * 2 - 32) / 2, rowH = 46;
    fields.slice(0, 8).forEach(function (f, i) {
      var cx = pad + (i % 2) * (colW + 32), cy = fy + Math.floor(i / 2) * rowH;
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = '500 20px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
      c.fillText(f[0], cx, cy);
      c.fillStyle = '#ffffff'; c.font = '600 22px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
      var val = String(f[1]).length > 22 ? String(f[1]).slice(0, 21) + '…' : String(f[1]);
      c.fillText(val, cx + 158, cy - 2);
    });

    c.fillStyle = 'rgba(255,255,255,0.72)'; c.font = '500 20px "Inter",sans-serif';
    var url = d.url.length > 74 ? d.url.slice(0, 73) + '…' : d.url;
    c.fillText(url, pad, H - pad - 24);
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.font = '500 18px "Inter","PingFang SC","Microsoft YaHei",sans-serif';
    var note = I('Not official NBA data');
    c.fillText(note, W - pad - c.measureText(note).width, H - pad - 22);

    try { return canvas.toDataURL('image/png'); }
    catch (e) { return null; }
  }

  /* ---------------- Image modal ---------------- */
  function buildImageModal() {
    if (imageModal) return;
    imageModal = document.createElement('div');
    imageModal.className = 'share-overlay';
    imageModal.setAttribute('role', 'dialog');
    imageModal.setAttribute('aria-modal', 'true');
    imageModal.innerHTML =
      '<div class="share-scrim" data-share-close></div>' +
      '<div class="share-modal">' +
        '<div class="share-modal-head"><div class="share-modal-title">' + glyph('image') + '<span>' + esc(I('Generated image')) + '</span></div>' +
          '<button type="button" class="share-close" data-share-close aria-label="' + esc(I('Close')) + '">&times;</button></div>' +
        '<div class="share-modal-body">' +
          '<img class="share-image" data-share-img alt="' + esc(I('Generated image')) + '">' +
          '<a class="btn btn-primary share-download" data-share-download download="playerhub-share.png">' + esc(I('Download image')) + '</a>' +
        '</div>' +
      '</div>';
    document.body.appendChild(imageModal);
    imageModal.addEventListener('click', function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute('data-share-close')) closeImage();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && imageModal.classList.contains('open')) closeImage();
    });
  }
  function showImage(d) {
    var dataUrl = renderCanvas(d);
    if (!dataUrl) { toast(I('Copy failed')); return; }
    buildImageModal();
    imageModal.querySelector('[data-share-img]').src = dataUrl;
    imageModal.querySelector('[data-share-download]').href = dataUrl;
    imageModal.classList.add('open');
    document.body.classList.add('share-open');
  }
  function closeImage() {
    if (!imageModal) return;
    imageModal.classList.remove('open');
    document.body.classList.remove('share-open');
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    if (booted) return;
    booted = true;
    if (!U) syncGlobals();
    buildBar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.Share = {
    setContext: setContext,
    getContext: getContext,
    pageUrl: pageUrl,
    buildSummary: buildSummary
  };
})(window);
