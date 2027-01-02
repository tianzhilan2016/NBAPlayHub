/* =========================================================================
   i18n — English (source) / Simplified Chinese.
   Default: zh. Preference persisted in localStorage. Switching reloads so
   every dynamically generated string is rebuilt in the new language.
   Source strings are used as dictionary keys; English returns the key itself.
   ========================================================================= */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'playerhub-lang';

  var ZH = {
    /* ---------- browser tab titles (<title data-i18n>) ---------- */
    'About — Player Hub': '关于 — 球员数据中心',
    'NBA Player Comparison: Stats, Contract & Availability | Player Hub': 'NBA 球员对比：数据、合同与出勤 | 球员数据中心',
    'Contact — Player Hub': '联系我们 — 球员数据中心',
    'NBA Contracts & Salary Tracker: Player Salaries & Deals | Player Hub': 'NBA 合同与薪资追踪：球员年薪与合约 | 球员数据中心',
    'Cookie policy — Player Hub': 'Cookie 政策 — 球员数据中心',
    // Some pages ship the title with a capital "Policy"/"Privacy"; keep both
    // spellings mapped so a zh tab title never falls back to English.
    'Cookie Policy — Player Hub': 'Cookie 政策 — 球员数据中心',
    'Privacy Policy — Player Hub': '隐私政策 — 球员数据中心',
    'Disclaimer — Player Hub': '免责声明 — 球员数据中心',
    'NBA Player Stats, Injury Report & Contracts | Player Hub': 'NBA 球员数据、伤病报告与合同 | 球员数据中心',
    'NBA Injury Report Today: Player Status & Updates | Player Hub': '今日 NBA 伤病报告：球员状态与更新 | 球员数据中心',
    'Methodology — Player Hub': '数据说明 — 球员数据中心',
    'Player Profile — Player Hub': '球员档案 — 球员数据中心',
    'NBA Player Stats & Profiles Directory | Player Hub': 'NBA 球员数据与档案目录 | 球员数据中心',
    'Privacy policy — Player Hub': '隐私政策 — 球员数据中心',
    'Career Stats — Player Hub': '数据 — 球员数据中心',
    'NBA Player Stats & Season Statistics | Player Hub': 'NBA 球员数据与赛季统计 | 球员数据中心',
    'NBA Transactions & Trade History: Trades, Signings & Moves | Player Hub': 'NBA 交易与转会历史：交易、签约与变动 | 球员数据中心',
    /* ---------- global nav / footer ---------- */
    'Primary': '主导航',
    'Players': '球员',
    'Injuries': '伤病',
    'Transactions': '转会交易',
    'Contracts': '薪资合同',
    'Career Stats': '数据',
    'Data': '数据',
    'Compare': '球员对比',
    'Overview': '总览',
    'Player Hub': '球员数据中心',
    'Back': '返回',
    'Information': '信息',
    'About': '关于',
    'Methodology': '数据说明',
    'Contact': '联系我们',
    'Explore': '探索',
    'Data & policy': '数据与政策',
    'Get in touch': '联系方式',
    'Feedback & suggestions': '反馈和意见',
    'Feedback — Player Hub': '反馈和意见 — 球员数据中心',
    'Share your ideas, report a data issue, or request a correction.': '分享你的想法、报告数据问题或申请更正。',
    'Your feedback': '你的意见',
    'Type your feedback here...': '在这里填写你的意见……',
    'Plain text only': '仅支持纯文本',
    'Submit feedback': '提交反馈',
    'Submitting...': '提交中……',
    /* ---------- share card ---------- */
    'Share': '分享',
    'Share this page': '分享本页',
    'Spread the data · X · Reddit · WhatsApp': '分享数据 · X · Reddit · WhatsApp',
    'Share card': '分享卡片',
    'Share this player': '分享该球员',
    'Share this record': '分享该记录',
    'Share the board': '分享榜单',
    'Close': '关闭',
    'Summary': '摘要',
    'Generated image': '生成的图片',
    'Download image': '下载图片',
    'Not official NBA data': '非 NBA 官方数据',
    'Injury report': '伤病报告',
    'Player profile': '球员档案',
    'Season scoring leader': '本赛季得分王',
    'Injury topic pages': '伤病专题页面',
    'Team & player reports · weekly digest': '球队与球员伤病页 · 每周汇总',
    'Report & guides': '报告与指南',
    'NBA Injury Report — This Week': '本周 NBA 伤病报告',
    'League-wide status & notable absences': '全联盟状态与重点缺阵',
    'Injury FAQ': '伤病常见问题',
    'Status meanings, sources & updates': '状态含义、数据来源与更新',
    'Injury Data Guide': '伤病数据说明',
    'Definitions, fields & disclaimers': '名词解释、字段与免责声明',
    'Team injury reports': '重点球队伤病页',
    'Player injury trackers': '高关注球员伤病页',
    'listed': '人上榜',
    'Share on X': '分享到 X',
    'Share on Reddit': '分享到 Reddit',
    'Share on WhatsApp': '分享到 WhatsApp',
    'Copy link': '复制链接',
    'Generate image': '生成图片',
    'Copy summary': '复制摘要',
    'Copy failed': '复制失败，请手动复制',
    'Link copied': '链接已复制',
    'Summary copied': '摘要已复制',
    'Image generated': '图片已生成',

    /* ---------- homepage weekly scoreboard ---------- */
    'Last week\'s scores (Mon–Sun)': '上周战报（周一至周日）',
    'Refreshed every Sunday afternoon': '每周日下午自动更新',
    'Scoreboard updated': '战报更新于',
    'Final': '已结束',
    'games': '场',
    'No completed games this week': '本周暂无已结束比赛',
    'No games': '当日无比赛',
    'Weekly scores': '本周战报',
    'Mon': '周一', 'Tue': '周二', 'Wed': '周三', 'Thu': '周四',
    'Fri': '周五', 'Sat': '周六', 'Sun': '周日',

    'Loading...': '加载中...',
    'Loading data...': '数据加载中...',
    'Loading data, please wait...': '正在加载数据，请稍候...',
    'Data unavailable': '数据暂不可用',
    'Could not load data. Please refresh the page.': '数据加载失败，请刷新页面重试。',
    'Please write at least 5 characters.': '请至少输入 5 个字符。',
    'Feedback is not configured yet.': '反馈功能尚未配置。',
    'Thanks! Your feedback has been saved.': '谢谢！你的意见已保存。',
    'Could not submit. Please try again later.': '提交失败，请稍后再试。',
    'Messages are stored as plain text in this project\'s public GitHub repository. Please do not include private information.': '意见会以纯文本形式保存在本项目的公开 GitHub 仓库中，请勿填写个人隐私信息。',
    'Prefer email?': '也可以用邮件联系：',
    'All players': '全部球员',
    'Injury center': '伤病中心',
    'Career stats': '数据',
    'Compare players': '球员对比',
    'Data sources': '数据来源',
    'Data corrections': '数据纠错',
    'Disclaimer': '免责声明',
    'Privacy policy': '隐私政策',
    'Cookie policy': 'Cookie 政策',
    'Search players by name or team...': '按姓名或球队搜索球员...',
    'No players match that query.': '没有匹配的球员。',
    '↑↓ NAVIGATE': '↑↓ 导航',
    '↵ OPEN': '↵ 打开',
    'ESC CLOSE': 'ESC 关闭',
    'SAMPLE DATA': '示例数据',
    'Language': '语言',
    'Switch to light theme': '切换到浅色模式',
    'Switch to dark theme': '切换到深色模式',
    'A structured data terminal for NBA players. Injuries, transactions, contracts and career production — connected in one profile.': '面向 NBA 球员的结构化数据终端。伤病、转会、合同与生涯产出——在一份档案中联动呈现。',
    'INDEPENDENT DATA PROJECT': '独立数据项目',
    'COMPILED FROM PUBLIC REPORTS · UPDATED 2026-12-12 UTC · NOT LIVE': '公开报道汇编 · 更新于 2026-12-12 UTC · 非实时',
    'COMPILED FROM PUBLIC REPORTS · NOT LIVE': '公开报道汇编 · 非实时',
    'Analytics: On': '统计：开启',
    'Analytics: Off': '统计：关闭',

    /* ---------- fixed disclaimer ---------- */
    '"All data on this site is provided for informational purposes only and is compiled from public sources. Injury, transaction, contract and statistical information may be delayed, incomplete or inaccurate. Contract figures are not official documents. Nothing on this site constitutes medical, financial, betting, or professional advice. This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player."': '“本站所有数据仅供参考，整理自公开来源。伤病、转会、合同及统计信息可能存在延迟、缺失或不准确之处。合同金额并非官方文件。本站内容不构成医疗、财务、投注或专业建议。本站与 NBA、任何球队或任何球员均无关联，亦未获其认可或赞助。”',

    /* ---------- home ---------- */
    '2026-27 SEASON · INJURY INTELLIGENCE · PUBLIC REPORTING': '2026-27 赛季 · 伤病情报 · 公开报道汇编',
    'Every NBA player.': '每一位 NBA 球员。',
    'One complete data profile.': '一份完整的数据档案。',
    'Injuries, transactions, contracts and career production — structured, connected and readable at a glance. Built as a data product, not a sports portal.': '伤病、转会、合同与生涯产出——结构化、相互关联、一目了然。这是一个数据产品，而非体育门户。',
    'Explore Players': '浏览球员',
    'Browse Injuries': '查看伤病',
    'linked data modules': '联动数据模块',
    'seed player profiles': '种子球员档案',
    'data snapshot · not live': '数据快照 · 非实时',
    'Four dimensions': '四大维度',
    'One connected profile': '一份联动档案',
    'Each module carries its own signal. Together they answer what a single stat line cannot.': '每个模块承载独立信号。合在一起，才能回答单一数据行无法回答的问题。',
    'Season-by-season production, totals and trends across the full career arc.': '逐赛季产出、累计数据与完整生涯趋势。',
    'season rows': '条赛季记录',
    'Year-by-year salary, guarantees and option structures with league context.': '逐年薪资、保障金额与选项条款，附带联盟横向对比。',
    'League-wide annual salaries ranked and compared with league context.': '全联盟年薪排行与横向对比。',
    'tracked value': '追踪总额',
    'Current status, body part, reported timeline and games missed.': '当前状态、伤病部位、报告时间与缺阵场次。',
    'listed players': '在册球员',
    'listed OUT': '人确定缺阵',
    'Billion': '十亿',
    'tracked total': '追踪总额',
    'Draft, trades, signings and extensions mapped across a career timeline.': '选秀、交易、签约与续约，按生涯时间轴呈现。',
    'recorded events': '收录事件',
    'League snapshot': '联盟概览',
    "Today's numbers": '今日数据',
    'Curated sample · 2026-12-12': '精选样例 · 2026-12-12',
    'Tracked players': '追踪球员',
    'Across all positions': '覆盖全部位置',
    'Across': '覆盖',
    'Injury information does not constitute medical advice.': '伤病信息不构成医疗建议。',
    'Current injuries': '当前伤病',
    'Draft → extension events': '选秀 → 续约事件',
    'Contract value': '合同总额',
    'Billion tracked total': '十亿 · 追踪总额',
    'Featured profiles': '精选球员',
    'Start with the headliners': '从球星开始',
    'View all players': '查看全部球员',
    'Cross insight · 01': '交叉洞察 · 01',
    'Contract risk card': '合同风险卡',
    'Open comparison': '打开对比',
    'Production per dollar vs. availability risk': '单位薪资产出 vs 出勤风险',
    'Illustrative scores derived from sample data. Higher value score = more production per $10M. Higher risk = recent absence and injury status.': '基于示例数据计算的演示分数。价值分越高代表每 1000 万美元产出越多；风险分越高代表近期缺阵与伤病状态越差。',
    'Salary, production, value & risk in one view': '薪资、产出、价值与风险一屏尽览',
    'Salary, availability & injury risk in one view': '薪资、出勤与伤病风险一屏尽览',
    'Risk = salary (30%) + games played (30%) + officially reported games missed (40%). Higher salary, fewer games and more missed games mean higher risk. Bar length is the actual score; color runs from green (low) to red (high).': '风险分 = 薪资（30%）+ 本赛季出场（30%）+ 官方通报缺阵场次（40%）。薪资越高、出场越少、缺阵越多，风险分越高。进度条长度即实际分值，颜色由绿（低）渐变到红（高）。',
    "Risk = salary (30%) + availability status (30%) + injury designation (40%), estimated from ESPN's public injury board, expected return dates and roster salaries. Availability and games missed are estimated from the reported return date. Bar length is the actual score; color runs from green (low) to red (high).": '风险分 = 薪资（30%）+ 出勤状态（30%）+ 伤病状态（40%），依据 ESPN 公开伤病名单、预计复出日期与球员薪资估算；出勤率与缺阵场次均按预计复出时间估算。进度条长度即实际分值，颜色由绿（低）渐变到红（高）。',
    'injured players': '受伤球员',
    'Previous': '上一页',
    'Next': '下一页',
    'No injuries found': '未找到伤病记录',
    'Try again later.': '请稍后重试。',
    'Each row combines salary, games played and per-game averages with two scores. Bar length is the actual score; color runs from green (favorable) to red (caution).': '每行综合薪资、出场数与场均数据，并给出两项评分。进度条长度即实际分值，颜色由绿（优）渐变到红（警示）。',
    'Value · low → high': '价值分 · 低 → 高',
    'Risk · low → high': '风险分 · 低 → 高',
    'Contract total': '合同总额',
    'Value score': '价值分',
    'Risk score': '风险分',
    'Salary risk': '薪资风险',
    'Availability risk': '出勤风险',
    'Injury risk': '伤病风险',
    'Games missed (official)': '通报缺阵场次',
    'Data statement': '数据声明',
    'All figures on this site are curated sample data for structural and visual validation. Data as of 2026-12-12 and is not live. Not official NBA data. See Methodology and Disclaimer.': '本站所有数据均为精选示例，用于结构与视觉验证。数据截至 2026-12-12，非实时，非 NBA 官方数据。参见数据说明与免责声明。',
    'Player identity, production and contract figures are compiled from public reporting. Data as of': '球员身份、产出与合同数据均据公开报道整理。数据截至',
    'and is not live. Injury designations follow the cited public reports. Not official NBA data. See': '，非实时。伤病状态以所引公开报道为准。非 NBA 官方数据。参见',
    'Player identity, production and contract figures are compiled from public reporting, and is not live. Injury designations follow the cited public reports. Not official NBA data. See': '球员身份、产出与合同数据均据公开报道整理，非实时。伤病状态以所引公开报道为准。非 NBA 官方数据。参见',
    'and': '与',
    'How this works': '了解详情',
    'Profile': '详情',
    'View': '查看',

    /* ---------- home · KPI detail panels ---------- */
    'League at a glance': '联盟伤病球员一览',
    'Snapshot · 2026-12-12 · not live': '数据快照 · 2026-12-12 · 非实时',
    'Snapshot · not live': '数据快照 · 非实时',
    'SNAPSHOT': '快照',
    'LATEST REPORT': '最新报告',
    'LATEST EVENT': '最新事件',
    'LATEST DEAL': '最新合同',
    'As of the 2026-12-12 snapshot': '截至 2026-12-12 快照',
    'MODULE · ROSTER': '模块 · 球员名单',
    'MODULE · INJURY BOARD': '模块 · 伤病看板',
    'MODULE · EVENT HISTORY': '模块 · 事件历史',
    'MODULE · CAP DATA': '模块 · 薪资数据',
    'Players tracked': '追踪球员数',
    'Designations': '伤病状态数',
    'Events': '事件总数',
    'Deals': '合同份数',
    'Avg salary': '平均薪资',
    'Sample data · not live · not official NBA data.': '示例数据 · 非实时 · 非 NBA 官方数据。',
    'Click a card above to inspect the full module detail.': '点击上方卡片查看对应模块的完整详细内容。',

    /* ---------- players index ---------- */
    'Directory': '球员目录',
    'Player index': '球员索引',
    'Search across the curated sample roster. All filtering runs locally in the browser.': '在精选样例阵容中搜索。所有筛选均在浏览器本地完成。',
    'Full league directory across all NBA teams. Search and filter every player on the 30 rosters.': '覆盖全联盟 30 支球队的球员名册，可搜索、筛选与排序。',
    'Search by player or team...': '按球员或球队搜索...',
    'Jersey': '球衣号',
    'Sort: Team': '排序：球队',
    'Sort: Position': '排序：位置',
    'Sort: Jersey': '排序：球衣号',
    'All': '全部',
    'Annual average': '年均薪资',
    'All availability': '全部出勤状态',
    'Injured / listed': '伤病 / 在册',
    'Healthy': '健康',
    'Sort: Name': '排序：姓名',
    'Sort: Points per game': '排序：本赛季场均得分',
    'Sort: Career PPG': '排序：场均得分',
    'Sort: Salary': '排序：薪资',
    'Sort: Impact': '排序：影响力',
    'of': '/',
    'players': '球员',
    'No players found': '未找到球员',
    'Try a different name, team or filter combination.': '试试其他姓名、球队或筛选组合。',

    /* ---------- injuries ---------- */
    'Module 03 · Injury board': '模块 03 · 伤病看板',
    'Current designations and recent history across the tracked roster.': '追踪阵容中的当前状态与近期伤病史。',
    'active designations': '项当前状态',
    'Data is illustrative and as of 2026-12-12, not live. Status labels follow public reporting conventions and may be delayed or incomplete.': '数据据公开报道整理，截至 2026-12-12，非实时。状态标签遵循公开报道惯例，可能延迟或不完整。',
    'Data is illustrative and as of': '数据据公开报道整理，截至',
    'DAY-TO-DAY': '每日观察',
    'not live. Status labels follow public reporting conventions and may be delayed or incomplete.': '非实时。状态标签遵循公开报道惯例，可能延迟或不完整。',
    'Out': '缺阵',
    'Questionable': '存疑',
    'Day-to-day': '每日观察',
    'Probable': '可能出场',
    'Sample dataset · Phase 2 will connect a compliant live injury feed. Injury information does not constitute medical advice.': '示例数据集 · 第二阶段将接入合规实时伤病数据源。伤病信息不构成医疗建议。',
    'Body part': '伤病部位',
    'Reported': '报告时间',
    'Expected return': '预计复出',
    'Missed': '缺阵',
    'No injuries match': '无匹配伤病',
    'Try another status or team filter.': '试试其他状态或球队筛选。',
    'shown': '条显示',
    'records shown': '条记录',
    'Status severity → recency': '按严重度 → 时间排序',
    'League-wide injury board': '全联盟伤病榜',
    'League-wide injury report refreshed from ESPN public feed.': '全联盟伤病榜来自 ESPN 公开数据源。',
    'league-wide · ESPN': '全联盟 · ESPN',
    'Teams affected': '涉及球队',
    'League-wide injury report refreshed from ESPN public feed. Player names and injury details are in English as published by the source.': '全联盟伤病榜来自 ESPN 公开数据源。球员姓名已译为中文，伤病描述沿用数据源原文。',
    'Curated roster sample': '精选阵容样例',
    'Source': '数据来源',
    'Updated': '更新时间',
    'Player names, injury details and status are in English as published by the source; salary and games-missed are not available in this feed.': '球员姓名已译为中文；伤病描述沿用数据源原文，该数据源不提供薪资与缺阵场次。',
    'Doubtful': '大概率缺阵',
    'DOUBTFUL': '大概率缺阵',
    'OUT': '缺阵',
    'QUESTIONABLE': '出场存疑',
    'DAY_TO_DAY': '每日观察',
    'PROBABLE': '可能出场',
    'HEALTHY': '健康',
    'ACTIVE': '现役',

    /* ---------- transactions ---------- */
    'Module 02 · Event history': '模块 02 · 事件历史',
    'Draft selections, trades, signings and extensions across the tracked roster.': '追踪阵容中的选秀、交易、签约与续约。',
    "Every trade, sign-and-trade and free-agent change of team this season, compiled from public reporting.": '本赛季全部交易、先签后换与换队签约，据公开报道汇编。',
    'All events': '全部事件',
    'Trade': '交易',
    'Sign-and-trade': '先签后换',
    'Free agency': '自由签约',
    'Extension': '续约',
    'Draft': '选秀',
    'Waivers': '裁员认领',
    'Round 1': '首轮',
    'Round 2': '次轮',
    'Traded to': '交易至',
    'prospects': '名新秀',
    'Pick': '顺位',
    'All 60 picks, ordered from No. 1': '全部 60 个顺位，从第 1 位开始排列',
    'Draft class': '选秀名单',
    'moves': '条交易记录',
    'All teams': '全部球队',
    'All seasons': '全部赛季',
    'Timeline': '时间轴',
    'Table': '表格',
    'No events found': '未找到事件',
    'Adjust the filters to see more transactions.': '调整筛选以查看更多交易。',
    'Date': '日期',
    'Type': '类型',
    'From': '转出',
    'To': '转入',
    'Season': '赛季',
    'Details': '详情',
    'records': '条记录',
    'Click column headers to sort': '点击表头排序',
    'Package:': '交易包：',
    'TRADE': '交易',
    'DRAFT': '选秀',
    'FREE_AGENCY_SIGNING': '自由球员签约',
    'EXTENSION': '续约',
    'BUYOUT': '买断',
    'WAIVED': '裁掉',
    'TWO_WAY': '双向合同',
    'RENEGOTIATION': '重签',

    /* ---------- contracts ---------- */
    'Module 04 · Cap data': '模块 04 · 薪资数据',
    'Salary & contracts': '薪资与合同',
    "Deal structures, guarantees and options for this season's top 20 scorers.": '本赛季得分前 20 名球员的合同结构、保障金额与选项条款。',
    'Contract figures are compiled from public reporting and are provided for reference only. They are not official contract documents.': '合同数据整理自公开报道，仅供参考，并非官方合同文件。',
    'Total tracked value': '追踪总额',
    ' deals': ' 份合同',
    'Average annual': '年均薪资',
    'Mean of contract averages': '各合同均值平均',
    'Highest annual': '最高年薪',
    'Top salary in sample': '样例中最高薪资',
    'Max-level deals': '顶薪合同',
    'Including super max': '含超级顶薪',
    'Top 10 annual salaries': '年薪前十',
    'USD millions': '单位：万美元',
    'Contract type mix': '合同类型分布',
    'Tracked deals': '追踪合同',
    'Top 20 pool': '前 20 名单',
    'Search player or team...': '搜索球员或球队...',
    'Sort: Annual average': '排序：年均薪资',
    'Sort: Total value': '排序：合同总额',
    'Sort: Guaranteed': '排序：保障金额',
    'Sort: Player': '排序：球员',
    'No contracts found': '未找到合同',
    'Try a different search term.': '试试其他关键词。',
    'Term': '期限',
    'Total value': '总额',
    'Annual avg': '年均',
    'Guaranteed': '保障金额',
    'Options': '选项',
    'contracts': '份合同',
    'Click headers to sort · All amounts USD': '点击表头排序 · 金额单位为美元',
    'Contract figures are illustrative sample data, not official documents. Missing option data renders as “—”.': '合同数据为示例，非官方文件。缺失的选项数据显示为“—”。',
    'MAX': '顶薪',
    'SUPER_MAX': '超级顶薪',
    'VETERAN': '老将合同',
    'ROOKIE': '新秀合同',
    'Undrafted': '落选秀',
    'ROOKIE_EXTENSION': '新秀续约',
    'PLAYER_OPTION_2028': '2028 球员选项',
    'PLAYER_OPTION_2027': '2027 球员选项',
    'PLAYER_OPTION_2026': '2026 球员选项',
    'TEAM_OPTION_2026': '2026 球队选项',
    'PLAYER': '球员选项',
    'TEAM': '球队选项',
    'ROOKIE_MAX': '新秀顶薪续约',
    'ROOKIE MAX': '新秀顶薪续约',
    'VETERAN_MAX': '老将顶薪',
    'VETERAN MAX': '老将顶薪',
    'SUPER MAX': '超级顶薪',
    'MINIMUM': '底薪合同',

    /* ---------- league salary board (ESPN roster salaries) ---------- */
    'Real annual salaries from ESPN rosters, ranked league-wide.': '全联盟本赛季真实年薪排行（ESPN 名册数据）。',
    'Annual salaries are published by ESPN on each roster; players without a published salary are omitted. Deal structures below are compiled from public reporting and are not official contract documents.': '年薪取自 ESPN 名册公开字段，未公布薪资的球员不在榜单内；下方合同结构整理自公开报道，非官方合同文件。',
    'Annual salaries come from ESPN roster data; players without a published salary are omitted. Equal salaries are tied ranks, listed in a fixed English-name order, and may differ slightly from specialist salary trackers.': '年薪来自 ESPN 名册公开数据，未公布薪资的球员不在榜单内；同薪视为并列名次，站内按英文名固定顺序展示，与专业薪资榜可能存在少量出入。',
    'Rank': '排名',
    'Equal salaries share a rank · All amounts USD': '同薪并列名次 · 金额单位为美元',
    'Salary bands': '薪资区间',
    'Players per band': '各区间人数',
    'Total league salary': '联盟薪资总额',
    'Players listed': '上榜球员',
    'With published salary': '已公布年薪的球员',
    'Top salary in the league': '联盟最高年薪',
    'Mean of published salaries': '已公布年薪的均值',
    'Share of top': '占最高薪',
    'Featured deal structures': '重点合同结构',
    "Contract term, guarantees and options for this season's top 20 scorers, compiled from public reporting.": '本赛季得分前 20 名球员的合同年限、保障金额与选项条款，整理自公开报道。',
    'Salary figures come from ESPN public roster data; deal structures are compiled from public reporting, not official documents. Missing option data renders as “—”.': '年薪来自 ESPN 名册公开数据；合同结构整理自公开报道，非官方文件。缺失的选项数据显示为“—”。',
    'No salaries found': '未找到薪资记录',
    'All amounts USD': '金额单位为美元',
    '#': '#',
    'League salary': '联盟薪资总额',
    'League salaries': '联盟薪资榜',
    'league total': '全联盟合计',
    'TOP SALARY': '最高年薪',
    'Salary board from ESPN public roster data. Players without a published salary are omitted; not official NBA data.': '薪资榜来自 ESPN 名册公开数据，未公布年薪的球员不在榜单内；非 NBA 官方数据。',

    /* ---------- 2026-27 tracked roster · injury board ---------- */
    'Right knee': '右膝',
    'Left knee': '左膝',
    'Left fibula / ankle': '左腓骨 / 脚踝',
    'Right ankle': '右脚踝',
    'Right Achilles': '右跟腱',
    'Right knee · patellar tendon': '右膝 · 髌腱',
    'Right knee · MCL': '右膝 · 内侧副韧带',
    'Right knee · ACL': '右膝 · 前十字韧带',
    'Arthroscopic knee surgery and a long-term absence. Targeted return window is December 2026 to January 2027.': '膝关节镜手术，长期缺阵。预计 2026 年 12 月至 2027 年 1 月复出。',
    'Left knee swelling. Played only the first two games this season and was assigned to the G League in December for ramp-up work.': '左膝肿胀。本赛季仅出战前 2 场，12 月被下放发展联盟进行恢复训练。',
    'Right patellar tendinitis. Sidelined since Nov 22, at least two more weeks, with re-evaluation around Dec 27.': '右膝髌腱炎。自 11 月 22 日起缺阵，至少再休战两周，约 12 月 27 日前后复查。',
    'Small tear in the right patellar tendon. Projected 8-10 weeks, with a return around December to January.': '右膝髌腱小撕裂。预计缺阵 8–10 周，约 12 月至 1 月回归。',
    'Left fibula fracture with ankle dislocation, surgically repaired. Could miss most or all of the season.': '左腓骨骨折并伴脚踝脱位，已接受手术。可能缺席大部分甚至整个赛季。',
    'High right ankle sprain. Projected 4-6 weeks, on track for a mid-December return.': '右脚高位脚踝扭伤。预计缺阵 4–6 周，有望 12 月中旬回归。',
    'Right knee MCL tear, treated without surgery. Projected 6-8 weeks, with a mid-to-late December return.': '右膝内侧副韧带撕裂，未接受手术。预计缺阵 6–8 周，约 12 月中下旬回归。',
    'Right knee MCL sprain. At least six weeks, with re-evaluation in mid-January.': '右膝内侧副韧带扭伤。至少缺阵 6 周，约 1 月中旬复查。',
    'Ruptured right Achilles, surgically repaired. Out for the season.': '右跟腱断裂并接受手术。本赛季报销。',
    'Right ACL tear sustained in January 2026. Still rehabbing, with a targeted return around January to February 2027.': '2026 年 1 月右膝前十字韧带撕裂。目前仍在康复，预计 2027 年 1–2 月左右回归。',
    'Compiled from public reporting · not live · not official NBA data.': '据公开报道汇编 · 非实时 · 非 NBA 官方数据。',

    /* ---------- injury timeline notes (rendered through I()) ---------- */
    'Right knee arthroscopy': '右膝关节镜手术',
    'G League ramp-up assignment': '下放发展联盟进行恢复训练',
    'Left knee swelling': '左膝肿胀',
    'Right knee meniscus tear': '右膝半月板撕裂',
    'Right patellar tendinitis': '右膝髌腱炎',
    'Left shin stress fracture': '左胫骨应力性骨折',
    'Right patellar tendon tear': '右膝髌腱撕裂',
    'Right foot Lisfranc injury': '右脚跖跗关节损伤',
    'Left fibula fracture with ankle dislocation': '左腓骨骨折伴脚踝脱位',
    'High right ankle sprain': '右脚高位脚踝扭伤',
    'Right knee MCL tear': '右膝内侧副韧带撕裂',
    'Left knee soreness': '左膝酸痛',
    'Right knee MCL sprain': '右膝内侧副韧带扭伤',
    'Right Achilles rupture': '右跟腱断裂',
    'Back nerve impingement': '背部神经压迫',
    'Right ACL rehabilitation': '右膝前十字韧带康复',
    'Right ACL tear': '右膝前十字韧带撕裂',
    'Right ACL tear · season-ending': '右膝前十字韧带撕裂 · 赛季报销',
    'Illness': '疾病',
    'Right knee soreness': '右膝酸痛',
    'Lower back soreness': '下背部酸痛',
    'Left ankle sprain': '左脚踝扭伤',
    'Pelvic contusion': '骨盆挫伤',
    'Back spasms': '背部痉挛',
    'Right ankle sprain': '右脚踝扭伤',
    'Right ankle sprain · missed 8 games': '右脚踝扭伤 · 缺席 8 场',
    'Right knee MCL sprain · missed first round': '右膝内侧副韧带扭伤 · 缺席季后赛首轮',
    'Foot injury': '足部伤势',
    'Toe injury · missed 6 games': '脚趾伤势 · 缺席 6 场',
    'Right knee meniscus tear · surgery': '右膝半月板撕裂 · 接受手术',
    'Left knee sprain': '左膝扭伤',
    'Scroll to view all seasons': '可上下滚动查看全部赛季',

    /* ---------- 2026-27 tracked roster · transaction log ---------- */
    'Selected 1st overall in the 2020 NBA Draft.': '2020 年 NBA 选秀状元。',
    'Five-year rookie maximum extension signed.': '签下五年新秀顶薪续约。',
    'Selected 15th overall; draft rights traded to San Antonio.': '2011 年首轮第 15 顺位，选秀权交易至圣安东尼奥。',
    'Traded to Toronto; won the 2019 championship in his only season there.': '被交易至多伦多，唯一一个赛季即夺得 2019 年总冠军。',
    'Traded to Toronto for Gradey Dick and Brandon Ingram.': '被交易至多伦多，快船得到格雷迪·迪克与布兰登·英格拉姆。',
    'Compiled from public reporting. Not an official contract document.': '据公开报道汇编，非官方合同文件。',
    'Signed with the Clippers as a free agent.': '以自由球员身份加盟快船。',
    'Offseason move back to Toronto.': '休赛期重返多伦多。',
    'Selected 1st overall in the 2021 NBA Draft.': '2021 年 NBA 选秀状元。',
    'Selected 2nd overall in the 2022 NBA Draft.': '2022 年 NBA 选秀榜眼。',
    'Five-year rookie extension signed.': '签下五年新秀续约。',
    'Selected 12th overall in the 2022 NBA Draft.': '2022 年首轮第 12 顺位。',
    'Selected 1st overall in the 2022 NBA Draft.': '2022 年 NBA 选秀状元。',
    'Selected 4th overall in the 2018 NBA Draft.': '2018 年首轮第 4 顺位。',
    'Offseason move to Utah.': '休赛期转会至犹他。',
    'Selected 11th overall in the 2015 NBA Draft.': '2015 年首轮第 11 顺位。',
    'Signed with Milwaukee in free agency.': '以自由球员身份加盟密尔沃基。',
    'Selected 1st overall in the 2016 NBA Draft.': '2016 年 NBA 选秀状元。',
    'Signed with Sacramento as a free agent.': '以自由球员身份加盟萨克拉门托。',
    'Selected 30th overall in the 2011 NBA Draft.': '2011 年首轮第 30 顺位。',
    'Traded to Golden State.': '被交易至金州。',
    'Two-year veteran maximum extension signed.': '签下两年老将顶薪续约。',

    /* ---------- career stats ---------- */
    'Module 01 · Production': '模块 01 · 球员产出',
    'Career data': '数据',
    "League top 100 scorers for this season, with scoring and accuracy leaders. Click any column header to sort.": '本赛季联盟得分前 100 名球员的数据，含得分与命中率领先者。点击任意表头排序。',
    "League top 100 scorers for this season, with scoring and true-shooting leaders. Click any column header to sort.": '本赛季联盟得分前 100 名球员的数据，含得分与真实命中率领先者。点击任意表头排序。',
    'League scoring distribution': '得分排名',
    'Top 10 scorers · this season': '得分前 10 · 本赛季',
    'Three-point accuracy trend': '三分命中率趋势',
    'Scoring accuracy ranking': '得分命中率排行',
    'Top 10 · ranked by accuracy': '命中率前 10',
    'True shooting ranking': '真实命中率排行',
    'Top 10 · ranked by TS%': '真实命中率前 10',
    'League sample average': '联盟样例均值',
    'Sample average 3P%': '样例平均三分命中率',
    'season rows': '条赛季记录',
    'No stat rows': '无数据行',
    'Try another season, team or search term.': '试试其他赛季、球队或关键词。',
    'rows': '行',
    'Numeric columns are right-aligned and tabular': '数字列右对齐并等宽显示',
    'Numeric columns use tabular figures': '数字列采用等宽数字',
    'Sample dataset · percentages stored as decimals and rendered to one decimal place. TS% is true shooting percentage.': '示例数据集 · 百分比以小数存储，显示保留一位小数。TS% 为真实命中率。',
    'Player': '球员',
    'Team': '球队',
    'Status': '状态',
    'Salary': '薪资',
    'GP': '出场',
    'GS': '首发',
    'MPG': '上场时间',
    'PPG': '场均得分',
    'RPG': '场均篮板',
    'APG': '场均助攻',
    'PPG / RPG / APG': '得分 / 篮板 / 助攻',
    'PTS': '得分',
    'REB': '篮板',
    'AST': '助攻',
    'STL': '抢断',
    'BLK': '盖帽',
    'EFF': '效率',
    'SPG': '抢断',
    'BPG': '盖帽',
    'TOV': '失误',
    'FG%': '投篮命中率',
    '3P%': '三分命中率',
    'FT%': '罚球命中率',
    'TS%': '真实命中率',

    /* ---------- compare ---------- */
    'Cross view': '交叉视图',
    'Player comparison': '球员对比',
    'Select two or three players to compare production, contract and availability side by side.': '选择 2-3 名球员，并排对比产出、合同与出勤情况。',
    "Compare two or three of this season's top scorers side by side on 2026-27 production, contract and availability.": '选择 2-3 名本赛季得分手，并排对比其 2026-27 赛季产出、合同与出勤情况。',
    'SELECT': '选择',
    '— Empty slot —': '— 空位 —',
    'of 3 slots active': '/ 3 个位置已选',
    'Select at least two players': '请至少选择两名球员',
    'Use the dropdowns above to build a comparison.': '使用上方下拉框构建对比。',
    'Position': '位置',
    'Career PPG': '生涯场均得分',
    'Career RPG': '生涯场均篮板',
    'Career APG': '生涯场均助攻',
    'Latest season': '最近赛季',
    'Points per game': '场均得分',
    'Rebounds per game': '场均篮板',
    'Assists per game': '场均助攻',
    'Games played': '出场场次',
    'Season': '赛季',
    'Availability': '出勤率',
    'Six-axis profile': '六维画像',
    'Normalized 0–100 across sample': '基于本赛季得分手归一化至 0–100',
    'Latest season output': '本赛季产出',
    'PPG / RPG / APG · 2026-27': '得分 / 篮板 / 助攻 · 2026-27',
    'Comparison scores are normalized against this season\'s top scorers and are illustrative. Sample data, not official NBA data.': '对比分数基于本赛季得分手归一化，仅供演示。示例数据，非 NBA 官方数据。',

    /* ---------- player detail ---------- */
    'Player not found': '未找到球员',
    'This profile is not in the sample dataset. Return to the player index.': '该球员不在示例数据集中。请返回球员索引。',
    'Home': '首页',
    'Career & Season Stats': '生涯与赛季数据',
    'seasons': '个赛季',
    'Production trend': '产出趋势',
    'Points, rebounds and assists per game by season': '逐赛季场均得分、篮板与助攻',
    'Scoring trend': '得分走势',
    'Points per game over the last three seasons': '最近三个赛季的场均得分',
    'Sorted by season · click any header to sort · TS% = true shooting percentage': '按赛季排序 · 点击表头排序 · TS% = 真实命中率',
    'Salary & Contract': '当前薪资和合同',
    'none': '无',
    'Fully guaranteed': '全额保障',
    'Partial guarantee': '部分保障',
    'Year-by-year base salary': '逐年基础薪资',
    'Option years marked in the table below': '选项年份已在下表标注',
    'Base salary for every season since entering the league': '进入联盟以来每个赛季的基础薪资',
    'Base salary': '基础薪资',
    'Current annual salary': '当前年薪',
    'Career total salary': '生涯总薪资',
    'Total games played': '总出场次数',
    'Option': '选项',
    'Contract type': '合同类型',
    'Injury Status & History': '伤病状态与历史',
    'no record': '无记录',
    'Current designation': '当前状态',
    'Games missed': '缺阵场次',
    'Annual salary': '年薪',
    'Injury timeline': '伤病时间线',
    'games missed': '场缺阵',
    'No active designation': '无当前状态',
    'Healthy · not currently listed': '健康 · 未列入伤病名单',
    'Data not available for an active injury. Historical records are added as they are reported.': '暂无当前伤病数据。历史记录将随报告添加。',
    'Injury information is compiled from public reports and does not constitute medical advice.': '伤病信息整理自公开报道，不构成医疗建议。',
    'Transactions & Teams': '转会与球队',
    'events': '项事件',
    'Team timeline': '球队时间轴',
    'Hover nodes for context': '悬停节点查看详情',
    'Present': '至今',
    'teams': '支球队',
    'SIGN_DRAFT': '选秀加盟',
    'SIGN_TRADE': '交易加盟',
    'SIGN_FREE_AGENCY': '自由球员签约',
    'SIGN_SIGN_AND_TRADE': '先签后换',
    'SIGN_EXTENSION': '续约留队',
    'Draft info': '选秀信息',
    'Avg annual': '年均薪',
    'Cross insight · contract risk': '交叉洞察 · 合同风险',
    'Production, guarantee and availability in one view': '产出、保障与出勤一屏呈现',
    'This season': '本赛季',
    'PPG per $10M': '每 1000 万美元得分产出',
    '0 = low · 100 = high': '0 = 低 · 100 = 高',
    'Estimated from missed games': '根据缺阵场次估算',
    'Guaranteed': '保障比例',
    'Of total contract value': '占合同总额',
    'Scores are illustrative calculations over sample data and are not predictive or official metrics.': '分数为基于示例数据的演示计算，不具预测性，也非官方指标。',
    'Related': '相关',
    'Similar profiles': '相似球员',
    'PPG career': '生涯场均得分',
    'No season rows are present in the sample data for this player.': '示例数据中没有该球员的赛季记录。',
    'Season data unavailable': '赛季数据不可用',
    'No contract record in the sample dataset.': '示例数据集中无合同记录。',
    'Contract data unavailable': '合同数据不可用',
    'Data not available': '数据不可用',
    'Source note:': '来源说明：',
    'Drafted': '选中于',
    'Born': '出生于',
    'Compiled from public reports, not live.': '据公开报道汇编，非实时。',
    'MODULE 01 · CAREER & SEASON STATS': '模块 01 · 生涯与赛季数据',
    'MODULE 02 · SALARY & CONTRACT': '模块 02 · 当前薪资和合同',
    'MODULE 03 · INJURY STATUS & HISTORY': '模块 03 · 伤病状态与历史',
    'MODULE 04 · TRANSACTIONS & TEAMS': '模块 04 · 转会与球队',

    /* ---------- info pages ---------- */
    'About the project': '项目介绍',
    'A clearer way to read a player.': '更清晰地读懂一名球员。',
    'Player Hub is an independent data product that brings four dimensions of NBA player information into a single, structured profile: injuries, transactions, contracts and career production.': 'Player Hub 是一个独立数据产品，将 NBA 球员的四类信息——伤病、转会、合同与生涯产出——整合进一份结构化档案。',
    'Why this exists': '为什么做这件事',
    'Injury status lives on one site, salary on another, career totals on a third. The connections between them — how a contract guarantee interacts with availability, or how production changes after a trade — are exactly where the interesting questions sit. This project puts those signals side by side.': '伤病状态在一个网站，薪资在另一个，生涯累计数据又在一个。它们之间的关联——合同保障与出勤如何相互作用、换队后产出如何变化——恰恰是最有价值的问题。本项目把这些信号并排呈现。',
    'Design principles': '设计原则',
    'This is a data terminal, not a sports portal. No banner ads, no team logos, no player photography and no news feed. A restrained dark interface, tabular numerals, consistent color tokens and deliberate motion keep attention on the numbers.': '这是数据终端，不是体育门户。没有横幅广告、球队 Logo、球员照片或新闻流。克制的深色界面、等宽数字、统一的色彩变量与有节制的动效，让注意力始终留在数据上。',
    'Current phase': '当前阶段',
    'Phase 1 is a fully static site. All figures are a curated sample dataset used to validate structure and visual quality. There is no live data source, no backend, no user accounts and no advertising. Phase 2 will connect compliant data providers and move the data layer to server-rendered updates.': '第一阶段是完全静态站点。所有数据均为精选样例，用于验证结构与视觉品质。没有实时数据源、后端、用户系统或广告。第二阶段将接入合规数据提供方，并把数据层升级为服务端更新。',
    'Independence': '独立性声明',
    'This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player. All trademarks belong to their respective owners.': '本站与 NBA、任何球队或任何球员均无关联，亦未获其认可或赞助。所有商标归各自所有者所有。',
    'Data methodology': '数据说明',
    'How the numbers are defined.': '各项数字如何定义。',
    'Data is compiled from publicly available sources and updated periodically. This version uses a curated sample dataset for structural and design validation. Field definitions and calculation notes are listed below.': '数据整理自公开来源并定期更新。当前版本使用精选样例数据集进行结构与设计验证。字段定义与计算说明如下。',
    'Availability & injury': '出勤与伤病',
    'Status values follow public reporting conventions: OUT (ruled out), DOUBTFUL (unlikely), QUESTIONABLE (uncertain), PROBABLE (likely), DAY_TO_DAY (re-evaluated daily) and HEALTHY (not listed). “Games missed” counts consecutive absences attributed to the listed injury in the sample record.': '状态值遵循公开报道惯例：OUT（确定缺阵）、DOUBTFUL（大概率缺阵）、QUESTIONABLE（存疑）、PROBABLE（可能出场）、DAY_TO_DAY（每日观察）、HEALTHY（未列入）。“缺阵场次”指样例记录中因该伤病连续缺阵的场数。',
    'Season box-score fields': '赛季基础数据字段',
    'GP = games played. GS = games started. MPG / PPG / RPG / APG / SPG / BPG / TOV = per-game minutes, points, rebounds, assists, steals, blocks and turnovers. FG%, 3P% and FT% are shooting percentages stored as decimals and displayed to one decimal place.': 'GP = 出场数；GS = 首发数；MPG / PPG / RPG / APG / SPG / BPG / TOV = 场均上场时间、得分、篮板、助攻、抢断、盖帽与失误。FG%、3P%、FT% 为命中率，以小数存储，显示保留一位小数。',
    'True shooting percentage': '真实命中率',
    'TS% is a shooting-efficiency metric that accounts for two-pointers, three-pointers and free throws. Values in this sample are illustrative and are shown to one decimal place.': 'TS% 是综合考虑两分、三分与罚球的投篮效率指标。样例中的数值仅供演示，显示保留一位小数。',
    'Salary & contract': '薪资与合同',
    'All amounts are in USD and stored as integers. Annual average is total value divided by contract years. Guaranteed amount is the protected portion of the total. Option years (team or player) are labeled where present. Contract figures are compiled from public reporting and are not official contract documents.': '所有金额以美元为单位并以整数存储。年均薪资 = 总额 ÷ 合同年限。保障金额为总额中受保护的部分。选项年份（球队或球员）在有数据时标注。合同数据整理自公开报道，并非官方合同文件。',
    'Derived scores': '派生分数',
    'Value score approximates points produced per $10M of annual salary. Risk score is an illustrative weighted estimate from annual salary (30%), availability status (30%) and injury designation (40%); the public injury feed does not publish games missed. Availability is estimated from recorded absences. All three are illustrative calculations over compiled public data, not predictive or official metrics, and may be delayed or change without notice. Compiled from public reporting, not official NBA data.': '价值分近似表示每 1000 万美元年薪换来的得分产出；风险分是基于年薪（30%）、出勤状态（30%）与伤病状态（40%）的加权演示估算，公开伤病数据源不提供缺阵场次。出勤率根据记录的缺阵估算。三者均为基于公开汇编数据的演示计算，不具预测性、非官方指标，且可能延迟或变化。数据整理自公开报道，非 NBA 官方数据。',
    'Missing data': '缺失数据',
    'Missing fields are rendered as an em dash (—). The sample dataset is intentionally partial in places to validate empty states.': '缺失字段以破折号（—）显示。样例数据集刻意保留部分缺失，以验证空状态。',
    'Legal': '法律条款',
    'Disclaimer': '免责声明',
    'All data on this site is provided for informational purposes only and is compiled from public sources. Injury, transaction, contract and statistical information may be delayed, incomplete or inaccurate. Contract figures are not official documents.': '本站所有数据仅供参考，整理自公开来源。伤病、转会、合同及统计信息可能存在延迟、缺失或不准确之处。合同金额并非官方文件。',
    'No professional advice': '不构成专业建议',
    'Nothing on this site constitutes medical, financial, betting, or professional advice. This site does not provide odds, betting recommendations, or guaranteed returns. Users should independently verify key information before making any decision and should not use this site as the sole basis for fantasy sports, wagering, medical or financial decisions.': '本站内容不构成医疗、财务、投注或专业建议。本站不提供赔率、投注推荐或收益保证。用户应在做出任何决定前自行核实关键信息，且不应将本站作为梦幻体育、博彩、医疗或财务决策的唯一依据。',
    'No affiliation': '无关联声明',
    'This site is not affiliated with, endorsed by, or sponsored by the NBA, any team, or any player. NBA, team and player names and abbreviations are used solely for factual identification; all trademarks belong to their respective owners. No official logos, player photography or protected visual assets are used.': '本站与 NBA、任何球队或任何球员均无关联，亦未获其认可或赞助。NBA、球队与球员的名称及缩写仅用于事实性标识，相关商标归各自权利人所有。本站未使用任何官方 Logo、球员照片或受保护的视觉素材。',
    'Sample data': '示例数据',
    'The current version uses a curated sample dataset. It is not a live feed and may not reflect current reality.': '当前版本使用精选样例数据集。它不是实时数据源，可能与当前情况不符。',
    'External sources': '外部来源',
    'Where public reporting is referenced, accuracy is not guaranteed. Corrections can be requested through the contact page.': '引用公开报道时，不保证其准确性。可通过联系页申请更正。',
    'This site does not collect personal information or require accounts. Search, filtering and language switching run entirely in your browser. When traffic measurement is enabled, only aggregate statistics are collected.': '本站不收集个人信息，也不需要注册账号。搜索、筛选和语言切换全部在浏览器内完成。启用流量统计后，仅收集汇总数据。',
    'Privacy-first analytics': '隐私优先的流量统计',
    'Traffic is measured with Cloudflare Web Analytics (cookieless) and Google Analytics 4. GA4 uses first-party _ga cookies to report aggregate page views, referrers, countries and device types; IP addresses are anonymised and Google Signals, advertising and retargeting are disabled via Consent Mode. No ad-personalisation data is collected. You can opt out of GA4 at any time; the choice is stored locally on your device.': '本站使用 Cloudflare Web Analytics（无 Cookie）与 Google Analytics 4 统计流量。GA4 使用第一方 _ga Cookie 汇总统计页面浏览量、来源、国家和设备类型；IP 地址经过匿名化，并通过 Consent Mode 关闭 Google 信号、广告与再营销功能，不收集广告个性化数据。你可以随时退出 GA4 统计，选择仅保存在本机设备上。',
    'Static hosting providers may keep standard server access logs (such as IP address and user agent) as part of delivering the site. These are controlled by your hosting provider and are not used by this site for analytics.': '静态托管服务商可能会为提供站点服务而保留标准服务器访问日志（如 IP 地址和 User-Agent）。这些日志由托管商管理，本站不将其用于统计分析。',
    'This site uses no advertising cookies. Besides the strictly necessary language-preference cookie, Google Analytics 4 may set first-party _ga cookies for aggregate traffic measurement; IP addresses are anonymised and advertising signals are disabled.': '本站不使用广告类 Cookie。除严格必要的语言偏好 Cookie 外，Google Analytics 4 可能设置第一方 _ga Cookie 用于汇流量统计；IP 地址经过匿名化，广告信号已关闭。',
    'The strictly necessary cookie named playerhub-lang stores only "zh" or "en" when you switch language (one year, SameSite=Lax) and is never used for tracking or advertising. The same choice is also kept in localStorage, sessionStorage and the ?lang= URL parameter. Google Analytics 4 may set first-party _ga cookies (up to two years) for aggregate traffic statistics; IP addresses are anonymised and ad_storage / ad_user_data / ad_personalization are denied through Consent Mode. Cloudflare Web Analytics remains cookieless. No advertising or social cookies are set, and you can opt out of GA4 locally at any time.': '严格必要的 playerhub-lang Cookie 在你切换语言时只保存 "zh" 或 "en"（有效期一年、SameSite=Lax），绝不用于追踪或广告。同一选择也保存在 localStorage、sessionStorage 和 ?lang= 网址参数中。Google Analytics 4 可能设置第一方 _ga Cookie（最长两年）用于汇流量统计；IP 地址经过匿名化，且通过 Consent Mode 拒绝 ad_storage / ad_user_data / ad_personalization。Cloudflare Web Analytics 仍为无 Cookie。本站不设置广告或社交类 Cookie，你可随时在本机退出 GA4 统计。',
    'Privacy policy': '隐私政策',
    'This static site is designed to collect as little information as possible. There are no accounts, no sign-in and no forms that submit data to a server.': '本静态站点以尽可能少地收集信息为设计目标。没有账户、登录，也没有向服务器提交数据的表单。',
    'This static site is designed to collect as little information as possible. There are no accounts and no sign-in. The only data you submit is an optional feedback message.': '本静态站点以尽可能少地收集信息为设计目标。没有账户，也没有登录。你唯一会提交的数据是可选的反馈意见。',
    'Information we collect': '我们收集的信息',
    'Search, filtering and language switching run entirely in your browser. If you choose to send feedback, we store the message text, the page URL it was sent from, the submission time and a one-way hash prefix of your IP address. No other personal information is collected.': '搜索、筛选与语言切换完全在浏览器本地运行。如果你选择发送反馈，我们会保存意见正文、发送页面地址、提交时间，以及你 IP 地址的单向哈希前缀。不收集其他个人信息。',
    'Feedback messages': '反馈意见',
    'Feedback submitted on the feedback page is appended as plain text to a file in this project\'s public GitHub repository. Do not include private information in your message. The IP hash is irreversible and is used only to spot repeated spam; raw IP addresses are never stored in the file.': '在反馈页提交的意见会以纯文本追加到本项目公开的 GitHub 仓库文件中。请勿在意见中包含隐私信息。IP 哈希不可逆，仅用于识别重复垃圾信息；文件中绝不保存原始 IP 地址。',
    'Phase 1 does not collect personal information. No analytics, advertising or third-party tracking scripts are loaded. Search and filtering run entirely in your browser.': '第一阶段不收集个人信息。不加载分析、广告或第三方追踪脚本。搜索与筛选完全在浏览器本地运行。',
    'Local storage': '本地存储',
    'This version does not write to local storage or cookies for functional purposes. Preference storage may be introduced in a later phase and will be described here first.': '当前版本不因功能目的写入本地存储或 Cookie。后续阶段可能引入偏好存储，届时将先在此处说明。',
    'To keep your language choice across pages, the site saves the code "zh" or "en". It is written to localStorage, sessionStorage, a first-party cookie named playerhub-lang (one year, SameSite=Lax), window.name and the ?lang= URL parameter. This is a strictly necessary preference used only to display the site in your chosen language; it contains no personal data and is not used for tracking. Clearing browser site data removes it.': '为了在页面之间保持你的语言选择，本站会保存 "zh" 或 "en" 代码，写入 localStorage、sessionStorage、一个名为 playerhub-lang 的第一方 Cookie（有效期一年、SameSite=Lax）、window.name 以及 ?lang= 网址参数。这是严格必要的偏好设置，仅用于按你选择的语言显示页面，不含任何个人信息，也不用于追踪。清除浏览器站点数据即可删除。',
    'Logs': '日志',
    'Static hosting providers may keep standard server access logs (such as IP address and user agent) as part of delivering the site. These are controlled by your hosting provider.': '静态托管服务商可能在提供站点服务时保留标准访问日志（如 IP 地址与 User-Agent）。这些日志由托管服务商控制。',
    'Future changes': '后续变更',
    'If data collection is introduced, this policy will be updated before it takes effect. Material changes will be clearly noted on this page.': '如引入数据收集，将在使用前更新本政策。重大变更会在本页明确标注。',
    'Questions about privacy can be sent through the contact page.': '有关隐私的问题可通过联系页提出。',
    'Cookie policy': 'Cookie 政策',
    'This site currently uses no cookies and no equivalent tracking technologies.': '本站目前不使用 Cookie 或任何等效追踪技术。',
    'What cookies are': '什么是 Cookie',
    'Cookies are small text files stored by a browser. They are commonly used for session state, preferences and analytics.': 'Cookie 是浏览器存储的小型文本文件，常用于会话状态、偏好设置与分析。',
    'Cookies on this site': '本站的 Cookie',
    'Phase 1 sets no cookies. No advertising networks, social plugins or analytics providers are embedded. Browsing this site does not create a tracking profile here.': '第一阶段不设置 Cookie。未嵌入广告网络、社交插件或分析服务。浏览本站不会在此生成追踪画像。',
    'Third-party hosting': '第三方托管',
    'A hosting platform may set technical cookies as part of serving a static site or enforcing security rules. Such cookies are governed by the provider’s own policy.': '托管平台可能在提供静态站点或执行安全规则时设置技术性 Cookie。此类 Cookie 受服务商自身政策约束。',
    'Managing cookies': '管理 Cookie',
    'You can block or delete cookies in your browser settings at any time. Blocking cookies will not affect the current functionality of this site.': '你可以随时在浏览器设置中屏蔽或删除 Cookie。屏蔽 Cookie 不会影响本站当前功能。',
    'Updates': '更新',
    'If cookies are introduced in a later phase, this page will be updated to describe their purpose, duration and consent behavior.': '若后续阶段引入 Cookie，本页将更新以说明其用途、有效期与同意机制。',
    'Get in touch': '联系方式',
    'Contact & corrections': '联系与数据更正',
    'This is an independent, non-commercial data project. Feedback on data accuracy, structure and usability is welcome.': '这是一个独立的非商业数据项目。欢迎就数据准确性、结构与易用性提供反馈。',
    'Data corrections': '数据更正',
    'If you spot an error in the sample dataset, include the player name, the field in question and the public source you are referencing. Corrections are reviewed manually.': '如发现样例数据有误，请提供球员姓名、相关字段及所引用的公开来源。更正将人工审核。',
    'General feedback': '一般反馈',
    'Comments on layout, readability, accessibility and data organization help shape the next iteration of the site.': '关于布局、可读性、无障碍与数据组织的意见，有助于改进网站的下一次迭代。',
    'Email': '邮箱',
    'For this static Phase 1 build, no live contact address is published. A dedicated address will be added when the site moves to its production domain.': '在静态的第一阶段版本中，暂不公布有效联系邮箱。站点迁移至正式域名后将添加专用邮箱。',
    'What to expect': '预期说明',
    'There is no submission form on this site and no message is stored by the site. Any future contact method will be described here.': '本站没有提交表单，也不会存储任何留言。未来如增加联系方式，将在此处说明。',
    'All figures on this site are sample data, not live and not official NBA data.': '本站所有数据均为示例，非实时、非 NBA 官方数据。',
    'See the full disclaimer.': '参见完整免责声明。',
    'full disclaimer': '完整免责声明',

    /* ---------- SEO meta descriptions (data-i18n-content) ---------- */
    'Independent NBA player data hub: injury report, player stats, contracts, salaries and trade history in one profile. Compiled from public reporting, not official NBA data.': '独立 NBA 球员数据平台：伤病报告、球员数据、合同、薪资与交易历史整合在一份档案中。数据整理自公开报道，非 NBA 官方数据。',
    'About Player Hub: an independent NBA player data terminal connecting injuries, transactions, contracts and career production.': '关于球员数据中心：独立的 NBA 球员数据平台，串联伤病、交易、薪资与生涯表现数据。',
    'Compare two or three NBA players side by side across production, contract and availability with a six-axis radar chart. Independent, not official NBA data.': '用六维雷达图并排对比两到三名 NBA 球员的表现、合同与出勤状态。独立数据，非 NBA 官方数据。',
    'Contact and data correction information for the Player Hub independent data project.': '球员数据中心的联系方式与数据纠错说明。',
    'Explore NBA player contracts, annual salaries, total value, guarantees and options compiled from public reporting. Independent NBA salary tracker, not official NBA data.': '查看整理自公开报道的 NBA 球员合同、年薪、总价值、保障金额与选项。独立薪资追踪，非 NBA 官方数据。',
    'Cookie policy: the site uses a necessary language cookie and optional first-party GA4 analytics cookies (IP anonymised, ad signals off).': 'Cookie 政策：本站使用必要的语言 Cookie 与可选的第一方 GA4 统计 Cookie（IP 匿名、广告信号关闭）。',
    'Full site disclaimer: informational use only, no official affiliation, no medical, financial or betting advice.': '全站免责声明：仅供信息参考，与 NBA 官方无隶属关系，不构成医疗、财务或投注建议。',
    'Send feedback and suggestions to the Player Hub project. Your message is stored as plain text in the project repository.': '向球员数据中心项目提交反馈与建议，留言以纯文本形式存放在项目仓库中。',
    'Track today\'s NBA injuries, player availability, OUT / Questionable / Doubtful status, body part and games missed. Fantasy basketball injury tracker compiled from public reporting, not official NBA data.': '追踪今日 NBA 伤病、球员出勤、OUT / Questionable / Doubtful 状态、受伤部位与缺阵场次。整理自公开报道的梦幻篮球伤病追踪，非 NBA 官方数据。',
    'Field definitions, percentage conventions, salary units and derived score methodology for the sample dataset.': '数据说明：字段定义、百分比口径、薪资单位与派生评分方法。',
    'A complete player profile: career stats, contracts, injuries and transactions in one connected view. Curated sample data.': '完整球员档案：生涯数据、合同、伤病与交易记录，一页联动呈现。',
    'Browse NBA player profiles and season stats across all 30 teams. Search, filter and sort players by position, team and availability. Independent, not official NBA data.': '浏览全部 30 支球队的 NBA 球员档案与赛季数据，可按位置、球队与出勤状态搜索、筛选和排序。独立数据，非 NBA 官方数据。',
    'Privacy policy for a static site with no accounts or forms, using aggregate analytics with anonymised IPs and advertising signals disabled.': '隐私政策：本静态站点无账号与表单，使用 IP 匿名、广告信号关闭的聚合流量统计。',
    'Sortable NBA player season-by-season statistics: PPG, RPG, APG, shooting percentages and production trends. Independent, not official NBA data.': '可排序的 NBA 球员逐赛季统计：得分、篮板、助攻、命中率与表现趋势。独立数据，非 NBA 官方数据。',
    'Track NBA transactions, trades, signings, extensions and roster moves with a career timeline by player and team. Independent, not official NBA data.': '按球员与球队时间线追踪 NBA 交易、签约、续约与阵容变动。独立数据，非 NBA 官方数据。',
  };

  /* ---------------- Language selection ----------------
     English is the default for every fresh visit. Stored preferences are
     written for compatibility but are intentionally NOT read on load, so a
     stale zh value can never override the default. The only thing that
     selects a language is the explicit ?lang= URL parameter, which the
     language switch writes and which is carried on every internal link. */
  var STORAGE_KEY = 'playerhub-lang';
  var LANG_PARAM = 'lang';

  function normalizeLang(v) { return v === 'en' || v === 'zh' ? v : ''; }
  function queryLang() {
    try { return normalizeLang(new URLSearchParams(global.location.search).get(LANG_PARAM)); }
    catch (e) { return ''; }
  }
  function saveLang(lang) {
    try { global.localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    try { global.sessionStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    try { document.cookie = STORAGE_KEY + '=' + lang + '; path=/; max-age=31536000; SameSite=Lax'; } catch (e) {}
    try {
      var n = String(global.name || '').replace(/(^|;)__ph_lang=(?:en|zh)(?=;|$)/, '');
      if (n.charAt(0) === ';') n = n.slice(1);
      global.name = (n ? n + ';' : '') + '__ph_lang=' + lang;
    } catch (e) {}
  }

  // Default language is English. Only an explicit ?lang= URL parameter can
  // override it; stale stored preferences are ignored so returning visitors
  // still open in English. Switching language writes ?lang= and reloads.
  var langFromUrl = queryLang();
  var current = langFromUrl || 'en';
  if (langFromUrl) saveLang(langFromUrl);

  function syncHtmlLang(lang) {
    try { document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'; } catch (e) {}
  }

  // Keep the canonical URL aligned with the rendered language. The default
  // (no ?lang=) resolves to en, so only the Chinese variant needs the param.
  function syncCanonical(lang) {
    try {
      var link = document.querySelector('link[rel="canonical"]');
      if (!link || !link.href) return;
      var u = new URL(link.href);
      u.search = '';
      u.hash = '';
      if (lang === 'zh') u.searchParams.set('lang', 'zh');
      var next = u.toString();
      if (link.href !== next) link.href = next;
    } catch (e) {}
  }

  // Align social/meta tags with the rendered language so crawlers and social
  // previews see the same language as the visible page.
  function syncMeta(lang) {
    try {
      var locale = document.querySelector('meta[property="og:locale"]');
      if (locale) locale.setAttribute('content', lang === 'zh' ? 'zh_CN' : 'en_US');
      var alt = document.querySelector('meta[property="og:locale:alternate"]');
      if (alt) alt.setAttribute('content', lang === 'zh' ? 'en_US' : 'zh_CN');
      var htmlLang = document.querySelector('html');
      if (htmlLang) htmlLang.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en');
    } catch (e) {}
  }

  /* Always write the active language as ?lang=en|zh on every internal link.
     The URL is the single source of truth on load: web storage can be isolated
     per page (file://, embedded previews, private mode) or cleared, and a
     stored-only preference is exactly why a zh page sometimes comes back in
     English. External / anchor / mailto links are left untouched. */
  function localizeUrl(href, lang) {
    if (href == null) return href;
    var s = String(href);
    if (!s || s.charAt(0) === '#' || /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(s)) return s;
    var hashIdx = s.indexOf('#');
    var hash = hashIdx >= 0 ? s.slice(hashIdx) : '';
    var before = hashIdx >= 0 ? s.slice(0, hashIdx) : s;
    var qIdx = before.indexOf('?');
    var pathPart = qIdx >= 0 ? before.slice(0, qIdx) : before;
    // Only rewrite links to local pages. Accept ".html", "/" and directory-
    // style player URLs (e.g. "players/anthony-edwards/") so ?lang= survives
    // navigation between the new path-style profile pages.
    if (pathPart !== '' && !/\/$/.test(pathPart) && !/\.html?$/i.test(pathPart)) return s;
    var params;
    try { params = new URLSearchParams(qIdx >= 0 ? before.slice(qIdx + 1) : ''); }
    catch (e) { return s; }
    // zh is now explicit too (?lang=zh), never dropped. Keeping the choice in
    // the URL guarantees it survives navigation even when storage is wiped.
    params.set(LANG_PARAM, lang === 'en' ? 'en' : 'zh');
    var qs = params.toString();
    return pathPart + (qs ? '?' + qs : '') + hash;
  }

  function decorateLinks(root, lang) {
    var scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    var list = [];
    if (scope.nodeType === 1 && scope.matches && scope.matches('a[href]')) list.push(scope);
    Array.prototype.push.apply(list, scope.querySelectorAll('a[href]'));
    list.forEach(function (a) {
      var raw = a.getAttribute('href');
      if (!raw) return;
      var next = localizeUrl(raw, lang);
      if (next !== raw) a.setAttribute('href', next);
    });
  }

  /* ---- Data snapshot date ------------------------------------------------
     Every visible "data as of / updated" date must reflect the live snapshot
     timestamp (MOCK_DATA.meta.lastUpdated), which the refresh script updates.
     Copy in the i18n strings still carries an old hard-coded date; normalize
     those at render time so the whole site shows one consistent date. */
  function dataDateParts() {
    var iso = '';
    try {
      var meta = global.MOCK_DATA && global.MOCK_DATA.meta;
      iso = meta && meta.lastUpdated ? String(meta.lastUpdated) : '';
    } catch (e) {}
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return null;
    return {
      iso: d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()),
      zh: d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日',
      en: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
      date: d
    };
  }
  function p2(n) { return n < 10 ? '0' + n : String(n); }

  // Replace any hard-coded snapshot date in a rendered string with the live one.
  function normalizeDataDate(text, lang) {
    if (typeof text !== 'string' || !text) return text;
    var parts = dataDateParts();
    if (!parts) return text;
    // Match app.js fmtDate(): Chinese long form, English en-US short form.
    // Using parts.iso here made the home footer show "2026-12-16" while the
    // injury page footer showed "Dec 16, 2026" — keep both identical.
    var target = lang === 'zh' ? parts.zh : parts.en;
    // ISO form (2026-12-12), Chinese long form (2026年12月12日), English long form (Dec 12, 2026).
    return text
      .replace(/20\d{2}-\d{2}-\d{2}/g, target)
      .replace(/20\d{2}年\d{1,2}月\d{1,2}日/g, target)
      .replace(/[A-Z][a-z]{2,8}\s+\d{1,2},\s*20\d{2}/g, target);
  }

  var I18N = {
    lang: current,
    t: function (s) {
      var out = (this.lang === 'en' || s == null) ? s : (ZH[s] || s);
      return normalizeDataDate(out, this.lang);
    },
    setLang: function (lang) {
      lang = lang === 'en' ? 'en' : 'zh';
      saveLang(lang);
      this.lang = lang;
      syncHtmlLang(lang);
      // The URL is authoritative. Write the chosen language into it for BOTH
      // zh and en before reloading: a bare URL with no ?lang= is what lets a
      // stale/isolated storage value flip the page back to the wrong language.
      var target = null;
      try {
        var u = new URL(global.location.href);
        u.searchParams.set(LANG_PARAM, lang); // zh is explicit: ?lang=zh
        target = u.toString();
      } catch (e) {
        // Very old hosts without URL(): rebuild by string so a stale ?lang=en
        // never survives the reload and silently overrides the new choice.
        try {
          var raw = String(global.location.href);
          var hp = raw.indexOf('#');
          var hashPart = hp >= 0 ? raw.slice(hp) : '';
          var noHash = hp >= 0 ? raw.slice(0, hp) : raw;
          noHash = noHash.replace(/([?&])lang=(?:en|zh)(?:&|$)/g, function (m, sep) {
            return sep === '?' ? '?' : '';
          }).replace(/[?&]+$/, '');
          target = noHash + (noHash.indexOf('?') >= 0 ? '&' : '?') + LANG_PARAM + '=' + lang + hashPart;
        } catch (e2) { target = null; }
      }
      if (target) global.location.replace(target);
      else global.location.reload();
    },
    localizeUrl: function (href) { return localizeUrl(href, this.lang); },
    toggleMarkup: function () {
      var zh = this.lang === 'zh';
      return '<div class="lang-switch" role="group" aria-label="Language">' +
        '<button class="lang-opt' + (zh ? ' active' : '') + '" data-lang="zh" aria-pressed="' + zh + '">中</button>' +
        '<span class="lang-divider">/</span>' +
        '<button class="lang-opt' + (!zh ? ' active' : '') + '" data-lang="en" aria-pressed="' + (!zh) + '">EN</button></div>';
    },
    apply: function (root) {
      syncHtmlLang(I18N.lang);
      syncCanonical(I18N.lang);
      syncMeta(I18N.lang);
      var nodes = (root || document).querySelectorAll('[data-i18n]');
      Array.prototype.forEach.call(nodes, function (el) {
        var key = el.getAttribute('data-i18n');
        var val = I18N.t(key);
        if (el.hasAttribute('data-i18n-placeholder')) el.setAttribute('placeholder', val);
        else if (el.children.length === 0) el.textContent = val;
        else el.setAttribute('aria-label', val);
      });
      // SEO meta tags: translate description / og / twitter content attributes.
      var metaNodes = (root || document).querySelectorAll('[data-i18n-content]');
      Array.prototype.forEach.call(metaNodes, function (el) {
        el.setAttribute('content', I18N.t(el.getAttribute('data-i18n-content')));
      });
    },
    init: function () {
      var self = this;

      function syncLinks(root) { decorateLinks(root, self.lang); }

      this.apply(document);
      syncLinks(document);

      // Keep dynamically inserted i18n nodes and internal links in sync.
      if (global.MutationObserver) {
        var mo = new MutationObserver(function (records) {
          var hit = false, hasLink = false;
          records.forEach(function (r) {
            r.addedNodes.forEach(function (n) {
              if (n.nodeType !== 1) return;
              if (n.hasAttribute('data-i18n') || (n.querySelector && n.querySelector('[data-i18n]'))) hit = true;
              if ((n.matches && n.matches('a[href]')) || (n.querySelector && n.querySelector('a[href]'))) hasLink = true;
            });
          });
          if (hit) self.apply(document);
          if (hasLink) syncLinks(document);
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }

      // Last-resort safety net: rewrite the anchor right before navigation.
      function fixAnchor(e) {
        var t = e.target;
        var a = t && t.closest ? t.closest('a[href]') : null;
        if (!a) return;
        var raw = a.getAttribute('href');
        if (!raw) return;
        var next = localizeUrl(raw, self.lang);
        if (next !== raw) a.setAttribute('href', next);
      }
      document.addEventListener('click', fixAnchor, true);
      document.addEventListener('auxclick', fixAnchor, true);

      // Inject toggle into nav + mobile drawer once shells are rendered.
      function inject() {
        ['lang-slot', 'drawer-lang-slot'].forEach(function (id) {
          var slot = document.getElementById(id);
          if (slot && !slot.querySelector('.lang-switch')) {
            slot.innerHTML = self.toggleMarkup();
            slot.addEventListener('click', function (e) {
              var b = e.target.closest('[data-lang]');
              if (b) self.setLang(b.getAttribute('data-lang'));
            });
          }
        });
      }
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { inject(); syncLinks(document); });
      } else {
        inject(); syncLinks(document);
      }
      if (global.MutationObserver) new MutationObserver(inject).observe(document.documentElement, { childList: true, subtree: true });
    }
  };

  global.I18N = I18N;
  I18N.init();
})(window);
