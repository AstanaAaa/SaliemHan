# SaliemHan!（你好哈）——哈汉汉哈中哈可发音翻译软件

[简体中文](README.md) | [English](README_EN.md)

**中文 ⇄ 哈萨克语双向翻译。中文名「你好哈！」——安卓可离线朗读，iPhone / 电脑打开网页就能用。**

不用注册，也不用填 API Key。翻译请求走项目自带的转发服务，额度由作者承担。

SaliemHan! 想解决的不只是“看懂”，还有“怎么读出来”。

哈萨克语在很多家庭里首先是一种声音：长辈在电话里说的话、饭桌上的家常、节日里的祝福。可对不少年轻人来说，听懂和说准是两件事；有人熟悉托特文，有人只认得西里尔，也有人两套文字都不熟。离开家庭和社区的语言环境后，最先变得没把握的往往就是开口：看得懂，却不确定自己读得对不对，也不好意思在长辈面前说。只给一段沉默的译文，遇到要开口的场合仍然不够用。

所以这个项目把哈语发音放在第一位。中文译成哈萨克语后可以直接朗读：安卓端内置 sherpa-onnx + Piper 离线模型，哈语用男声、汉语用女声，断网也能读；网页端用 Edge TTS，iPhone 和电脑不用装模型就能听。语速可调，也可以先试听音色，方便跟读、念给长辈听，或者教孩子说母语。

哈萨克语有托特文和西里尔文两套常见写法：前者是新疆日常使用的阿拉伯字母，后者在哈萨克斯坦和中亚更通行。很多翻译工具只支持后者。SaliemHan! 两种字母都支持，界面也有汉语、西里尔哈语、阿拉伯哈语三套。它不替代语言学习，只是在日常沟通和母语传承之间，补一个能出声的入口。

> **中文名「你好哈！」**：`Saliem` 来自哈萨克语 **Сәлем**（你好），`Han` 对应汉语的“汉”，也呼应哈萨克人名后缀“хан”。

---

## 下载

| 平台 | 方式 |
| --- | --- |
| Android | [SaliemHan-v1.7.5.apk](https://github.com/AstanaAaa/SaliemHan/releases/latest)（约 98 MB，含两套离线语音模型） |
| iPhone / iPad | 用 Safari 打开 **https://astanaaaa.github.io/SaliemHan/** |
| 电脑 | 打开上面的网页版即可 |

网页版右上角也有「安卓版 APK」按钮。

## 功能

- 中文 → 哈萨克语（托特文 / 西里尔可切换）、哈萨克语 → 中文
- 发音是核心能力：安卓端离线朗读哈语和汉语，网页端在线朗读，两种方向都能听
- 逐句对照、整段复制、历史记录
- 界面语言：汉语 / 西里尔哈语 / 阿拉伯哈语，首次进入时选择
- 分享码 / 亲友码：普通用户每天有额度，亲友码不受限
- 连续点击自动合并、相同请求本地缓存、长连接复用，避免重复消耗额度

### 朗读细节

| 端 | 哈萨克语 | 汉语 | 特点 |
| --- | --- | --- | --- |
| Android | `kk_KZ-iseke-x_low`（男声，16kHz） | `zh_CN-xiao_ya-medium-int8`（女声，22.05kHz） | 模型内置，断网可读；首次各解压约 44MB / 20MB，之后基本即时；语速可调，可试听 |
| Web | Edge TTS Aigul | Edge TTS Xiaoxiao | 不用下载模型；翻译后预取首句，同一句只合成一次，首次约 1–2 秒 |

## 目录结构

```
docs/                 网页版（GitHub Pages 根目录）
app/                  安卓工程（Java + WebView + sherpa-onnx）
server/relay/         腾讯云 SCF 转发函数（Node.js）
server/tts/           腾讯云 SCF 语音函数（Python / Edge TTS）
使用说明.md            面向使用者的完整说明
```

## 自己构建安卓端

1. 用 Android Studio 打开 `app/`。
2. 在 `local.properties` 里填 `sdk.dir=...`。
3. 把离线语音模型放回（仓库未包含大模型文件，避免仓库过大）：
   - `app/app/src/main/assets/piper/`：哈语 Piper 模型
   - `app/app/src/main/assets/piper_zh/`：中文 Piper 模型
   - `app/app/libs/sherpa-onnx.aar` 已随仓库提供
4. 执行 `gradle assembleDebug`，产物在 `app/app/build/outputs/apk/debug/`。

> 应用包名仍是 `com.astana.hanhak`，从旧版「汉哈翻译」可以直接覆盖安装，历史记录和设置会保留。

## 部署转发与语音服务

见 `server/relay/部署说明.md`。两个函数都通过环境变量读取配置：

- `DEEPSEEK_KEY`：DeepSeek API Key
- `SHARE_CODE`：分享码
- 语音函数使用 Edge TTS 免费通道，不需要密钥

**仓库中不包含任何真实密钥。** 部署时请在云函数控制台自行填写，不要把 Key 写进代码或提交到 Git。

## 说明

- 翻译由 DeepSeek 模型生成，重要内容请自行核对。
- 使用本项目时请遵守当地法律法规。

## 许可证

本项目采用 [MIT License](LICENSE) 开源，可自由使用、修改和分发（包括商业用途），但需保留版权声明和许可证文本。

# SaliemHan! (你好哈) — A Speakable Chinese ⇄ Kazakh Translator

[English](README_EN.md) | [简体中文](README.md)

**Bidirectional Chinese ⇄ Kazakh translation. Offline speech on Android; open the web app on iPhone or desktop.**

No account and no API key required. Translation requests go through the project's relay service, and the usage cost is covered by the author.

SaliemHan! is about more than understanding text — it is about **being able to read it aloud**.

For many Kazakh families, the language is first experienced as a voice: what grandparents say on the phone, everyday talk at the dinner table, holiday greetings. But for many young people, understanding and speaking accurately are two different things. Some are familiar with Tote script, some only read Cyrillic, and some are comfortable with neither. Once they are away from the family and community language environment, speaking is often what feels least certain: they can understand the text, but are not sure whether they are reading it correctly, and may feel awkward speaking in front of elders. A silent translation alone is not enough when the moment calls for a voice.

That is why pronunciation comes first in this project. After Chinese is translated into Kazakh, the result can be read aloud directly: on Android, sherpa-onnx + Piper models run offline inside the app, with a male Kazakh voice and a female Chinese voice; on the web, Edge TTS works without downloading any model. Speech rate is adjustable, and voices can be previewed — useful for shadowing, reading to elders, or teaching children their mother tongue.

Kazakh has two common writing systems: **Tote script** (توتە جازۋ), the Arabic-script orthography used in everyday life in Xinjiang, and **Cyrillic**, which is more widespread in Kazakhstan and Central Asia. Many translation tools support only Cyrillic. SaliemHan! supports both, and the interface is available in Chinese, Kazakh Cyrillic, and Kazakh Arabic. It is not a replacement for language learning — it is a speakable entry point between everyday communication and passing the language on.

> **The Chinese name 「你好哈！」**: `Saliem` comes from the Kazakh **Сәлем** (“hello”), while `Han` corresponds to **汉** (“Chinese”) and also echoes the Kazakh name suffix **хан**.

---

## Download

| Platform | How to get it |
| --- | --- |
| Android | [SaliemHan-v1.7.5.apk](https://github.com/AstanaAaa/SaliemHan/releases/latest) (about 98 MB, with two offline speech models) |
| iPhone / iPad | Open **https://astanaaaa.github.io/SaliemHan/** in Safari |
| Desktop | Open the same web app in your browser |

The web app also has an **Android APK** button in the top-right corner.

## Features

- Chinese → Kazakh (switch between Tote and Cyrillic) and Kazakh → Chinese
- Pronunciation as a core feature: offline Kazakh and Chinese speech on Android, online speech on the web, in both directions
- Sentence-by-sentence alignment, copy the full translation, and translation history
- Interface languages: Chinese / Kazakh Cyrillic / Kazakh Arabic, chosen on first launch
- Share code / friends-and-family code: regular users get a daily quota; friends-and-family codes are not subject to it
- Repeated taps are merged, identical requests are cached locally, and connections are reused to avoid wasting quota

### Speech details

| Platform | Kazakh | Chinese | Notes |
| --- | --- | --- | --- |
| Android | `kk_KZ-iseke-x_low` (male, 16 kHz) | `zh_CN-xiao_ya-medium-int8` (female, 22.05 kHz) | Bundled offline models; works without a network. Each model is extracted once on first use (about 44 MB / 20 MB), then starts almost instantly. Speech rate is adjustable; voices can be previewed. |
| Web | Edge TTS Aigul | Edge TTS Xiaoxiao | No model download. The first sentence is prefetched after translation, and each sentence is synthesized only once. The first playback takes about 1–2 seconds. |

## Repository layout

```
docs/                 Web app (GitHub Pages root)
app/                  Android project (Java + WebView + sherpa-onnx)
server/relay/         Tencent Cloud SCF relay function (Node.js)
server/tts/           Tencent Cloud SCF speech function (Python / Edge TTS)
使用说明.md             Full user guide (Chinese)
```

## Building the Android app

1. Open `app/` in Android Studio.
2. Set `sdk.dir=...` in `local.properties`.
3. Restore the offline speech models. Large model files are not included in the repository to keep it small:
   - `app/app/src/main/assets/piper/`: Kazakh Piper model
   - `app/app/src/main/assets/piper_zh/`: Chinese Piper model
   - `app/app/libs/sherpa-onnx.aar` is already included
4. Run `gradle assembleDebug`. The APK is written to `app/app/build/outputs/apk/debug/`.

> The package name remains `com.astana.hanhak`, so it can be installed over an older “汉哈翻译” build while keeping history and settings.

## Deploying the relay and speech services

See `server/relay/部署说明.md` (Chinese). Both functions read their configuration from environment variables:

- `DEEPSEEK_KEY`: DeepSeek API key
- `SHARE_CODE`: share code
- The speech function uses the free Edge TTS channel and needs no key

**No real keys are stored in this repository.** Fill them in the cloud-function console when deploying; never hard-code a key or commit it to Git.

## Notes

- Translations are generated by a DeepSeek model. Please verify important content independently.
- Please follow local laws and regulations when using this project.

## License

This project is released under the [MIT License](LICENSE). You are free to use, modify, and redistribute it, including for commercial purposes, provided the copyright notice and license text are retained.
