import type { EncryptedPacket, PublicPreKeyBundle } from './secure-session'
type Message={type:string;from?:string;targetId?:string;bundle?:PublicPreKeyBundle;packet?:EncryptedPacket;sdp?:string;candidate?:RTCIceCandidateInit;code?:string;message?:string;roomId?:string;members?:string[];satelliteId?:string;maxMembers?:number}
type Hooks={onEvent:(m:Message)=>void;onData:(p:EncryptedPacket)=>void;onState:(s:string)=>void}
export class PeerClient{
 private socket:WebSocket|null=null;private pc:RTCPeerConnection|null=null;private channel:RTCDataChannel|null=null;private remoteId='';private bundle:PublicPreKeyBundle|null=null;private hooks:Hooks;private queuedIce:RTCIceCandidateInit[]=[];
 constructor(hooks:Hooks){this.hooks=hooks}
 private sendSignal(type:string,extra:Record<string,unknown>={}){if(!this.socket||this.socket.readyState!==WebSocket.OPEN)throw Error('Signaling socket is not connected');this.socket.send(JSON.stringify({type,...extra}))}
 async start(url:string,localId:string,bundle:PublicPreKeyBundle){
  this.bundle=bundle;
  await new Promise<void>((resolve,reject)=>{const ws=new WebSocket(url);this.socket=ws;const timeout=window.setTimeout(()=>reject(Error('Signaling connection timed out.')),20000);
   ws.onopen=()=>{this.hooks.onState('SIGNALING CONNECTED');this.sendSignal('join',{satelliteId:localId})};
   ws.onerror=()=>{window.clearTimeout(timeout);reject(Error('Could not connect to the signaling service.'))};
   ws.onclose=()=>this.hooks.onState('SIGNALING DISCONNECTED');
   ws.onmessage=e=>{let m:Message;try{m=JSON.parse(String(e.data))}catch{return}if(m.type==='joined'){window.clearTimeout(timeout);resolve();return}this.handle(m).catch(err=>this.hooks.onEvent({type:'error',message:err instanceof Error?err.message:'Peer transport failed'}))};
  });
 }
 request(remoteId:string){this.remoteId=remoteId.replace(/[^A-Z0-9]/g,'');if(!this.bundle)throw Error('Local pre-key bundle is unavailable');this.sendSignal('key-bundle',{targetId:this.remoteId,bundle:this.bundle});this.sendSignal('connect',{targetId:this.remoteId})}
 createGroup(roomId:string){this.sendSignal('group-create',{roomId})}
 joinGroup(roomId:string){this.sendSignal('group-join',{roomId})}
 leaveGroup(roomId:string){this.sendSignal('group-leave',{roomId})}
 sendGroupPacket(roomId:string,targetId:string,packet:EncryptedPacket){this.sendSignal('group-packet',{roomId,targetId,packet})}
 sendGroupBundle(roomId:string,targetId:string,bundle:PublicPreKeyBundle){this.sendSignal('group-key-bundle',{roomId,targetId,bundle})}
 private async handle(m:Message){
  if(m.type==='offer'&&m.sdp){await this.ensurePeer(false);await this.pc!.setRemoteDescription({type:'offer',sdp:m.sdp});for(const c of this.queuedIce.splice(0))await this.pc!.addIceCandidate(c);const a=await this.pc!.createAnswer();await this.pc!.setLocalDescription(a);this.sendSignal('answer',{targetId:m.from,sdp:a.sdp})}
  else if(m.type==='answer'&&m.sdp&&this.pc){await this.pc.setRemoteDescription({type:'answer',sdp:m.sdp});for(const c of this.queuedIce.splice(0))await this.pc.addIceCandidate(c)}
  else if(m.type==='ice-candidate'&&m.candidate){if(this.pc?.remoteDescription)await this.pc.addIceCandidate(m.candidate);else this.queuedIce.push(m.candidate)}
  else if(m.type==='encrypted-packet'&&m.packet){this.hooks.onData(m.packet)}
  else if(m.type.startsWith('group-')){this.hooks.onEvent(m)}
  else if(m.type==='key-bundle'&&m.from){this.remoteId=m.from;this.hooks.onEvent(m)}
  else if(m.type==='connect'&&m.from){this.remoteId=m.from;this.hooks.onEvent(m)}
  else if(m.type==='error'||m.type==='reject'){this.hooks.onEvent(m)}
 }
 async accept(){if(!this.bundle||!this.remoteId)throw Error('No incoming peer request is pending');this.sendSignal('key-bundle',{targetId:this.remoteId,bundle:this.bundle});await this.ensurePeer(true);const offer=await this.pc!.createOffer();await this.pc!.setLocalDescription(offer);this.sendSignal('offer',{targetId:this.remoteId,sdp:offer.sdp});this.hooks.onState('PEER ACCEPTED')}
 private async ensurePeer(createChannel:boolean){if(this.pc)return;const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});this.pc=pc;pc.onicecandidate=e=>{if(e.candidate)this.sendSignal('ice-candidate',{targetId:this.remoteId,candidate:e.candidate.toJSON()})};pc.onconnectionstatechange=()=>this.hooks.onState(pc.connectionState.toUpperCase());pc.ondatachannel=e=>this.attach(e.channel);if(createChannel)this.attach(pc.createDataChannel('chromedisk-signal',{ordered:true}))}
 private attach(ch:RTCDataChannel){this.channel=ch;ch.onopen=()=>this.hooks.onState('PEER CONNECTED');ch.onclose=()=>this.hooks.onState('PEER DISCONNECTED');ch.onerror=()=>this.hooks.onState('DATA CHANNEL ERROR');ch.onmessage=e=>{try{const p=JSON.parse(String(e.data)) as EncryptedPacket;if(typeof p.type==='number'&&typeof p.data==='string')this.hooks.onData(p)}catch{}}}
 send(packet:EncryptedPacket){if(this.channel?.readyState==='open'){this.channel.send(JSON.stringify(packet));return}if(this.socket?.readyState===WebSocket.OPEN){this.sendSignal('encrypted-packet',{targetId:this.remoteId,packet});return}throw Error('No peer transport is available.')}
 close(){this.channel?.close();this.pc?.close();this.socket?.close(1000,'temporary session closed');this.channel=null;this.pc=null;this.socket=null;this.queuedIce=[];this.hooks.onState('DISCONNECTED')}
}