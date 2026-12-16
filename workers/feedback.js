/* =========================================================================
   Cloudflare Worker — Player Hub feedback sink
   -------------------------------------------------------------------------
   Receives POST /feedback from feedback.html and appends each message as a
   plain-text block to `feedback.txt` in the GitHub repository using the
   GitHub Contents API. The GitHub token stays server-side as a Worker
   secret; it is never exposed to the browser.

   Deploy (Cloudflare dashboard → Workers & Pages → Create Worker →
   "Hello World" → edit → paste this file → Deploy):

     wrangler.toml (optional, for CLI deploys):
       name = "playerhub-feedback"
       main = "feedback.js"
       compatibility_date = "2026-01-01"

     secrets (dashboard: Worker → Settings → Variables → Secrets):
       npx wrangler secret put GITHUB_TOKEN   # fine-grained PAT, Contents: write
       npx wrangler secret put ALLOWED_ORIGIN # e.g. https://tianzhilan2016.github.io
       # optional overrides:
       npx wrangler secret put REPO           # default tianzhilan2016/NBAPlayHub
       npx wrangler secret put BRANCH         # default main
       npx wrangler secret put FILE_PATH      # default feedback.txt

   Then paste the deployed Worker URL into FEEDBACK_ENDPOINT in feedback.html.
   ========================================================================= */

var DEFAULT_REPO = 'tianzhilan2016/NBAPlayHub';
var DEFAULT_BRANCH = 'main';
var DEFAULT_FILE = 'feedback.txt';
// The project's GitHub Pages origin is always allowed by default, so the
// form works even when ALLOWED_ORIGIN is unset or mistyped. Extra origins
// can be added through the ALLOWED_ORIGIN secret (comma-separated); '*'
// allows every origin.
var DEFAULT_ALLOWED = 'https://tianzhilan2016.github.io';
var MAX_LEN = 2000;
var MIN_LEN = 5;

function allowedOrigins(allowed) {
  var list = [DEFAULT_ALLOWED];
  if (allowed && allowed !== '*') {
    String(allowed).split(',').forEach(function (s) {
      var v = String(s).trim();
      if (v && list.indexOf(v) === -1) list.push(v);
    });
  }
  return list;
}

function isOriginAllowed(origin, allowed) {
  // No Origin header (same-origin call, curl, server test) is always fine.
  return allowed === '*' || !origin || allowedOrigins(allowed).indexOf(origin) !== -1;
}

function corsHeaders(origin, allowed) {
  var h = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
  if (isOriginAllowed(origin, allowed)) {
    h['Access-Control-Allow-Origin'] = origin || '*';
    h['Vary'] = 'Origin';
  }
  return h;
}

function json(body, status, headers) {
  var h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers || {});
  return new Response(JSON.stringify(body), { status: status, headers: h });
}

// GitHub Contents API wants base64 of UTF-8 bytes. btoa() only handles
// Latin-1, so encode through TextEncoder first (handles Chinese input).
function toBase64Utf8(str) {
  var bytes = new TextEncoder().encode(str);
  var bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  var bin = atob(String(b64 || '').replace(/\s/g, ''));
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function ghHeaders(token) {
  return {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'playerhub-feedback-worker',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

async function readFile(env, repo, branch, path, token) {
  var url = 'https://api.github.com/repos/' + repo + '/contents/' + encodeURI(path) +
    '?ref=' + encodeURIComponent(branch);
  var res = await fetch(url, { headers: ghHeaders(token) });
  if (res.status === 404) return { content: '', sha: null };
  if (!res.ok) throw new Error('GitHub read failed: ' + res.status);
  var data = await res.json();
  return { content: fromBase64Utf8(data.content), sha: data.sha };
}

async function writeFile(env, repo, branch, path, token, content, sha) {
  var url = 'https://api.github.com/repos/' + repo + '/contents/' + encodeURI(path);
  var body = {
    message: 'feedback: append message ' + new Date().toISOString(),
    content: toBase64Utf8(content),
    branch: branch
  };
  if (sha) body.sha = sha;
  var res = await fetch(url, {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(token)),
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    var detail = '';
    try { detail = (await res.json()).message || ''; } catch (e) {}
    throw new Error('GitHub write failed: ' + res.status + ' ' + detail);
  }
}

function safeText(s) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f]/g, ' ') // strip control chars incl. newlines in metadata
    .trim();
}

export default {
  async fetch(request, env) {
    var origin = request.headers.get('Origin') || '';
    var allowed = env.ALLOWED_ORIGIN || '';
    var cors = corsHeaders(origin, allowed);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    // A plain browser visit (GET) is not a submission — this URL is an API
    // endpoint, not a web page. Explain that instead of a bare error so people
    // who open the URL directly know it is working as intended.
    if (request.method === 'GET') {
      return json({
        ok: true,
        info: 'Feedback endpoint is live. This URL accepts POST requests from the feedback page only; there is no page to view here.',
        usage: 'POST JSON: {"text":"your feedback","page":"...","website":""}'
      }, 200, cors);
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'Method not allowed' }, 405, cors);
    }
    // Reject cross-origin requests from sites outside the allow-list.
    // The GitHub Pages origin is always in the list; ALLOWED_ORIGIN adds more.
    if (!isOriginAllowed(origin, allowed)) {
      return json({ ok: false, error: 'Origin not allowed' }, 403, cors);
    }

    var token = env.GITHUB_TOKEN || '';
    if (!token) return json({ ok: false, error: 'Server token not configured' }, 500, cors);

    var repo = env.REPO || DEFAULT_REPO;
    var branch = env.BRANCH || DEFAULT_BRANCH;
    var path = env.FILE_PATH || DEFAULT_FILE;

    var payload;
    try {
      // Parse the body as text so both application/json and the CORS-safelisted
      // text/plain content type (used by the browser to avoid preflight) work.
      payload = JSON.parse(await request.text());
    } catch (e) {
      return json({ ok: false, error: 'Invalid JSON' }, 400, cors);
    }

    // Honeypot: bots fill hidden fields; accept silently but do not store.
    if (payload && payload.website && String(payload.website).trim()) {
      return json({ ok: true }, 200, cors);
    }

    var msg = payload && payload.text ? String(payload.text).trim() : '';
    if (msg.length < MIN_LEN || msg.length > MAX_LEN) {
      return json({ ok: false, error: 'Message length must be ' + MIN_LEN + '-' + MAX_LEN }, 400, cors);
    }

    var page = safeText(payload && payload.page).slice(0, 200);
    var ip = request.headers.get('CF-Connecting-IP') || '';
    // Store only a one-way hashed suffix of the IP (no raw IP retained) so we
    // can spot repeat spam without keeping personal data in the public txt.
    var ipTag = '';
    if (ip) {
      try {
        var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
        var hex = Array.prototype.map.call(new Uint8Array(digest), function (b) {
          return ('0' + b.toString(16)).slice(-2);
        }).join('');
        ipTag = hex.slice(0, 8);
      } catch (e) { ipTag = ''; }
    }

    var ts = new Date().toISOString();
    var entry = '\n===== ' + ts + ' =====\n' +
      'From: ' + (page || 'unknown') + '\n' +
      (ipTag ? 'Sender: #' + ipTag + '\n' : '') +
      '------------------------------\n' +
      msg + '\n';

    try {
      var current = await readFile(env, repo, branch, path, token);
      var next = current.content + entry;
      await writeFile(env, repo, branch, path, token, next, current.sha);
      return json({ ok: true }, 200, cors);
    } catch (err) {
      return json({ ok: false, error: String(err && err.message || err) }, 502, cors);
    }
  }
};
