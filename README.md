# Sayday

**An English speaking coach that runs on your Windows PC.** Practice everyday conversations, work through a difficult sentence, or rehearse a job interview with Sam. The local AI runs without a paid API key.

[Explore the app](#explore-the-app) · [Run from source](#run-from-source) · [How it works](#how-it-works) · [User guide](README.txt)

![Day one in Sayday with Sam asking what to call the learner, a sample response and controls to speak or listen](docs/screenshots/practice.png)

## Explore the app

Start as a guest, choose **Beginner**, and select **Hear the question**. Answer with your own name, then select **Talk to Sam** to continue. You can interrupt Sam, read the captions, or say “Give me a hint” when you need an idea.

| 30-day speaking plan | Pronunciation Academy |
| --- | --- |
| [![Beginner lesson calendar from first impressions to telling a story](docs/screenshots/plan.png)](docs/screenshots/plan.png) | [![Letter names lesson with normal and slow playback and a sentence recorder](docs/screenshots/academy.png)](docs/screenshots/academy.png) |
| Choose Beginner, Intermediate or Professional. Pick a daily topic and record an answer to hear how you sound. | Try a daily lesson or bring your own sentence. Compare word scores with the full sentence estimate and repeat the parts that need work. |

### Interview practice

Choose a role and interview round. Sam asks follow-up questions while grammar and pronunciation checks run in the background. Say **“Finish interview”** to review your answers and coaching notes.

![Placement practice with the software developer role and full interview selected](docs/screenshots/placement.png)

## Run from source

> [!IMPORTANT]
> This is a Windows x64 source distribution. A fresh clone needs additional model files and native runtimes before it can start. The screenshots show a configured local installation.

~~~powershell
git clone https://github.com/VigneshShankar-Sources/sayday.git
cd sayday
~~~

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

## How it works

The browser captures speech and displays captions. A local Node.js server coordinates speech recognition, conversation and voice playback. Separate review workers analyze answers so learners can keep talking.

| Component | Technology | Entry points |
| --- | --- | --- |
| Practice interface | HTML, CSS and JavaScript | [Practice](Sayday.html), [Lessons](lessons.js), [Academy](academy.js) |
| Conversation | Qwen2.5 served by llama.cpp | [Coach](coach.cjs) |
| Listening and speech | sherpa-onnx, Zipformer, Piper and Kokoro | [Recognition](recognize.cjs), [Playback](speaker.cjs) |
| Pronunciation | ONNX Runtime, wav2vec2 and CMUdict | [Sound analysis](phonetics.cjs), [Alignment](align.cjs) |
| Feedback | Grammar rules and local LanguageTool | [Review](review.js), [Grammar helper](CheckEnglish.java) |
| Learner profiles | Node.js and SQLite | [Accounts](accounts.cjs) |

## Privacy and limitations

- **Local use.** Keep the app and model server on localhost. Guest history is visible to anyone using the same browser profile.
- **Optional accounts.** Signed-in progress and recordings are stored in the local profiles folder. Files are unencrypted on disk. There is no cloud sync or email recovery.
- **Practice scores.** Noise, accents and transcription errors can change the results. Use the feedback to choose what to practice next. Interview reports do not predict hiring outcomes.

## Credits

See the [user guide](README.txt) for model sources, voice settings and troubleshooting. The pronunciation dictionary is distributed under the [CMUdict license](cmudict.LICENSE). Check the separate terms for each model and runtime before redistributing them.
