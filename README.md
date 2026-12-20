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

## SaliemScript · 离线文字转写

独立 [JavaScript 模块](shared/saliem-script.mjs) 提供西里尔文与老哈文双向转写。无需密钥、网络或第三方依赖。当前保留 v1.7.5 行为，网页和安卓仍运行原有代码。

在仓库根目录执行 `node scripts/check-roundtrip.mjs` 可复现 12 组案例。详见[使用与贡献指南](shared/README.md)及[第一阶段错误分析](reports/saliem-script-phase1.md)。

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
