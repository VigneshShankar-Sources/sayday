# Sayday

Practice English with Sam, a local voice coach for Windows. Start with a sample answer, speak at your own pace, and review feedback after each turn or at the end.

- 30 days of guided practice from beginner to professional
- Live captions, voice interruption and replay
- Mock placement interviews with hints
- Pronunciation Academy with word and sentence estimates
- Optional local accounts with separate practice history

## Running from source

This repository contains the application source. The large AI models and third-party Windows runtimes are separate. No paid API key is needed.

1. Install Node.js 24 x64 and a JDK (tested with Java 25). Run the following in the repository folder.

~~~powershell
npm ci
npm ci --prefix voices
~~~

2. Restore the following assets from a trusted local Sayday installation or obtain compatible versions from the projects linked in [the guide](README.txt). Keep the directory names below. Do not copy the profiles directory.

| Location | Contents |
| --- | --- |
| coach.gguf | Qwen2.5 1.5B Instruct quantized GGUF |
| runtime/ | Windows llama.cpp llama-server.exe and matching DLLs |
| english/ | sherpa-onnx streaming Zipformer English 2023-06-21 int8 encoder, decoder, joiner and tokens.txt |
| phones/ | wav2vec2-lv-60-espeak-cv-ft ONNX models (model_int8.onnx and model_uint8.onnx), vocabulary and configs |
| voices/fast/ | sherpa-onnx Piper en_US-lessac-medium.onnx, tokens.txt and espeak-ng-data |
| voices/ | Kokoro model.int8.onnx, voices.bin, tokens.txt and espeak-ng-data for alternate voices |
| grammar/ | Unpacked LanguageTool distribution with jars and libs for extended grammar checks |

3. Compile the grammar helper and start the server.

~~~powershell
javac -cp ".;grammar;grammar/*;grammar/libs/*" CheckEnglish.java
.\Start.cmd
~~~

4. Once ready, open [Sayday](http://127.0.0.1:4871/) in Chrome or Edge. Allow microphone access and choose **Talk to Sam**.

## Privacy and limitations

Keep the server on localhost. Guest data lives in your browser. Signed-in data stays under profiles on this PC. Keep this directory private. Pronunciation scores are practice estimates affected by recording quality and speech recognition. See [the user guide](README.txt) for operating instructions, limitations and upstream model credits.
