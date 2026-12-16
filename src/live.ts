import {useEffect,useRef,useState} from 'react';
// One socket per tab; listeners fetch authenticated snapshots, never trust event payloads.
const listeners=new Set<()=>void>();const states=new Set<(v:boolean)=>void>();
let socket:WebSocket|null=null,connected=false,timer:number|undefined,ping:number|undefined,delay=500;
function status(v:boolean){connected=v;states.forEach(fn=>fn(v))}
function emit(){listeners.forEach(fn=>fn())}
function start(){
 if(socket||!listeners.size)return;const token=sessionStorage.getItem('clinic-development-token');
 const url=new URL('/api/live',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
 const enc=btoa(String.fromCharCode(...new TextEncoder().encode(token||''))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const ws=new WebSocket(url,token?['clinic-v1','auth.'+enc]:['clinic-v1']);socket=ws;let last=Date.now();
 ws.onmessage=e=>{last=Date.now();if(e.data==='ready'){delay=500;status(true);emit()}else if(e.data==='changed')emit()};
 ws.onopen=()=>{ping=window.setInterval(()=>{if(Date.now()-last>60000){ws.close();return}if(ws.readyState===WebSocket.OPEN)ws.send('ping')},20000)};
 ws.onerror=()=>ws.close();
 ws.onclose=()=>{if(socket!==ws)return;socket=null;clearInterval(ping);status(false);if(listeners.size){timer=window.setTimeout(start,delay);delay=Math.min(15000,delay*2)}};
}
function stop(){clearTimeout(timer);clearInterval(ping);const s=socket;socket=null;s?.close();status(false);delay=500}
export function useLive(refresh:()=>void){
 const fn=useRef(refresh);fn.current=refresh;const [live,setLive]=useState(connected);
 useEffect(()=>{const listener=()=>fn.current();listeners.add(listener);states.add(setLive);setLive(connected);start();const wake=()=>{if(document.visibilityState==='visible'){listener();start()}};document.addEventListener('visibilitychange',wake);return()=>{listeners.delete(listener);states.delete(setLive);document.removeEventListener('visibilitychange',wake);if(!listeners.size)stop()}},[]);
 return live;
}
