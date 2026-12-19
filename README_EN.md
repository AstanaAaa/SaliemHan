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