import type { EncryptedPacket, PublicPreKeyBundle } from './secure-session'

type SignalMessage = { type:string; from?:string; targetId?:string; bundle?:PublicPreKeyBundle; sdp?:string; candidate?:RTCIceCandidateInit; code?:string; message?:string }
type Callbacks = { onEvent:(event:SignalMessage)=>void; onData:(packet:EncryptedPacket)=>void; onState:(state:string)=>void }

export class PeerClient {
 private socket:WebSocket|null=null
 private pc:RTCPeerConnection|null=null
 private channel:RTCDataChannel|null=null
 private remoteId=''
 private localId=''
 private bundle:PublicPreKeyBundle|null=null
 private callbacks:Callbacks
 private pendingIce:RTCIceCandidateInit[]=[]
 constructor(callbacks:Callbacks){this.callbacks=callbacks}
 private emit(type:string,extra:Record<string,unknown>={}){if(!this.socket||this.socket.readyState!==WebSocket.OPEN)throw Error('Signaling socket is not connected');this.socket.send(JSON.stringify({type,...extra}))}
 async connect(serverUrl:string,localId:string,remoteId:string,bundle:PublicPreKeyBundle){
  this.localId=localId;this.remoteId=remoteId.replace(/[^A-Z0-9]/g,'');this.bundle=bundle;
  await new Promise<void>((resolve,reject)=>{
   const socket=new WebSocket(serverUrl);this.socket=socket;
   const timeout=window.setTimeout(()=>reject(new Error('Signaling connection timed out.')),15000);
   socket.onopen=()=>{this.callbacks.onState('SIGNALING CONNECTED');this.emit('join',{satelliteId:localId});};
   socket.onerror=()=>{window.clearTimeout(timeout);reject(new Error('Could not connect to the signaling service.'))};
   socket.onclose=()=>this.callbacks.onState('SIGNALING DISCONNECTED');
   socket.onmessage=event=>{
    let message:SignalMessage;try{message=JSON.parse(String(event.data))}catch{return}
    if(message.type==='joined'){window.clearTimeout(timeout);resolve();this.emit('key-bundle',{targetId:this.remoteId,bundle});this.emit('connect',{targetId:this.remoteId});return}
    this.handle(message).catch(error=>this.callbacks.onEvent({type:'error',message:error instanceof Error?error.message:'Peer connection error'}))
   };
  });
 }
 private async handle(m:SignalMessage){
  if(m.type==='offer'&&m.sdp){await this.ensurePeer(false);await this.pc!.setRemoteDescription({type:'offer',sdp:m.sdp});for(const c of this.pendingIce.splice(0))await this.pc!.addIceCandidate(c);const answer=await this.pc!.createAnswer();await this.pc!.setLocalDescription(answer);this.emit('answer',{targetId:m.from,sdp:answer.sdp});}
  else if(m.type==='answer'&&m.sdp&&this.pc){await this.pc.setRemoteDescription({type:'answer',sdp:m.sdp});for(const c of this.pendingIce.splice(0))await this.pc.addIceCandidate(c);}
  else if(m.type==='ice-candidate'&&m.candidate&&this.pc){if(this.pc.remoteDescription)await this.pc.addIceCandidate(m.candidate);else this.pendingIce.push(m.candidate)}
  else if(m.type==='key-bundle'||m.type==='connect'||m.type==='error'||m.type==='reject'){this.callbacks.onEvent(m)}
 }
 async accept(){
  if(!this.bundle)throw Error('Local pre-key bundle is not ready.');
  this.emit('key-bundle',{targetId:this.remoteId,bundle:this.bundle});
  await this.ensurePeer(true);
  const offer=await this.pc!.createOffer();await this.pc!.setLocalDescription(offer);
  this.emit('offer',{targetId:this.remoteId,sdp:offer.sdp});
 }
 private async ensurePeer(createChannel:boolean){
  if(this.pc)return;
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});this.pc=pc;
  pc.onicecandidate=event=>{if(event.candidate)this.emit('ice-candidate',{targetId:this.remoteId,candidate:event.candidate.toJSON()})};
  pc.onconnectionstatechange=()=>this.callbacks.onState(pc.connectionState.toUpperCase());
  pc.ondatachannel=event=>this.attachChannel(event.channel);
  if(createChannel)this.attachChannel(pc.createDataChannel('chromedisk-e2ee',{ordered:true}));
 }
 private attachChannel(channel:RTCDataChannel){
  this.channel=channel;channel.onopen=()=>this.callbacks.onState('PEER CONNECTED');
  channel.onclose=()=>this.callbacks.onState('PEER DISCONNECTED');
  channel.onerror=()=>this.callbacks.onState('DATA CHANNEL ERROR');
  channel.onmessage=event=>{try{const packet=JSON.parse(String(event.data)) as EncryptedPacket;if(typeof packet.type==='number'&&typeof packet.data==='string')this.callbacks.onData(packet)}catch{}};
 }
 send(packet:EncryptedPacket){if(!this.channel||this.channel.readyState!=='open')throw Error('Peer data channel is not open.');this.channel.send(JSON.stringify(packet))}
 close(){this.channel?.close();this.pc?.close();this.socket?.close(1000,'session ended');this.channel=null;this.pc=null;this.socket=null;this.pendingIce=[];this.callbacks.onState('DISCONNECTED')}
}
