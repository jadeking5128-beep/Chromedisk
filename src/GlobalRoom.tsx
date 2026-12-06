import { useCallback, useEffect, useRef, useState } from 'react'
import { LockKeyhole, Radio, Send, Users, Image as ImageIcon, Check, AlertCircle } from 'lucide-react'
import { SecureSession, type EncryptedPacket, type PublicPreKeyBundle } from './lib/secure-session'
import type { PeerClient } from './lib/peer-client'

const ROOM_ID = '22222222'
type GroupEvent = { type:string; roomId?:string; members?:string[]; satelliteId?:string; from?:string; bundle?:PublicPreKeyBundle; packet?:EncryptedPacket; message?:string; code?:string }
type Wire = { kind:'text'; text:string } | { kind:'image-start'; transferId:string; fileName:string; mime:string; chunks:number } | { kind:'image-chunk'; transferId:string; index:number; data:string }
type Entry = { id:number; sender:string; text:string; time:string; mine:boolean; imageUrl?:string; fileName?:string }
type Transfer = { fileName:string; mime:string; chunks:number; parts:string[]; received:number }

export default function GlobalRoom({ online, peer, localId, registerHandler }: { online:boolean; peer:PeerClient|null; localId:string; registerHandler:(handler:((event:GroupEvent)=>void)|null)=>void }) {
 const [members,setMembers]=useState<string[]>([])
 const [ready,setReady]=useState<string[]>([])
 const [verified,setVerified]=useState<string[]>([])
 const [entries,setEntries]=useState<Entry[]>([])
 const [draft,setDraft]=useState('')
 const [status,setStatus]=useState('WAITING FOR YOUR SATELLITE ID')
 const [busy,setBusy]=useState(false)
 const [progress,setProgress]=useState('')
 const sessions=useRef(new Map<string,SecureSession>())
 const pendingBundles=useRef(new Map<string,PublicPreKeyBundle>())
 const transfers=useRef(new Map<string,Transfer>())
 const scroll=useRef<HTMLDivElement|null>(null)
 const membersRef=useRef<string[]>([])
 const verifiedRef=useRef<string[]>([])
 useEffect(()=>{membersRef.current=members},[members])
 useEffect(()=>{verifiedRef.current=verified},[verified])
 useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'})},[entries])

 const makeSession=useCallback(async(id:string)=>{
  if(!peer||id===localId||sessions.current.has(id))return
  const session=new SecureSession()
  try {
   const bundle=await session.initialize(localId)
   sessions.current.set(id,session)
   peer.sendGroupBundle(ROOM_ID,id,bundle)
   const pending=pendingBundles.current.get(id)
   if(pending){session.establish(id,pending);pendingBundles.current.delete(id);setReady(v=>v.includes(id)?v:[...v,id])}
  } catch(e) { session.close(); setStatus(e instanceof Error?e.message:'Could not initialize a group Signal session.') }
 },[peer,localId])

 const handleEvent=useCallback((event:GroupEvent)=>{
  if(event.roomId!==ROOM_ID)return
  if(event.type==='group-joined'||event.type==='group-created'){
   const ids=(event.members||[]).filter(id=>id!==localId)
   setMembers(ids)
   setStatus('CONNECTED · '+(ids.length+1)+' ONLINE')
   ids.forEach(id=>void makeSession(id))
  } else if(event.type==='group-member-joined'&&event.satelliteId){
   const id=event.satelliteId
   setMembers(v=>v.includes(id)?v:[...v,id])
   setStatus('MEMBER JOINED · '+id)
   void makeSession(id)
  } else if(event.type==='group-member-left'&&event.satelliteId){
   const id=event.satelliteId
   sessions.current.get(id)?.close();sessions.current.delete(id);pendingBundles.current.delete(id)
   setMembers(v=>v.filter(x=>x!==id));setReady(v=>v.filter(x=>x!==id));setVerified(v=>v.filter(x=>x!==id))
   setStatus('MEMBER LEFT · '+id)
  } else if(event.type==='group-key-bundle'&&event.from&&event.bundle){
   const session=sessions.current.get(event.from)
   if(!session){pendingBundles.current.set(event.from,event.bundle);void makeSession(event.from);return}
   try{session.establish(event.from,event.bundle);setReady(v=>v.includes(event.from!)?v:[...v,event.from!])}
   catch(e){setStatus(e instanceof Error?e.message:'Group key exchange failed.')}
  } else if(event.type==='group-packet'&&event.from&&event.packet){
   const session=sessions.current.get(event.from)
   if(!session){setStatus('Encrypted packet received before its peer session was ready.');return}
   try{
    const wire=JSON.parse(session.decrypt(event.packet)) as Wire
    const time=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    if(wire.kind==='text')setEntries(v=>[...v,{id:Date.now()+Math.random(),sender:event.from!,text:wire.text,time,mine:false}])
    else if(wire.kind==='image-start'){
     if(!wire.transferId||!Number.isInteger(wire.chunks)||wire.chunks<1||wire.chunks>48||!wire.mime.startsWith('image/'))throw Error('Invalid group image metadata')
     transfers.current.set(event.from+':'+wire.transferId,{fileName:wire.fileName,mime:wire.mime,chunks:wire.chunks,parts:new Array(wire.chunks),received:0})
     setProgress('Receiving image from '+event.from)
    } else if(wire.kind==='image-chunk'){
     const t=transfers.current.get(event.from+':'+wire.transferId)
     if(!t||!Number.isInteger(wire.index)||wire.index<0||wire.index>=t.chunks||typeof wire.data!=='string')return
     if(t.parts[wire.index]!==undefined)return
     t.parts[wire.index]=wire.data;t.received++
     setProgress('Receiving '+t.fileName+' · '+Math.round(t.received/t.chunks*100)+'%')
     if(t.received===t.chunks){setEntries(v=>[...v,{id:Date.now()+Math.random(),sender:event.from!,text:'',time,mine:false,imageUrl:'data:'+t.mime+';base64,'+t.parts.join(''),fileName:t.fileName}]);transfers.current.delete(event.from+':'+wire.transferId);setProgress('')}
    }
   }catch{setStatus('An invalid group ciphertext or message was discarded.')}
  } else if(event.type==='error')setStatus(event.message||event.code||'GROUP ERROR')
 },[localId,makeSession])

 useEffect(()=>{registerHandler(handleEvent);return()=>registerHandler(null)},[handleEvent,registerHandler])
 useEffect(()=>{
  if(!online||!peer)return
  setStatus('JOINING PUBLIC ROOM…')
  try{peer.joinGroup(ROOM_ID)}catch(e){setStatus(e instanceof Error?e.message:'Could not join the public room.')}
 },[online,peer])
 useEffect(()=>()=>{sessions.current.forEach(s=>s.close());sessions.current.clear();pendingBundles.current.clear();transfers.current.clear()},[])

 const allReady=members.length>0&&members.every(id=>ready.includes(id)&&verified.includes(id))
 function sendWire(wire:Wire){
  if(!peer||!online)throw Error('Activate your Satellite ID first.')
  if(!members.length)throw Error('Waiting for other members to join.')
  const missing=members.filter(id=>!ready.includes(id)||!verified.includes(id))
  if(missing.length)throw Error('Establish and verify each member fingerprint before sending.')
  let sent=0
  for(const id of members){const session=sessions.current.get(id);if(!session)continue;peer.sendGroupPacket(ROOM_ID,id,session.encrypt(JSON.stringify(wire)));sent++}
  if(!sent)throw Error('No verified group recipients are ready.')
 }
 function sendText(){
  const text=draft.trim();if(!text)return
  try{sendWire({kind:'text',text});setEntries(v=>[...v,{id:Date.now()+Math.random(),sender:localId,text,time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),mine:true}]);setDraft('')}
  catch(e){setStatus(e instanceof Error?e.message:'Group send failed.')}
 }
 async function sendImage(file?:File){
  if(!file)return
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)){setStatus('Choose a JPEG, PNG, WebP or GIF image.');return}
  if(file.size>32*1024){setStatus('Global Room images are limited to 32 KB to stay within the signaling rate limit.');return}
  if(!allReady){setStatus('Every current member must establish and verify a Signal fingerprint first.');return}
  setBusy(true)
  try{
   const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(Error('Could not read image.'));reader.readAsDataURL(file)})
   const size=6000,parts=Array.from({length:Math.ceil(data.length/size)},(_,i)=>data.slice(i*size,(i+1)*size)),transferId=crypto.randomUUID()
   sendWire({kind:'image-start',transferId,fileName:file.name.slice(0,120),mime:file.type,chunks:parts.length})
   for(let i=0;i<parts.length;i++){sendWire({kind:'image-chunk',transferId,index:i,data:parts[i]});setProgress('Sending '+file.name+' · '+Math.round((i+1)/parts.length*100)+'%')}
   setEntries(v=>[...v,{id:Date.now()+Math.random(),sender:localId,text:'',time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),mine:true,imageUrl:'data:'+file.type+';base64,'+data,fileName:file.name}]);setProgress('')
  }catch(e){setStatus(e instanceof Error?e.message:'Group image transfer failed.');setProgress('')}
  finally{setBusy(false)}
 }
 function leave(){try{peer?.leaveGroup(ROOM_ID)}catch{}sessions.current.forEach(s=>s.close());sessions.current.clear();setMembers([]);setReady([]);setVerified([]);setEntries([]);setStatus('LEFT PUBLIC ROOM')}
 return <section className="global-room">
  <div className="global-room-head"><div><span className="section-index">03 / OPEN NETWORK</span><h2><Radio size={19}/> GLOBAL ROOM</h2><p>PUBLIC ADDRESS · {ROOM_ID}</p></div><span className={online?'state-mark good':'state-mark pending'}>{online?'LIVE LINK':'OFFLINE'}</span></div>
  <div className="global-room-meta"><span><Users size={13}/> {members.length+ (online?1:0)} ONLINE</span><span>{status}</span></div>
  {!online?<div className="global-room-offline"><AlertCircle size={16}/> Activate your Satellite ID to enter the public room. Your ID remains visible to other room members.</div>:<>
   <div className="global-roster"><div className="roster-title">MEMBER FINGERPRINTS · VERIFY OUT OF BAND</div>{members.length===0?<small>Waiting for other people to join…</small>:members.map(id=><div className="roster-member" key={id}><div><strong>{id}</strong><small>{ready.includes(id)?'SIGNAL SESSION ESTABLISHED':'NEGOTIATING SIGNAL SESSION'}</small><small className="roster-fingerprint">{sessions.current.get(id)?.remotePublicKeyFingerprint?.match(/.{1,4}/g)?.join(' ')||'FINGERPRINT PENDING'}</small></div><label><input type="checkbox" checked={verified.includes(id)} disabled={!ready.includes(id)} onChange={e=>setVerified(v=>e.target.checked?[...v,id]:v.filter(x=>x!==id))}/> VERIFIED</label></div>)}</div>
   <div className="global-messages">{entries.length===0?<div className="global-empty">PUBLIC CHANNEL READY<br/><small>Messages are encrypted separately for every online member. No history is stored.</small></div>:entries.map(m=><article className={m.mine?'global-message mine':'global-message'} key={m.id}><small>{m.mine?'YOU · ':''}{m.sender} · {m.time}</small>{m.imageUrl?<><img src={m.imageUrl} alt={m.fileName||'Encrypted image'}/><a href={m.imageUrl} download={m.fileName||'chromedisk-image'}>DOWNLOAD IMAGE ↓</a></>:<p>{m.text}</p>}</article>)}</div>
   {progress&&<div className="global-progress">{progress}</div>}
   <form className="global-compose" onSubmit={e=>{e.preventDefault();sendText()}}><label title="Send encrypted image"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={!allReady||busy} onChange={e=>{const f=e.target.files?.[0];if(f)void sendImage(f);e.currentTarget.value=''}}/><ImageIcon size={16}/></label><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Message everyone online…" maxLength={4000}/><button type="submit" disabled={!draft.trim()||!allReady}><Send size={16}/></button></form>
   <p className="global-warning"><LockKeyhole size={13}/> Messages are delivered only to currently connected members. Verify each fingerprint independently. New members cannot read earlier messages.</p>
   <button className="global-leave" onClick={leave}>LEAVE GLOBAL ROOM</button>
  </>}
 </section>
}
