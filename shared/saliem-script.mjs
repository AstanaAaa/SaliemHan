// SaliemScript · SPDX-License-Identifier: MIT
// Copyright (c) 2026 AstanaAaa. See ../LICENSE.
// Extracted from AstanaAaa/SaliemHan v1.7.5, docs/index.html:984–1076.
// 保留历史行为。这里的条件是程序规则，尚未经过逐词语言学审核。

const TOTE = {
  "а":"ا","ә":"ا","б":"ب","в":"ۋ","г":"گ","ғ":"ع","д":"د","е":"ە","ё":"يو",
  "ж":"ج","з":"ز","и":"ي","й":"ي","к":"ك","қ":"ق","л":"ل","м":"م","н":"ن",
  "ң":"ڭ","о":"و","ө":"و","п":"پ","р":"ر","с":"س","т":"ت","у":"ۋ","ұ":"ۇ",
  "ү":"ۇ","ф":"ف","х":"ح","һ":"ھ","ц":"تس","ч":"چ","ш":"ش","щ":"شش","ъ":"",
  "ы":"ى","і":"ى","ь":"","э":"ە","ю":"يۋ","я":"يا"
};
const HAMZA = "\u0674";

function convertWord(word) {
  const low = word.toLowerCase();
  let body = "";
  for (const ch of low) {
    body += Object.prototype.hasOwnProperty.call(TOTE, ch) ? TOTE[ch] : ch;
  }
  const soft = /[әөүі]/.test(low);
  const blocker = /[еэкгқғ]/.test(low);
  if (soft && !blocker) body = HAMZA + body;
  return body;
}

// 此表只处理下方字符类命中的括号、引号和波浪号。
const PUNCT = {
  "（":"(","）":")","【":"[","】":"]","《":"«","》":"»",
  "“":"«","”":"»","‘":"‹","’":"›","～":"~"
};

/** 西里尔文 → 老哈文。包含原有的标点转换、空白归并与首尾裁剪。 */
export function cyrToTote(text) {
  if (!text) return "";
  // 1) 只转换连续西里尔区段，暂时保留分隔符。
  let out = text.replace(/[\u0400-\u04FF]+/g, m => convertWord(m));
  // 2) 中文标点换成阿拉伯字母体系标点；句读后补空格，否则会粘在一起
  out = out
    .replace(/[，、]/g, "، ")
    .replace(/[。]/g, ". ")
    .replace(/[；]/g, "؛ ")
    .replace(/[：]/g, ": ")
    .replace(/[？]/g, "؟ ")
    .replace(/[！]/g, "! ")
    .replace(/[（）【】《》“”‘’～]/g, c => PUNCT[c] || c)
    // 西文逗号、分号、问号也要处理。
    .replace(/,/g, "، ")
    .replace(/;/g, "؛ ")
    .replace(/\?/g, "؟ ");
  // 3) 收拾空格：多余空格合并，标点前不留空格
  out = out.replace(/[ \t]{2,}/g, " ").replace(/ +([،؛؟!:.])/g, "$1");
  return out.trim();
}

// 单字符逆表以正向表中首次出现的映射为准，另保留两项显式选择。
const TOTE2CYR = (() => {
  const m = {};
  for (const k in TOTE) {
    const v = TOTE[k];
    if (v && v.length === 1 && !m[v]) m[v] = k;
  }
  m["ۋ"] = "у";
  m["ي"] = "й";
  return m;
})();

function toteWordToCyr(w) {
  // 只检查 ە 和高哈姆扎，匹配范围是整个阿拉伯区块连续段。
  const front = /[ە\u0674]/.test(w);
  const V = { "ا": front ? "ә" : "а", "و": front ? "ө" : "о", "ۇ": front ? "ү" : "ұ", "ى": front ? "і" : "ы" };
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i], n = w[i + 1];
    if (c === HAMZA) {
      if (V[n]) { out += V[n]; i++; }
      continue;
    }
    if (c === "ش" && n === "ش") { out += "щ"; i++; continue; }
    if (c === "ت" && n === "س") { out += "ц"; i++; continue; }
    if (c === "ي" && n === "ۋ") { out += "ю"; i++; continue; }
    if (V[c]) { out += V[c]; continue; }
    out += TOTE2CYR[c] || c;
  }
  return out;
}

/** 老哈文 → 西里尔文。多对一映射无法唯一还原，返回旧版的近似结果。 */
export function toteToCyr(text) {
  if (!text) return "";
  return String(text)
    .replace(/[\u0600-\u06FF]+/g, w => toteWordToCyr(w))
    .replace(/،/g, "，").replace(/؛/g, "；").replace(/؟/g, "？");
}
