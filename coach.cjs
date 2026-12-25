const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
process.chdir(__dirname)
const loop='127.0.0.1',port=4871,url='http://'+loop+':'+port,backend='http://127.0.0.1:14872'
let engine,ready=false,active=false
const instructions=['Use simple common words and short sentences for a beginner.','Use conversational English and encourage details.','Act as a colleague. Coach concise, polite workplace English.']
const recognize=require('./recognize.cjs')
const ear=require('node:child_process').fork('./phonetics.cjs',[],{serialization:'advanced',windowsHide:true})
ear.on('message',({id,b})=>{pending.get(id)?.(b);pending.delete(id)})
process.on('exit',()=>ear.kill())
let speaker,serial=0
const pending=new Map()
function warm(){
const child=require('node:child_process').fork('./speaker.cjs',[],{serialization:'advanced',windowsHide:true})
speaker=child
child.on('message',({id,b})=>{pending.get(id)?.(b);pending.delete(id)})
child.on('exit',()=>{speaker=null;for(let resolve of pending.values())resolve();pending.clear()})
}
warm()
try{require('os').setPriority(ear.pid,10)}catch{}
process.on('exit',()=>speaker?.kill())
async function soundRoute(req,res,send,route){
if(req.method!=='POST'||req.headers.origin!==url)return send(403,'Local use only')
let chunks=[],size=0
try{
for await(let part of req){size+=part.length;if(size>150000)return send(413,'Too long');chunks.push(part)}
const data=Buffer.concat(chunks)
if(route.pathname==='/phones'){
const id=++serial
const result=await new Promise(resolve=>{
const timer=setTimeout(()=>{pending.delete(id);resolve()},14000)
pending.set(id,b=>{clearTimeout(timer);resolve(b)})
ear.send({id,data})
})
if(!result)return send(503,'Sound unavailable')
return send(200,JSON.stringify(result),'application/json')
}
if(!speaker||pending.size>3)return send(503,'Voice busy')
const {text,sid,speed}=JSON.parse(data)
if(typeof text!=='string'||text.length>480||!text.trim()||!Number.isInteger(sid)||sid< -1||sid>10||!Number.isFinite(speed)||speed<.65||speed>1.3)return send(400,'Invalid speech request')
const id=++serial
const b=await new Promise(resolve=>{
const timeout=setTimeout(()=>{pending.delete(id);resolve()},35000)
pending.set(id,b=>{clearTimeout(timeout);resolve(b)})
speaker.send({id,text,sid,speed})
})
if(!b)return send(503,'Voice unavailable')
res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'});res.end(b)
}catch{return send(503,'Audio unavailable')}
}

const {scan,prime}=require('./windows.cjs')
const grammarEngine=require('./english.cjs')
let reviewTail=Promise.resolve(),queued=0
function extract(data){
 return new Promise((resolve,reject)=>{
  const id=++serial
  const timer=setTimeout(()=>{pending.delete(id);reject(Error('timeout'))},35000)
  pending.set(id,b=>{clearTimeout(timer);resolve(b)})
  ear.send({id,data})
 })
}
async function reviewRoute(req,res,send,route){
 if(req.method!=='POST'||req.headers.origin!==url)return send(403,'Local access only')
 const speech=route.pathname==='/sentence'
 if(speech&&queued>=12)return send(503,'Review queue is full')
 const chunks=[];let size=0
 for await(const piece of req){size+=piece.length;if(size>(speech?3400000:64000))return send(413,'Too long');chunks.push(piece)}
 const data=Buffer.concat(chunks)
 if(!speech){
  const result=await grammarEngine(data.toString())
  return send(200,JSON.stringify(result),'application/json')
 }
 const cut=data.indexOf(10)
 if(cut<1||cut>300000||(data.length-cut-1)%2)return send(400,'Invalid audio')
 const meta=JSON.parse(data.subarray(0,cut).toString())
 if(!Array.isArray(meta.words)||meta.words.length>1500||[meta.reference,meta.text,meta.edited].some(x=>x!=null&&(typeof x!=='string'||x.length>12000)))return send(400,'Invalid transcript')
 const pcm=data.subarray(cut+1)
 const write=x=>{if(!res.destroyed)res.write(JSON.stringify(x)+'\n')}
 res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'})
 write({queued:queued++})
 async function analyze(){
  try{
   if(res.destroyed)return
   const phones=await scan(pcm,extract,(done,total)=>write({done,total}),()=>res.destroyed,meta.captureId)
   const results=require('./align.cjs')({...meta,phones,duration:pcm.length/32000})
   write({results})
  }catch(e){console.error('Analysis',e.message);write({error:'Unavailable'})}
  finally{queued--;res.end()}
 }
 reviewTail=reviewTail.then(analyze,analyze)
}

const accounts=require("./accounts.cjs")
const server=http.createServer(async(req,res)=>{
function send(status,body,type='text/plain'){res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'"});res.end(body)}
if(req.headers.host!==loop+':'+port)return send(403,'Invalid host')
if(req.method==='GET'&&req.url==='/')return send(200,fs.readFileSync('Sayday.html','utf8').replace('/*SESSION*/null',()=>accounts.bootstrap(req)),'text/html')
if(req.url.startsWith('/account/'))return accounts.handle(req,res,new URL(req.url,url),url).catch(()=>{if(!res.headersSent)send(400,JSON.stringify({message:'Please try again.'}),'application/json')})
if(req.method==='GET'&&req.url==='/sam.svg')return send(200,fs.readFileSync('sam.svg'),'image/svg+xml')
if(req.method==='GET'&&req.url==='/ready')return send(200,ready?'ready':'loading')

const route=new URL(req.url,url)
if(req.method==='GET'&&['/welcome.css','/welcome.js','/academy.js','/review.js','/academy.css','/lessons.js'].includes(route.pathname))return send(200,fs.readFileSync(route.pathname.slice(1)),route.pathname.endsWith('css')?'text/css':'text/javascript')
if(['/sentence','/grammar'].includes(route.pathname))return reviewRoute(req,res,send,route).catch(()=>{if(!res.headersSent)send(400,'Review unavailable');else res.end()})
if(['/say','/phones'].includes(route.pathname))return soundRoute(req,res,send,route)
if(req.method==='POST'&&route.pathname==='/listen'&&req.headers.origin===url&&req.headers['content-type']==='application/octet-stream'){
try{
let chunks=[],size=0
for await(let chunk of req){size+=chunk.length;if(size>3100000)return send(413,'Recording too long');chunks.push(chunk)}
const id=route.searchParams.get('id'),pcm=Buffer.concat(chunks),end=route.searchParams.get('end')==='1';const result=recognize(id,pcm,end,route.searchParams.has('detail'));if(route.searchParams.has('preview'))prime(id,pcm,end,extract);return send(200,result)
}catch{return send(400,'Please start a new recording.')}
}

if(req.method!=='POST'||req.url!='/reply'||req.headers.origin!==url||req.headers['content-type']!=='application/json')return send(403,'Invalid request')
if(!ready||active)return send(503,'Coach is busy or starting. Please try again shortly.')
active=true
try{
let raw=''
req.setEncoding('utf8')
for await(let chunk of req){raw+=chunk;if(raw.length>20000)return send(413,'Please shorten your answer.')}
const info=JSON.parse(raw),{history,level,review}=info
if(!Array.isArray(history)||!instructions[level])return send(400,'Invalid lesson')
const scenario=String(info.scene||'').slice(0,140)
const messages=[{role:'system',content:'Chat as a friendly English tutor. '+instructions[level]+' '+scenario+'. Reply in English with ONE relevant question about the learner’s last detail. Focus on meaning. Do not correct, evaluate, quote or repeat the speaker. Grammar coaching is handled separately. Never change topics. No accent judgments. 20 words maximum.'}]

for(let x of history.slice(-8))messages.push({role:x.role==='user'?'user':'assistant',content:String(x.content).slice(0,500)})
if(review){
const turns=history.filter(x=>x.role==='user')
if(!turns.length)return send(400,'Answer a question first.')
const last=String(turns.at(-1).content).slice(0,160)
let model=''
for(let i=1;i<history.length;i++){
const x=history[i]
if(x.role!=='assistant'||history[i-1].role!=='user')continue
const correction=x.content.match(/try saying[, :]*["“]([^"”]+)["”]/i)
if(correction)model='You said, “'+history[i-1].content.slice(0,140)+'” Practice the coach’s version, “'+correction[1]+'”'
}
const exercise=['Repeat it slowly, then add one detail.','Give a reason using “because” and ask a follow-up question.','Make your message concise and finish with a clear next step.'][level]
return send(200,'In recent turns, you answered '+turns.length+(turns.length===1?' question. ':' questions. ')+(model||'Your last answer was “'+last+'”')+' '+exercise)
}
const latest=String(history.at(-1)?.content||'').trim()
const past={go:'went',buy:'bought',eat:'ate',meet:'met',play:'played',watch:'watched',see:'saw',take:'took',come:'came',do:'did',visit:'visited',make:'made',get:'got',write:'wrote',read:'read',have:'had'}
let fixed=latest.replace(/^(yesterday[, ]+|last (?:night|week|month)[, ]+)(I|we|they|she|he|you) ([a-z]+)\b/i,(m,time,who,verb)=>time+who+' '+(past[verb.toLowerCase()]||verb))
.replace(/\b(he|she|it) don't\b/gi,"$1 doesn't").replace(/\b(I|you|we|they) was\b/gi,(m,who)=>who.toLowerCase()==='i'?m:who+' were')
.replace(/\b(I|we|they|you) has\b/gi,'$1 have')
if(fixed!==latest){
const follow=/\bschool\b/i.test(fixed)?'What did you enjoy at school?':/\bbought\b/i.test(fixed)?'What made you choose it?':/\bate\b/i.test(fixed)?'How did it taste?':'Would you like to try that sentence again?'
if(!follow.includes('try that sentence'))return send(200,follow)
}
const hobby=latest.match(/^I (?:really )?(?:like|enjoy|love|prefer|often) (?:to )?(?:play(?:ing)?|watch(?:ing)?|practic(?:e|ing)) ([a-z]+)(?: .*)?[.!]?$/i)
const name=latest.match(/^(?:my name is |call me |i'm |i am )([a-z]{2,20})[.!]?$/i)
const earlier=history.filter(x=>x.role==='assistant').map(x=>x.content).join(' ')
const notUsed=options=>options.find(q=>!earlier.includes(q))
let quick
if(!scenario.startsWith('Role')&& !latest.includes('?')){
if(name&&/call you|your name/i.test(history.at(-2)?.content||'')&& !/^(fine|good|okay|well|great|happy|tired|ready)$/i.test(name[1]))quick='Nice to meet you, '+name[1]+'! What would you love to do in English?'
else if(hobby)quick=notUsed(['What got you interested in '+hobby[1]+'?','Who do you usually enjoy '+hobby[1]+' with?'])
else if(/\binterview\b/i.test(latest)&&/preparing|coming up|nervous|have an/i.test(latest))quick=notUsed(['Let’s practice together. What role are you applying for?','Which interview question makes you nervous?'])
else if(/^(hello|hey|hi|good morning)[.!]?$/i.test(latest))quick=notUsed(['Hey! How’s your day going?','Hi again! What’s on your mind?'])
else if(/^(please )?(repeat|say that again|can you repeat that|could you repeat that)[.!]?$/i.test(latest))quick=history.at(-2)?.content
}
if(quick)return send(200,quick)

const cancel=new AbortController()
res.on('close',()=>cancel.abort())
const response=await fetch(backend+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'coach',messages,temperature:0.48,max_tokens:62,stream:true,cache_prompt:true}),signal:AbortSignal.any([cancel.signal,AbortSignal.timeout(45000)])})
if(!response.ok)throw Error()
let pending='',all=''
const decode=new TextDecoder()
for await(const part of response.body){
pending+=decode.decode(part,{stream:true})
const lines=pending.split('\n');pending=lines.pop()
for(const row of lines){
if(!row.startsWith('data: ')||row.includes('[DONE]'))continue
const delta=JSON.parse(row.slice(6)).choices?.[0]?.delta?.content
if(!delta)continue
if(!all)res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'})
all+=delta;res.write(delta)
}}
if(!all)throw Error()
res.end()



}catch{if(res.headersSent||res.destroyed)return res.end();send(502,'Local coach unavailable. Please restart Sayday.')}finally{active=false}
})
server.listen(port,loop,()=>{
console.log('Starting local AI. Keep this window open. Press Ctrl+C to stop.')
engine=spawn(path.resolve('runtime/llama-server.exe'),['-m','coach.gguf','--host',loop,'--port','14872','-c','3072','-t','4','-np','1','--alias','coach'],{windowsHide:true,stdio:['ignore','ignore','inherit']})
engine.on('error',e=>{console.error(e.message);process.exit(1)})
engine.on('exit',()=>process.exit(1))
const timer=setInterval(async()=>{try{if((await fetch(backend+'/health')).ok&&!ready){ready=true;clearInterval(timer);console.log('Ready! Open '+url)}}catch{}},600)
})
process.on('exit',()=>engine?.kill())
process.on('SIGINT',()=>process.exit())






