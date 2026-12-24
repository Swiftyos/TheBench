import { pipeline, env, TextStreamer } from './runtime/transformers.min.js';

// 0: LFM2.5-350M, text only, runs on the CPU too. 2: LFM3-Omni-2B, text + photos + sound, WebGPU.
// (1 was LFM2.5-1.2B; its saved choice no longer loads.)
const small={
  "id": "LiquidAI/LFM2.5-350M-ONNX",
  "revision": "d11593fd9eb408e322667926656598896c2d5ff9",
  "files": {
    "config.json": 1443,
    "generation_config.json": 136,
    "onnx/model_q4.onnx": 173481,
    "onnx/model_q4.onnx_data": 481030144,
    "tokenizer.json": 3297793,
    "tokenizer_config.json": 3269
  }
};
const wasm=env.backends.onnx.wasm;
wasm.wasmPaths=new URL('runtime/',import.meta.url).href;
wasm.numThreads=1;
env.allowRemoteModels=false;
env.allowLocalModels=true;
env.useBrowserCache=false;
env.useCustomCache=true;
env.localModelPath=new URL('./pal-models/',import.meta.url).href;
let generate,omni,active;
// For page content, the app owns all markup. Mask tokens containing '<',
// including byte fallback representations, before either decoder selects one.
const masks=new WeakMap();
function pageMask(tokenizer){
 if(!masks.has(tokenizer)){
  const ids=[];
  for(const [token,id] of tokenizer.get_vocab()){
   if((token.includes('<')&&!/^<\|.*\|>$/.test(token)&&!/^<0x[\da-f]{2}>$/i.test(token))||token==='<0x3C>')ids.push(id);
  }
  masks.set(tokenizer,ids);
 }
 return masks.get(tokenizer);
}
// One-token grammar: only A or B, with meanings defined by the decision prompt.
const routeMasks=new WeakMap();
function routeMask(tokenizer){
 if(!routeMasks.has(tokenizer)){
  const vocab=tokenizer.get_vocab();
  const a=vocab.get('A'),b=vocab.get('B');
  if(a==null||b==null)throw Error('Routing labels unavailable.');
  const ids=[];
  for(const id of vocab.values())if(id!==a&&id!==b)ids.push(id);
  routeMasks.set(tokenizer,ids);
 }
 return routeMasks.get(tokenizer);
}
// A usable GPU is a real adapter; software fallback adapters are slower than the CPU path.
async function hasGpu(f16){
 try{
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  return !!adapter&&!(adapter.info?.isFallbackAdapter??adapter.isFallbackAdapter)&&(!f16||adapter.features.has('shader-f16'));
 }catch{return false}
}
// Fetch every file into the Cache API once, with one progress figure across files.
async function fetchAll(model,cache,download,send,rename=f=>f){
 const total=Object.values(model.files).reduce((a,b)=>a+b,0);
 let done=0,last=-1;
 for(const [file,size] of Object.entries(model.files)){
  const key=env.localModelPath+model.id+'/'+file;
  if(await cache.match(key)){done+=size;continue}
  if(!download)throw Error('Missing local files. Download Pal again.');
  const response=await fetch('https://huggingface.co/'+model.id+'/resolve/'+model.revision+'/'+rename(file),{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Download failed: '+response.status);
  let bytes=0;
  const stream=response.body.pipeThrough(new TransformStream({
   transform(chunk,controller){
    bytes+=chunk.byteLength;
    const percent=Math.floor((done+bytes)*100/total);
    if(last!==percent){send({type:'status',status:'Downloading '+(total>1e9?(total/1e9).toFixed(1)+' GB':Math.round(total/1e6)+' MB')+' · '+percent+'%'});last=percent}
    controller.enqueue(chunk);
   },flush(){if(bytes!==size)throw Error('Incomplete model download')}
  }));
  await cache.put(key,new Response(stream,{headers:{'Content-Length':String(size),'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}));
  done+=size;
 }
}
async function prepare(index,download,send){
 if(index===2){
  if(!await hasGpu(true))throw Error('LFM3 Omni needs WebGPU with 16-bit shaders. Choose LFM2.5 350M instead.');
  const {OMNI,load}=omni??=await import('./omni.js');
  const name='pal-model:'+env.localModelPath+OMNI.revision;
  const cache=await caches.open(name);
  await fetchAll(OMNI,cache,download,send);
  env.customCache={match:key=>cache.match(String(key)),put:()=>{}};
  send({type:'status',status:'Loading LFM3 Omni on this device…'});
  await load(()=>caches.open(name),file=>env.localModelPath+OMNI.id+'/'+file);
  active='omni';
  send({type:'ready',device:'webgpu',media:true});
  return;
 }
 const cache=await caches.open('pal-model:'+env.localModelPath+small.revision+'-cpu');
 env.customCache={match:key=>cache.match(String(key).replace('model_q4f32.', 'model_q4.')),put:()=>{}};
 await fetchAll(small,cache,download,send,f=>f.replace("model_q4.","model_q4f32."));
 send({type:'status',status:'Loading Pal on this device…'});
 const create=device=>pipeline('text-generation',small.id,{revision:small.revision,device,dtype:'fp32',model_file_name:'model_q4f32',local_files_only:true});
 let device=await hasGpu()?'webgpu':'wasm';
 try{generate=await create(device)}
 catch(e){
  if(device==='wasm')throw e;
  console.warn('GPU load failed, using CPU:',e);
  generate=await create(device='wasm');
 }
 active='small';
 send({type:'ready',device,media:false});
}
self.onmessage=async({data})=>{
 const {id}=data;
 const send=msg=>postMessage({id,...msg});
 try{
  if(data.type==='load')return await prepare(data.model,data.download,send);
  const route=data.type==='route';
  if(route||data.type==='chat'||data.type==='generate'){
   if(!active)throw Error('The local model is not loaded yet.');
   const maxNewTokens=route?1:data.maxNewTokens??(data.type==='generate'?768:96);
   if(active==='omni'){
    const reply=await omni.answer({messages:data.messages,image:data.image,audio:data.audio,maxNewTokens,temperature:data.temperature,mask:route?routeMask:data.pageContent?pageMask:null,
     onStatus:status=>send({type:'status',status}),onText:delta=>send({type:'chunk',delta})});
    send({type:'done',reply});return;
   }
   const streamer=new TextStreamer(generate.tokenizer,{skip_prompt:true,callback_function:delta=>send({type:'chunk',delta})});
   const result=await generate(data.messages,{streamer,...(route||data.pageContent?{suppress_tokens:(route?routeMask:pageMask)(generate.tokenizer)}:{}),max_new_tokens:maxNewTokens,...(data.temperature>0?{do_sample:true,temperature:data.temperature,top_k:50}:{do_sample:false}),repetition_penalty:1.1,return_full_text:false});
   const answer=result[0].generated_text;
   send({type:'done',reply:typeof answer==='string'?answer:answer.at(-1).content});
   return;
  }
  throw Error('Unknown request: '+data.type);
 }catch(e){send({type:'error',error:e?.message||String(e)})}
};
