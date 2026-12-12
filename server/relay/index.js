/**
 * 汉哈翻译 · 分享码转发（腾讯云 SCF 事件函数 + 函数 URL）
 * ---------------------------------------------------------
 * 环境变量：
 *   API_KEY        必填，DeepSeek Key（建议用「加密配置」）
 *   SHARE_CODE     必填，分享码，多个用英文逗号分隔
 *   MODEL          选填，默认 deepseek-chat
 *   MAX_TOKENS     选填，默认 2048
 *   PER_IP_DAILY   选填，单 IP 每天上限，默认 60（进程内近似）
 *   VIP_CODE       选填，亲友专用码，多个用英文逗号分隔；命中后不限单 IP 次数
 *   BALANCE_FLOOR  选填，余额低于这个数（元）就暂停服务，默认 2
 *
 * 说明：SCF 没有 KV，所以全局每日封顶改为「余额闸门」——
 * 每次实例每 10 分钟查一次 DeepSeek 余额，低于 BALANCE_FLOOR 就拒绝新请求，
 * 这样最坏损失 = 当前余额 - BALANCE_FLOOR，不会被一夜刷爆。
 */

const https = require("https");

function resp(statusCode, headers, body) {
  return {
    statusCode,
    headers: Object.assign(
      {
        "content-type": "application/json; charset=utf-8",
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "content-type,x-share-code",
        "access-control-allow-methods": "POST,OPTIONS",
      },
      headers || {}
    ),
    body: typeof body === "string" ? body : JSON.stringify(body),
    isBase64Encoded: false,
  };
}

function callJson(options, payload) {
  return new Promise((resolve) => {
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode || 0, text: data }));
    });
    req.on("error", (e) => resolve({ status: 0, text: JSON.stringify({ error: String(e) }) }));
    req.setTimeout(60000, () => {
      req.destroy();
      resolve({ status: 0, text: JSON.stringify({ error: "timeout" }) });
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function lowerHeaders(h) {
  const out = {};
  Object.keys(h || {}).forEach((k) => (out[String(k).toLowerCase()] = h[k]));
  return out;
}

// 每实例缓存余额，10 分钟查一次
let balanceCache = { at: 0, value: null };

async function balanceEnough(apiKey, floor) {
  if (!floor || floor <= 0) return true;
  const now = Date.now();
  if (balanceCache.value !== null && now - balanceCache.at < 10 * 60 * 1000) {
    return balanceCache.value >= floor;
  }
  const r = await callJson({
    host: "api.deepseek.com",
    path: "/user/balance",
    method: "GET",
    headers: { authorization: "Bearer " + apiKey, accept: "application/json" },
  });
  let value = null;
  try {
    const d = JSON.parse(r.text);
    const list = d.balance_infos || [];
    const cny = list.find((x) => String(x.currency).toUpperCase() === "CNY") || list[0];
    value = cny ? Number(cny.total_balance) : null;
  } catch (e) {}
  if (value === null || Number.isNaN(value)) return true; // 查不到就放行，不能因为余额接口挂了全停
  balanceCache = { at: now, value };
  return value >= floor;
}

// 单 IP 计数（进程内，够挡住一个人狂刷）
const mem = new Map();
function dayKey() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function allowIp(ip, limit) {
  if (!limit) return true;
  const k = dayKey() + ":" + ip;
  const n = (mem.get(k) || 0) + 1;
  mem.set(k, n);
  if (mem.size > 3000) {
    const today = dayKey();
    for (const key of mem.keys()) if (!key.startsWith(today)) mem.delete(key);
  }
  return n <= limit;
}

exports.main_handler = async (event) => {
  const method =
    event.httpMethod ||
    (event.requestContext && event.requestContext.http && event.requestContext.http.method) ||
    "POST";
  const path = event.path || event.rawPath || "/";

  if (method === "OPTIONS") return resp(204, {}, "");
  if (method === "GET" && String(path).replace(/\/+$/, "").endsWith("/health")) {
    return resp(200, {}, { ok: true });
  }
  if (method === "GET" || method === "HEAD") {
    const html =
      "<!doctype html><html lang=\"zh\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<title>汉哈翻译 · 转发服务</title><style>" +
      "body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;" +
      "background:#F7F4EC;color:#2B2B2B;font-family:system-ui,-apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}" +
      ".b{max-width:520px;padding:32px 24px;text-align:center}" +
      ".dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#2E9E5B;margin-right:8px}" +
      "h1{font-size:22px;margin:0 0 12px;font-weight:600}p{color:#6B6459;line-height:1.8;margin:8px 0;font-size:14px}" +
      "code{background:#ECE6D8;border-radius:6px;padding:2px 6px;font-size:12px}</style></head><body><div class=\"b\">" +
      "<h1><span class=\"dot\"></span>转发服务运行中</h1>" +
      "<p>这里是「汉哈翻译」App 的接口地址，不是网页。</p>" +
      "<p>手机上装好 App，打开选界面语言，直接输入就能翻译。</p>" +
      "<p>接口：<code>POST /</code> · 健康检查：<code>/health</code></p>" +
      "</div></body></html>";
    return resp(200, { "content-type": "text/html; charset=utf-8", "content-disposition": "inline" }, html);
  }
  if (method !== "POST") {
    return resp(200, { "content-type": "text/html; charset=utf-8", "content-disposition": "inline" },
      "<!doctype html><meta charset=\"utf-8\"><p>汉哈翻译转发服务运行中，请用 App 访问。</p>");
  }

  const env = process.env;
  const codes = String(env.SHARE_CODE || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const vipCodes = String(env.VIP_CODE || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const h = lowerHeaders(event.headers);
  const code = String(h["x-share-code"] || "").trim();
  if (!codes.includes(code) && !vipCodes.includes(code)) {
    return resp(403, {}, { error: { message: "分享码不对" } });
  }

  const raw = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : String(event.body || "");
  if (raw.length > 65536) return resp(413, {}, { error: { message: "请求太大" } });

  let body;
  try {
    body = JSON.parse(raw);
  } catch (e) {
    return resp(400, {}, { error: { message: "JSON 格式不对" } });
  }
  const msgs = Array.isArray(body.messages) ? body.messages : [];
  if (!msgs.length || msgs.length > 8) {
    return resp(400, {}, { error: { message: "messages 不合法" } });
  }

  const ip =
    String(h["x-forwarded-for"] || "").split(",")[0].trim() ||
    (event.requestContext && (event.requestContext.sourceIp || event.requestContext.identity?.sourceIp)) ||
    "unknown";
  const isVip = vipCodes.includes(code);
  if (!isVip && !allowIp(ip, Number(env.PER_IP_DAILY || 0))) {
    return resp(429, {}, { error: { message: "今天用得太频繁了，明天再来" } });
  }

  if (!(await balanceEnough(env.API_KEY, Number(env.BALANCE_FLOOR || 0)))) {
    return resp(429, {}, { error: { message: "免费额度已用完，服务暂停" } });
  }

  const payload = JSON.stringify({
    model: env.MODEL || "deepseek-chat",
    messages: msgs.map((m) => ({
      role: m.role === "system" ? "system" : m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 8000),
    })),
    temperature: Math.min(Math.max(Number(body.temperature) || 0.2, 0), 1),
    max_tokens: Math.min(Number(body.max_tokens) || 2048, Number(env.MAX_TOKENS || 2048)),
    stream: false,
  });

  const upstream = await callJson(
    {
      host: "api.deepseek.com",
      path: "/v1/chat/completions",
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + env.API_KEY,
        "content-length": Buffer.byteLength(payload),
      },
    },
    payload
  );

  return resp(upstream.status || 502, {}, upstream.text);
};