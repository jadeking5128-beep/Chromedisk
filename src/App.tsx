import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Copy, LockKeyhole, Radio, RefreshCw, Shield, Signal, X, Send, Power, Phone, PhoneOff } from 'lucide-react'
import { createSatelliteId, isValidSatelliteId } from './lib/satellite-id'
import { SecureSession, type PublicPreKeyBundle } from './lib/secure-session'
import { PeerClient } from './lib/peer-client'

const SIGNALING_URL = 'wss://chromedisk-signaling.onrender.com/signal'
type Notice = { kind:'ok'|'error'; text:string } | null
type ChatMessage = { id:number; mine:boolean; text:string; time:string }

export default function App(){
 const [satelliteId,setSatelliteId]=useState(()=>createSatelliteId()),[peerId,setPeerId]=useState(''),[remoteId,setRemoteId]=useState('')
 const [notice,setNotice]=useState<Notice>(null),[activePanel,setActivePanel]=useState<'identity'|'connect'>('identity'),[copied,setCopied]=useState(false)
 const [networkState,setNetworkState]=useState('OFFLINE'),[online,setOnline]=useState(false),[pending,setPending]=useState(false),[secureReady,setSecureReady]=useState(false)
 const [messages,setMessages]=useState<ChatMessage[]>([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false)
 const secureRef=useRef<SecureSession|null>(null),peerRef=useRef<PeerClient|null>(null),scrollRef=useRef<HTMLDivElement|null>(null)
 const normalizedPeer=useMemo(()=>peerId.toUpperCase().trim(),[peerId]),connected=networkState==='PEER CONNECTED'
 useEffect(()=>{secureRef.current=new SecureSession();return()=>{peerRef.current?.close();secureRef.current?.close()}},[])
 useEffect(()=>{scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight,behavior:'smooth'})},[messages])
 async function goOnline(){
  if(online||busy)return;setBusy(true)
  try{
   const secure=secureRef.current!,bundle:PublicPreKeyBundle=await secure.initialize(satelliteId)
   const peer=new PeerClient({
    onState:s=>{setNetworkState(s);if(s==='PEER DISCONNECTED'||s==='DISCONNECTED')setSecureReady(false);if(s==='SIGNALING DISCONNECTED'){setOnline(false);setSecureReady(false);secure.close();secureRef.current=new SecureSession();setNotice({kind:'error',text:'Signaling connection closed. Reactivate your temporary address to reconnect.'})}},
    onData:p=>{try{const text=secure.decrypt(p);setMessages(prev=>[...prev,{id:Date.now()+Math.random(),mine:false,text,time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}])}catch{setNotice({kind:'error',text:'Incoming packet could not be decrypted and was discarded.'})}},
    onEvent:m=>{
     if(m.type==='key-bundle'&&m.from&&m.bundle){try{secure.establish(m.from,m.bundle);setRemoteId(m.from);setSecureReady(true)}catch(e){setNotice({kind:'error',text:e instanceof Error?e.message:'Signal session setup failed.'})}}
     if(m.type==='connect'&&m.from){setRemoteId(m.from);setPending(true);setActivePanel('connect');setNotice({kind:'ok',text:'Incoming peer request. Accept only if you recognize the person who shared the ID.'})}
     if(m.type==='error')setNotice({kind:'error',text:m.message||m.code||'Signaling error'})
    }
   })
   peerRef.current=peer;await peer.start(SIGNALING_URL,satelliteId,bundle);setOnline(true);setNetworkState('WAITING FOR PEER')
   setNotice({kind:'ok',text:'Temporary address is online. Keep this tab open to receive a connection.'})
  }catch(e){peerRef.current?.close();peerRef.current=null;secureRef.current?.close();secureRef.current=new SecureSession();setNotice({kind:'error',text:e instanceof Error?e.message:'Could not activate temporary address.'});setNetworkState('OFFLINE');setOnline(false)}
  finally{setBusy(false)}
 }
 function requestPeer(){
  if(!isValidSatelliteId(normalizedPeer)){setNotice({kind:'error',text:'Enter a valid Chromedisk Satellite ID.'});return}
  if(!online||!peerRef.current){setNotice({kind:'error',text:'Activate your temporary address first.'});return}
  if(normalizedPeer.replace(/-/g,'')===satelliteId.replace(/-/g,'')){setNotice({kind:'error',text:'You cannot connect to your own Satellite ID.'});return}
  try{peerRef.current.request(normalizedPeer);setRemoteId(normalizedPeer);setNetworkState('REQUEST SENT');setNotice({kind:'ok',text:'Request sent. Waiting for peer acceptance.'})}
  catch(e){setNotice({kind:'error',text:e instanceof Error?e.message:'Could not send request.'})}
 }
 async function acceptPeer(){try{setPending(false);await peerRef.current?.accept();setNotice({kind:'ok',text:'Connection offer sent. Negotiating direct peer channel.'})}catch(e){setPending(true);setNotice({kind:'error',text:e instanceof Error?e.message:'Could not accept connection.'})}}
 function sendMessage(){const text=draft.trim();if(!text)return;if(!connected||!secureReady||!peerRef.current){setNotice({kind:'error',text:'Signal session and peer channel are not both ready.'});return}try{peerRef.current.send(secureRef.current!.encrypt(text));setMessages(p=>[...p,{id:Date.now()+Math.random(),mine:true,text,time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}]);setDraft('')}catch(e){setNotice({kind:'error',text:e instanceof Error?e.message:'Message encryption or delivery failed.'})}}
 function endSession(){peerRef.current?.close();peerRef.current=null;secureRef.current?.close();secureRef.current=new SecureSession();setOnline(false);setRemoteId('');setPeerId('');setPending(false);setSecureReady(false);setMessages([]);setNetworkState('OFFLINE');setNotice({kind:'ok',text:'Session ended. In-memory cryptographic state cleared.'})}
 async function copyId(){try{await navigator.clipboard.writeText(satelliteId);setCopied(true);setNotice({kind:'ok',text:'Satellite ID copied.'});window.setTimeout(()=>setCopied(false),1600)}catch{setNotice({kind:'error',text:'Clipboard access unavailable.'})}}
 function rotateId(){if(online){setNotice({kind:'error',text:'End the online session before rotating your ID.'});return}setSatelliteId(createSatelliteId())}
 return <main className="shell">
  <header className="topbar"><a className="brand" href="/" aria-label="Chromedisk home"><span className="brand-mark"><span/></span><span>CHROMEDISK</span></a><div className="top-meta"><span className="live-dot"/>{online?'TEMPORARY ADDRESS ONLINE':'PRIVATE LINK'}<span className="meta-divider"/>BUILD 02</div><button className="icon-button" aria-label="Dismiss notice" onClick={()=>setNotice(null)}><X size={16}/></button></header>
  <section className="hero"><div className="eyebrow"><span className="eyebrow-line"/> PRIVATE COMMUNICATION NETWORK</div><h1>Connection<br/><em>without</em> identity.</h1><p className="hero-copy">A direct, temporary channel between devices.<br/>No account. No inbox. No stored conversation.</p><div className="hero-status"><span className="status-ring"><Radio size={15}/></span><span>{networkState}</span><span className="status-separator">/</span><span className="muted">{online?'ADDRESS REGISTERED IN MEMORY':'AWAITING ACTIVATION'}</span></div></section>
  <section className="workspace"><nav className="panel-tabs" aria-label="Connection options"><button className={activePanel==='identity'?'tab active':'tab'} onClick={()=>setActivePanel('identity')}><ArrowUpRight size={15}/> YOUR SATELLITE ID</button><button className={activePanel==='connect'?'tab active':'tab'} onClick={()=>setActivePanel('connect')}><ArrowDownLeft size={15}/> CONNECT TO PEER</button></nav>
   {activePanel==='identity'?<section className="identity-panel"><div className="panel-heading"><div><span className="section-index">01 / LOCAL IDENTITY</span><h2>Your address in the network.</h2></div><span className="temporary-tag">TEMPORARY</span></div>
    <div className="id-card"><div className="id-card-top"><span>CHROMEDISK SATELLITE ADDRESS</span><span className="id-state"><span className="live-dot"/>{online?'ONLINE · VOLATILE':'GENERATED LOCALLY'}</span></div><div className="satellite-id">{satelliteId}</div><div className="id-card-bottom"><span>Share this ID with one peer to initiate a connection.</span><button className="copy-button" onClick={copyId}>{copied?<Check size={14}/>:<Copy size={14}/>}{copied?'COPIED':'COPY ID'}</button></div></div>
    <div className="action-row">{!online?<button className="primary-button" disabled={busy} onClick={goOnline}><Power size={15}/>{busy?'INITIALIZING…':'ACTIVATE TEMPORARY ADDRESS'}<ChevronRight size={16}/></button>:<button className="secondary-button" onClick={endSession}><PhoneOff size={14}/> END TEMPORARY SESSION</button>}<button className="secondary-button" disabled={online} onClick={rotateId}><RefreshCw size={14}/> ROTATE ID</button></div>
    <p className="micro-note"><LockKeyhole size={13}/> Satellite ID is an address, not an encryption key. Keep this tab open while online.</p>
    <div className="signal-runtime"><div className="signal-runtime-copy"><span className="section-index">LOCAL SIGNAL PROTOCOL</span><strong>{secureReady?'PRE-KEY SESSION ESTABLISHED':online?'IDENTITY AND PRE-KEYS IN MEMORY':'NOT INITIALIZED'}</strong><small>{secureRef.current?.publicKeyFingerprint?'IDENTITY PUBLIC KEY · '+secureRef.current.publicKeyFingerprint.slice(0,24)+'…':'Private identity and protocol state are memory-only.'}</small></div><span className={secureReady?'state-mark good':'state-mark pending'}>{secureReady?'READY':'PENDING'}</span></div>
   </section>:<section className="connect-panel"><div className="panel-heading"><div><span className="section-index">02 / PEER DISCOVERY</span><h2>{pending?'Incoming connection.':'Enter a Satellite ID.'}</h2></div><span className="temporary-tag">{online?'ONLINE':'OFFLINE'}</span></div>
    {pending?<><p className="incoming-peer">Connection request from <strong>{remoteId}</strong></p><button className="primary-button connect-button" onClick={acceptPeer}><Phone size={15}/> ACCEPT & CONNECT <ChevronRight size={16}/></button><button className="secondary-button" onClick={()=>{setPending(false);setNotice({kind:'ok',text:'Incoming request ignored.'})}}>IGNORE REQUEST</button></>:<><label className="field-label" htmlFor="peer-id">RECIPIENT SATELLITE ADDRESS</label><div className="peer-input-wrap"><Signal size={17}/><input id="peer-id" value={peerId} onChange={e=>setPeerId(e.target.value)} placeholder="CD-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false}/><button onClick={()=>setPeerId('')} aria-label="Clear Satellite ID"><X size={15}/></button></div><button className="primary-button connect-button" onClick={requestPeer}>REQUEST CONNECTION <ChevronRight size={16}/></button></>}
    <p className="micro-note"><Shield size={13}/> Both devices must be online. No offline delivery or message history.</p></section>}
  </section>
  {connected&&<section className="chat-panel"><div className="chat-head"><div><span className="section-index">LIVE PEER CHANNEL</span><h2>{remoteId}</h2><small className="fingerprint-line">REMOTE IDENTITY · {secureRef.current?.remotePublicKeyFingerprint?.match(/.{1,4}/g)?.join(" ") || "PENDING"}</small></div><span className="state-mark good">PEER CONNECTED</span></div><div className="chat-messages" ref={scrollRef}>{messages.length===0&&<div className="empty-chat">DIRECT CHANNEL ESTABLISHED<br/><span>Waiting for the first encrypted message.</span></div>}{messages.map(m=><div key={m.id} className={m.mine?'message mine':'message'}><p>{m.text}</p><small>{m.time}{m.mine?' · SENT':''}</small></div>)}</div><form className="chat-compose" onSubmit={e=>{e.preventDefault();sendMessage()}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={4000}/><button type="submit" aria-label="Send encrypted message" disabled={!draft.trim()}><Send size={16}/></button></form><p className="micro-note"><LockKeyhole size={13}/> Messages use the experimental libsignal WASM adapter over a direct WebRTC data channel. Verify peer identity fingerprints independently.</p></section>}
  <section className="architecture"><div className="architecture-title"><span className="section-index">SYSTEM STATUS</span><span className="muted">PHASE 02 · EXPERIMENTAL</span></div><div className="status-grid"><div className="status-item"><span className="status-icon"><Activity size={15}/></span><div><strong>IDENTITY GENERATION</strong><small>LOCAL · MEMORY ONLY</small></div><span className="state-mark good">READY</span></div><div className="status-item"><span className="status-icon"><LockKeyhole size={15}/></span><div><strong>SIGNAL PROTOCOL</strong><small>LIBSIGNAL WASM · EXPERIMENTAL ADAPTER</small></div><span className={secureReady?'state-mark good':'state-mark pending'}>{secureReady?'SESSION':'PENDING'}</span></div><div className="status-item"><span className="status-icon"><Radio size={15}/></span><div><strong>PEER TRANSPORT</strong><small>RENDER SIGNALING + WEBRTC</small></div><span className={connected?'state-mark good':'state-mark pending'}>{connected?'CONNECTED':online?'ONLINE':'OFFLINE'}</span></div></div></section>
  <footer className="footer"><span>CHROMEDISK © 2026</span><span>NO ACCOUNTS <i/> NO MESSAGE ARCHIVE <i/> NO PERSISTENT IDENTITY</span><span className="footer-version">CD / 02</span></footer>
  {notice&&<div className={notice.kind==='ok'?'notice success':'notice'} role="status"><span>{notice.kind==='ok'?<Check size={15}/>:<Activity size={15}/>}</span>{notice.text}<button onClick={()=>setNotice(null)} aria-label="Dismiss"><X size={14}/></button></div>}
 </main>
}
