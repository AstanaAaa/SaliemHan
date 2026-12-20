import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { legacy } from '../scripts/legacy-transcription.mjs';
import { cyrToTote, toteToCyr } from '../shared/saliem-script.mjs';

const fixtures = new URL('./fixtures/saliem-script-v1.7.5.json', import.meta.url);
const { forward, reverse, roundTrips } = JSON.parse(readFileSync(fixtures, 'utf8'));
const web = legacy('web');
const android = legacy('android');

test('附件词编号完整，各组快照非空且无重复 ID', () => {
  assert.deepEqual(roundTrips.map(x => x.id), Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, '0')));
  for (const cases of [roundTrips, forward, reverse]) {
    assert.ok(cases.length > 0);
    assert.equal(new Set(cases.map(x => x.id)).size, cases.length);
  }
});

function checkDirection(direction, convert, input, expected) {
  assert.equal(web[direction](input), expected, '旧网页与快照不符');
  assert.equal(android[direction](input), expected, '旧安卓与快照不符');
  assert.equal(convert(input), expected, '模块与快照不符');
}

for (const row of forward) {
  test('正向快照 / ' + row.id, () => checkDirection('cyrToTote', cyrToTote, row.input, row.output));
}
for (const row of reverse) {
  test('反向快照 / ' + row.id, () => checkDirection('toteToCyr', toteToCyr, row.input, row.output));
}

for (const { id, input, tote, back } of roundTrips) {
  test(id + ' ' + input + ' / 正向', () => checkDirection('cyrToTote', cyrToTote, input, tote));
  // 独立使用冻结的反向输入，避免两个方向的错误碰巧互相抵消。
  test(id + ' ' + input + ' / 反向', () => checkDirection('toteToCyr', toteToCyr, tote, back));
  test(id + ' ' + input + ' / 往返快照' + (input === back ? '' : '（已知不能还原）'), () => {
    assert.equal(toteToCyr(cyrToTote(input)), back);
  });
}

test('两个 Unicode 区段的单码点、大小写组合与双字符误并风险均与旧版相符', () => {
  const compare = (name, convert, input) => {
    const expected = web[name](input);
    assert.equal(android[name](input), expected, '安卓差异 ' + input);
    assert.equal(convert(input), expected, '模块差异 ' + input);
  };
  for (let i = 0; i < 256; i++) {
    compare('cyrToTote', cyrToTote, String.fromCodePoint(0x0400 + i));
    compare('toteToCyr', toteToCyr, String.fromCodePoint(0x0600 + i));
  }
  // 笛卡尔积只用于行为差分，不能把这些合成串当成自然词。
  const alphabet = 'аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя';
  assert.equal(alphabet.length, 42);
  for (const a of alphabet) {
    for (const b of alphabet) {
      const input = a.toUpperCase() + b;
      compare('cyrToTote', cyrToTote, input);
      compare('toteToCyr', toteToCyr, web.cyrToTote(input));
    }
  }
});

test('多对一碰撞及跨标点影响可直接复现', () => {
  assert.equal(cyrToTote('аә'), cyrToTote('әа'));
  assert.equal(cyrToTote('ц'), cyrToTote('тс'));
  assert.equal(cyrToTote('и'), cyrToTote('й'));
  assert.notEqual(toteToCyr('قالا،ٴسۇت').split('，')[0], toteToCyr('قالا'));
  assert.equal(toteToCyr('قالا، ٴسۇت').split('，')[0], toteToCyr('قالا'));
});

test('单文件 ESM 在没有浏览器、网络和本地存储的环境可独立导入', () => {
  const url = new URL('../shared/saliem-script.mjs', import.meta.url);
  const source = readFileSync(url).toString('base64');
  // data URL 不能解析相对导入。子进程不继承密钥或宿主启动参数。
  const code = [
    'for (const name of ["window","document","fetch","WebSocket","localStorage","XMLHttpRequest"]) {',
    '  Object.defineProperty(globalThis, name, { get() { throw Error(name) } });',
    '}',
    'const m = await import("data:text/javascript;base64,' + source + '");',
    'console.log(JSON.stringify(Object.keys(m)));',
    'console.log(m.toteToCyr(m.cyrToTote("сүт")));'
  ].join('\n');
  const result = spawnSync(process.execPath, ['--input-type=module', '-'], {
    input: code, encoding: 'utf8', env: {}, timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/), ['["cyrToTote","toteToCyr"]', 'сүт']);
});

test('诊断如实列出未还原词及简改的得失，严格检查不把已知差异报成通过', () => {
  const script = fileURLToPath(new URL('../scripts/check-roundtrip.mjs', import.meta.url));
  function diagnose(expectedStatus, ...args) {
    const result = spawnSync(process.execPath, [script, '--json', ...args], {
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, expectedStatus, result.stderr);
    return JSON.parse(result.stdout);
  }
  const report = diagnose(0);
  assert.deepEqual(diagnose(1, '--strict'), report);
  const { rows, summary } = report;
  assert.deepEqual(rows.map(r => r.input), roundTrips.map(r => r.input));
  assert.deepEqual(summary.migrationDifferences, []);
  assert.deepEqual(summary.notRestored, roundTrips.filter(x => x.input !== x.back).map(x => x.input));
  assert.deepEqual(summary.trialRecovered, ['күн', 'гүл', 'көл', 'бүгін']);
  assert.deepEqual(summary.trialRegressed, ['газ', 'карта']);
  assert.deepEqual(summary.trialStillDifferent, ['кітап']);
  const control = diagnose(0, '--strict', 'сүт');
  assert.equal(control.summary.total, 1);
  assert.deepEqual(control.summary.notRestored, []);
});
