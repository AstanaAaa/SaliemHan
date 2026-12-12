# SaliemHan!

**中文 ⇄ 哈萨克语（托特文 / 阿拉伯字母）双向翻译工具。安卓装 APK，iPhone / 电脑直接用网页版。**

不用注册、不用填 API Key。翻译请求走项目自带的转发服务，额度由作者承担；哈语、汉语朗读在安卓端使用安装包内置的离线模型，断网也能出声。

> `Saliem` 来自哈萨克语 **Сәлем**（你好），`Han` 同时对应汉语的“汉”和哈萨克人名后缀“хан”。

---

## 下载

| 平台 | 方式 |
| --- | --- |
| Android | [SaliemHan-v1.7.4.apk](https://github.com/AstanaAaa/SaliemHan/releases/latest)（约 98 MB，含两套离线语音模型） |
| iPhone / iPad | 用 Safari 打开 **https://astanaaaa.github.io/SaliemHan/** |
| 电脑 | 打开上面的网页版即可 |

网页版右上角也有「安卓版 APK」按钮。

## 功能

- 中文 → 哈萨克语（西里尔 / 阿拉伯字母可切换）、哈萨克语 → 中文
- 逐句对照、整段复制、历史记录
- 安卓端离线朗读：哈萨克语 + 中文，不依赖网络
- 网页端在线朗读（Edge TTS 通道），可调语速
- 界面语言：汉语 / 西里尔哈语 / 阿拉伯哈语，首次进入时选择
- 分享码 / 亲友码：普通用户每天有额度，亲友码不受限
- 连续点击自动合并、相同请求本地缓存，避免重复消耗额度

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
