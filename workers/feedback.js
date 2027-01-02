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
       # optional overrides:
       npx wrangler secret put REPO           # default tianzhilan2016/NBAPlayHub
       npx wrangler secret put BRANCH         # default main
       npx wrangler secret put FILE_PATH      # default feedback.txt

   NOTE ON CORS: the feedback form is public and sends no credentials, so
   every origin is allowed with a wildcard. No ALLOWED_ORIGIN secret is
   needed. Spam is handled by the honeypot, length checks, a per-IP in-memory
   rate limit and a hard cap on the stored file size.

   CHECK THE DEPLOY: open the Worker URL in a browser. The JSON response has
   a "version" field — it must read "v4-rate-limit". If it shows an older
   value (or no version at all), the new code has NOT been deployed yet.
   ========================================================================= */

var DEFAULT_REPO = 'tianzhilan2016/NBAPlayHub';
var DEFAULT_BRANCH = 'main';
var DEFAULT_FILE = 'feedback.txt';
var MAX_LEN = 2000;
var MIN_LEN = 5;
// Hard cap on the stored feedback.txt (GitHub Contents API round-trips the
// whole file on every submit; an unbounded file would slow every request and
// bloat the repo).
var MAX_FILE_BYTES = 512 * 1024;
// Bump this string whenever the Worker is edited. Opening the Worker URL in
// a browser shows it, which confirms a deploy actually went through.
var VERSION = 'v4-rate-limit';

/* ---- Per-IP rate limit (best effort, in-memory) --------------------------
   One sliding window per Worker isolate. Cloudflare pools isolates, so this
   is not a hard global guarantee — but it stops naive scripted bursts and
   keeps a single IP from hammering the GitHub Contents API (each accepted
   POST costs one repo commit). For a hard global limit, add a Durable
   Object counter or Cloudflare Turnstile on the form. */
var RATE_MAX = 3;                   // submissions per window per IP
var RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
var rateHits = globalThis.__PH_RATE__ || (globalThis.__PH_RATE__ = new Map());

function rateLimited(ip) {
  if (!ip) return false;
  var now = Date.now();
  var arr = (rateHits.get(ip) || []).filter(function (t) { return now - t < RATE_WINDOW_MS; });
  if (arr.length >= RATE_MAX) {
    rateHits.set(ip, arr);
    return true;
  }
  arr.push(now);
  rateHits.set(ip, arr);
  // Opportunistic cleanup so the map cannot grow unbounded.
  if (rateHits.size > 10000) {
    rateHits.forEach(function (times, key) {
      if (!times.length || now - times[times.length - 1] > RATE_WINDOW_MS) rateHits.delete(key);
    });
  }
  return false;
}

// Public, credential-free endpoint: allow every origin with a wildcard.
// Access-Control-Allow-Origin: * is valid because the browser fetch does not
// send credentials (it uses the default credentials: 'same-origin').
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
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

async function readFile(repo, branch, path, token) {
  var url = 'https://api.github.com/repos/' + repo + '/contents/' + encodeURI(path) +
    '?ref=' + encodeURIComponent(branch);
  var res = await fetch(url, { headers: ghHeaders(token) });
  if (res.status === 404) return { content: '', sha: null };
  if (!res.ok) throw new Error('GitHub read failed: ' + res.status);
  var data = await res.json();
  return { content: fromBase64Utf8(data.content), sha: data.sha };
}

async function writeFile(repo, branch, path, token, content, sha) {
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
    var cors = corsHeaders();

    // Preflight (sent by the browser for application/json requests). The
    // wildcard headers here make it always succeed.
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    // A plain browser visit (GET) is not a submission — this URL is an API
    // endpoint, not a web page. The version field lets you verify a deploy.
    if (request.method === 'GET') {
      return json({
        ok: true,
        version: VERSION,
        info: 'Feedback endpoint is live. This URL accepts POST requests from the feedback page only; there is no page to view here.',
        usage: 'POST JSON: {"text":"your feedback","page":"...","website":""}'
      }, 200, cors);
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'Method not allowed' }, 405, cors);
    }

    // Rate limit before touching the GitHub API — every accepted submission
    // costs one commit in the repository.
    var earlyIp = request.headers.get('CF-Connecting-IP') || '';
    if (rateLimited(earlyIp)) {
      return json({ ok: false, error: 'Too many submissions. Please try again later.' }, 429, cors);
    }

    var token = env.GITHUB_TOKEN || '';
    if (!token) return json({ ok: false, error: 'Server token not configured' }, 500, cors);

    var repo = env.REPO || DEFAULT_REPO;
    var branch = env.BRANCH || DEFAULT_BRANCH;
    var path = env.FILE_PATH || DEFAULT_FILE;

    var payload;
    try {
      // Parse as text so both application/json and the CORS-safelisted
      // text/plain content type work.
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
      var current = await readFile(repo, branch, path, token);
      var next = current.content + entry;
      if (new TextEncoder().encode(next).length > MAX_FILE_BYTES) {
        return json({ ok: false, error: 'Feedback storage is temporarily full. The maintainer will clear it soon.' }, 503, cors);
      }
      await writeFile(repo, branch, path, token, next, current.sha);
      return json({ ok: true }, 200, cors);
    } catch (err) {
      return json({ ok: false, error: String(err && err.message || err) }, 502, cors);
    }
  }
};
