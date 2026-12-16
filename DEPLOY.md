# NBA 数据中心 · 方案 A 部署说明（GitHub Actions + 静态 JSON）

> 目标：不用买服务器、不用管运维。服务端定时抓数据 → 生成 `data.json` → 自动提交到仓库 → GitHub Pages 直接对外提供，前端启动时读取这份 JSON。

---

## 一、这个方案的运行逻辑

```
GitHub Actions（每天定时触发，北京时间 11:00）
        │
        ▼
node scripts/update-data.mjs
        │  1. 把 assets/js/data.js 当作"种子"加载（含中文名/10人伤病/合同/交易/选秀）
        │  2. 用 BALLDONTLIE_API_KEY 拉取球员、球队、赛季场均
        │  3. 从 ESPN 公开伤病源（免 key）拉取全联盟伤病，归一化到 leagueInjuries
        │  4. 只覆盖各数据源能提供的字段，其余保留种子
        │  5. 写出 assets/data/data.json
        ▼
git commit & push data.json
        │
        ▼
GitHub Pages 自动发布最新 data.json
        │
        ▼
浏览器打开任一页面 → api.js 启动时 fetch data.json
        → 覆盖内置 MOCK_DATA → 所有页面照常用新数据渲染
```

**关键设计：种子 + 增量合并**
- `data.js` 是完整的人工维护种子（10 名伤员 + 20 名得分手、伤病/合同/交易/选秀全是人工数据）。
- 真实 API 只能补数值类字段（球队、身高体重、场均得分等），所以脚本是"能补则补"，补不到就保留种子，**永远不会把页面写坏**。
- **两套伤病数据彼此独立**：
  - 首页/风险卡用的 10 人伤病（`injuries`）仍是人工维护的种子，不动。
  - 伤病中心页用的**全联盟伤病榜**（`leagueInjuries`）来自 **ESPN 公开伤病源**（免 key），每天刷新。这些球员不在球员表里，前端用英文姓名显示、薪资/缺阵场次显示"—"、不链接球员详情页。
  - ESPN 抓取失败（如 IP 被拦/换 UA 仍 403）时**保留上次成功的伤病快照**；从未成功过时伤病中心自动回退到种子 10 人，绝不白屏。

**关键设计：前端数据就绪门控**
- `api.js` 里所有 `getX()` 方法被统一包装：第一次调用时先 `fetch('assets/data/data.json')`，成功就替换 `MOCK_DATA`，失败就静默回退到内置种子。
- 因此**任何页面代码都不用改**，断网/直接双击打开 HTML 也能正常显示。

---

## 二、一次性部署步骤

### 1. 申请 balldontlie 免费 API Key
1. 打开 <https://app.balldontlie.io> 注册免费账号
2. 验证邮箱、登录
3. 在 Dashboard 复制 API Key（形如一串 uuid）

> 免费额度：**5 次/分钟**。脚本已内置 12.5 秒间隔 + 分批请求，不会超限。

### 2. 把项目推到 GitHub
```bash
git init
git add .
git commit -m "init: nba data center"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

### 3. 配置 Secret（放 API Key）
仓库 → **Settings → Secrets and variables → Actions → New repository secret**
- Name：`BALLDONTLIE_API_KEY`
- Value：粘贴你的 key

### 4. 开启 Actions 写权限（允许机器人提交）
仓库 → **Settings → Actions → General → Workflow permissions**
- 选 **Read and write permissions** → Save

> 不开这一步，定时任务能跑但提交会被拒绝。

### 5. 开启 GitHub Pages
仓库 → **Settings → Pages**
- Source：**Deploy from a branch**
- Branch：`main` / 目录 `/ (root)` → Save

几十秒后站点上线，地址是 `https://<你的用户名>.github.io/<仓库名>/`。

### 6. 手动跑一次验证
仓库 → **Actions → update-data → Run workflow**。
跑完检查 `assets/data/data.json` 是否被更新（`meta.lastUpdated` 应是当前时间）。

### 7. 开启访问量统计（可选，免费）
用 Cloudflare Web Analytics：无 Cookie、不存访客 IP，提供页面浏览量、来源、国家、设备/浏览器维度。
1. 注册 Cloudflare 免费账号 → 打开 **Web Analytics**（直达 `https://dash.cloudflare.com/?to=/:account/web-analytics`）→ **Add a site** → 手动填入你的站点域名（如 `用户名.github.io` 或正式域名，GitHub Pages 站点不在下拉里，需手输）→ Done。
2. 回到站点列表卡片，点 **Manage site**（token 不在 Add a site 弹窗里），复制 JS 片段里的 token（`data-cf-beacon='{"token": "..."}'` 中引号内的字符串）；若没显示片段，先把设置切成 **Enable with JS Snippet installation** 并 Update。
3. 打开 `assets/js/app.js` 顶部，把 token 粘贴到 `var CF_BEACON_TOKEN = '...';` 的引号里，提交推送。（**本站当前已填好，无需再操作**。）
4. 全部 14 个页面都加载 `app.js`，一处填写全站生效；本地 `file://` 打开不会统计，避免污染数据。
5. 等几分钟后到 Cloudflare Web Analytics 面板查看数据。

> 不填 token 时统计完全关闭，页面不会加载任何第三方脚本。若日后迁到 Cloudflare Pages，可在项目 **Metrics → Web Analytics → Enable** 一键开启（会自动注入脚本，此时请把 `CF_BEACON_TOKEN` 留空以免重复统计）。
>
> 该方案只给**汇总数据 + 国家级来源**，看不到、也不保存单个访客 IP —— 这是欧盟 GDPR 下的合规做法。隐私与 Cookie 页面已同步说明。

### 8. 开启反馈意见功能（可选，免费）
页脚右下角「反馈和意见」打开 `feedback.html`，访客提交后由 Cloudflare Worker 把内容追加到仓库的 `feedback.txt`，可在 GitHub 仓库直接查看。GitHub token 只存在 Worker 端，不暴露给浏览器。

1. **建 GitHub token**：GitHub → 头像 → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token。Repository access 选 **Only select repositories → `NBAPlayHub`**；Permissions → Repository permissions → **Contents: Read and write**。生成后复制保存。
2. **建 Worker**：Cloudflare 控制台 → Workers & Pages → **Create** → Workers → 选 "Hello World" 模板 → 命名（如 `playerhub-feedback`）→ Deploy。
3. **填代码**：进入 Worker → **Edit code**，把 `workers/feedback.js` 全文粘贴覆盖 → Deploy。
4. **配密钥**：Worker → Settings → Variables and Secrets → **Add variable → Secret**，逐个添加：
   - `GITHUB_TOKEN` = 第 1 步的 token
   - `ALLOWED_ORIGIN` = `https://tianzhilan2016.github.io`
   - （可选）`REPO` = `tianzhilan2016/NBAPlayHub`、`BRANCH` = `main`、`FILE_PATH` = `feedback.txt`，不填则用脚本内默认值
5. **填前端地址**：把 Worker 的 URL（`https://<worker名>.<账号>.workers.dev`）粘贴到 `feedback.html` 内联脚本顶部的 `var FEEDBACK_ENDPOINT = '';`，提交推送。
6. 打开站点反馈页提交一条测试留言，确认仓库根目录生成/更新了 `feedback.txt`。

> 留空 `FEEDBACK_ENDPOINT` 时表单仍显示，但提交会提示「反馈功能尚未配置」，不会发送任何请求。Worker 含输入长度校验（5–2000 字）、honeypot 反垃圾、跨站来源校验，且只保存 IP 的不可逆哈希前缀，不保存原始 IP。隐私政策已同步说明。

---

## 三、日常使用与后期数据更新

### 自动更新（默认）
- 无需操作。**每天** UTC 03:00（北京 11:00）自动跑。
- 每次只提交 `data.json`，GitHub Pages 自动生效。
- 伤病榜按天刷新（ESPN），得分按天刷新（balldontlie 免费额度足够一天一次）。

### 手动立即更新
- Actions 页面点 **Run workflow**；或本地：
```bash
BALLDONTLIE_API_KEY=你的key node scripts/update-data.mjs
```

### 本地预览
```bash
# 任意静态服务器（不要直接 file:// 打开，fetch 会被浏览器拦截）
npx serve .
# 或 python -m http.server 8080
```

### 改更新频率
编辑 `.github/workflows/update-data.yml` 里的 cron（**UTC 时间**）：
| 需求 | cron |
|---|---|
| 每天（当前） | `0 3 * * *` |
| 每 3 天 | `0 3 */3 * *` |
| 每天两次（伤病更及时） | `0 3,15 * * *` |
| 每周一 | `0 3 * * 1` |

### 改赛季
workflow 里的 `NBA_SEASON: '2026'`（NBA 赛季取起始年，2026 = 2026-27 赛季）。

---

## 四、优点

- **零成本、零运维**：不用买服务器、不管系统更新、不怕宕机。
- **页面零改动**：数据层门控，8 个页面全部照常工作。
- **永不白屏**：抓取失败/离线自动回退内置种子，站点始终可用。
- **改动可追溯**：每次更新是一次 git commit，能看历史、能回滚。
- **很快**：`data.json` 只有 ~100 KB（gzip 后约 22 KB），加载无压力。
- **安全**：API Key 存在 GitHub Secrets，不进代码库。

## 五、缺点

- **ESPN 伤病源是未文档化的公开接口**：无 key、但可能随时改结构或拦 IP；脚本带浏览器 UA 且失败时保留上次快照，稳定性仍不如官方授权源。
- **伤病榜无中文名/薪资/缺阵场次**：ESPN 源不含这些字段，伤病中心页对全联盟球员用英文显示、薪资与缺阵显示"—"（首页 10 人看板不受影响，仍是中文+完整数据）。
- **免费层可能拿不到赛季场均**：若返回 402/403，脚本自动跳过，得分数值保持种子值（日志会写明）。
- **数据非实时**：最快也就每天一次，做不到"今日实时"。
- **依赖境外服务**：GitHub Actions / Pages / balldontlie 都在境外，国内访问慢且不稳。
- **百度不适合**：`github.io` 域名百度几乎不收录，做国内 SEO 要迁国内托管 + 备案。
- **定时可能延迟**：GitHub 免费 runner 高峰时会排期延后。

## 六、后期必须注意的事项

1. **合规风险**：抓取 NBA/ESPN 数据可能违反其 ToS，NBA 数据有版权。站点已声明"非官方、不隶属 NBA"，自用/学习问题不大；商业化建议走授权数据商（如 Sportradar）。
2. **API 政策会变**：balldontlie 免费额度、端点、是否含 stats，以及 ESPN 伤病端点结构，随时可能调整。脚本已有容错，但每隔一段时间看下 Actions 日志里的 `syncReport`（其中 `leagueInjuries: ok N designations` 表示 ESPN 抓取成功；`fallback`/`keep-last` 表示本次没抓到、用了回退）。若长期 `fallback`，需检查 ESPN 端点/UA 或改用授权数据源。
3. **GitHub Actions 停用风险**：仓库连续 60 天无任何活动，定时 workflow 会被 GitHub 自动暂停。只要你的站还在更新就没问题，否则需手动 enable。
4. **cron 是 UTC**：别忘了换算成北京时间（+8）。
5. **`data.json` 要提交进仓库**：千万别加进 `.gitignore`，否则 Pages 拿不到。
6. **不要在 `data.js` 里删字段**：脚本以它为种子，删了字段合并后就丢了。
7. **缓存**：`api.js` 已用 `?v=时间戳` 破缓存，正常无需处理；若用 CDN，记得对 `data.json` 设短缓存或 no-cache。
8. **迁站保留权重**：日后迁到国内 OSS/COS 时，**域名不变**可保留 SEO 权重，届时再走 ICP 备案。

---

## 七、文件清单

| 文件 | 作用 |
|---|---|
| `scripts/update-data.mjs` | 抓取 + 合并 + 生成 data.json 的脚本（balldontlie + ESPN 伤病） |
| `.github/workflows/update-data.yml` | 每天定时任务定义 |
| `assets/data/data.json` | 生成的数据快照（前端读它） |
| `assets/js/api.js` | 数据就绪门控（启动时 fetch data.json）+ `getLeagueInjuries()` |
| `assets/js/data.js` | 人工维护的种子数据（脚本的数据源），含空 `leagueInjuries` 表 |
| `injuries.html` | 伤病中心：优先全联盟 ESPN 伤病榜，回退种子 10 人 |
| `assets/js/i18n.js` | 新增伤病榜相关的中英文案 |
