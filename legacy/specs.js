// Machine specs for recipe recommendations. Browsers hide exact RAM and GPU model, so the user can correct the guess.
const machine=(()=>{
 const key='palware.machine.1';
 const names={apple:'Apple Silicon Mac',nvidia:'NVIDIA GPU',other:'PC without a supported GPU'};
 let saved={},found={type:'other',gpu:''};
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const ready=(async()=>{
  try{
   const info=(await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}))?.info;
   found.gpu=info?.vendor||'';
   if(found.gpu==='apple'&&/Mac/.test(navigator.userAgent))found.type='apple';
   else if(found.gpu==='nvidia')found.type='nvidia';
  }catch{}
 })();
 const type=()=>names[saved.type]?saved.type:found.type;
 // GB of unified memory, VRAM or RAM.
 const amount=()=>Number(saved.amount)||0;
 function describe(){
  const t=type(),n=amount();
  let memory=n?n+' GB '+(t==='nvidia'?'VRAM':'memory'):'memory size not set';
  if(!n&&navigator.deviceMemory)memory+=' (browser reports at least '+navigator.deviceMemory+' GB)';
  return names[t]+', '+memory+(navigator.hardwareConcurrency?', '+navigator.hardwareConcurrency+' CPU threads':'');
 }
 function recommend(){
  const n=amount()||navigator.deviceMemory||0;
  const size=r=>Number(r.hw.match(/(\d+) GB RAM/)?.[1])||0;
  const fits=r=>size(r)&&size(r)<=n;
  // Biggest that fits first, rigs before plain models, so the list makes use of the machine.
  const rank=r=>size(r)*2+(r.kind==='rig'?1:0);
  return recipes.filter(fits).sort((a,b)=>rank(b)-rank(a)).slice(0,3);
 }
 function set(value){saved=value;try{localStorage.setItem(key,JSON.stringify(saved))}catch{}}
 return {ready,type,amount,describe,recommend,set};
})();
