const profile=window.saydayProfile
const changes=new Set()
let changeQueue=Promise.resolve()
async function accountCall(path,body){
 const response=await fetch('/account/'+path,{method:'POST',headers:{'X-Profile':profile?.stamp||''},body,keepalive:typeof body==='string'&&body.length<8000})
 if(!response.ok)throw Error((await response.json()).message||'Could not save. Please try again.')
 return response
}
function persistChange(path,body){
 const task=changeQueue=changeQueue.then(()=>accountCall(path,body)).catch(e=>{
  document.getElementById('alert').textContent=e.message+' Changes may not have been saved.'
 })
 changes.add(task);task.finally(()=>changes.delete(task))
}
function setValue(k,v){
 profile.values[k]=String(v);persistChange('value?k='+encodeURIComponent(k),String(v));return true
}
const memory=profile?new Proxy(profile.values,{
 get:(obj,k)=>k==='getItem'?key=>obj[key]??null:k==='setItem'?setValue:k==='removeItem'?key=>{delete obj[key];persistChange('value?remove&k='+encodeURIComponent(key),'')}:obj[k],
 set:(_,k,v)=>setValue(k,v)
}):window.localStorage
function profileReady(){
 for(const {k,mime} of profile.clips)saved[k]={type:mime,remote:true}
 resume()
}
function fetchClip(k){
 if(saved[k]?.loading)return
 saved[k].loading=true
 accountCall('play?k='+k,'').then(r=>r.blob()).then(blob=>{
  if(saved[k]?.remote){saved[k]=blob;document.querySelectorAll('[data-clip="'+k+'"]').forEach(el=>el.innerHTML=clip(k))}
 }).catch(e=>{if(saved[k])saved[k].loading=false;$('alert').textContent=e.message})
}
const messageBus=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('sayday-accounts'):null
if(messageBus)messageBus.onmessage=()=>location.reload()
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function accountSetup(){
 const dialog=$('access'),form=$('entry'),error=$('entryError'),btn=$('account'),switcher=$('switchAuth')
 let mode='login'
 function modeUI(create){
  mode=create?'register':'login'
  $('authTitle').textContent=create?'Create your account':'Welcome back'
  $('entrySubmit').textContent=create?'Create account':'Sign in'
  switcher.textContent=create?'Already have an account? Sign in':'New here? Create an account'
  $('secret').autocomplete=create?'new-password':'current-password'
  $('helpPass').textContent=create?'Use 12–128 characters. Choose a unique passphrase. There is no email recovery.':'Use the password you created on this PC.'
  $('userRules').hidden=!create;error.textContent=''
 }
 if(profile){
  btn.textContent=profile.name+' ▾'
  $('authTitle').textContent='Hi, '+profile.name
  $('authSubtitle').textContent='Your lessons, reports and recordings are saved to this account on this PC.'
  form.hidden=switcher.hidden=$('guest').hidden=true;$('leaveAccount').hidden=false
 }else modeUI(false)
 btn.onclick=()=>{
  if(busy||academyRun?.recording){$('alert').textContent='Finish recording before changing accounts.';return}
  stopExample();dialog.showModal()
 }
 $('exitAccess').onclick=$('guest').onclick=()=>dialog.close()
 switcher.onclick=()=>{modeUI(mode==='login');$('username').focus()}
 $('showPass').onclick=()=>{const pw=$('secret');pw.type=pw.type==='text'?'password':'text';$('showPass').textContent=pw.type==='text'?'Hide':'Show'}
 async function submit(op){
  error.textContent=''
  if(location.protocol==='file:'){error.textContent='Run Start.cmd and open http://127.0.0.1:4871 to sign in.';return}
  if(activeReports.size){error.textContent='Please let your feedback finish saving first.';return}
  const buttons=dialog.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  try{
   await Promise.all([...changes])
   await accountCall(op,op==='logout'?'':JSON.stringify({name:$('username').value.trim(),password:$('secret').value}))
   messageBus?.postMessage('refresh')
   location.replace(location.pathname)
  }catch(e){error.textContent=e.message;buttons.forEach(b=>b.disabled=false)}
 }
 form.onsubmit=e=>{e.preventDefault();submit(mode)}
 $('leaveAccount').onclick=()=>submit('logout')
 dialog.onclose=()=>{$('secret').value='';error.textContent=''}
}
const icons={
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
 spark:'<path d="M10 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9ZM19 1v6m-3-3h6"/>',
 book:'<path d="M12 6C9 4 5 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 1v14"/>',
 chat:'<path d="M21 11a9 8 0 1 1-17 4l-1 6 6-2M4 15a9 8 0 1 1 17-4M8 11h.2m3.8 0h.2m3.8 0h.2"/>',
 wave:'<path d="M3 10v4m4-9v14m5-17v20m5-16v12m4-9v6"/>',
 next:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 person:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
}
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'}
function decoratePractice(title,prompt,hint){
 const greeting=profile?'Hi, '+profile.name+'!':count()?'Welcome back!':'Hi there!'
 const line=l===0&&d===0?['You can call me Maya.','I’d love to speak English with my friends.'][t]:hint
 const old=view.querySelector('article'),after=old.nextElementSibling
 const audio=after.querySelector('audio')
 const outer=document.createElement('div')
 outer.className='practice-layout'
 outer.innerHTML=`<div class="intro-row"><div><div id=welcome></div><h1>Let’s practice English</h1></div>
 <button id=progressBtn onclick="go(1)"><span class=ring style="--angle:${count()*12}deg">${count()}</span><span>30-day plan<em>${count()} of 30 days done</em></span>›</button></div>
 <section class=heroLesson><div class=heroText>
 <div class=lessonMeta><strong>Day ${d+1}</strong><span>${title}</span></div>
 <div class=teacher>${icon('spark')} ${partner?'Your partner asks':'Sam, your AI coach'}</div>
 <h2>${prompt}</h2>
 <div class=sample><span>${l===0&&d===0?'Try saying':'Speaking tip'}</span><div id=ansExample></div></div>
 <div class=heroActions><button id=live>${icon('mic')} Talk to Sam</button><button id=example>${icon('sound')} Hear the question</button></div>
 <div class=assist id=assist>Allow your microphone, or type your answer. Say “Give me a hint” if you get stuck.</div>
 </div><img class=coachPic alt="" src="sam.svg"></section>
 <div class=sectionHead><h2>Practice on your own</h2><span>Question ${t+1} of 2</span></div>
 <section class=solo><div class=soloIcon>${icon('wave')}</div><div class=soloText><strong>Record and listen</strong><div>Say your answer aloud, then play it back.</div></div>
 <button id=mic onclick="record()">${icon('mic')} ${saved[key()]?'Record again':'Record my answer'}</button><span id=timer></span><button id=continueDay onclick="next()">${t?'Finish day':'Next question'} ${icon('next')}</button></section>
 <div id=listenBack></div>
 <div class=toolRow><button id=pronounce>${icon('book')} Pronunciation Academy ${icon('next')}</button>
 <details class="moreTools"><summary>More ways to practice</summary><div id=optionsArea></div></details></div>`
 outer.querySelector('#welcome').textContent=greeting
 outer.querySelector('#ansExample').textContent=line
 view.replaceChildren(outer)
 if(saved[key()])$('listenBack').innerHTML=clip(key())
 $('pronounce').onclick=()=>{drillWord='';go(4)}
 const select=element('select',$('optionsArea'));select.id='scenario';select.setAttribute('aria-label','Role-play topic')
 scenes.forEach(([name],i)=>select.add(new Option(name,i)));select.selectedIndex=[0,5,8][l]
 action($('optionsArea'),'Start role-play',()=>{const [name,role,q]=scenes[select.selectedIndex];startLive(name,q,'Role: '+role)},'dark').id='role'
 action($('optionsArea'),partner?'Practice solo':'Practice with a partner',()=>{partner=!partner;render()})
 if(partner)$('assist').textContent='Ask your partner to read the question. Take turns answering. Ask before recording.'
 $('example').onclick=()=>listenTo(prompt,l===0?.84:1,$('assist'))
 $('live').onclick=()=>{if(location.protocol==='file:'){$('assist').textContent='Open Start.cmd and visit http://127.0.0.1:4871 to talk.';return}startLive(title,prompt)}
}
