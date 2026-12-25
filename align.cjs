'use strict'
// CMUdict from https://github.com/cmusphinx/cmudict (see cmudict.LICENSE).
const fs = require('node:fs')
const path = require('node:path')
let lexicon
const weak = {and:['ə n','n'],of:['ə'],for:['f ə'],you:['j ə'],your:['j ɚ'],him:['ɪ m'],them:['ə m'],are:['ə'],was:['w ə z'],have:['ə v'],can:['k n']}
const ipa = {
  AA:'ɑ',AE:'æ',AH:'ʌ',AH0:'ə',AO:'ɔ',AW:'aʊ',AY:'aɪ',B:'b',CH:'tʃ',D:'d',DH:'ð',
  EH:'ɛ',ER:'ɚ',EY:'eɪ',F:'f',G:'ɡ',HH:'h',IH:'ɪ',IY:'i',JH:'dʒ',K:'k',L:'l',
  M:'m',N:'n',NG:'ŋ',OW:'oʊ',OY:'ɔɪ',P:'p',R:'ɹ',S:'s',SH:'ʃ',T:'t',TH:'θ',
  UH:'ʊ',UW:'u',V:'v',W:'w',Y:'j',Z:'z',ZH:'ʒ'
}
const aliases = {g:'ɡ',r:'ɹ','ɫ':'l','əʊ':'oʊ','ɜ':'ɚ','ᵻ':'ɪ','ɐ':'ə','ɒ':'ɑ',ai:'aɪ',au:'aʊ','əl':'ə l','n̩':'ə n','l̩':'ə l','aɪɚ':'aɪ ɚ',ju:'j u','ts':'t s'}
const acceptable = {ɑ:['a','ɔ'],ɔ:['ɑ'],ʌ:['ə'],ə:['ʌ','ɪ'],ɪ:['ə'],t:['ɾ','ʔ'],d:['ɾ'],ɚ:['ə'],ɛ:['e'],eɪ:['e'],oʊ:['o']}
const known = new Set([...Object.values(ipa),...Object.values(acceptable).flat()])
function variants(key) {
  if (!lexicon) {
    lexicon = new Map()
    const data = fs.readFileSync(path.join(__dirname,'cmudict.dict'),'utf8')
    for (const line of data.split(/\r?\n/)) {
      const space = line.indexOf(' ')
      if (space<1) continue
      const name = line.slice(0,space).replace(/\(\d+\)$/,'')
      const value = line.slice(space+1).split('#')[0].trim()
      lexicon.set(name,lexicon.has(name)?lexicon.get(name)+'|'+value:value)
    }
  }
  const forms = (lexicon.get(key)?.split('|')||[]).map(s=>s.split(/\s+/).map(p=>ipa[p]||ipa[p.replace(/\d/,'')]))
  if (Object.hasOwn(weak,key)) forms.push(...weak[key].map(s=>s.split(' ')))
  return forms.filter(f=>f.every(Boolean))
}
const smallNumbers='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
function tokens(text) {
  return (text?.match(/\d+(?:[.,]\d+)+|[\p{L}\p{M}\d]+(?:['’][\p{L}\p{M}\d]+)*/gu)||[])
    .map(word=>({word,key:(/^\d{1,2}$/.test(word) && String(+word)===word && smallNumbers[+word]) || word.toLowerCase().replaceAll('’',"'")}))
}
function result({word,start,end},status,note,tip='') {
  const row={word,status,note,tip,score:null}
  if(Number.isFinite(start)) row.start=start
  if(Number.isFinite(end)) row.end=end
  return row
}
const uncertain = (item,note='The sounds were hard to separate.')=>result(item,'unclear',note,'Try again at a comfortable pace.')

// Walk a longest common subsequence from the front, pairing the first
// occurrence on ties. Keep unmatched spans for edits and reading gaps.
function pair(a,b) {
  const rows = Array.from({length:a.length+1},()=>new Uint32Array(b.length+1))
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
    rows[i][j]=a[i].key===b[j].key?1+rows[i+1][j+1]:Math.max(rows[i+1][j],rows[i][j+1])
  let i=0,j=0
  const pairs=[]
  while(i<a.length || j<b.length) {
    if(i<a.length && j<b.length && a[i].key===b[j].key) pairs.push([i++,j++])
    else if(j===b.length || (i<a.length && rows[i+1][j]>=rows[i][j+1])) pairs.push([i++,null])
    else pairs.push([null,j++])
  }
  return pairs
}
function compare(expected,sound) {
  return expected===sound?0:acceptable[expected]?.includes(sound)?0.1:1
}
const cues={
 'p':'Press both lips together, then release a small puff of air without voice.',
 'b':'Close both lips, start your voice and release them gently.',
 'm':'Close your lips and hum through your nose.',
 'f':'Rest your upper teeth on your lower lip and blow gently without voice.',
 'v':'Touch your bottom lip to your upper teeth and add a quiet buzz.',
 'w':'Round both lips, then glide open without touching your teeth.',
 'θ':'Place the tongue tip lightly between your teeth. Blow air without a buzz, as in thin.',
 'ð':'Keep the tongue tip between your teeth and add a soft buzz, as in this.',
 't':'Touch the ridge behind your upper teeth, then release the air without a buzz.',
 'd':'Tap the ridge behind your upper teeth and add voice.',
 's':'Keep the tongue close to the ridge behind your teeth. Make a narrow hiss.',
 'z':'Hold the same position as S and add a buzz.',
 'ʃ':'Round the lips a little. Pull the tongue slightly back and make a quiet sh sound.',
 'ʒ':'Make a sh sound with voice, as in the middle of vision.',
 'tʃ':'Start with a short stop, then release into sh, as in chair.',
 'dʒ':'Use the sound at the start of jump. Release the air with voice.',
 'n':'Keep the tongue behind the upper teeth and hum through the nose.',
 'ŋ':'Raise the back of your tongue and let air out through your nose, as in sing.',
 'l':'Touch the tongue tip to the ridge behind your teeth. Let air pass around the sides.',
 'ɹ':'For this R sound, draw the tongue back a little without touching the roof of your mouth.',
 'j':'Start with the glide at the beginning of yes.',
 'k':'Lift the back of the tongue, then release the air without adding voice.',
 'ɡ':'Raise the back of the tongue and release it with voice, as in go.',
 'h':'Let air flow gently out of your mouth as you start the vowel.',
 'ɪ':'Use a short, relaxed vowel like the one in sit.',
 'i':'Raise the front of your tongue and spread your lips slightly, as in see.',
 'ɛ':'Open slightly more than for sit. Aim for the vowel in bed.',
 'æ':'Lower the jaw and keep the front of your tongue low, as in cat.',
 'ɑ':'Open your jaw and relax your lips, as in the US pronunciation of father.',
 'ɔ':'Round your lips and open your jaw, as in the vowel of law for this voice.',
 'ə':'Use a short, relaxed, unstressed vowel like the first sound in about.',
 'ʌ':'Use the central vowel in cup. Keep your lips relaxed.',
 'ɚ':'Draw the tongue back slightly as you say the vowel in bird.',
 'ʊ':'Relax the lips and use the short vowel in book.',
 'u':'Round your lips and raise the back of your tongue as in blue.',
 'aɪ':'Start open and glide toward the vowel in sit, as in my.',
 'aʊ':'Start open and glide into rounded lips, as in now.',
 'eɪ':'Glide from the middle of the mouth toward a higher vowel, as in day.',
 'oʊ':'Round the lips gradually, as in go.',
 'ɔɪ':'Start with rounded lips and glide toward a short I, as in boy.'
}
function scored(item,form,observed,miss=-1){
 const n=form.length, good=miss<0?n:n-1
 const index=miss<0?0:miss
 const where=index===0?'start':index===n-1?'end':'middle'
 const expected=form[index],heard=observed[index].sound
 const row=miss<0?result(item,'clear','The sounds matched an accepted pronunciation.','Try it in the whole sentence at a natural pace.'):
 result(item,'practice','At the '+where+', I heard something closer to /'+heard+'/ than /'+expected+'/.',
 (cues[expected]||'Play the example slowly and copy the sound.')+' Say “'+item.word+'” slowly, then repeat the sentence.')
 return Object.assign(row,{score:Math.round(100*good/n),matched:good,total:n,ipa:form.join(' '),focus:miss})
}

function assess(item,forms,observed) {
  if(!forms.length) return uncertain(item,'No local pronunciation for this word.')
  if(!observed.length || observed.some(p=>!(p.weight>=.42)||!known.has(p.sound)))
    return uncertain(item,'There was too little reliable sound evidence.')
  const mean=observed.reduce((sum,p)=>sum+p.weight,0)/observed.length
  if(mean<.62) return uncertain(item)
  let candidate, ambiguous=false
  for(const form of forms) {
    if(form.length!==observed.length) continue
    const misses=[]
    form.forEach((s,i)=>{if(compare(s,observed[i].sound)===1) misses.push(i)})
    if(!misses.length) return scored(item,form,observed)
    if(misses.length===1) {
      const i=misses[0]
      if(candidate && (candidate.i!==i || candidate.sound!==form[i])) ambiguous=true
      candidate={i,sound:form[i],form}
    }
  }
  if(ambiguous || !candidate || observed.length<3 || mean<.78 || observed[candidate.i].weight<.85) return uncertain(item)
  // Any different-length variant must use an insertion or deletion.
  // Compare its best path with the proposed substitution on this span.
  const alternatives=forms.filter(form=>form.length!==observed.length)
  if(alternatives.length) {
    const initial=new Float64Array(observed.length+1).fill(Infinity)
    initial[0]=0
    const gapCost=advance(initial,item,alternatives,observed).at(-1)
    const substitutionCost=candidate.form.reduce((sum,s,i)=>{
      const time=observed[i].time
      return sum+compare(s,observed[i].sound)+timePenalty(item,time)
    },0)
    if(gapCost<=substitutionCost+1e-7) return uncertain(item)
  }
  return scored(item,candidate.form,observed,candidate.i)
}
function timePenalty(item,time) {
  return Math.min(2,4*Math.max(0,(item.start??0)-time-.28,time-(item.end??Infinity)-.15))
}

// Weighted edit distance through all pronunciations of a word. Allow
// insertions on either edge so both directions have the same costs.
function advance(costs,item,forms,phones,reverse=false) {
  const n=costs.length
  const initial=costs.slice()
  for(let j=1;j<n;j++) initial[j]=Math.min(initial[j],initial[j-1]+1)
  const best=new Float64Array(n).fill(Infinity)
  const penalty=phones.map(p=>timePenalty(item,p.time))
  for(const form of forms.length?forms:[[null,null,null]]) {
    let prev=initial
    for(const s of reverse?[...form].reverse():form) {
      const next=new Float64Array(n)
      next[0]=prev[0]+1
      for(let j=1;j<n;j++) {
        const match=prev[j-1]+(s?compare(s,phones[j-1].sound):.5)+penalty[j-1]
        next[j]=Math.min(match,prev[j]+1,next[j-1]+1)
      }
      prev=next
    }
    for(let j=0;j<n;j++) best[j]=Math.min(best[j],prev[j])
  }
  return best
}

// A boundary belongs to an optimal path iff its prefix and suffix costs
// sum to the global minimum. Only grade words with two unique boundaries.
function score(items,phones) {
  if(!phones.length) return items.map(x=>uncertain(x,'No sound evidence available.'))
  const n=phones.length
  const initial=new Float64Array(n+1).fill(Infinity)
  initial[0]=0
  const prefix=[initial],forms=items.map(x=>variants(x.key))
  for(let i=0;i<items.length;i++)
    prefix.push(advance(prefix[i],items[i],forms[i],phones))
  const minimum=prefix.at(-1)[n],backwards=[...phones].reverse()
  let suffix=initial,end=n
  const out=[]
  for(let i=items.length-1;i>=0;i--) {
    const item=items[i]
    suffix=advance(suffix,item,forms[i],backwards,true)
    let start=null
    for(let j=0;j<=n;j++) {
      if(prefix[i][j]+suffix[n-j]>minimum+1e-7) continue
      if(start!==null) {start=null;break}
      start=j
    }
    if(start===null||end===null) out[i]=uncertain(item,'Several word boundaries fit these sounds.')
    else {
      const obs=phones.slice(start,end);item.obs=obs
      out[i]=obs.some(p=>p.time<(item.start??0)-.35||p.time>(item.end??Infinity)+.2)
        ?uncertain(item):assess(item,forms[i],obs)
    }
    end=start
  }
  return out
}
function estimateLag(items,phones){
 // Infer decoder delay from unique, high-confidence dictionary matches.
 // Timing can move a boundary, but cannot change what was spoken.
 const offsets=[]
 for(const item of items){
  if(!Number.isFinite(item.start))continue
  const forms=variants(item.key).filter(form=>form.length>=2)
  if(!forms.length)continue
  const matches=[]
  for(let i=0;i<phones.length;i++){
   const lag=item.start-phones[i].time
   if(lag>.65)continue
   if(lag<-.15)break
   if(forms.some(f=>f.every((s,j)=>phones[i+j]?.weight>.6&&compare(s,phones[i+j].sound)<1)))matches.push(lag)
  }
  if(matches.length===1)offsets.push(matches[0])
 }
 if(offsets.length<2)return 0
 offsets.sort((a,b)=>a-b)
 const mid=Math.floor(offsets.length/2),median=(offsets[mid]+offsets[(offsets.length-1)>>1])/2
 if(median<.10||offsets.filter(x=>Math.abs(x-median)<=.15).length<offsets.length*.6)return 0
 return Math.min(median,.46)
}

function align({text,words=[],phones=[],duration,reference,edited}) {
  const original=tokens(text??words.map(w=>w.word).join(' '))
  const times=words.flatMap(w=>tokens(w.word).map(x=>({...x,start:w.start,end:w.end})))
  if(times.length) for(const [i,j] of pair(original,times))
    if(i!==null && j!==null) for(const key of ["start","end"]) if(Number.isFinite(times[j][key])) original[i][key]=times[j][key]
  original.forEach((x,i)=>{x.end??=original[i+1]?.start??(i===original.length-1&&duration>0?duration:undefined)})
  const sounds=phones.filter(p=>Number.isFinite(p.time)&&typeof p.sound==='string').flatMap(p=>{
    const s=p.sound.replace(/[ːʰ]/g,'')
    const split=Object.hasOwn(aliases,s)?aliases[s]:s.replace(/^(.+)ɹ$/,'$1 ɹ')
    return split.split(' ').map(sound=>({...p,sound}))
  })
  const lag=estimateLag(original,sounds)
  let rows=score(original,lag?sounds.map(p=>({...p,time:p.time+lag})):sounds)
  let items=original
  if(typeof edited==='string') {
    items=tokens(edited)
    const mapped=[],changed=new Set()
    for(const [i,j] of pair(original,items)) {
      if(i===null||j===null) {
        changed.add(mapped.length-1)
        changed.add(mapped.length)
        if(j!==null) changed.add(mapped.length+1)
      }
      if(j!==null) mapped.push({...rows[i],word:items[j].word})
    }
    rows=mapped.map((r,i)=>changed.has(i)?uncertain(r,'The transcript changed near this word.'):r)
  }
  if(!reference?.trim()) return rows
  const expected=tokens(reference)
  // A recognizer cannot choose spelling by sound alone. Resolve common
  // homophones only in reading mode, preserving the displayed spelling.
  const equivalent = new Map()
  for(const group of ['two too to','there their they\'re','four for','won one','know no','sea see','hear here','your you\'re','its it\'s','write right','wear where','by buy bye','our hour','week weak','new knew','sun son']) {
    for(const key of group.split(' ')) equivalent.set(key,group)
  }
  const readingKey=({key})=>({key:equivalent.get(key)||key})
  const pairs=pair(expected.map(readingKey),items.map(readingKey))
  const output=[]
  for(let k=0;k<pairs.length;k++){
   const [i,j]=pairs[k],next=pairs[k+1]
   // Use an isolated substitution only when independent sound evidence agrees.
   if(i!==null&&j===null&&next&&next[0]===null&&typeof edited!=='string'&&
      (k===0||pairs[k-1].every(x=>x!==null))&&(!pairs[k+2]||pairs[k+2].every(x=>x!==null))){
     const idx=next[1],obs=original[idx]?.obs
     if(obs&&rows[idx].status==='clear'){
      const candidate=assess({...original[idx],word:expected[i].word},variants(expected[i].key),obs)
      if(candidate.status==='practice'||candidate.status==='clear'){
       candidate.note='Transcript heard “'+items[idx].word+'”. '+candidate.note
       output.push(candidate);k++;continue
      }
     }
   }
   output.push(read(i,j))
  }
  return output
  function read(i,j){
    if(i===null) return result(rows[j],'extra','The transcript includes an additional word.')
    if(j===null) return items.length?result(expected[i],'skipped','This word was missing from the transcript.'):uncertain(expected[i],'No speech recognized.')
    return {...rows[j],word:expected[i].word}
  }
}
module.exports=align




