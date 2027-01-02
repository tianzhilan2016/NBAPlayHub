// 给 leagueInjuries 补 severity 字段（与 api.js SEVERITY 映射一致），
// 并从 data.json 重新生成 snapshot.js，保证两份镜像一致。
const fs = require('fs');
const ROOT = 'E:/jianzhiwangzhan/nbawebsite/';
const SEVERITY = { OUT: 100, DOUBTful: 80, DOUBTFUL: 80, QUESTIONABLE: 65, DAY_TO_DAY: 55, PROBABLE: 30, HEALTHY: 0 };
const d = JSON.parse(fs.readFileSync(ROOT + 'assets/data/data.json', 'utf8'));
let n = 0;
for (const x of (d.leagueInjuries || [])) {
  const s = SEVERITY[x.status];
  x.severity = s != null ? s : 50;
  n++;
}
console.log('补齐 severity 字段:', n, '条');
fs.writeFileSync(ROOT + 'assets/data/data.json', JSON.stringify(d), 'utf8');
// snapshot.js 镜像
const snap = '/* Auto-generated mirror of assets/data/data.json — do not edit by hand.\n' +
  '   Regenerate: node scripts/rebuild-snapshot.js\n' +
  '   Loaded statically before api.js so the snapshot is available under\n' +
  '   file:// and in preview panels where fetch() cannot reach data.json. */\n' +
  'window.__NBA_SNAPSHOT__ = ' + JSON.stringify(d) + ';\n';
fs.writeFileSync(ROOT + 'assets/data/snapshot.js', snap, 'utf8');
console.log('snapshot.js 已重新生成');
// 校验一致性
const sj = fs.readFileSync(ROOT + 'assets/data/snapshot.js', 'utf8');
const m = sj.match(/window\.__NBA_SNAPSHOT__ = (\{[\s\S]*\});\s*$/);
const ok = m && JSON.stringify(JSON.parse(m[1])) === JSON.stringify(d);
console.log('一致性校验:', ok ? 'PASS' : 'FAIL');
