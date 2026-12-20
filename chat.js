(() => {
 const $=id=>document.getElementById(id);
 const modal=$('pal-chat'),log=$('log'),picker=$('model'),status=$('pal-state');
 const key='palware.chat.1';
 const facts='PALWARE is a DIY tech club. Friends share local AI bench rigs for hardware building, repairable hardware, and printable robot stickers. Our motto is “The future is a group project.” Keep personal data on your own device, share plans, reuse old PCs, and help friends learn. Our site has '+recipes.length+' offline guides: bench rigs (Datasheet Pal reads PDFs and cites pages, Firmware Pal drafts ESP32 code with a local coder model, Bench Eye checks breadboard photos) and starter models that run on llama.cpp (any computer) or MLX (Macs), from 8 GB (LFM3 1.7B, Qwen 3.5 4B) to 32 GB (Muse Glimmer 1.5, Inkling 2 Mini) and 48 GB (Qwen 4 35B-A3B). AI drafts; you measure. Model downloads need internet initially. Telegram invites are not live yet.';
 let chats=[],active=[],worker,ready=false,busy=false,loading=false,device='',media=false;
 let pending={image:null,audio:null,labels:[]},recorder=null;
 const names={'0':'LFM2.5 350M','2':'LFM3 Omni 2B'};
 function storageError(){ $('storage-note').textContent='History unavailable. This chat is in memory only.' }
 try{chats=JSON.parse(localStorage.getItem(key)||'[]');active=chats[0]||[]}catch{storageError()}
 function save(){
  try{localStorage.setItem(key,JSON.stringify(chats))}catch{storageError()}
 }
 function button(text,action){const b=document.createElement('button');b.textContent=text;b.onclick=action;return b}
 function bubble(content,role){
  const node=document.createElement('div');node.className='msg';
  if(role==='user'){node.classList.add('mine');node.textContent=content}else renderMarkdown(node,content);
  return node;
 }
 function tags(node,labels){
  if(labels?.length)node.prepend(...labels.map(l=>Object.assign(document.createElement('span'),{className:'tag',textContent:'['+l.toUpperCase()+']'})));
 }
 function render(){
  log.replaceChildren();
  const welcome={content:'Hey, I’m Pal! Ask me about PALWARE or find a bench rig. For open-ended chat, choose Local AI.'};
  for(const msg of active.length?active:[welcome]){
   const p=bubble(msg.content,msg.role);tags(p,msg.media);
   for(const id of msg.links||[]){
    const recipe=recipes.find(r=>r.id===id);if(!recipe)continue;
    const a=document.createElement('a');a.textContent=recipe.name+' ↗';a.href='recipe.html?id='+encodeURIComponent(id);p.append(document.createElement('br'),a);
   }
   log.append(p);
  }
  $('suggest').hidden=!!active.length;
  log.scrollTop=log.scrollHeight;
 }
 function open(){modal.showModal();render();$('message').focus()}
 document.querySelector('.buddy').onclick=$('open-pal').onclick=open;
 document.querySelector('nav a[href="#chat"]').onclick=e=>{e.preventDefault();open()};
 $('exit-pal').onclick=()=>modal.close();
 $('new-chat').onclick=()=>{active=[];$('threads').hidden=true;render()};
 function historyPanel(){
  const root=$('threads');root.replaceChildren();
  if(!chats.length)root.textContent='No saved chats yet.';
  for(const chat of chats){
   const row=document.createElement('div');
   row.append(button(chat[0].content.slice(0,42),()=>{active=chat;root.hidden=true;render()}),button('Delete',()=>{
    if(!confirm('Delete this conversation from this browser?'))return;
    chats=chats.filter(x=>x!==chat);if(chat===active)active=[];save();historyPanel();render();
   }));root.append(row);
  }
 }
 $('past').onclick=()=>{historyPanel();$('threads').hidden=!$('threads').hidden;$('model-panel').hidden=true};
 $('models').onclick=()=>{$('model-panel').hidden=!$('model-panel').hidden;$('threads').hidden=true};
 function lock(value){busy=value;for(const node of modal.querySelectorAll('#ask button,#suggest button,#past,#new-chat,#download,#model'))node.disabled=value; $('threads').hidden=true}
 const mode=()=>ready?(names[picker.value]||'Local AI')+' · On device · '+(device==='webgpu'?'GPU':'CPU')+(media?' · Photos + sound':''):'Offline guide · No model required';
 function stop(){worker?.terminate();log.querySelector('.partial')?.remove();ready=loading=media=false;lock(false);$('stop-model').hidden=true;$('download').hidden=false;status.textContent=mode()}
 function failure(message){stop();status.textContent='Local AI unavailable. '+message.slice(0,120)+' The built-in guide still works.'}
 function add(role,content,links=[],labels){
  active.push({role,content,links,...labels?.length?{media:labels}:{}});chats=[active,...chats.filter(x=>x!==active)];save();render();
 }
 function load(download){
  stop();lock(true);loading=true;$('stop-model').hidden=false;status.textContent='Opening local model…';
  try{worker=new Worker('pal-worker.js',{type:'module'})}catch{failure('Open in a browser over HTTPS or localhost.');return}
  worker.onerror=()=>failure('Try another browser or reload.');
  worker.onmessage=({data})=>{
   if(typeof data.chunk==='string'){
    let partial=log.querySelector('.partial');
    if(!partial){partial=bubble('');partial.classList.add('partial');partial.raw='';log.append(partial)}
    renderMarkdown(partial,partial.raw+=data.chunk);log.scrollTop=log.scrollHeight;return;
   }
   if(data.status){status.textContent=data.status;return}
   if(data.error){
    // A failed answer keeps the loaded model; a failed load stops the worker.
    if(ready){log.querySelector('.partial')?.remove();add('assistant','I couldn’t process that on this device: '+data.error.slice(0,160));lock(false);status.textContent=mode();return}
    failure(data.error);return;
   }
   if(data.ready){ready=true;device=data.device;media=!!data.media;loading=false;$('download').hidden=true;$('model-panel').hidden=true;
    try{localStorage.setItem(key+'.model',picker.value)}catch{}
   }else add('assistant',data.reply||'Please try a shorter question.');
   lock(false);status.textContent=mode();
  };
  worker.postMessage({load:Number(picker.value),download});
 }
 const kind=$('machine-type'),size=$('machine-size');
 machine.ready.then(()=>{kind.value=machine.type();size.value=machine.amount()||''});
 kind.onchange=size.onchange=()=>machine.set({type:kind.value,amount:size.value});
 $('download').onclick=()=>load(true);
 $('stop-model').onclick=()=>{stop();try{localStorage.removeItem(key+'.model')}catch{}};
 picker.onchange=stop;
 function find(text){
  const terms=text.toLowerCase().match(/datasheet|firmware|bench|rig|esp32|qwen|gemma|lfm|mimo|muse|glimmer|inkling|llama\.cpp|mlx|gguf|8\s*gb|16\s*gb|32\s*gb|48\s*gb|vision|coder/g)||[];
  return recipes.filter(r=>terms.every(t=>[r.name,r.engine,r.hw].join(' ').toLowerCase().replaceAll(' ','').includes(t.replaceAll(' ','')))).slice(0,3);
 }
 async function ask(text){
  const attached=pending.image||pending.audio;
  if(busy||(!text.trim()&&!attached))return;
  text=text.trim();
  if(attached){
   const {image,audio,labels}=pending;clearPending();
   if(!ready||!media){
    add('user',text,[],labels);
    add('assistant','Photos and sound need **LFM3 Omni**. Open **Local AI**, pick it and download it (2.1 GB, needs a browser with WebGPU). Nothing you attach leaves this device.');return;
   }
   add('user',text||(image?'What’s in this photo?':''),[],labels);
   lock(true);status.textContent='Pal is looking and listening…';
   worker.postMessage({messages:history(),image,audio},audio?[audio.buffer]:[]);return;
  }
  add('user',text);
  await machine.ready;
  if(!/\d+\s*gb/i.test(text)&&/recommend|suggest.*model|(which|what|best) (local )?(model|llm)|can (i|my \w+) (run|handle)|my (machine|mac|specs|hardware|computer|pc|rig|gpu)/i.test(text)){
   const picks=machine.recommend();
   let reply='**Your machine:** '+machine.describe()+'\n\n';
   reply+=picks.length?'**Recipes that fit:**\n'+picks.map(r=>'- **'+r.name+'** ('+r.hw+')').join('\n'):'No rig or recipe matches these specs.';
   if(!machine.amount())reply+='\n\nSet your memory under **Local AI → Your machine** for a better match.';
   else if(machine.type()==='apple'&&machine.amount()>48)reply+='\n\nYour Mac has room for bigger models than anything in the catalogue so far.';
   add('assistant',reply,picks.map(r=>r.id));return;
  }
  const matches=find(text),links=matches.map(r=>r.id);
  if(/recipe|rig|datasheet|firmware|bench|esp32|8\s*gb|16\s*gb|32\s*gb|48\s*gb|gemma|qwen|lfm|mimo|muse|glimmer|inkling|llama\.cpp|mlx|gguf/i.test(text)){
   add('assistant',links.length?'Here’s what we’ve got:\n'+matches.map(r=>'- **'+r.name+'** — '+r.hw).join('\n'):'No exact match. Try “datasheet”, “firmware” or “8 GB”.',links);return;
  }
  if(/what (is|’s|'s) ?palware|what[’']s palware|about palware|who are you/i.test(text)){add('assistant','I’m Pal. '+facts);return}
  if(!ready){
   const response=/sticker/i.test(text)?'Sticker Drop 01 has three Pal designs. The printable sheet is a proof: its QR codes aren’t live yet.':/telegram/i.test(text)?'Our Telegram group isn’t linked yet. This is your private chat with Pal.':/offline|privacy|install/i.test(text)?'Open Bench Rigs and choose Install app. Once saved, the guides work offline. Use Local AI to download a model for private chat.':/palware|projects|club/i.test(text)?facts:'I’m in guide mode. Try “What is PALWARE?” or “Rigs for 8 GB?”. For open-ended chat, download a model under Local AI.';
   add('assistant',response);return;
  }
  lock(true);status.textContent='Pal is thinking on your device…';
  const context=/palware|our club|project|local ai|hardware|robot|sticker|offline|model/i.test(text)?facts+' Example rigs: '+matches.map(r=>r.name+' · '+r.hw).join('; '):'';
  worker.postMessage({messages:history(context)});
 }
 function history(context=''){
  return [{role:'system',content:'You are Pal, a friendly assistant from PALWARE. Answer the user directly and briefly. The user’s computer: '+machine.describe()+'. '+context},...active.slice(-7).map(({role,content})=>({role,content:content.slice(0,1400)}))];
 }
 // ---- photos and sound: decoded here, sent to the worker, never stored ----
 function chips(){
  const root=$('attachments');root.replaceChildren();root.hidden=!pending.labels.length;
  pending.labels.forEach((label,i)=>root.append(button('['+label.toUpperCase()+'] ×',()=>{
   if(/photo/.test(label))pending.image=null;else pending.audio=null;
   pending.labels.splice(i,1);chips();
  })));
 }
 function clearPending(){pending={image:null,audio:null,labels:[]};chips()}
 const secs=n=>Math.floor(n/60)+':'+String(Math.round(n%60)).padStart(2,'0');
 async function attachAudio(blob,kind){
  try{
   const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer());
   const n=Math.min(decoded.length,30*16000),wave=new Float32Array(n);
   for(let c=0;c<decoded.numberOfChannels;c++){const ch=decoded.getChannelData(c);for(let i=0;i<n;i++)wave[i]+=ch[i]/decoded.numberOfChannels}
   pending.audio=wave;pending.labels=pending.labels.filter(l=>/photo/.test(l));
   pending.labels.push(kind+' '+secs(n/16000)+(decoded.length>n?' (first 30 s)':''));chips();
  }catch{status.textContent='Couldn’t read that sound file. Try WAV, MP3 or M4A.'}
 }
 $('attach').onclick=()=>$('attach-file').click();
 $('attach-file').onchange=e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(file.type.startsWith('image/')){pending.image=file;pending.labels=pending.labels.filter(l=>!/photo/.test(l));pending.labels.unshift('photo');chips()}
  else if(file.type.startsWith('audio/'))attachAudio(file,'sound');
 };
 $('record').onclick=async()=>{
  if(recorder){recorder.stop();return}
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch{status.textContent='Microphone blocked. Allow it in the browser to record.';return}
  const parts=[],start=Date.now(),rec=$('record');
  recorder=new MediaRecorder(stream);
  recorder.ondataavailable=e=>parts.push(e.data);
  const tick=setInterval(()=>{const s=(Date.now()-start)/1000;rec.textContent='■ STOP '+secs(s);if(s>=30)recorder?.stop()},250);
  recorder.onstop=()=>{
   // Release the mic as soon as recording ends, so the browser's mic light goes off.
   stream.getTracks().forEach(t=>t.stop());clearInterval(tick);recorder=null;
   rec.textContent='● REC';rec.classList.remove('live');rec.setAttribute('aria-pressed','false');
   attachAudio(new Blob(parts,{type:parts[0]?.type}),'voice');
  };
  recorder.start();rec.classList.add('live');rec.setAttribute('aria-pressed','true');rec.textContent='■ STOP 0:00';
 };
 $('ask').onsubmit=e=>{e.preventDefault();const field=$('message');if(!busy){ask(field.value);field.value=''}};
 for(const b of $('suggest').children)b.onclick=()=>ask(b.textContent);
 try{const saved=localStorage.getItem(key+'.model');if(saved==='0'||saved==='2'){picker.value=saved;modal.addEventListener('toggle',()=>{if(modal.open&&!ready&&!loading)load(false)},{once:true})}}catch{}
})();
