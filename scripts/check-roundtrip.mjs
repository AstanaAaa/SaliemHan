// 在仓库根目录运行 node scripts/check-roundtrip.mjs [--json] [--strict] [词 ...]
import { readFileSync } from 'node:fs';
import { cyrToTote, toteToCyr } from '../shared/saliem-script.mjs';
import { legacy, simulateExpandedCue } from './legacy-transcription.mjs';

const args = process.argv.slice(2);
if (args.some(x => x.startsWith('--') && !['--json', '--strict'].includes(x))) {
  console.error('用法：node scripts/check-roundtrip.mjs [--json] [--strict] [词 ...]');
  process.exit(2);
}
const words = args.filter(x => !x.startsWith('--'));
const data = new URL('../tests/fixtures/saliem-script-v1.7.5.json', import.meta.url);
const cases = words.length
  ? words.map((input, i) => ({ id: String(i + 1), input }))
  : JSON.parse(readFileSync(data, 'utf8')).roundTrips;

const web = legacy('web');
const android = legacy('android');
const trial = simulateExpandedCue();

// 逐码点按位置比较，位置从 1 开始。遇到增删时不试图猜测最佳对齐。
function differences(input, output) {
  const a = [...input], b = [...output];
  const diff = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) diff.push({ position: i + 1, from: a[i] ?? null, to: b[i] ?? null });
  }
  return diff;
}

const rows = cases.map(({ id, input, tote, back }) => {
  const oldTote = web.cyrToTote(input);
  const oldBack = web.toteToCyr(oldTote);
  const newTote = cyrToTote(input);
  const newBack = toteToCyr(newTote);
  const drift = [];
  if (!words.length && (oldTote !== tote || oldBack !== back)) drift.push('快照');
  if (android.cyrToTote(input) !== oldTote || android.toteToCyr(oldTote) !== oldBack) drift.push('安卓');
  if (newTote !== oldTote) drift.push('正向');
  if (toteToCyr(oldTote) !== oldBack) drift.push('反向');
  if (newBack !== oldBack) drift.push('往返');
  return { id, input, oldTote, oldBack, newTote, newBack, drift,
    differences: differences(input, newBack), trialBack: trial(oldTote) };
});

const select = predicate => rows.filter(predicate).map(row => row.input);
const summary = {
  total: rows.length,
  migrationDifferences: select(r => r.drift.length),
  oldExact: select(r => r.input === r.oldBack).length,
  moduleExact: select(r => r.input === r.newBack).length,
  notRestored: select(r => r.input !== r.newBack),
  trialExact: select(r => r.input === r.trialBack).length,
  trialRecovered: select(r => r.input !== r.oldBack && r.input === r.trialBack),
  trialRegressed: select(r => r.input === r.oldBack && r.input !== r.trialBack),
  trialStillDifferent: select(r => r.input !== r.oldBack && r.input !== r.trialBack),
};

if (args.includes('--json')) {
  console.log(JSON.stringify({ rows, summary }, null, 2));
} else {
  console.log('编号 | 输入 | 原老哈文 | 原回转 | 模块老哈文 | 模块回转 | 迁移差异 | 输入与模块回转的差异 | 简改实验回转');
  for (const row of rows) {
    const diff = row.differences.map(d => d.position + ' ' + (d.from ?? '∅') + '→' + (d.to ?? '∅'));
    console.log([row.id, row.input, row.oldTote, row.oldBack, row.newTote, row.newBack,
      row.drift.join('、') || '无', diff.join('、') || '一致', row.trialBack].join(' | '));
  }
  const s = summary;
  console.log('迁移差异 ' + s.migrationDifferences.length + '/' + s.total);
  console.log('严格往返一致（非语言准确率） 旧版 ' + s.oldExact + '/' + s.total +
    '，模块 ' + s.moduleExact + '/' + s.total + '，仅供比较的简改 ' + s.trialExact + '/' + s.total);
  console.log('模块未还原', s.notRestored.join('、') || '无');
  console.log('简改恢复', s.trialRecovered.join('、') || '无');
  console.log('简改新增不一致', s.trialRegressed.join('、') || '无');
  console.log('简改仍不一致', s.trialStillDifferent.join('、') || '无');
  console.log('这些是自动对照结果，未对两个转写方向做人工审校。');
}
if (summary.migrationDifferences.length || (args.includes('--strict') && summary.notRestored.length)) {
  process.exitCode = 1;
}
