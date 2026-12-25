'use strict'
// Use the same review pipeline for guided reading, interviews and free speech.
function splitWords(text){
 return text.match(/\d+(?:[.,]\d+)+|[\p{L}\p{M}\d]+(?:['’][\p{L}\p{M}\d]+)*/gu)||[]
}
function element(tag,parent,text,cls){
 const node=document.createElement(tag)
 if(text!=null)node.textContent=text
 if(cls)node.className=cls
 parent?.append(node)
 return node
}
function action(parent,label,fn,cls){
 const b=element('button',parent,label,cls);b.type='button';b.onclick=fn;return b
}
function counts(rows){
 const sums={}
 for(const r of rows)sums[r.status]=(sums[r.status]||0)+1
 return Object.entries(sums).map(([key,n])=>n+' '+key).join(' · ')
}
async function scoreRecording(audio,text,reference,onUpdate,signal){
 const meta={captureId:audio.captureId,text:audio.text,words:audio.words,reference,edited:text!==audio.text?text:undefined}
 const body=new Blob([JSON.stringify(meta)+'\n',audio.blob])
 const res=await fetch('/sentence',{method:'POST',body,headers:{'Content-Type':'application/octet-stream'},signal})
 if(!res.ok)throw Error(res.status===503?'The local queue was full. Retry this sentence.':'Sound review unavailable.')
 let pending='',rows
 const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
 while(true){
  const {done,value}=await reader.read();if(done)break
  const parts=(pending+value).split('\n');pending=parts.pop()
  for(const line of parts){
   if(!line)continue
   const data=JSON.parse(line)
   if(data.results)rows=data.results
   else if(data.done)onUpdate?.('Audio section '+data.done+' of '+data.total)
   else if(data.queued)onUpdate?.('Waiting for '+data.queued+' earlier review(s)')
  }
 }
 if(!rows)throw Error('No reliable audio result. Try once more.')
 return rows
}
function unknownWords(text,note){return splitWords(text).map(word=>({word,status:'unclear',note,tip:'Record a new attempt.'}))}
async function grammarReview(item){
 try{
  const r=await fetch('/grammar',{method:'POST',body:item.text,signal:AbortSignal.timeout(65000)})
  if(!r.ok)throw Error()
  const list=await r.json()
  if(!Array.isArray(list))throw Error()
  for(const fix of list){
   if(!fix.from||!fix.to||fix.from.toLowerCase()===fix.to.toLowerCase())continue
   if(item.fixes.some(old=>old.start<fix.end&&old.end>fix.start))continue
   item.fixes.push(fix)
  }
  item.fixes.sort((a,b)=>a.start-b.start)
 }catch{item.grammarWarning='The deeper local grammar check was unavailable. Only quick rules ran.'}
}
const reviewCancels=new WeakMap()
function paintCoach(log){
 if(log!==practiceLog||!$('room').open||finished||log.closed)return
 const item=log.turns.at(-1);if(!item)return
 const g=item.fixes.find(x=>!x.style),p=item.rows.find(x=>x.status==='practice')
 const note=g?'“'+g.from+'” → “'+g.to+'”':p?'Try “'+p.word+'”. '+p.tip:item.pending?'Checking your answer in the background…':item.rows.length?gradeSummary(item.rows).label:''
 $('quickNote').textContent=note?'Turn '+log.turns.length+' · '+note:''
}
function addTurn(text,audio){
 const log=practiceLog
 const item={text,question:interview?interview.list[interview.i][0]:historyLog.at(-1)?.content||'',fixes:grammar(text),words:splitWords(text).length,seconds:audio?.duration||0,rows:[],pending:true,reason:audio?'':'No audio for this typed answer.'}
 const ac=new AbortController();reviewCancels.set(item,ac)
 const current=()=>{if(log.turns.includes(item)){if(log.closed)liveSummary(log);else paintCoach(log)}}
 log.turns.push(item);$('starter').hidden=true;paintCoach(log)
 const jobs=[grammarReview(item).then(current)]
 if(audio){
  item.rows=splitWords(text).map(word=>({word,status:'pending'}))
  jobs.push(scoreRecording(audio,text,'',progress=>{item.progress=progress;current()},ac.signal)
   .then(rows=>{item.rows=rows})
   .catch(e=>{item.reason=e.message;item.rows=unknownWords(text,e.message)}))
 }
 log.jobs.push(Promise.allSettled(jobs).then(()=>{item.pending=false;item.progress='';current()}))
 return item
}
function describeTurn(item){
 const result=item.fixes.map(x=>(x.style?'Optional style · ':'Grammar · ')+'“'+x.from+'” → “'+x.to+'”. '+x.why)
 if(item.fixes.some(x=>!x.style)){
  let corrected=item.text
  for(const x of item.fixes.filter(x=>!x.style).sort((a,b)=>b.start-a.start)){
   if(corrected.slice(x.start,x.end)===x.from)corrected=corrected.slice(0,x.start)+x.to+corrected.slice(x.end)
  }
  result.push('Suggested wording · '+corrected)
 }
 if(item.grammarWarning)result.push(item.grammarWarning)
 if(item.reason)result.push(item.reason)
 if(item.rows.length){
  result.push('Sentence sound match · '+gradeSummary(item.rows).label,counts(item.rows))
  result.push(item.rows.map(x=>x.word+' ['+x.status+' · '+(Number.isFinite(x.score)?x.score+'/100':'unscored')+']').join(' '))
  for(const x of item.rows)if(x.status==='practice')result.push(x.word+' · '+x.note+' '+x.tip)
 }
 return result.join('\n')
}
function makeReport(log){
 const entries=log.turns,words=entries.reduce((n,x)=>n+x.words,0),fixes=entries.flatMap(x=>x.fixes).filter(x=>!x.style),rows=entries.flatMap(x=>x.rows)
 const areas=new Map()
 for(const r of rows.filter(x=>x.status==='practice'))areas.set(r.word.toLowerCase(),1+(areas.get(r.word.toLowerCase())||0))
 const focus=[...areas].sort((a,b)=>b[1]-a[1])
 const lines=[log.name+' · '+log.level+' · '+log.date,entries.length+(entries.length===1?' answer · ':' answers · ')+words+(words===1?' word · ':' words · ')+log.hints+(log.hints===1?' hint requested':' hints requested')]
 const example=entries.find(x=>/\b(because|for example|as a result|so that)\b/i.test(x.text))
 const actionExample=entries.find(x=>/\b(led|built|improved|created|tested|designed|solved)\b/i.test(x.text))
 if(example)lines.push('What stood out\nYou connected a point to a reason or example in “'+example.text.slice(0,170)+'”.')
 else if(actionExample)lines.push('What stood out\nYou named your action in “'+actionExample.text.slice(0,170)+'”. Add the outcome next.')
 else if(entries.length)lines.push('Your longest answer was '+Math.max(...entries.map(x=>x.words))+' words. Try linking an idea to one example.')
 lines.push('Grammar · '+fixes.length+(fixes.length===1?' suggestion':' suggestions')+'\n'+(fixes[0]?fixes[0].why:'No rule-based correction so far. This does not guarantee perfect grammar.'))
 if(entries.some(x=>x.grammarWarning))lines.push('Some answers received quick checks only.')
 if(rows.length)lines.push('Session sound match · '+gradeSummary(rows).label+'\nPronunciation · '+counts(rows)+(focus.length?'\nReview '+focus.slice(0,6).map(([w,n])=>w+' × '+n).join(', '):''))
 if(entries.length)lines.push(['Three next steps',
 '1. '+(fixes[0]?'Use “'+fixes[0].to+'” in a fresh sentence.':'Give a reason using “because”.'),
 '2. '+(focus.length?'Replay “'+focus[0][0]+'” slowly, then in its sentence.':rows.some(r=>r.status==='unclear')?'Repeat one unclear phrase with headphones.':'Try a new guided sentence in the Academy.'),
 '3. '+(log.interview?'Rehearse a specific situation, your action and its result.':['Answer in two short sentences.','Tell a 30-second story about what happened.','Recommend one action and explain its impact.'][log.levelIndex])].join('\n'))
 lines.push('Sound matches are estimates from the recorded speech and transcript. Unknown words and weak evidence stay unclear.')
 if(!log.interview)entries.forEach((x,i)=>lines.push('Turn '+(i+1)+' · '+x.question,'You · '+x.text,describeTurn(x)))
 return lines.filter(Boolean).join('\n\n')
}
let activeReports=new Set()
function displayStatus(){
 const status=$('reviewStatus')
 status.textContent=activeReports.size?'Reviewing '+activeReports.size+' session(s) locally. Keep this tab open. You can continue practicing.':''
}
function liveSummary(log){
 if(practiceLog!==log||!log.closed||log.saved)return
 const done=log.turns.filter(x=>!x.pending).length
 $('summaryBox').hidden=false;$('quickNote').textContent=''
 $('reportText').textContent=log.turns.length+' answers · '+done+' reviewed\n'+(log.turns.find(x=>x.pending&&x.progress)?.progress||'Finishing local checks…')+'\nKeep this tab open. You can leave this dialog and continue practicing.'
 $('exportNotes').disabled=true
}
function saveReview(log){
 activeReports.delete(log);displayStatus();if(log.index<lastSaved[log.key])return
 log.saved=true
 const s=log.interview,report=makeReport(log)
 lastSaved[log.key]=log.index
 let error=''
 try{
  if(s){
   s.summary=report
   for(const x of s.answers)if(x.coach)x.detail=describeTurn(x.coach)
   memory.lastPlacement=JSON.stringify(s)
   if(page===3)showReport()
  }else{
   memory[log.key]=report
   memory['rows-'+log.key]=JSON.stringify(log.turns.map(x=>x.rows))
  }
 }catch{error='Storage full. Download this report before leaving.\n'}
 if(log===practiceLog){
  $('reportText').textContent=error+report+(s?'\n\nOpen Placement for the full interview.':'')
  $('summaryBox').hidden=false;$('exportNotes').disabled=false
  const root=$('turnResults');root.replaceChildren()
  log.turns.forEach((item,i)=>{if(item.rows.length)wordPanel(root,item.rows,'Answer '+(i+1))})
 }
 if(page===2&&!busy)render()
}
function completeReview(){
 const log=practiceLog
 if(!log||log.closed||drill||!log.turns.length)return
 log.closed=true;activeReports.add(log);displayStatus();liveSummary(log)
 return Promise.allSettled(log.jobs).then(()=>saveReview(log))
}


function gradeSummary(rows){
 const scored=rows.filter(row=>Number.isFinite(row.score))
 const total=rows.filter(row=>row.status!=='extra').length
 const value=scored.length?Math.round(scored.reduce((n,r)=>n+r.matched/r.total,0)*100/scored.length):null
 return {value,n:scored.length,total,label:(value===null?'Not scored':value+'/100')+' · '+scored.length+' of '+total+' words scored'}
}
function scoreGuide(root,rows){
 if(!rows.some(r=>Object.hasOwn(r,'score')))return
 const grade=gradeSummary(rows)
 const box=element('div',root,null,'gradebox'),metric=element('div',box)
 element('small',metric,'Sentence · sound match')
 element('div',metric,grade.value===null?'Try again':grade.value+'/100','gradeNumber')
 element('div',metric,grade.n+' of '+grade.total+' words scored');if(grade.n<grade.total&&grade.n)element('small',metric,'Partial score')
 const next=element('div',box,null,'guideNext'),target=rows.find(x=>x.status==='practice')
 element('strong',next,target?'Focus on “'+target.word+'”':grade.n<grade.total?'Review the unscored words':'Keep your rhythm')
 element('div',next,target?target.note+' '+target.tip:grade.n<grade.total?'Say the line again in a quiet space. Check that the transcript heard you correctly.':'Try the line again at a natural pace.')
 const details=element('details',root,null,'scoreExplanation')
 element('summary',details,'How scoring works')
 element('p',details,'Each word earns the percentage of its sounds that matched an accepted pronunciation. The sentence score averages the scored words equally. Unclear, skipped and extra words are reported separately. A high score with low coverage describes only the words we could check. This is a practice estimate, not an accent or fluency grade.')
}
function wordScore(card,item){
 if(!Object.hasOwn(item,'score'))return
 if(!Number.isFinite(item.score)){
  element('div',card,'No score · '+(item.status==='extra'?'Check the reading text and try without the extra word.':item.status==='skipped'?'Play the example and include the missing word.':'Repeat the word by itself, then in context.'),'scoreHelp')
  return
 }
 const seq=element('div',card,null,'ipa')
 for(const [i,sound] of item.ipa.split(' ').entries())element('span',seq,'/'+sound+'/',i===item.focus?'focusPhone':'')
 element('p',card,item.matched+' of '+item.total+' sounds matched · '+item.score+'/100')
}
