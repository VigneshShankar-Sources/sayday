'use strict'
const {spawn}=require('node:child_process'), {createInterface}=require('node:readline')
const running=new Map()
let seq=0,worker
function init(){
 const proc=worker=spawn('java',['-Xmx480m','-XX:ActiveProcessorCount=2','-cp','.;grammar;grammar/*;grammar/libs/*','CheckEnglish'],{stdio:['pipe','pipe','ignore'],windowsHide:true})
 try{require('os').setPriority(proc.pid,10)}catch{}
 function stopped(){if(proc!==worker)return;worker=null;for(const x of running.values())x.done(null);running.clear()}
 proc.on('exit',stopped);proc.on('error',stopped);proc.stdin.on('error',stopped)
 const unb64=x=>Buffer.from(x,'base64').toString()
 createInterface({input:proc.stdout}).on('line',line=>{
  const [state,id,...fields]=line.split(' '),job=running.get(id)
  if(!job)return
  running.delete(id)
  if(state!=='RESULT')return job.done(null)
  job.done(fields.map(field=>{
   const [start,end,to,why,cat]=field.split(',')
   return {from:job.text.slice(+start,+end),start:+start,end:+end,to:unb64(to),why:unb64(why),style:/STYLE|COLLOQUIAL|REDUNDANCY/.test(cat)}
  }))
 })
}
process.on('exit',()=>worker?.kill())
module.exports=text=>new Promise(resolve=>{
 if(!text.trim())return resolve([])
 if(running.size>=20)return resolve(null)
 if(!worker)init()
 const id=String(++seq)
 const timer=setTimeout(()=>{running.delete(id);resolve(null)},60000)
 running.set(id,{text,done:x=>{clearTimeout(timer);resolve(x)}})
 worker.stdin.write(id+' '+Buffer.from(text).toString('base64')+'\n')
})
