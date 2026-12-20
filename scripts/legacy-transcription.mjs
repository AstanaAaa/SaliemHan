// 只用于第一阶段基线复核，应用和独立模块均不导入此文件。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const pages = {
  web: '../docs/index.html',
  android: '../app/app/src/main/assets/index.html',
};

// 3b0fbd7，两个 HTML 第 984–1076 行，换行归一为 LF，不计末尾换行。
const digest = 'eec7d1f78b562f3ddc59621114b9a114eb3e649e997a1fd16d7892eaa4279702';

function readBlock(client) {
  const html = readFileSync(new URL(pages[client], import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const block = html.match(/^const TOTE = \{[\s\S]*?^function toteToCyr\(text\) \{[\s\S]*?^\}/m)?.[0];
  if (!block || createHash('sha256').update(block).digest('hex') !== digest) {
    throw new Error(client + ' 转写代码与冻结基线不符。请审查差异，勿自动更新快照。');
  }
  return block;
}

function evaluate(block) {
  // 只执行已核对指纹的函数和表，不运行页面启动、存储、网络或朗读代码。
  return runInNewContext(block + '\n;({ cyrToTote, toteToCyr })', Object.create(null), {
    timeout: 1000, contextCodeGeneration: { strings: false, wasm: false },
  });
}

export function legacy(client) {
  return evaluate(readBlock(client));
}

// 复算计划中的反例实验。只改变内存中旧函数的一个字符类，不写回源码。
export function simulateExpandedCue() {
  const block = readBlock('web');
  const before = 'const front = /[ە\\u0674]/';
  const after = 'const front = /[ە\\u0674كگ]/';
  if (block.split(before).length !== 2) throw new Error('不能唯一定位旧判断条件');
  return evaluate(block.replace(before, after)).toteToCyr;
}
