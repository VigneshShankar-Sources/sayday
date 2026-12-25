'use strict'
// Only the overlap provides context. Each frame belongs to one core.
const stride=6, margin=.36, hz=16000
function windows(seconds){
 const out=[]
 for(let low=0;low<seconds;low+=stride){
  const high=Math.min(low+stride,seconds)
  out.push({low,high,start:Math.max(0,low-margin),end:Math.min(seconds,high+margin)})
 }
 return out
}
function slice(data,w){return data.subarray(Math.round(w.start*hz)*2,Math.round(w.end*hz)*2)}
// Speculation is bounded and yields to final scans. Match exact PCM and request id.
const live=new Map()
const digest=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
let processing=false,scanning=0
setInterval(()=>{for(const [k,v] of live)if(Date.now()-v.time>120000)live.delete(k)},15000).unref()
function prime(id,bytes,end,run){
 if(!id||id.length>100||(!live.has(id)&&live.size>=5))return
 let entry=live.get(id)||{data:Buffer.alloc(0),base:0,index:0,ready:new Map()}
 live.set(id,entry);entry.time=Date.now()
 entry.data=Buffer.concat([entry.data,bytes])
 while(entry.base+entry.data.length/32000>=(entry.index+1)*stride+margin){
  const i=entry.index++,high=(i+1)*stride
  const audio=entry.data.subarray(0,Math.round((high+margin-entry.base)*32000))
  if(!processing&&!scanning){
   processing=true
   const task=run(audio).catch(()=>null).finally(()=>{processing=false})
   entry.ready.set(i,{hash:digest(audio),task})
  }
  entry.data=Buffer.from(entry.data.subarray(Math.round((high-margin-entry.base)*32000)))
  entry.base=high-margin
 }
 if(end){entry.data=Buffer.alloc(0);if(!entry.ready.size)live.delete(id)}
}
async function scan(data,run,progress,stopped,id){
 const parts=windows(data.length/32000),phones=[],ready=live.get(id)?.ready
 live.delete(id)
 scanning++
 try{
 for(const [index,part] of parts.entries()){
  if(stopped())throw Error('Stopped')
  const {low,high,start}=part,pcm=slice(data,part)
  const cached=ready?.get(index)
  let results=cached&&cached.hash===digest(pcm)?await cached.task:null
  if(!Array.isArray(results))results=await run(pcm)
  if(!Array.isArray(results))throw Error('Speech analysis unavailable')
  for(const p of results){
   const time=+(p.time+start).toFixed(4)
   if(time<low||time>=high)continue
   const prev=phones.at(-1)
   if(prev&&time-prev.time<.045&&prev.sound===p.sound){prev.weight=Math.max(prev.weight,p.weight);continue}
   phones.push({...p,time})
  }
  progress(index+1,parts.length)
 }
 return phones
 }finally{scanning--}
}
module.exports={windows,scan,prime}
