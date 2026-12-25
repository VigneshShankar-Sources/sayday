const {OfflineTts}=require('./voices/node_modules/sherpa-onnx-node')
const tts=new OfflineTts({model:{kokoro:{model:'voices/model.int8.onnx',voices:'voices/voices.bin',tokens:'voices/tokens.txt',dataDir:'voices/espeak-ng-data'},numThreads:3,provider:'cpu'},maxNumSentences:1})
module.exports=(text,sid=0,speed=1)=>tts.generate({text,sid,speed})
if(require.main===module){console.log(tts.numSpeakers);let t=Date.now();let a=module.exports('What project are you most proud of?');console.log(Date.now()-t,a.samples.length,a.sampleRate)}
