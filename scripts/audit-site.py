# -*- coding: utf-8 -*-
"""NBAPlayHub 全站综合校验脚本"""
import json, os, re, sys, io
from pathlib import Path
from html.parser import HTMLParser

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ROOT = Path(r"E:\jianzhiwangzhan\nbawebsite")
SITE_BASE = "https://tianzhilan2016.github.io/NBAPlayHub/"

issues = []
stats = {}

# ---------- 1. HTML 静态校验 ----------
class MetaParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self._in_title = False
        self.metas = []
        self.links = []
        self.jsonld = []
        self._in_jsonld = False
        self._jsonld_buf = ""
        self.imgs = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title": self._in_title = True
        elif tag == "meta": self.metas.append(a)
        elif tag == "link": self.links.append(a)
        elif tag == "script":
            self.scripts.append(a)
            if a.get("type") == "application/ld+json":
                self._in_jsonld = True; self._jsonld_buf = ""
        elif tag == "img": self.imgs.append(a)

    def handle_endtag(self, tag):
        if tag == "title": self._in_title = False
        elif tag == "script" and self._in_jsonld:
            self._in_jsonld = False
            self.jsonld.append(self._jsonld_buf)

    def handle_data(self, data):
        if self._in_title: self.title += data
        if self._in_jsonld: self._jsonld_buf += data

html_files = sorted(ROOT.rglob("*.html"))
titles, descs, canonicals, h1counts = {}, {}, {}, {}
noindex_pages = []

for f in html_files:
    rel = f.relative_to(ROOT).as_posix()
    try:
        raw = f.read_bytes()
        text = raw.decode("utf-8", errors="replace")
        if raw.decode("utf-8", errors="strict") is None: pass
    except Exception as e:
        issues.append(f"[编码] {rel}: UTF-8 解码失败 {e}")
        continue
    p = MetaParser()
    try:
        p.feed(text)
    except Exception as e:
        issues.append(f"[HTML] {rel}: 解析异常 {e}")
        continue

    # title
    t = p.title.strip()
    if not t:
        issues.append(f"[title缺失] {rel}")
    elif rel not in ("404.html",):
        if t in titles and titles[t] != rel:
            issues.append(f"[title重复] {rel} 与 {titles[t]}: {t[:60]}")
        titles[t] = rel

    # description
    d = next((m.get("content","").strip() for m in p.metas if m.get("name")=="description"), "")
    if not d:
        issues.append(f"[description缺失] {rel}")
    elif len(d) < 20:
        issues.append(f"[description过短] {rel}: {len(d)}字符")
    elif rel not in ("404.html",):
        if d in descs and descs[d] != rel:
            issues.append(f"[description重复] {rel} 与 {descs[d]}: {d[:60]}")
        descs[d] = rel

    # canonical
    can = next((l.get("href","") for l in p.links if l.get("rel")=="canonical"), "")
    if not can:
        issues.append(f"[canonical缺失] {rel}")
    elif not can.startswith("https://"):
        issues.append(f"[canonical非https] {rel}: {can}")
    canonicals[rel] = can

    # robots meta
    rob = next((m.get("content","") for m in p.metas if m.get("name")=="robots"), "")
    if "noindex" in rob and rel != "404.html":
        noindex_pages.append(rel)

    # og
    og = [m for m in p.metas if m.get("property","").startswith("og:")]
    if not og and rel != "404.html":
        issues.append(f"[OG缺失] {rel}")

    # JSON-LD
    for j in p.jsonld:
        try:
            json.loads(j)
        except Exception as e:
            issues.append(f"[JSON-LD解析错误] {rel}: {e}")

    # viewport / lang / charset
    if 'charset' not in text[:2000].lower() and 'charset=' not in text[:2000]:
        issues.append(f"[charset缺失] {rel}")
    lang = re.search(r'<html[^>]*\slang="([^"]*)"', text)
    if not lang:
        issues.append(f"[lang缺失] {rel}")

    # h1
    h1s = re.findall(r"<h1[\s>]", text)
    h1counts[rel] = len(h1s)
    if len(h1s) == 0 and rel not in ("404.html",):
        issues.append(f"[H1缺失] {rel}")

    # 混合内容: http:// 外链资源
    for m in re.finditer(r'(?:src|href)="(http://[^"]+)"', text):
        issues.append(f"[混合内容http] {rel}: {m.group(1)[:80]}")

    # 潜在密钥
    for pat in [r'(?i)(api[_-]?key|secret|token)\s*[:=]\s*["\'][A-Za-z0-9_\-]{16,}["\']']:
        for m in re.finditer(pat, text):
            issues.append(f"[疑似密钥] {rel}: {m.group(0)[:60]}")

stats["html_count"] = len(html_files)
stats["title_unique"] = len(titles)
stats["desc_unique"] = len(descs)

# ---------- 2. canonical vs sitemap ----------
sm = (ROOT/"sitemap.xml").read_text(encoding="utf-8")
sm_urls = re.findall(r"<loc>([^<]+)</loc>", sm)
sm_set = set(sm_urls)
can_urls = {c.rstrip("/") for c in canonicals.values() if c}
sm_norm = {u.rstrip("/") for u in sm_set}

missing_in_sitemap = can_urls - sm_norm
not_canonicalized = {u for u in sm_norm if u not in can_urls}
if missing_in_sitemap:
    issues.append(f"[sitemap] {len(missing_in_sitemap)} 个 canonical 不在 sitemap 中，前10: {sorted(missing_in_sitemap)[:10]}")
if not_canonicalized:
    issues.append(f"[sitemap] {len(not_canonicalized)} 个 sitemap URL 无对应 canonical，前10: {sorted(not_canonicalized)[:10]}")
# sitemap URL 可访问性(本地文件)
for u in sorted(sm_norm)[:100000]:
    path = u.replace(SITE_BASE, "").rstrip("/")
    if path and not (ROOT/path).exists() and not (ROOT/(path+".html")).exists():
        issues.append(f"[sitemap死链] {u}")
stats["sitemap_urls"] = len(sm_urls)

# ---------- 3. robots.txt ----------
rb = (ROOT/"robots.txt").read_text(encoding="utf-8")
if "sitemap" not in rb.lower():
    issues.append("[robots.txt] 未声明 Sitemap")
if "disallow: /" in rb.lower().replace(" ", "") and "allow" not in rb.lower():
    pass  # 全站禁爬检查
stats["robots"] = rb.strip()

# ---------- 4. 内部链接有效性 ----------
link_re = re.compile(r'href="([^"#]+?)(?:#[^"]*)?"')
all_local = set()
for f in html_files:
    text = f.read_text(encoding="utf-8", errors="replace")
    for m in link_re.finditer(text):
        href = m.group(1)
        if href.startswith(("http://", "https://", "mailto:", "tel:", "javascript:", "data:")):
            continue
        if href.endswith((".css", ".js", ".png", ".jpg", ".json", ".xml", ".txt", ".ico", ".svg", ".webmanifest")):
            continue
        all_local.add((f.relative_to(ROOT).as_posix(), href))

broken = []
for src, href in all_local:
    # 解析相对路径
    base_dir = ROOT/src
    target = (base_dir.parent / href).resolve()
    try:
        target.relative_to(ROOT)
    except ValueError:
        continue  # 跳出站点目录，忽略
    if not target.exists():
        broken.append(f"{src} -> {href}")
if broken:
    issues.append(f"[内部死链] {len(broken)} 个，前15: {broken[:15]}")
stats["internal_links"] = len(all_local)

# ---------- 5. data.json vs snapshot.js ----------
try:
    dj = json.loads((ROOT/"assets/data/data.json").read_text(encoding="utf-8"))
    sj_raw = (ROOT/"assets/data/snapshot.js").read_text(encoding="utf-8")
    m = re.search(r"=\s*(\{.*\})\s*;?\s*$", sj_raw, re.S)
    sj = json.loads(m.group(1)) if m else None
    if sj is None:
        issues.append("[snapshot.js] 无法提取 JSON")
    else:
        djk = json.dumps(dj, sort_keys=True)
        sjk = json.dumps(sj, sort_keys=True)
        if djk != sjk:
            issues.append("[数据不一致] data.json 与 snapshot.js 内容不同")
except Exception as e:
    issues.append(f"[data.json] 解析错误: {e}")
    dj = None

# ---------- 6. 数据异常扫描 ----------
if dj:
    inj = dj.get("leagueInjuries", [])
    zero_sev, no_name, bad_sev, no_return_out = [], [], [], []
    for x in inj:
        name = x.get("name","")
        sev = x.get("severity")
        status = (x.get("status") or x.get("injuryStatus") or "").upper()
        if not name: no_name.append(x)
        if sev is None or sev == "": zero_sev.append(name)
        elif not isinstance(sev,(int,float)) or sev < 0 or sev > 100: bad_sev.append((name, sev))
        if status in ("OUT","SUSPENSION") and not x.get("expectedReturn"):
            no_return_out.append(name)
    if no_name: issues.append(f"[伤病数据] {len(no_name)} 条无球员名")
    if zero_sev: issues.append(f"[伤病数据] {len(zero_sev)} 条 severity 为空: {zero_sev[:5]}")
    if bad_sev: issues.append(f"[伤病数据] severity 越界: {bad_sev[:5]}")
    if no_return_out: issues.append(f"[伤病数据] {len(no_return_out)} 个 OUT 球员无 expectedReturn: {no_return_out[:10]}")

    sal = dj.get("salaryData", dj.get("salaries", {}))
    zero_sal = [k for k,v in (sal.items() if isinstance(sal,dict) else []) if not v]
    if zero_sal: issues.append(f"[薪资数据] {len(zero_sal)} 个球员薪资为空: {zero_sal[:10]}")

    ls = dj.get("leagueSeasonStats", {})
    if isinstance(ls, dict):
        bad_ppg = [(k,v.get("ppg")) for k,v in ls.items() if not isinstance(v.get("ppg"),(int,float)) or v.get("ppg",0)<=0 or v.get("ppg",0)>45]
        if bad_ppg: issues.append(f"[场均数据] {len(bad_ppg)} 条 ppg 异常: {bad_ppg[:5]}")
    stats["injuries"] = len(inj)

    # lastUpdated 检查
    lu = dj.get("meta",{}).get("lastUpdated") or dj.get("lastUpdated")
    stats["lastUpdated"] = lu

# ---------- 7. 版本戳一致性 ----------
ver_re = re.compile(r"\?v=([A-Za-z0-9]+)")
vers = {}
for f in html_files:
    text = f.read_text(encoding="utf-8", errors="replace")
    for v in ver_re.findall(text):
        vers.setdefault(v, 0)
        vers[v]+=1
stats["version_stamps"] = vers

# ---------- 8. manifest.json ----------
try:
    mf = json.loads((ROOT/"manifest.json").read_text(encoding="utf-8"))
    if not mf.get("start_url"): issues.append("[manifest] 缺 start_url")
except Exception as e:
    issues.append(f"[manifest.json] 解析错误: {e}")

# ---------- 输出 ----------
print("="*60)
print("NBAPlayHub 全站校验报告")
print("="*60)
print(f"HTML 文件总数: {stats['html_count']}")
print(f"唯一 title: {stats['title_unique']} | 唯一 description: {stats['desc_unique']}")
print(f"sitemap URL: {stats['sitemap_urls']} | 内链检查: {stats['internal_links']} 条")
print(f"lastUpdated: {stats.get('lastUpdated')}")
print(f"版本戳分布: {stats['version_stamps']}")
print(f"noindex 页面: {noindex_pages}")
print()
if issues:
    print(f"发现 {len(issues)} 个问题:")
    for i in issues:
        print(" -", i)
else:
    print("未发现问题 ✔")
