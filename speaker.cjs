const {OfflineTts}=require('./voices/node_modules/sherpa-onnx-node')
const base='voices/fast/'
let fast,slow
function render(text,sid=-1,speed=1){
if(sid<0){
fast??=new OfflineTts({model:{vits:{model:base+'en_US-lessac-medium.onnx',tokens:base+'tokens.txt',dataDir:base+'espeak-ng-data'},numThreads:3,provider:'cpu'},maxNumSentences:1})
return fast.generate({text,sid:0,speed})
}
slow??=require('./say.cjs')
return slow(text,sid,speed)
}
module.exports=render
process.on('message',({id,text,sid,speed})=>{
try{const {samples,sampleRate}=render(text,sid,speed)
const b=Buffer.alloc(44+2*samples.length)
b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sampleRate,24);b.writeUInt32LE(sampleRate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40)
for(let i=0;i<samples.length;i++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),44+i*2)
process.send({id,b})
}catch{process.send({id})}
})
if(process.send){process.on('disconnect',()=>process.exit());render('Ready.')}
