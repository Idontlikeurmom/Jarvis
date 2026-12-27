import{useEffect,useRef,useState}from'react';
import*as THREE from'three';
import{Activity,AudioLines,ChevronLeft,Folder,FolderOpen,Mic,MicOff,Plus,Send,Settings2,Sparkles,CloudSun,Clock3,X,File}from'lucide-react';
function Galaxy({entries,onEnter,onOpen}){
 const mount=useRef(null),video=useRef(null),control=useRef({}),[gestureOn,setGestureOn]=useState(false),[gestureStatus,setGestureStatus]=useState('Camera off'),[handPoses,setHandPoses]=useState([]),[pinchStates,setPinchStates]=useState([]),[pointedName,setPointedName]=useState('');
 useEffect(()=>{
  if(!mount.current)return;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#050914');
  const camera=new THREE.PerspectiveCamera(52,mount.current.clientWidth/mount.current.clientHeight,.1,500);camera.position.z=17;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(mount.current.clientWidth,mount.current.clientHeight);mount.current.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0x9bbcff,1.35));const light=new THREE.PointLight(0x38bfff,48,55);light.position.set(1,2,8);scene.add(light);
  const group=new THREE.Group();scene.add(group);const nodes=[];
  const count=Math.max(entries.length,1);
  entries.forEach((entry,i)=>{const a=i/count*Math.PI*2,r=4+(i%3)*.35,x=Math.cos(a)*r,y=Math.sin(a)*r*.72,col=entry.kind==='directory'?0x43caff:0xa8bdd2;
   const mesh=new THREE.Mesh(new THREE.SphereGeometry(entry.kind==='directory'?.56:.29,28,20),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.42,metalness:.5,roughness:.27}));mesh.position.set(x,y,0);mesh.userData.entry=entry;mesh.userData.baseGlow=.42;group.add(mesh);nodes.push(mesh);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(entry.kind==='directory'?.78:.43,.014,8,56),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.58}));ring.position.copy(mesh.position);group.add(ring);
   group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(x,y,0)]),new THREE.LineBasicMaterial({color:0x17658c,transparent:true,opacity:.48})));
  });
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,3),new THREE.MeshStandardMaterial({color:0x0b3651,emissive:0x0876a5,emissiveIntensity:1.35,metalness:.6,roughness:.2}));group.add(core);
  const stars=new THREE.BufferGeometry(),positions=[];for(let i=0;i<420;i++){positions.push((Math.random()-.5)*24,(Math.random()-.5)*15,(Math.random()-.5)*9)}stars.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0x72cfff,size:.025,transparent:true,opacity:.65})));
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  const dbl=e=>{const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height*2-1));ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(nodes)[0]?.object?.userData.entry;if(hit)hit.kind==='directory'?onEnter(hit.path):onOpen(hit.path)};
  renderer.domElement.addEventListener('dblclick',dbl);
  let drag=false,last=[0,0];const down=e=>{drag=true;last=[e.clientX,e.clientY]},up=()=>drag=false,move=e=>{if(drag){group.rotation.y+=(e.clientX-last[0])*.004;group.rotation.x+=(e.clientY-last[1])*.004;last=[e.clientX,e.clientY]}};
  const wheel=e=>camera.position.z=THREE.MathUtils.clamp(camera.position.z+e.deltaY*.012,7,32);
  renderer.domElement.addEventListener('pointerdown',down);window.addEventListener('pointerup',up);window.addEventListener('pointermove',move);renderer.domElement.addEventListener('wheel',wheel,{passive:true});
  control.current={group,camera,renderer,nodes,ray,pointer,onEnter,onOpen};
  let frame;const animate=()=>{frame=requestAnimationFrame(animate);group.rotation.z+=.00035;core.rotation.y+=.002;core.rotation.x+=.001;core.scale.setScalar(1+Math.sin(performance.now()*.001)*.035);renderer.render(scene,camera)};animate();
  const resize=()=>{if(!mount.current)return;camera.aspect=mount.current.clientWidth/mount.current.clientHeight;camera.updateProjectionMatrix();renderer.setSize(mount.current.clientWidth,mount.current.clientHeight)};window.addEventListener('resize',resize);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('pointerup',up);window.removeEventListener('pointermove',move);renderer.domElement.removeEventListener('dblclick',dbl);renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('wheel',wheel);renderer.dispose();mount.current?.removeChild(renderer.domElement);control.current={}};
 },[entries,onEnter,onOpen]);
 useEffect(()=>{
  if(!gestureOn)return;let stream=null,detector=null,frame=0,lastTime=0,lastNavPoint=null,wasPinching=false,hovered=null,stopped=false;
  async function start(){try{
   setGestureStatus('Requesting camera…');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
   if(stopped){stream.getTracks().forEach(t=>t.stop());return}
   if(video.current){video.current.srcObject=stream;await video.current.play()}
   const vision=await import('@mediapipe/tasks-vision');
   const fileset=await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm');
   const modelAssetPath='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
   const options={baseOptions:{modelAssetPath},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5};
   try{detector=await vision.HandLandmarker.createFromOptions(fileset,{...options,baseOptions:{...options.baseOptions,delegate:'GPU'}})}catch(gpuError){console.warn('Jarvis hand tracker: GPU unavailable, falling back to CPU.',gpuError);detector=await vision.HandLandmarker.createFromOptions(fileset,{...options,baseOptions:{...options.baseOptions,delegate:'CPU'}})}
   setGestureStatus('HAND TRACKER READY · SHOW BOTH HANDS');
   const loop=now=>{
    if(stopped)return;frame=requestAnimationFrame(loop);
    if(!video.current||video.current.readyState<2||now-lastTime<32)return;lastTime=now;
    let result;
    try{result=detector.detectForVideo(video.current,now)}catch(detectError){console.error('Jarvis hand detection failed:',detectError);setGestureStatus('HAND TRACKING ERROR · CHECK CONSOLE');return}
    const hands=result.landmarks||[],labels=result.handednesses||result.handedness||[],ctrl=control.current;
    if(!hands.length||!ctrl.group){lastNavPoint=null;wasPinching=false;if(hovered){hovered.material.emissiveIntensity=hovered.userData.baseGlow??.42;hovered.scale.setScalar(1);hovered=null}setPointedName('');setHandPoses([]);setPinchStates([]);setGestureStatus('SHOW YOUR HANDS IN FRONT OF THE CAMERA');return}
    const labelAt=i=>labels[i]?.[0]?.categoryName||labels[i]?.[0]?.category_name||'';
    const rightIndex=hands.findIndex((_,i)=>labelAt(i)==='Right');
    const leftIndex=hands.findIndex((_,i)=>labelAt(i)==='Left');
    const navHand=hands.length>1?(rightIndex>=0?hands[rightIndex]:hands[0]):hands[0];
    const selectHand=hands.length>1?(leftIndex>=0?hands[leftIndex]:hands.find((_,i)=>i!==(rightIndex>=0?rightIndex:0))||hands[0]):hands[0];
    const navIndex=navHand[8],index=selectHand[8],thumb=selectHand[4];
    const pinches=hands.map(hand=>Math.hypot(hand[8].x-hand[4].x,hand[8].y-hand[4].y)<.075);
    setHandPoses(hands.map(hand=>hand.map(p=>({x:p.x,y:p.y}))));setPinchStates(pinches);
    if(lastNavPoint){const mx=navIndex.x-lastNavPoint.x,my=navIndex.y-lastNavPoint.y;ctrl.group.rotation.y-=Math.abs(mx)<.002?0:mx*2.35;ctrl.group.rotation.x+=Math.abs(my)<.002?0:my*2.05}
    lastNavPoint={x:navIndex.x,y:navIndex.y};
    const pinch=Math.hypot(index.x-thumb.x,index.y-thumb.y),selecting=pinch<.075;
    ctrl.pointer.set(index.x*2-1,-(index.y*2-1));ctrl.ray.setFromCamera(ctrl.pointer,ctrl.camera);
    const hit=ctrl.ray.intersectObjects(ctrl.nodes,false)[0]?.object||null;
    if(hit!==hovered){if(hovered){hovered.material.emissiveIntensity=hovered.userData.baseGlow??.42;hovered.scale.setScalar(1)}hovered=hit;if(hovered){hovered.material.emissive.setHex(0x55eaff);hovered.material.emissiveIntensity=1.65;hovered.scale.setScalar(1.3);setPointedName(hovered.userData.entry.name||hovered.userData.entry.path.split(/[\\/]/).pop())}else setPointedName('')}
    if(selecting&&!wasPinching&&hit){const entry=hit.userData.entry;setGestureStatus('PINCH TOUCH · '+(entry.name||entry.path.split(/[\\/]/).pop()));if(entry.kind==='directory')ctrl.onEnter(entry.path);else ctrl.onOpen(entry.path)}
    wasPinching=selecting;
    if(hands.length>1){if(pinches.some(Boolean))setGestureStatus('PINCH DETECTED · '+(hit?'TARGET '+(hit.userData.entry.name||hit.userData.entry.path.split(/[\\/]/).pop()):'MOVE FINGERTIP TO A NODE'));else if(hit)setGestureStatus('FINGERTIP ON TARGET · PINCH TO OPEN');else setGestureStatus('TWO HANDS TRACKED · MOVE INDEX FINGER TO TARGET')}
    else if(pinch>=.075&&pinch<.2){const target=THREE.MathUtils.clamp(9+(pinch-.075)/.125*15,9,24);ctrl.camera.position.z=THREE.MathUtils.lerp(ctrl.camera.position.z,target,.16);setGestureStatus('PINCH DISTANCE · ZOOM')}
    else if(hit)setGestureStatus(selecting?'PINCH TOUCH · OPENING':'FINGERTIP ON TARGET · PINCH TO OPEN');else setGestureStatus(selecting?'PINCH DETECTED':'HAND TRACKED · POINT AT A NODE')
   };
   frame=requestAnimationFrame(loop);
  }catch(e){console.error('Jarvis hand control startup failed:',e);setGestureStatus(e?.name==='NotAllowedError'?'CAMERA PERMISSION DENIED':'TRACKER STARTUP FAILED · '+(e?.message||'CHECK CONSOLE'))}}
  start();
  return()=>{stopped=true;cancelAnimationFrame(frame);detector?.close();stream?.getTracks().forEach(t=>t.stop());if(video.current)video.current.srcObject=null;setHandPoses([]);setPinchStates([]);setPointedName('')};
 },[gestureOn]);
 return <div className="galaxy" ref={mount}>
  <div className="galaxy-topline"><span><i/> HOLOGRAPHIC FILESPACE</span><button className={gestureOn?'gesture active':'gesture'} onClick={()=>setGestureOn(v=>!v)}>{gestureOn?'Disable hand control':'Enable hand control'}</button></div>
  <div className="hint">Drag to rotate · Scroll to zoom · Double-click a node</div>
  {gestureOn&&<svg className="hand-hologram" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   {handPoses.map((pose,handIndex)=><g key={handIndex} className={pinchStates[handIndex]?'skeleton-hand pinching':'skeleton-hand'}>
    {[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]].map(([a,b],i)=><line key={i} x1={pose[a].x*100} y1={pose[a].y*100} x2={pose[b].x*100} y2={pose[b].y*100}/>)}
    {pose.map((p,i)=><circle key={i} className={i===8?'hand-tip':i===4?'hand-thumb':'hand-joint'} cx={p.x*100} cy={p.y*100} r={i===8||i===4?1.05:.58}/>)}
    <line className="pinch-link" x1={pose[4].x*100} y1={pose[4].y*100} x2={pose[8].x*100} y2={pose[8].y*100}/>
    <circle className="hand-target" cx={pose[8].x*100} cy={pose[8].y*100} r={pinchStates[handIndex]?3.1:2.1}/>
   </g>)}
  </svg>}
  {gestureOn&&<div className="gesture-status"><span className="gesture-pulse"/><div><b>{gestureStatus}</b><small>{pointedName?'Target: '+pointedName:handPoses.length?handPoses.length+' hand'+(handPoses.length===1?'':'s')+' tracked · cyan skeleton follows your fingers':'Waiting for hands · camera stays local and hidden'}</small></div><video ref={video} muted playsInline/></div>}
 </div>
}
export default function App(){const[health,setHealth]=useState(null),[roots,setRoots]=useState([]),[apps,setApps]=useState([]),[current,setCurrent]=useState(''),[entries,setEntries]=useState([]),[message,setMessage]=useState(''),[reply,setReply]=useState('Awaiting your instruction.'),[busy,setBusy]=useState(false),[listening,setListening]=useState(false),[notesOpen,setNotesOpen]=useState(false),[notes,setNotes]=useState([]),[note,setNote]=useState(''),[weather,setWeather]=useState(null);const rec=useRef(null);
useEffect(()=>{fetch('/api/health').then(r=>r.json()).then(setHealth).catch(()=>{});fetch('/api/apps/list').then(r=>r.json()).then(d=>setApps(d.apps||[])).catch(()=>{});fetch('/api/fs/roots').then(r=>r.json()).then(d=>{setRoots(d.roots||[]);if(d.roots?.[0])load(d.roots[0])}).catch(()=>{});fetch('/api/weather').then(r=>r.json()).then(setWeather).catch(()=>{})},[]);
async function load(p){const r=await fetch('/api/fs/list?path='+encodeURIComponent(p)),d=await r.json();if(!r.ok)throw Error(d.error);setCurrent(d.path);setEntries(d.entries||[])}
async function open(p){const r=await fetch('/api/fs/open',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:p})}),d=await r.json();if(!r.ok)setReply(d.error)}
async function launchApp(name){try{const r=await fetch('/api/apps/open',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})}),d=await r.json();setReply(r.ok?'Launching '+name+'.':d.error||'Could not launch '+name+'.')}catch{setReply('Could not reach the local app launcher.')}}
async function send(text=message){if(!text.trim()||busy)return;const appCommand=text.trim().match(/^open\s+app\s+(.+)$/i);if(appCommand){setBusy(true);await launchApp(appCommand[1].trim());setBusy(false);setMessage('');return}setBusy(true);try{const r=await fetch('/api/assistant/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text})}),d=await r.json();const answer=r.ok?d.text:d.error||'Request failed';setReply(answer);if(r.ok&&answer){const speech=await fetch('/api/tts/speak',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:answer})});if(speech.ok){const audioUrl=URL.createObjectURL(await speech.blob());const audio=new Audio(audioUrl);audio.onended=()=>URL.revokeObjectURL(audioUrl);audio.play().catch(()=>URL.revokeObjectURL(audioUrl));}}}catch{setReply('Could not connect to Jarvis local server.')}finally{setBusy(false);setMessage('')}}
const voiceMode=useRef(null),audioStream=useRef(null),audioChunks=useRef([]);
async function startVoice(mode){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setReply('Microphone recording is not supported in this browser. Try the latest Chrome or Edge.');return}
 if(rec.current&&rec.current.state!=='inactive'){try{rec.current.stop()}catch{}}
 try{
  setReply('Requesting microphone access…');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
  audioStream.current=stream;audioChunks.current=[];
  const mimeType=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  const recorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);
  rec.current=recorder;voiceMode.current=mode;
  recorder.ondataavailable=e=>{if(e.data?.size)audioChunks.current.push(e.data)};
  recorder.onerror=e=>{console.error('Jarvis microphone recorder error:',e);setReply('Microphone recording failed. Check Windows microphone permissions and try again.');};
  recorder.onstop=async()=>{
   const finishedMode=voiceMode.current;voiceMode.current=null;rec.current=null;setListening(false);
   stream.getTracks().forEach(t=>t.stop());if(audioStream.current===stream)audioStream.current=null;
   const blob=new Blob(audioChunks.current,{type:recorder.mimeType||'audio/webm'});audioChunks.current=[];
   if(!blob.size){setReply('No audio was captured. Please try again.');return}
   setBusy(true);setReply('Transcribing your voice with Gemini…');
   try{
    const buffer=await blob.arrayBuffer();let binary='';const bytes=new Uint8Array(buffer);for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    const response=await fetch('/api/assistant/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({audio:btoa(binary),mimeType:blob.type||'audio/webm'})});
    const data=await response.json();if(!response.ok)throw Error(data.error||'Transcription failed.');
    const transcript=(data.transcript||'').trim();if(!transcript){setReply('I could not hear clear speech. Please try again.');return}
    setMessage(transcript);await send(transcript);
   }catch(error){setReply('Voice transcription error: '+(error.message||'Could not transcribe recording.'))}
   finally{setBusy(false)}
  };
  recorder.start(250);setListening(true);setReply(mode==='toggle'?'Recording… Press the microphone button or Insert to transcribe.':'Recording one prompt… Press Home again when you are done.');
 }catch(error){voiceMode.current=null;setListening(false);audioStream.current?.getTracks().forEach(t=>t.stop());audioStream.current=null;setReply(error?.name==='NotAllowedError'?'Microphone permission denied. Allow microphone access for localhost in Chrome.':error?.name==='NotFoundError'?'No microphone was found.': 'Could not start microphone: '+(error?.message||'unknown error'))}
}
function stopVoice(){if(rec.current&&rec.current.state!=='inactive'){try{rec.current.stop()}catch{}}else{voiceMode.current=null;audioStream.current?.getTracks().forEach(t=>t.stop());audioStream.current=null;setListening(false)}}
function voice(){if(listening){stopVoice();return}startVoice('toggle')}
useEffect(()=>()=>{try{if(rec.current&&rec.current.state!=='inactive')rec.current.stop()}catch{}audioStream.current?.getTracks().forEach(t=>t.stop())},[])
useEffect(()=>{const onKeyDown=e=>{if(e.repeat)return;const target=e.target;const typing=target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));if(typing)return;if(e.key==='Insert'){e.preventDefault();if(voiceMode.current==='toggle')stopVoice();else startVoice('toggle')}else if(e.key==='Home'){e.preventDefault();if(voiceMode.current==='oneshot')stopVoice();else startVoice('oneshot')}};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown)});
function addNote(){if(note.trim()){setNotes(v=>[{id:Date.now(),text:note.trim()},...v]);setNote('')}}
return <main className="shell"><header><div className="brand"><div className="brandicon"><Activity/></div><div><b>J.A.R.V.I.S.</b><small>PERSONAL INTELLIGENCE SYSTEM</small></div></div><div className="online"><i/>LOCAL CORE {health?.ok?'ONLINE':'CONNECTING'} · PORT {health?.port||'—'}</div><button className="icon"><Settings2/></button></header><div className="layout"><aside><div className="eyebrow">CORE INTERFACE</div><div className="orbwrap"><div className="orb"><Sparkles/></div></div><h1>At your service.</h1><p className="muted">Your local intelligence environment.</p><div className="ready"><AudioLines size={16}/>{busy?'PROCESSING':listening?'LISTENING':'READY WHEN YOU ARE'}</div><section className="chat"><div className="chatlabel">COMMAND CHANNEL <span>LOCAL LINK</span></div><div className="reply">{reply}</div><div className="inputrow"><input value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Speak or type a command…"/><button onClick={()=>send()} disabled={busy}><Send size={16}/></button></div><div className="chatbottom"><button onClick={voice}>{listening?<MicOff size={15}/>:<Mic size={15}/>} {listening?'Stop listening':'Voice input'}</button><span>INSERT · TOGGLE&nbsp;&nbsp; HOME · ONE PROMPT</span></div></section><div className="integrations"><span className={health?.integrations?.gemini?'ok':''}/>Gemini {health?.integrations?.gemini?'configured':'missing'}<span className={health?.integrations?.supabase?'ok':''}/>Supabase {health?.integrations?.supabase?'configured':'missing'}<span className={health?.integrations?.fishAudio?'ok':''}/>Fish Audio {health?.integrations?.fishAudio?'configured':'missing'}</div></aside><section className="desktop"><div className="desktoptop"><div><div className="eyebrow">HOLO DESKTOP · LIVE FILESYSTEM</div><h2>Your universe.</h2><p className="muted">Explore your computer as a connected space.</p></div><button className="soft" onClick={()=>setNotesOpen(true)}>Notes</button></div><div className="toolbar"><button onClick={()=>{const parts=current.split(/[\\/]/);parts.pop();if(parts.length)load(parts.join(current.includes('\\')?'\\':'/'))}}><ChevronLeft size={15}/>Back</button><span><FolderOpen size={15}/>{current}</span><small>{entries.length} OBJECTS</small></div><Galaxy entries={entries} onEnter={p=>load(p).catch(e=>setReply(e.message))} onOpen={open}/><div className="roots">PERMITTED ROOTS {roots.map(r=><button key={r} onClick={()=>load(r)}><Folder size={14}/>{r.split(/[\\/]/).pop()}</button>)}</div>{apps.length>0&&<div className="roots">APPROVED APPS {apps.map(name=><button key={name} onClick={()=>launchApp(name)}>{name}</button>)}</div>}{weather&&<div className="weather"><CloudSun size={16}/>{weather.city}: {weather.current?.temperature_2m}°C · feels like {weather.current?.apparent_temperature}°C</div>}</section></div>{notesOpen&&<div className="notes"><div className="noteshead"><h3>Notes</h3><button className="icon" onClick={()=>setNotesOpen(false)}><X/></button></div><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Write a note…"/><button className="addnote" onClick={addNote}><Plus size={15}/>Add note</button>{notes.map(n=><article key={n.id}><File size={15}/>{n.text}</article>)}<p>Notes are temporary until your existing Supabase schema is connected.</p></div>}<footer>JARVIS LOCAL CORE · NO DOCKER <span>FILESYSTEM LIMITED TO CONFIGURED ROOTS</span></footer></main>}
