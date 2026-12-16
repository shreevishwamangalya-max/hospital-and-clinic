export class LiveHub{
 constructor(private state:DurableObjectState,private env:{DB:D1Database}){}
 async valid(ws:WebSocket){const a=ws.deserializeAttachment() as {expires:number;session:string};if(!a||a.expires<Date.now())return false;if(!a.session)return true;const t=Math.floor(Date.now()/1000);return !!await this.env.DB.prepare("SELECT s.id FROM staff_sessions s JOIN staff_accounts a ON a.id=s.staff_id AND a.hospital_id=s.hospital_id WHERE s.id=? AND s.revoked=0 AND s.expires>? AND s.last_seen>? AND a.state='active'").bind(a.session,t,t-1800).first()}
 async fetch(req:Request){
 const path=new URL(req.url).pathname;
 if(path==='/notify'&&req.method==='POST'){for(const ws of this.state.getWebSockets()){try{if(!await this.valid(ws)){ws.close(1000,'Reconnect');continue}ws.send('changed')}catch{try{ws.close(1011,'Reconnect')}catch{}}}return new Response('ok')}
 if(path!=='/connect'||req.headers.get('Upgrade')!=='websocket')return new Response('Not found',{status:404});
 if(this.state.getWebSockets().length>=200)return new Response('Connection limit',{status:429});
 const pair=new WebSocketPair(),client=pair[0],server=pair[1];this.state.acceptWebSocket(server);server.serializeAttachment({expires:Date.now()+15*60000,session:req.headers.get('X-Session-Id')||''});server.send('ready');
 return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'clinic-v1'}});
 }
 async webSocketMessage(ws:WebSocket,message:string|ArrayBuffer){if(message==='ping'){if(!await this.valid(ws))ws.close(1000,'Reconnect');else ws.send('pong')}else ws.close(1008,'Read only')}
 webSocketClose(ws:WebSocket,code:number){try{ws.close(code===1006?1000:code,'Closed')}catch{}}
 webSocketError(ws:WebSocket){try{ws.close(1011,'Reconnect')}catch{}}
}
export async function notifyLive(ns:DurableObjectNamespace,h:string){try{await ns.get(ns.idFromName(h)).fetch('https://internal/notify',{method:'POST'})}catch{console.warn('Live notification unavailable')}}
