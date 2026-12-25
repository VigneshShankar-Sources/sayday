'use strict'
const {DatabaseSync}=require('node:sqlite')
const {randomBytes,scrypt,timingSafeEqual}=require('node:crypto')
const hash=require('node:util').promisify(scrypt)
const fs=require('node:fs'),path=require('node:path')
const root=process.env.SAYDAY_PROFILE_DIR||path.join(__dirname,'profiles')
fs.mkdirSync(root,{recursive:true})
const db=new DatabaseSync(path.join(root,'sayday.sqlite'))
db.exec(`CREATE TABLE IF NOT EXISTS learners(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, salt BLOB, verifier BLOB);
CREATE TABLE IF NOT EXISTS progress(owner INTEGER,k TEXT,v TEXT,PRIMARY KEY(owner,k));
CREATE TABLE IF NOT EXISTS clips(owner INTEGER,k TEXT,mime TEXT,body BLOB,PRIMARY KEY(owner,k));`)
const sessions=new Map(), attempts=new Map()
let hashing=false
function identity(req){
 const token=req.headers.cookie?.match(/(?:^|; *)sdid=([0-9a-f]{64})(?:;|$)/)?.[1]
 const user=sessions.get(token)
 if(user&&user.ends>Date.now())return {token,...user}
 if(token)sessions.delete(token)
 return null
}
setInterval(()=>{for(const [k,v] of sessions)if(v.ends<=Date.now())sessions.delete(k)
for(const [k,v] of attempts)if(v.until<=Date.now())attempts.delete(k)},60000).unref()
function bootstrap(req){
 const user=identity(req)
 if(!user)return 'null'
 const values=Object.fromEntries(db.prepare('SELECT k,v FROM progress WHERE owner=?').all(user.id).map(r=>[r.k,r.v]))
 const clips=db.prepare('SELECT k,mime FROM clips WHERE owner=?').all(user.id)
 return JSON.stringify({name:user.name,values,clips,stamp:user.stamp}).replaceAll('<','\\u003c')
}
function cookie(res,token){
 res.setHeader('Set-Cookie','sdid='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token?43200:0))
}
async function handle(req,res,route,origin){
 const reply=(code,message='')=>{res.writeHead(code,{'Cache-Control':'no-store','Content-Type':'application/json'});res.end(JSON.stringify({message}))}
 const user=identity(req),op=route.pathname.slice(9),key=route.searchParams.get('k')||''
 if(req.method!=='POST'||req.headers.origin!==origin)return reply(403,'Open Sayday from the local server.')
 if(op==='logout'){if(user)sessions.delete(user.token);cookie(res,'');return reply(200)}
 const auth=op==='login'||op==='register'
 if(!auth&&(!user||req.headers['x-profile']!==user.stamp))return reply(401,'Your session has changed. Refresh and sign in again.')
 const parts=[];let size=0
 for await(const chunk of req){size+=chunk.length;if(size>(auth?2048:op==='clip'?12000000:5000000))return reply(413,'This item is too large to save.');parts.push(chunk)}
 const bytes=Buffer.concat(parts)
 if(auth){
  const {name,password}=JSON.parse(bytes.toString())
  if(typeof name!=='string'||!/^[a-z0-9_]{3,24}$/i.test(name))return reply(400,'Use 3–24 letters, numbers or underscores for your username.')
  if(typeof password!=='string'||password.length<12||password.length>128)return reply(400,'Use a passphrase with 12 to 128 characters.')
  const key=name.toLowerCase(),lim=attempts.get(key)
  if(lim?.until>Date.now()&&lim.count>=8)return reply(429,'Please wait a minute before trying again.')
  if(hashing)return reply(429,'Please try again in a moment.')
  hashing=true
  try{
   let account=db.prepare('SELECT * FROM learners WHERE name=?').get(name)
   const salt=account?.salt||randomBytes(16)
   const verifier=await hash(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})
   if(op==='register'){
    if(account)return reply(409,'This username is taken. Try another or sign in.')
    const id=db.prepare('INSERT INTO learners(name,salt,verifier) VALUES(?,?,?)').run(name,salt,verifier).lastInsertRowid
    account={id,name}
   }else if(!account||!timingSafeEqual(verifier,account.verifier)){
    attempts.set(key,{count:(lim?.until>Date.now()?lim.count:0)+1,until:Date.now()+60000})
    return reply(401,'Check your username and password.')
   }
   attempts.delete(key)
   if(user)sessions.delete(user.token)
   const token=randomBytes(32).toString('hex')
   sessions.set(token,{id:account.id,name:account.name,ends:Date.now()+43200000,stamp:randomBytes(16).toString('hex')})
   cookie(res,token);return reply(200)
  }finally{hashing=false}
 }
 if(!sessions.has(user.token))return reply(401,'Sign in again.')
 if(op==='value'){
  if(!/^(track|complete[0-2]-\d\d?|quietMode|jobIndex|coachVoice|lastPlacement|sayday-words|sayday-academy-[0-2](-day)?|(rows-)?note[0-2]-\d\d?)$/.test(key))return reply(400,'Unknown setting')
  if(route.searchParams.has('remove'))db.prepare('DELETE FROM progress WHERE owner=? AND k=?').run(user.id,key)
  else db.prepare('INSERT OR REPLACE INTO progress VALUES(?,?,?)').run(user.id,key,bytes.toString())
  return reply(200)
 }
 if(!/^[0-2]-([0-9]|[12][0-9])-[01]$/.test(key))return reply(400)
 if(op==='play'){
  const row=db.prepare('SELECT mime,body FROM clips WHERE owner=? AND k=?').get(user.id,key)
  if(!row)return reply(404)
  res.writeHead(200,{'Cache-Control':'no-store','Content-Type':row.mime,'X-Content-Type-Options':'nosniff'});return res.end(row.body)
 }
 if(op==='clip'){
  if(route.searchParams.has('remove'))db.prepare('DELETE FROM clips WHERE owner=? AND k=?').run(user.id,key)
  else{
   const mime=req.headers['content-type']?.split(';')[0]
   if(!['audio/webm','audio/ogg','audio/mp4'].includes(mime))return reply(400,'Unsupported audio type.')
   db.prepare('INSERT OR REPLACE INTO clips VALUES(?,?,?,?)').run(user.id,key,mime,bytes)
  }
  return reply(200)
 }
 reply(404)
}
module.exports={bootstrap,handle}

