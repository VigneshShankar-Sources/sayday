'use strict'
let lessonDay=0,lessonMode='lesson',customText='',drillWord='',lastTakes=[],academyRun=null,academyEpoch=0,playingExample,exampleRequest,exampleURL,exampleID=0
const dayKey=()=> 'sayday-academy-'+l
const readSet=k=>new Set(JSON.parse(memory.getItem(k)||'[]'))
const writeSet=(k,s)=>memory.setItem(k,JSON.stringify([...s]))
function stopExample(){
 exampleID++
 exampleRequest?.abort();synth?.cancel()
 if(playingExample){playingExample.pause();playingExample=null}
 if(exampleURL){URL.revokeObjectURL(exampleURL);exampleURL=null}
}
async function listenTo(text,speed,status){
 if(!text||academyRun?.recording)return
 stopExample()
 const id=exampleID
 document.querySelectorAll('audio').forEach(a=>a.pause())
 status.textContent='Preparing · '+text
 const ac=exampleRequest=new AbortController()
 const lines=text.match(/.{1,350}(?:\s+|$)|.{1,350}/g)||[text]
 for(let line of lines){
  if(id!==exampleID)return
  try{
   const r=await fetch('/say',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:line,speed,sid:-1}),signal:ac.signal})
   if(!r.ok)throw Error()
   const blob=await r.blob()
   if(id!==exampleID)return
   if(exampleURL)URL.revokeObjectURL(exampleURL)
   const sound=playingExample=new Audio(exampleURL=URL.createObjectURL(blob))
   status.textContent='Listen · '+line
   await new Promise((ok,fail)=>{sound.onended=ok;sound.onerror=fail;ac.signal.onabort=ok;sound.play().catch(fail)})
  }catch{
   if(id!==exampleID)return
   status.textContent='Could not play this example. Check the local server.'
   return
  }
 }
 if(id===exampleID)status.textContent='Ready · '+text
}
function wordPanel(parent,rows,label,open=false){
 if(!rows?.length)return
 const panel=element('details',parent,null,'word-panel');panel.open=open
 element('summary',panel,label+' · '+(Number.isFinite(gradeSummary(rows).value)?gradeSummary(rows).value+'/100 · ':'')+counts(rows));scoreGuide(panel,rows)
 const list=element('div',panel,null,'word-list'),card=element('div',panel,null,'word-detail')
 for(const item of rows){
  const word=action(list,item.word,()=>{
   for(const el of list.children)el.setAttribute("aria-pressed",String(el===word))
   card.replaceChildren()
   element('strong',card,item.word+' · '+item.status)
   wordScore(card,item);element('p',card,[item.note,item.tip].filter(Boolean).join(' '))
   const buttons=element('div',card,null,'listen-row'),status=element('div',card,null,'listen-status')
   action(buttons,'Listen',()=>listenTo(item.word,1,status))
   action(buttons,'Slow',()=>listenTo(item.word,.75,status))
   const update=()=>{
    const words=readSet('sayday-words')
    const key=item.word.toLowerCase()
    if(words.has(key))words.delete(key);else words.add(key)
    writeSet('sayday-words',words);save.textContent=words.has(key)?'Remove saved word':'Save word'
    if(page===4)drawSaved()
   }
   const save=action(buttons,readSet('sayday-words').has(item.word.toLowerCase())?'Remove saved word':'Save word',update)
   action(buttons,'Practice word',()=>practiceWord(item.word),'dark')
   card.scrollIntoView({block:'nearest'})
  },'word '+item.status)
  word.setAttribute('aria-pressed','false');element('span',word,(Number.isFinite(item.score)?item.score+'/100 · ':item.score===null?'— · ':'')+item.status)
 }
}
function clearTakes(){
 for(const x of lastTakes)if(x.url)URL.revokeObjectURL(x.url)
 lastTakes=[]
}
function leaveAcademy(){
 stopExample();academyEpoch++
 const active=academyRun;academyRun=null
 if(active){
  active.abort.abort();clearInterval(active.timer)
  active.stream?.getTracks().forEach(t=>t.stop())
  if(active.rec?.state==='recording')active.rec.stop()
 }
 clearTakes()
}
function practiceWord(word){
 if(busy)return
 if($('room').open){shut();$('room').close()}
 drillWord=word;lessonMode='word';go(4);window.scrollTo(0,0)
}
function drawSaved(){
 const root=$('savedWords');if(!root)return
 root.replaceChildren()
 const savedWords=readSet('sayday-words')
 if(!savedWords.size)element('p',root,'Select a word in any review to save it here.')
 for(const word of savedWords){
  let wrap=element('div',root,null,'word-save')
  action(wrap,word,()=>practiceWord(word))
  action(wrap,'×',()=>{savedWords.delete(word);writeSet('sayday-words',savedWords);drawSaved()}).setAttribute('aria-label','Remove '+word)
 }
}
function drawAcademy(){
 const days=readSet(dayKey()),data=syllabus[lessonDay]
 const guided=lessonMode==='lesson'
 const target=guided?data[3+l]:lessonMode==='word'?drillWord:customText
 view.innerHTML='<div class=row><small>Pronunciation Academy · '+levels.value+'</small><span id=dayCount></span></div><progress id=academyProgress max=30></progress><h1>Hear it. Say it. Refine it.</h1><div id=studyTabs class=listen-row></div><article class=studio><div id=lessonHeader class=row></div><h2 id=sampleLine></h2><p id=method></p><div class=listen-row id=demoBar></div><div id=demoStatus class=listen-status role=status></div></article><section id=takeCard><div class=row><div><small>Speaking practice</small><h3 id=taskLabel></h3></div><button id=capture class=dark>● Record sentence</button></div><p id=takeStatus role=status>Allow the microphone, read the line and stop when you finish. Keep this page open during analysis.</p><div class=listen-row id=takeOptions></div><div id=takes></div></section><section id=challengeBox><small>Try it your way</small><h3 id=challenge></h3><div class=listen-row id=moveOn></div></section><section><h3>My saved words</h3><div id=savedWords class=listen-row></div></section><section><h3>Sound and stress drills</h3><div id=mini class=listen-row><select id=pair aria-label="Choose a sound drill"></select></div><p>Compare similar words or practice a two-beat pattern. Volume is only one part of stress.</p></section><details id=calendar><summary>Explore all 30 days</summary><div class=grid id=days></div></details><p>Speech estimates follow a US English dictionary. A different accent or a missed word can affect a result. Pitch and rhythm are taught by example. Recordings disappear when you leave this exercise.</p>'
 function refreshProgress(){
  $('academyProgress').value=days.size;$('dayCount').textContent=days.size+' of 30 days completed'
 }
 refreshProgress()
 const modes=[['lesson','Daily lesson'],['custom','My sentence'],['challenge','Free response']]
 if(drillWord)modes.push(['word','Word retry'])
 for(const [key,label] of modes)action($('studyTabs'),label,()=>{lessonMode=key;render()},lessonMode===key?'dark':'')
 const head=$('lessonHeader')
 element('small',head,lessonMode==='word'?'Saved or selected word':lessonMode==='custom'?'Your text':'Day '+(lessonDay+1)+' · '+data[0])
 const choose=element('select',head);choose.setAttribute('aria-label','Academy day')
 syllabus.forEach((x,i)=>choose.add(new Option((i+1)+' · '+x[0],i)))
 choose.selectedIndex=lessonDay
 function changeDay(i){lessonDay=i;lessonMode='lesson';memory[dayKey()+'-day']=i;render();window.scrollTo(0,0)}
 choose.onchange=()=>changeDay(choose.selectedIndex)
 $('sampleLine').textContent=lessonMode==='challenge'?data[6]:target
 if(lessonMode==='custom'){
  const input=element('textarea',$('sampleLine'));input.id='customLine';input.maxLength=450;input.rows=3;input.placeholder='Type or paste a sentence to practice';input.value=customText;input.setAttribute('aria-label','Your practice sentence')
  input.oninput=()=>{customText=input.value;stopExample();clearTakes();$('takes').replaceChildren();$('demoStatus').textContent='';$('takeStatus').textContent='Ready for a new sentence.'}
 }
 $('method').textContent=guided?data[2]+' Focus on '+data[1]+'.':lessonMode==='challenge'?'Answer from memory. Your transcript will be the reference.':'Listen at normal speed, then copy the sounds slowly.'
 const current=()=>lessonMode==='custom'?customText.trim():lessonMode==='challenge'?'':target
 if(lessonMode!=='challenge'){
  for(const [speed,label] of [[1,'▶ Listen'],[.75,'Slow example']])action($('demoBar'),label,()=>{if(!current())$('demoStatus').textContent='Enter a sentence first.';else listenTo(current(),speed,$('demoStatus'))},speed===1?'lime':'')
  action($('demoBar'),'Stop',()=>{stopExample();$('demoStatus').textContent='Playback stopped.'})
 }
 $('taskLabel').textContent=guided?'Read the entire sentence':lessonMode==='challenge'?'Speak for up to 90 seconds':'Record and compare'
 $('capture').onclick=()=>recordAcademy(current())
 $('challenge').textContent=data[6]
 const doneButton=action($('moveOn'),days.has(lessonDay)?'✓ Completed':'Mark day complete',()=>{
  if(!lastTakes.length&&!days.has(lessonDay)){$('takeStatus').textContent='Record a guided or free response to complete this day.';$('takeCard').scrollIntoView();return}
  if(days.has(lessonDay))days.delete(lessonDay);else days.add(lessonDay)
  writeSet(dayKey(),days);refreshProgress();doneButton.textContent=days.has(lessonDay)?'✓ Completed':'Mark day complete'
  $('days').children[lessonDay].classList.toggle('done',days.has(lessonDay))
 },'dark')
 doneButton.hidden=!['lesson','challenge'].includes(lessonMode)
 action($('moveOn'),'Free response',()=>{lessonMode='challenge';render()})
 action($('moveOn'),lessonDay===29?'Return to day 1':'Next day →',()=>changeDay((lessonDay+1)%30))
 drawSaved()
 sounds.forEach(([a,b],i)=>$('pair').add(new Option(a+' / '+b,i)))
 beats.forEach(([name],i)=>$('pair').add(new Option('Stress · '+name,i+sounds.length)))
 $('pair').selectedIndex=lessonDay%sounds.length
 action($('mini'),'Start drill',()=>{stopExample();const i=$('pair').selectedIndex;startLive('Pronunciation','',null,sounds[i]||beats[i-sounds.length])},'dark').id='drillBtn'
 syllabus.forEach(([name],i)=>action($('days'),(i+1)+' · '+name,()=>changeDay(i),days.has(i)?'done':''))
}
function showTakes(){
 const root=$('takes');root.replaceChildren()
 if(lastTakes.length===2){
 const [prev,now]=lastTakes.map(t=>gradeSummary(t.rows))
 element('p',root,'Previous · '+prev.label+' → Latest · '+now.label+'. Compare the same words. Unclear words do not count as mistakes.')
}
 for(const [i,x] of [...lastTakes].reverse().entries()){
  const box=element('div',root,null,'attempt')
  element('small',box,i?'Previous attempt':'Latest attempt')
  const dl=element('a',box,'Save audio');dl.href=x.url;dl.download='Sayday-attempt.'+x.ext;const a=element('audio',box);a.controls=true;a.src=x.url;a.onplay=()=>{stopExample();for(let other of document.querySelectorAll('audio'))if(a!==other)other.pause()}
  element('p',box,'Transcript · '+(x.text||'No words recognized'))
  wordPanel(box,x.rows,'Word review',!i)
  if(x.reason)element('p',box,x.reason)
  if(x.fixes?.length)element('p',box,x.fixes.map(m=>(m.style?'Style · ':'')+m.from+' → '+m.to+' · '+m.why).join('\n'))
  if(x.grammarWarning)element('p',box,x.grammarWarning)
 }
}
function freezeAcademy(on){
 for(const node of view.querySelectorAll('button,select,textarea'))if(node.id!=='capture')node.disabled=on
}
async function recordAcademy(reference){
 const btn=$('capture'),state=$('takeStatus')
 if(academyRun){
  if(academyRun.rec?.state==='recording')academyRun.rec.stop()
  return
 }
 if(lessonMode!=='challenge'&&!splitWords(reference).length){state.textContent='Enter some words to practice.';return}
 stopExample();for(let a of document.querySelectorAll('audio'))a.pause()
 const step=academyEpoch,job=academyRun={abort:new AbortController(),recording:true}
 const current=()=>step===academyEpoch&&job===academyRun
 const chunks=[]
 function release(){clearInterval(job.timer);job.stream?.getTracks().forEach(t=>t.stop())}
 function finish(){release();if(current()){academyRun=null;freezeAcademy(false);btn.disabled=false;btn.textContent='● Try again'}}
 try{
  freezeAcademy(true);btn.disabled=true;state.textContent='Opening microphone…'
  job.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
  if(!current()){release();return}
  const recorder=job.rec=new MediaRecorder(job.stream)
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  recorder.onerror=()=>{state.textContent='The recording stopped unexpectedly. Try again.';finish()}
  recorder.onstop=async()=>{
   release();if(!current())return
   job.recording=false;btn.disabled=true;btn.textContent='Reviewing…'
   const blob=new Blob(chunks,{type:recorder.mimeType})
   try{
    state.textContent='Transcribing your recording locally…'
    const ctx=new OfflineAudioContext(1,16000,16000)
    const decoded=await ctx.decodeAudioData(await blob.arrayBuffer())
    const data=decoded.getChannelData(0)
    if(data.length<4000)throw Error('The recording was too short. Try again.')
    const pcm=Int16Array.from(data,v=>Math.round(Math.max(-1,Math.min(1,v))*32767))
    const id=crypto.randomUUID(),signal=job.abort.signal
    let audio
    for(let i=0;i<pcm.length;i+=16000){
     const end=i+16000>=pcm.length
     const res=await fetch('/listen?detail=1&preview=1&id='+id+'&end='+(end?1:0),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:pcm.subarray(i,i+16000),signal})
     if(!res.ok)throw Error('Speech recognition unavailable. Start the server and try again.')
     if(end)audio=await res.json();else await res.text()
    }
    audio.captureId=id;audio.blob=new Blob([pcm])
    const x={text:audio.text,fixes:grammar(audio.text)}
    const check=lessonMode==='challenge'?grammarReview(x):Promise.resolve()
    try{x.rows=await scoreRecording(audio,x.text,reference,v=>state.textContent=v,signal)}
    catch(e){x.rows=unknownWords(reference||audio.text,e.message);x.reason=e.message}
    await check
    if(!current())return
    x.ext=recorder.mimeType.includes('mp4')?'m4a':recorder.mimeType.includes('ogg')?'ogg':'webm';x.url=URL.createObjectURL(blob);lastTakes.push(x)
    if(lastTakes.length>2)URL.revokeObjectURL(lastTakes.shift().url)
    showTakes();state.textContent=!x.text?'No speech recognized. Check your mic and try again.':'Select a word to hear it again, save it or practice it separately.'
   }catch(e){if(current())state.textContent=e.message}
   finally{finish()}
  }
  recorder.start();btn.disabled=false;btn.textContent='■ Stop & review'
  let ticks=0;state.textContent='Listening…'
  job.timer=setInterval(()=>{state.textContent='Listening · '+(++ticks)+' / 90 seconds';if(ticks>=90&&recorder.state==='recording')recorder.stop()},1000)
 }catch{state.textContent='Allow microphone access in Chrome or Edge and try again.';finish()}
}
addEventListener('pagehide',leaveAcademy)
