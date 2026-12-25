const sherpa=require('sherpa-onnx-node')
const file=part=>'english/'+part+'-epoch-99-avg-1.int8.onnx'
const decoder=new sherpa.OnlineRecognizer({featConfig:{sampleRate:16000,featureDim:80},modelConfig:{transducer:{encoder:file('encoder'),decoder:file('decoder'),joiner:file('joiner')},tokens:'english/tokens.txt',numThreads:2,provider:'cpu'},decodingMethod:'greedy_search',enableEndpoint:false})
const sessions=new Map()
setInterval(()=>{for(const [id,v] of sessions)if(Date.now()-v.time>12000)sessions.delete(id)},5000).unref()
module.exports=function processChunk(id,bytes,end,detail=false){
if(bytes.length%2||bytes.length>3100000||sessions.size>8)throw Error()
let current=sessions.get(id)||{stream:decoder.createStream(),length:0}
const stream=current.stream
current.length+=bytes.length
if(current.length>3100000)throw Error()
current.time=Date.now()
const samples=new Float32Array(bytes.length/2+(end?8800:0))
for(let i=0;i<bytes.length;i+=2)samples[i/2]=bytes.readInt16LE(i)/32768
stream.acceptWaveform({samples,sampleRate:16000})
if(end){stream.inputFinished();sessions.delete(id)}else sessions.set(id,current)
while(decoder.isReady(stream))decoder.decode(stream)
const result=decoder.getResult(stream)
let text=result.text.trim().toLowerCase().replace(/\bi\b/g,'I')
text=text.charAt(0).toUpperCase()+text.slice(1)
if(!detail||!end)return text
const words=[]
result.tokens.forEach((token,i)=>{
if(!words.length||token.startsWith(' '))words.push({word:'',start:result.timestamps[i]})
words.at(-1).word+=token.trim().toLowerCase()
})
return JSON.stringify({text,words:words.filter(x=>x.word)})
}
