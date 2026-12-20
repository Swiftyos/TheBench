// Bump the version when updating the static bundle. Isolate multiple GitHub Pages sites on the same origin.
const prefix='palware:'+self.registration.scope+':';
const version=prefix+'28';
const bundle=[
  "chat.js",
  "md.js",
  "specs.js",
  "pal-worker.js",
  "omni.js",
  "runtime/ort/ort.webgpu.min.mjs",
  "runtime/ort/ort-wasm-simd-threaded.asyncify.mjs",
  "runtime/ort/ort-wasm-simd-threaded.asyncify.wasm",
  "runtime/ort-wasm-simd-threaded.asyncify.mjs",
  "runtime/ort-wasm-simd-threaded.asyncify.wasm",
  "runtime/LFM-LICENSE.txt",
  "runtime/onnx-LICENSE.txt",
  "runtime/ort-wasm-simd-threaded.jsep.mjs",
  "runtime/ort-wasm-simd-threaded.jsep.wasm",
  "runtime/transformers-LICENSE.txt",
  "runtime/transformers.min.js",
  "./",
  "index.html",
  "pal.html",
  "manifesto.txt",
  "style.css",
  "offline.js",
  "app.webmanifest",
  "recipes.js",
  "guides.js",
  "recipe.html",
  "reader.js",
  "workshop.js",
  "assets/engineering-skills.zip",
  "assets/pip-c-skills.zip",
  "assets/pip.svg",
  "assets/pip-b.jpg",
  "assets/pip-b.pdf",
  "assets/pip-b.zip",
  "assets/pip-c.zip",
  "assets/pip-c.pdf",
  "assets/pip.scad",
  "catalogue.js",
  "assets/barlowcondensed.ttf",
  "assets/barlowcondensed.txt",
  "assets/buddy.svg",
  "assets/kalam.ttf",
  "assets/kalam.txt",
  "assets/pal-192.png",
  "assets/pal-512.png",
  "assets/pal-happy.svg",
  "assets/pal-heart.svg",
  "assets/pal-qr.svg",
  "assets/palware-stickers.pdf",
  "assets/pulp.png",
  "assets/spacemono.ttf",
  "assets/spacemono.txt",
  "assets/wear.png"
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(bundle.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==version).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(version);
  return await cache.match(req,{ignoreSearch:true})||fetch(req);
 })());
});
