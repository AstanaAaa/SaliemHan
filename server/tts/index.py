# -*- coding: utf-8 -*-
"""汉哈翻译 · 网页语音合成（Edge TTS 免费通道）
POST /tts  {"text": "...", "lang": "kk"|"zh", "rate": 1.0}
Header: X-Share: <分享码>
返回 {"ok":true,"audio":"<base64 mp3>","mime":"audio/mpeg","cached":bool}
"""
import base64
import hashlib
import json
import os
import re
import threading
import time
import uuid

import aiohttp
import asyncio
import edge_tts
from edge_tts.constants import WSS_URL, WSS_HEADERS, SEC_MS_GEC_VERSION
from edge_tts.drm import DRM

SHARE_CODE = os.environ.get("SHARE_CODE", "hanhak-2026")
MAX_CHARS = int(os.environ.get("MAX_TTS_CHARS", "320"))
VOICES = {
    "kk": os.environ.get("VOICE_KK", "kk-KZ-AigulNeural"),
    "zh": os.environ.get("VOICE_ZH", "zh-CN-XiaoxiaoNeural"),
}
CACHE_DIR = "/tmp/hh_tts"
CACHE_MAX_FILES = 300
AUDIO_FMT = "audio-24khz-48kbitrate-mono-mp3"

CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-Share",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
}


def _resp(code, obj):
    return {
        "statusCode": code,
        "headers": CORS,
        "body": json.dumps(obj, ensure_ascii=False),
        "isBase64Encoded": False,
    }


def _clean(text):
    text = re.sub(r"[\r\n\t]+", " ", str(text or ""))
    text = re.sub(r"\s{2,}", " ", text).strip()
    return text


def _lang_of(text, lang):
    if lang in VOICES:
        return lang
    return "zh" if re.search(r"[\u4e00-\u9fff]", text) else "kk"


def _cache_path(key):
    return os.path.join(CACHE_DIR, key + ".mp3")


def _read_cache(key):
    p = _cache_path(key)
    try:
        if os.path.exists(p):
            with open(p, "rb") as f:
                return f.read()
    except Exception:
        pass
    return None


def _write_cache(key, data):
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        files = [os.path.join(CACHE_DIR, f) for f in os.listdir(CACHE_DIR)]
        if len(files) > CACHE_MAX_FILES:
            files.sort(key=lambda p: os.path.getmtime(p))
            for p in files[: len(files) - CACHE_MAX_FILES]:
                try:
                    os.remove(p)
                except Exception:
                    pass
        with open(_cache_path(key), "wb") as f:
            f.write(data)
    except Exception:
        pass


def _rate_str(rate):
    try:
        r = float(rate)
    except Exception:
        r = 1.0
    pct = int(round((r - 1.0) * 100))
    return ("+%d%%" % pct) if pct >= 0 else ("%d%%" % pct)


async def _synth(text, voice, rate):
    com = edge_tts.Communicate(text, voice, rate=_rate_str(rate))
    buf = bytearray()
    async for chunk in com.stream():
        if chunk["type"] == "audio":
            buf.extend(chunk["data"])
    return bytes(buf)


# ---------- 复用同一条 WebSocket：首句约 1 秒，后续每句 0.3~0.5 秒 ----------
def _date_str():
    return time.strftime("%a %b %d %Y %H:%M:%S GMT+0000 (Coordinated Universal Time)", time.gmtime())


def _ssml(text, voice, rate):
    return (
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>"
        f"<voice name='{voice}'><prosody pitch='+0Hz' rate='{_rate_str(rate)}' volume='+0%'>"
        f"{text}</prosody></voice></speak>"
    )


class _EdgeConn:
    def __init__(self):
        self.session = None
        self.ws = None

    async def open(self):
        self.session = aiohttp.ClientSession(
            timeout=aiohttp.ClientTimeout(total=None, connect=10, sock_read=30)
        )
        url = (
            f"{WSS_URL}&ConnectionId={uuid.uuid4().hex}"
            f"&Sec-MS-GEC={DRM.generate_sec_ms_gec()}"
            f"&Sec-MS-GEC-Version={SEC_MS_GEC_VERSION}"
        )
        self.ws = await self.session.ws_connect(
            url, headers=DRM.headers_with_muid(WSS_HEADERS), compress=15
        )
        await self.ws.send_str(
            f"X-Timestamp:{_date_str()}\r\n"
            "Content-Type:application/json; charset=utf-8\r\n"
            "Path:speech.config\r\n\r\n"
            '{"context":{"synthesis":{"audio":{"metadataoptions":'
            '{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},'
            f'"outputFormat":"{AUDIO_FMT}"'
            "}}}}"
        )

    async def say(self, text, voice, rate):
        if self.ws is None or self.ws.closed:
            raise RuntimeError("connection closed")
        rid = uuid.uuid4().hex
        await self.ws.send_str(
            f"X-RequestId:{rid}\r\n"
            "Content-Type:application/ssml+xml\r\n"
            f"X-Timestamp:{_date_str()}\r\n"
            "Path:ssml\r\n\r\n" + _ssml(text, voice, rate)
        )
        buf = bytearray()
        while True:
            msg = await asyncio.wait_for(self.ws.receive(), timeout=25)
            if msg.type == aiohttp.WSMsgType.BINARY:
                n = int.from_bytes(msg.data[:2], "big")
                head = msg.data[2:2 + n]
                body = msg.data[2 + n:]
                if b"Path:audio" in head:
                    buf.extend(body)
            elif msg.type == aiohttp.WSMsgType.TEXT:
                head = msg.data.split("\r\n\r\n", 1)[0]
                if "Path:turn.end" in head:
                    break
            else:
                raise RuntimeError("websocket closed during synth")
        if not buf:
            raise RuntimeError("no audio returned")
        return bytes(buf)

    async def close(self):
        try:
            if self.ws is not None and not self.ws.closed:
                await self.ws.close()
        except Exception:
            pass
        try:
            if self.session is not None and not self.session.closed:
                await self.session.close()
        except Exception:
            pass
        self.ws = None
        self.session = None


_LOOP = asyncio.new_event_loop()
threading.Thread(target=_LOOP.run_forever, daemon=True).start()
_POOL = {"conn": None}
_POOL_LOCK = None


def _run(coro, timeout=30):
    fut = asyncio.run_coroutine_threadsafe(coro, _LOOP)
    return fut.result(timeout=timeout)


async def _ensure_conn():
    global _POOL_LOCK
    if _POOL_LOCK is None:
        _POOL_LOCK = asyncio.Lock()
    async with _POOL_LOCK:
        conn = _POOL.get("conn")
        if conn is None or conn.ws is None or conn.ws.closed:
            if conn is not None:
                await conn.close()
            conn = _EdgeConn()
            await conn.open()
            _POOL["conn"] = conn
        return conn


async def _pool_say(text, voice, rate):
    last = None
    for attempt in range(2):
        try:
            conn = await _ensure_conn()
            return await conn.say(text, voice, rate)
        except Exception as e:  # 连接可能被服务端或平台回收，重连一次
            last = e
            conn = _POOL.get("conn")
            _POOL["conn"] = None
            if conn is not None:
                await conn.close()
            if attempt == 1:
                raise
    raise last


async def _warm_conn():
    try:
        await _ensure_conn()
        return True
    except Exception:
        return False


async def _synth_first(text, langs, rate=1.0):
    """优先复用长连接；失败时退回一次性连接。"""
    last = None
    for lang in langs:
        try:
            data = await _pool_say(text, VOICES[lang], rate)
            if data:
                return data, lang
        except Exception as e:  # noqa
            last = e
            try:
                data = await _synth(text, VOICES[lang], rate)
                if data:
                    return data, lang
            except Exception as e2:
                last = e2
    if last:
        raise last
    return b"", langs[0]


def main_handler(event, context):
    method = (
        (event.get("httpMethod") or "")
        or ((event.get("requestContext") or {}).get("http") or {}).get("method", "")
        or "POST"
    ).upper()
    if method == "OPTIONS":
        return {"statusCode": 204, "headers": CORS, "body": "", "isBase64Encoded": False}
    if method != "POST":
        return _resp(405, {"ok": False, "error": "只支持 POST"})

    path = (event.get("path") or event.get("rawPath") or "").lower()
    if path.endswith("/warm"):
        try:
            _run(_warm_conn(), timeout=15)
        except Exception:
            pass
        return _resp(200, {"ok": True, "warm": True})

    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    if (headers.get("x-share") or "").strip() != SHARE_CODE:
        return _resp(403, {"ok": False, "error": "分享码不对"})

    body = event.get("body") or "{}"
    if event.get("isBase64Encoded"):
        try:
            body = base64.b64decode(body).decode("utf-8")
        except Exception:
            return _resp(400, {"ok": False, "error": "请求体编码不对"})
    try:
        payload = json.loads(body) if isinstance(body, str) else (body or {})
    except Exception:
        return _resp(400, {"ok": False, "error": "请求体不是 JSON"})

    text = _clean(payload.get("text"))
    if not text:
        return _resp(400, {"ok": False, "error": "text 不能为空"})
    if len(text) > MAX_CHARS:
        text = text[:MAX_CHARS]

    lang = _lang_of(text, payload.get("lang"))
    # 中文文本尝试 zh→kk 的兜底；哈文尝试 kk→zh 的兜底
    langs = [lang] + [x for x in ("zh", "kk") if x != lang]

    try:
        rate = float(payload.get("rate") or 1.0)
    except Exception:
        rate = 1.0
    rate = max(0.6, min(1.5, rate))
    rate_tag = "%.2f" % rate

    key = hashlib.sha256((lang + "|" + rate_tag + "|" + text).encode("utf-8")).hexdigest()[:32]
    cached = _read_cache(key)
    if cached:
        return _resp(200, {
            "ok": True, "audio": base64.b64encode(cached).decode("ascii"),
            "mime": "audio/mpeg", "cached": True, "lang": lang,
        })

    t0 = time.time()
    try:
        audio, used = _run(_synth_first(text, langs, rate), timeout=28)
    except Exception as e:
        return _resp(502, {"ok": False, "error": "语音合成失败：" + str(e)[:180]})

    if not audio:
        return _resp(502, {"ok": False, "error": "语音合成没有返回音频"})
    _write_cache(key, audio)
    return _resp(200, {
        "ok": True, "audio": base64.b64encode(audio).decode("ascii"),
        "mime": "audio/mpeg", "cached": False, "lang": used,
        "ms": int((time.time() - t0) * 1000), "bytes": len(audio), "rate": rate,
    })
