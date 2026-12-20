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
// A usable GPU is a real adapter; software fallback adapters are slower than the CPU path.
async function hasGpu(f16){
 try{
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  return !!adapter&&!(adapter.info?.isFallbackAdapter??adapter.isFallbackAdapter)&&(!f16||adapter.features.has('shader-f16'));
 }catch{return false}
}
// Fetch every file into the Cache API once, with one progress figure across files.
async function fetchAll(model,cache,download,rename=f=>f){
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
    if(last!==percent){postMessage({status:'Downloading '+(total>1e9?(total/1e9).toFixed(1)+' GB':Math.round(total/1e6)+' MB')+' · '+percent+'%'});last=percent}
    controller.enqueue(chunk);
   },flush(){if(bytes!==size)throw Error('Incomplete model download')}
  }));
  await cache.put(key,new Response(stream,{headers:{'Content-Length':String(size),'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}));
  done+=size;
 }
}
async function prepare(index,download){
 if(index===2){
  if(!await hasGpu(true))throw Error('LFM3 Omni needs WebGPU with 16-bit shaders. Choose LFM2.5 350M instead.');
  const {OMNI,load}=omni??=await import('./omni.js');
  const name='pal-model:'+env.localModelPath+OMNI.revision;
  const cache=await caches.open(name);
  await fetchAll(OMNI,cache,download);
  env.customCache={match:key=>cache.match(String(key)),put:()=>{}};
  postMessage({status:'Loading LFM3 Omni on this device…'});
  await load(()=>caches.open(name),file=>env.localModelPath+OMNI.id+'/'+file);
  active='omni';
  postMessage({ready:true,device:'webgpu',media:true});
  return;
 }
 const cache=await caches.open('pal-model:'+env.localModelPath+small.revision+'-cpu');
 env.customCache={match:key=>cache.match(String(key).replace('model_q4f32.', 'model_q4.')),put:()=>{}};
 await fetchAll(small,cache,download,f=>f.replace("model_q4.","model_q4f32."));
 postMessage({status:'Loading Pal on this device…'});
 const create=device=>pipeline('text-generation',small.id,{revision:small.revision,device,dtype:'fp32',model_file_name:'model_q4f32',local_files_only:true});
 let device=await hasGpu()?'webgpu':'wasm';
 try{generate=await create(device)}
 catch(e){
  if(device==='wasm')throw e;
  console.warn('GPU load failed, using CPU:',e);
  generate=await create(device='wasm');
 }
 active='small';
 postMessage({ready:true,device,media:false});
}
self.onmessage=async({data})=>{
 try{
  if(data.load!==undefined)return await prepare(data.load,data.download);
  if(active==='omni'){
   const reply=await omni.answer({messages:data.messages,image:data.image,audio:data.audio,
    onStatus:status=>postMessage({status}),onText:chunk=>postMessage({chunk})});
   postMessage({reply});return;
  }
  const streamer=new TextStreamer(generate.tokenizer,{skip_prompt:true,callback_function:chunk=>postMessage({chunk})});
  const result=await generate(data.messages,{streamer,max_new_tokens:96,do_sample:false,repetition_penalty:1.1,return_full_text:false});
  const answer=result[0].generated_text;
  postMessage({reply:typeof answer==='string'?answer:answer.at(-1).content});
 }catch(e){postMessage({error:e.message||String(e)})}
};
