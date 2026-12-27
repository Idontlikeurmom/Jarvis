import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const app=express();
const PORT=Number(process.env.JARVIS_PORT||2310);
const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
app.use(express.json({limit:'20mb'}));

const defaultRoots=['Desktop','Documents','Downloads'].map(n=>path.join(os.homedir(),n));
const configuredRoots=(process.env.FS_ALLOWED_ROOTS||'').split(',').map(s=>s.trim()).filter(Boolean);
const roots=(configuredRoots.length?configuredRoots:defaultRoots).map(p=>path.resolve(p));
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
function safePath(value){
 const target=path.resolve(value);
 const ok=roots.some(root=>{const rel=path.relative(root,target);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));});
 if(!ok){const e=new Error('That location is outside Jarvis allowed folders.');e.status=403;throw e;}
 return target;
}
app.get('/api/health',(_q,s)=>s.json({ok:true,city:process.env.JARVIS_CITY||null,port:PORT,integrations:{
 gemini:!!process.env.GEMINI_API_KEY,
 supabase:!!(process.env.JARVIS_SUPABASE_URL&&process.env.JARVIS_SUPABASE_PUBLIC_KEY&&process.env.JARVIS_SUPABASE_OWNER_ID),
 fishAudio:!!process.env.FISHAUDIO_API_KEY
},filesystemRoots:roots}));
app.get('/api/fs/roots',(_q,s)=>s.json({roots}));
app.get('/api/fs/list',route(async(q,s)=>{
 const dir=safePath(String(q.query.path||roots[0]));
 const items=await fs.readdir(dir,{withFileTypes:true});
 const entries=await Promise.all(items.map(async item=>{
  const full=path.join(dir,item.name);let stat;
  try{stat=await fs.stat(full);}catch{}
  return{name:item.name,path:full,kind:item.isDirectory()?'directory':'file',extension:item.isDirectory()?'':path.extname(item.name).slice(1).toLowerCase(),size:stat?.size??null};
 }));
 entries.sort((a,b)=>a.kind===b.kind?a.name.localeCompare(b.name):a.kind==='directory'?-1:1);
 s.json({path:dir,entries});
}));
app.post('/api/fs/open',route(async(q,s)=>{
 const target=safePath(String(q.body?.path||''));await fs.access(target);
 const cmd=process.platform==='win32'?'cmd':process.platform==='darwin'?'open':'xdg-open';
 const args=process.platform==='win32'?['/c','start','',target]:[target];
 const child=spawn(cmd,args,{detached:true,stdio:'ignore',windowsHide:true});child.unref();s.json({ok:true});
}));
app.get('/api/apps/list',(_q,s)=>{
 let allow={};try{allow=JSON.parse(process.env.APP_ALLOWLIST_JSON||'{}');}catch{}
 const apps=Object.entries(allow).filter(([name,exe])=>name.trim()&&typeof exe==='string'&&exe.trim()).map(([name])=>name).sort((a,b)=>a.localeCompare(b));
 s.json({apps});
});
app.post('/api/apps/open',(q,s)=>{
 let allow={};try{allow=JSON.parse(process.env.APP_ALLOWLIST_JSON||'{}');}catch{}
 const requested=String(q.body?.name||'').trim().toLowerCase();const match=Object.entries(allow).find(([name])=>name.trim().toLowerCase()===requested);const executable=match?.[1];
 if(typeof executable!=='string'||!executable)return s.status(403).json({error:'Application is not approved in APP_ALLOWLIST_JSON.'});
 const child=spawn(executable,[],{detached:true,stdio:'ignore',windowsHide:true});child.unref();s.json({ok:true});
});
app.post('/api/assistant/transcribe',route(async(q,s)=>{
 const audio=String(q.body?.audio||'');const mimeType=String(q.body?.mimeType||'audio/webm');
 if(!audio)return s.status(400).json({error:'Audio recording is empty.'});
 if(!process.env.GEMINI_API_KEY)return s.status(503).json({error:'Add your GEMINI_API_KEY to the local .env file to use voice transcription.'});
 const allowed=['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'];
 if(!allowed.some(type=>mimeType.toLowerCase().startsWith(type)))return s.status(415).json({error:'Unsupported recording format: '+mimeType});
 const bytes=Buffer.from(audio,'base64');
 if(!bytes.length)return s.status(400).json({error:'Audio recording could not be decoded.'});
 if(bytes.length>12*1024*1024)return s.status(413).json({error:'Recording is too large. Keep voice prompts under about 2 minutes.'});
 const model='gemini-2.5-flash';
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(process.env.GEMINI_API_KEY);
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:'Transcribe the spoken words in this audio accurately. Return only the transcription, with no commentary. If no intelligible speech is present, return an empty string.'},{inline_data:{mime_type:mimeType,data:bytes.toString('base64')}}]}],generationConfig:{temperature:0}})});
 const data=await response.json();if(!response.ok)return s.status(response.status).json({error:data?.error?.message||'Gemini audio transcription failed.'});
 const transcript=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim()||'';
 s.json({transcript});
}));
app.post('/api/assistant/chat',route(async(q,s)=>{
 const message=String(q.body?.message||'').trim();if(!message)return s.status(400).json({error:'Message is required.'});
 if(!process.env.GEMINI_API_KEY)return s.status(503).json({error:'Add your GEMINI_API_KEY to the local .env file.'});
 const model='gemini-2.5-flash';
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(process.env.GEMINI_API_KEY);
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:message}]}]})});
 const data=await response.json();if(!response.ok)return s.status(response.status).json({error:data?.error?.message||'Gemini request failed.'});
 s.json({text:data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||''});
}));
app.get('/api/tts/status',(_q,s)=>s.json({configured:!!process.env.FISHAUDIO_API_KEY,provider:'Fish Audio',model:'s3-pro'}));
app.post('/api/tts/speak',route(async(q,s)=>{
 const text=String(q.body?.text||'').trim();
 if(!text)return s.status(400).json({error:'Text is required.'});
 if(!process.env.FISHAUDIO_API_KEY)return s.status(503).json({error:'Add your FISHAUDIO_API_KEY to .env to enable speech.'});
 const response=await fetch('https://api.fish.audio/v1/tts',{
  method:'POST',
  headers:{Authorization:'Bearer '+process.env.FISHAUDIO_API_KEY,'Content-Type':'application/json','model':'s3-pro'},
  body:JSON.stringify({text,format:'mp3'})
 });
 if(!response.ok){const detail=await response.text();return s.status(response.status).json({error:detail||'Fish Audio speech generation failed.'});}
 s.setHeader('Content-Type',response.headers.get('content-type')||'audio/mpeg');
 s.setHeader('Cache-Control','no-store');
 s.send(Buffer.from(await response.arrayBuffer()));
}));
app.get('/api/location/config',(_q,s)=>s.json({city:process.env.JARVIS_CITY||null}));
app.get('/api/weather',route(async(_q,s)=>{
 const city=String(process.env.JARVIS_CITY||'').trim();if(!city)return s.status(503).json({error:'Set JARVIS_CITY in .env to enable local weather.'});
 const geo=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(city)+'&count=1&language=en&format=json');
 const gd=await geo.json();const place=gd.results?.[0];if(!place)return s.status(404).json({error:'Could not find JARVIS_CITY.'});
 const wr=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto');
 const wd=await wr.json();s.json({city:place.name,country:place.country,current:wd.current});
}));
app.get('/api/time',route(async(_q,s)=>{
 const city=String(process.env.JARVIS_CITY||'').trim();
 if(!city)return s.json({city:null,time:new Date().toLocaleTimeString(),timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
 const geo=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(city)+'&count=1&language=en&format=json');
 const data=await geo.json();const place=data.results?.[0];
 if(!place)return s.status(404).json({error:'Could not find JARVIS_CITY.'});
 const timeZone=place.timezone||'UTC';
 s.json({city:place.name,country:place.country,timeZone,time:new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())});
}));
app.use(express.static(path.join(projectRoot,'dist')));
app.get('*',(q,s,next)=>{if(q.path.startsWith('/api/'))return next();s.sendFile(path.join(projectRoot,'dist','index.html'),e=>{if(e)s.status(404).send('Run npm run build first.');});});
app.use((e,_q,s,_n)=>{console.error(e);s.status(e.status||500).json({error:e.message||'Unexpected server error.'});});
app.listen(PORT,'127.0.0.1',()=>console.log('J.A.R.V.I.S. listening at http://localhost:'+PORT));
