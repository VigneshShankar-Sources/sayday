Sayday • Free local speaking studio for Windows x64

Open http://127.0.0.1:4871 in Chrome or Edge. If it is offline, launch Start.cmd in this folder and wait for Ready. Keep the console open. Ctrl+C stops the server. Node.js is installed on this PC. Do not run multiple copies. Keep this folder together.

Getting started
Choose Beginner and open Practice. Hear the question, try the example with your own name, then select Talk to Sam. For solo practice, select Record my answer and play it back.

Optional sign-in
Select Sign in, then New here? Create an account. Choose a username and a password of at least 12 characters. Keep your password safe. There is no email recovery or cloud sync. Select your username to sign out on a shared PC. Guest history stays separate and is visible to anyone using the same browser profile. Signed-in history is saved in the profiles folder on this PC. Keep that folder private and exclude it when sharing the app. Recordings and reports are not encrypted on disk.

Hands-free conversation
Choose Practice and Talk to Sam or Placement and Start one-on-one. Allow microphone access. Use headphones in a quiet space. Speak while the coach is talking to interrupt. Automatic listening stays on until you end the chat, disable hands-free or finish a review. The mic meter shows input. Try a longer pause when the app cuts off a sentence. Quick replies reduce the silence needed. Check transcript before sending is an optional manual mode.
Say “repeat the question”, “get feedback” or “end chat”. During interviews, also try “skip question”, “start over” to retry the last answer, or “finish interview”. End chat closes the dialog. Voice controls depend on recognition. You can always close the dialog yourself.

Local voices and subtitles
Piper is the default. Three Kokoro choices offer different voices and take more time to generate. Select a local Windows voice for browser playback. If neural speech fails, the app attempts browser speech. Captions show one sentence at a time.

Placement
Choose Software developer, Data analyst, QA engineer, Customer support or Business development. Choose Full interview, HR & communication, Role skills or Behavioral. Allow up to 90 seconds per answer. The full interview can add questions based on skills mentioned or a short project answer. A completed report includes transcripts, answer length, rule-based practice notes and a checklist for each answer. It is not a hiring assessment. The most recent report replaces the previous one. Download it as text or delete it on the Placement page. Use Finish interview to save a partial session.

Pronunciation
Under Practice select a pair and Practice sounds. Say “The word is ship” or the displayed phrase. After the turn the app checks the last few seconds with an English speech-sound model and compares that result with the word transcript. Uncertain cases prompt a retry. Stress drills estimate two volume peaks only. Regular conversation uses streaming word recognition, not a phonetic exam. Accents, volume, noise and speaker echo may affect results. Headphones help avoid false interruptions.

Privacy and operation
No API key or subscription. Processing for the bundled voices, text and speech runs on this PC. Chat audio is processed in memory. Guest practice recordings, interview transcripts and reviews use local browser storage. Signed-in learners use the local account database. Avoid sensitive information. Do not expose ports 4871 and 14872 to the network. This build is for personal testing. Review voice, dataset and model license terms before commercial distribution.

Local components
https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF
https://github.com/ggml-org/llama.cpp
https://github.com/k2-fsa/sherpa-onnx
https://huggingface.co/csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-21
https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX
https://huggingface.co/hexgrad/Kokoro-82M
Piper Lessac voice details are in voices/fast/MODEL_CARD.

Quiet coaching update
In Practice or Placement, suggestions appear after your turn without an extra spoken correction. Grammar checks cover common patterns. The local sound model processes the whole recording in overlapping chunks. Every recognized word appears in the final review. Typed answers get grammar checks only. If you edit a transcript before sending, changed regions may be marked unclear. The local LanguageTool engine runs a second grammar pass. Choose Show notes only at the end if you prefer no coaching notes during a session.
Say “Give me a hint” or “I have no idea”, or choose Hint. After several seconds of silence a starter can appear without speaking. Interview hints include a structure, an example opening and delivery advice. Hints do not advance the question.
Say “Get feedback” or “Finish interview” to review. The app saves a conversation report per level and day under My progress, and the latest interview under Placement. Export before repeating a session to keep multiple versions. Recognition errors can affect notes. Treat the suggestions as practice prompts.

Pronunciation Academy
http://127.0.0.1:4871/#academy
Use the level selector and day selector to choose one of 90 guided lessons. Play the normal or slow model, record your sentence and select Stop & review. Select a word for the sound hint, replay or individual practice. Compare your last two attempts before changing exercises. Save audio to keep a recording. Completing a guided or free response enables the day checkmark. Days are independent for each level. Custom practice uses your own text as a reading target. Free response uses the recognized words and includes grammar feedback. Word pairs and two-beat drills are in the separate drill section.

Reading the results
Clear means there was support for a dictionary pronunciation. Practice means a sound may differ. Unclear means the model could not reliably assess it. Skipped and Extra describe transcript differences in guided reading. They may be recognition errors. Names, numbers, connected speech and accent differences can be difficult to align. Pitch and intonation are demonstrated, not scored. This app cannot guarantee a complete list of real pronunciation or grammar errors.

Reviews continue while you practice. Keep the browser tab open until the background message disappears. If the queue fills or a check fails, an answer can be marked unassessed. Export your report before another session replaces it. Deleting a report does not delete your separately saved words or downloads. Academy recordings stay in memory until you change exercises or leave, unless you download a copy.

Local dependencies
Keep this entire Free folder together. This PC has Node.js and Java 25. Java runs CheckEnglish.class against the local LanguageTool files. Without it, quick grammar rules still run and the report flags the missing check. Local dictionary and grammar licenses are in cmudict.LICENSE and grammar/COPYING.txt. No cloud API or API key is used.
https://github.com/cmusphinx/cmudict
https://languagetool.org/download/

Test notes · 25 December 2026
A 90-second test assembled from locally synthesized examples returned a review for all 266 transcript words, with 191 clear and 75 unclear. The final pass took approximately 71 seconds on this machine. Across ten paired local test prompts, the median paired difference to first generated audio was +110 ms with a six-second review and grammar check in the background. This measures service response, excluding microphone pauses and device playback. Results vary with CPU load. Browser checks used a simulated mic, Chrome, and blocked non-local browser requests. Real-world accuracy across speakers and accents has not been measured.
Score guide · Pronunciation Academy, Practice and Placement
Each assessed word gets a sound-match score out of 100. Two matches out of three sounds give 67. The sentence or spoken-turn score averages each assessed word’s unrounded fraction equally. Unclear, skipped and extra words appear separately with a dash. A partial score only describes the assessed words. It does not measure fluency, rhythm, or accent quality. Older saved reviews without scores remain readable. Record a new attempt for scores.
Choose a word to see its sounds. The highlighted sound is the practice target. Use Slow, follow the mouth-position cue, practice the word alone and try the sentence again. For example, if you say “I see a sheep” while reading “I see a ship”, the short vowel /ɪ/ in “ship” may be highlighted. Use a relaxed vowel as in “sit”.
Revised timing test · The same 90-second synthetic recording previously took 71 seconds for full review. The updated final pass took 42 seconds, with 210 scored words and 56 unclear. These figures describe one PC and sample, not a measure of accuracy across speakers. Completed sections can be processed early during a live conversation. Timing varies with processor load. No paid API key is used.

