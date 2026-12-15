export class LiveHub{
 constructor(private state:DurableObjectState){}
 async fetch(req:Request){
 const path=new URL(req.url).pathname;
 if(path==='/notify'&&req.method==='POST'){for(const ws of this.state.getWebSockets()){try{const expires=ws.deserializeAttachment() as number;if(expires<Date.now()){ws.close(1000,'Reconnect');continue}ws.send('changed')}catch{try{ws.close(1011,'Reconnect')}catch{}}}return new Response('ok')}
 if(path!=='/connect'||req.headers.get('Upgrade')!=='websocket')return new Response('Not found',{status:404});
 if(this.state.getWebSockets().length>=200)return new Response('Connection limit',{status:429});
 const pair=new WebSocketPair(),client=pair[0],server=pair[1];this.state.acceptWebSocket(server);server.serializeAttachment(Date.now()+15*60000);server.send('ready');
 return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'clinic-v1'}});
 }
 webSocketMessage(ws:WebSocket,message:string|ArrayBuffer){if(message==='ping'){if((ws.deserializeAttachment() as number)<Date.now())ws.close(1000,'Reconnect');else ws.send('pong')}else ws.close(1008,'Read only')}
 webSocketClose(ws:WebSocket,code:number){try{ws.close(code===1006?1000:code,'Closed')}catch{}}
 webSocketError(ws:WebSocket){try{ws.close(1011,'Reconnect')}catch{}}
}
export async function notifyLive(ns:DurableObjectNamespace,h:string){try{await ns.get(ns.idFromName(h)).fetch('https://internal/notify',{method:'POST'})}catch{console.warn('Live notification unavailable')}}
