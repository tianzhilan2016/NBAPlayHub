# -*- coding: utf-8 -*-
"""修正版内链检查：处理 <base> 标签 + 目录 index.html"""
import re, sys, io
from pathlib import Path
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ROOT = Path(r"E:\jianzhiwangzhan\nbawebsite")
broken = []
skip_js = re.compile(r"\+|\?\?|\$\{")
for f in ROOT.rglob("*.html"):
    src = f.relative_to(ROOT).as_posix()
    text = f.read_text(encoding="utf-8", errors="replace")
    m_base = re.search(r'<base\s+href="([^"]+)"', text)
    base = m_base.group(1) if m_base else "./"
    # 去掉 script/style 内容避免 JS 模板误报
    text_clean = re.sub(r"<script[\s\S]*?</script>", "", text)
    text_clean = re.sub(r"<style[\s\S]*?</style>", "", text_clean)
    for m in re.finditer(r'href="([^"]+)"', text_clean):
        href = m.group(1).strip()
        if href.startswith(("http://","https://","mailto:","tel:","javascript:","data:","#")):
            continue
        if href == "": continue
        if skip_js.search(href): continue
        if href.endswith((".css",".js",".png",".jpg",".jpeg",".webp",".svg",".ico",".json",".xml",".txt",".webmanifest")):
            continue
        # base 解析: base 总是以 / 结尾且相对站点根
        # base="../../" → 相对当前页目录上溯2级
        cur_dir = f.parent
        b = base
        # 处理 base 中的 ../
        target = cur_dir
        base_path = b
        while base_path.startswith("../"):
            target = target.parent
            base_path = base_path[3:]
        if base_path and base_path != "./" and base_path != "":
            target = target / base_path
        target = (target / href).resolve()
        try:
            target.relative_to(ROOT)
        except ValueError:
            continue
        if not target.exists():
            # 目录/index.html 兜底
            if not (target / "index.html").exists():
                broken.append(f"{src} -> {href} (base={base})")

print(f"真实死链: {len(broken)}")
for b in broken[:40]:
    print(" -", b)
