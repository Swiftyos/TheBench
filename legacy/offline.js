const cacheLabel=document.querySelector('[data-cache]');
const install=document.querySelector('[data-install]');
let offer;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();offer=event});
if(install){
 install.hidden=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 install.onclick=async()=>{
  if(offer){await offer.prompt();offer=null}
  else document.querySelector('#install-help').hidden=false;
 };
 window.addEventListener('appinstalled',()=>{install.hidden=true});
}
if('serviceWorker' in navigator && location.protocol!=='file:' && window.isSecureContext && window.top===window){
 if(cacheLabel)cacheLabel.textContent='Saving PALWARE for offline use…';
 // A new version takes control in the background; offer a reload rather than forcing one mid-chat.
 let controlled=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!controlled){controlled=true;return}
  if(document.querySelector('.update-ready'))return;
  const button=document.createElement('button');
  button.className='update-ready';button.textContent='Update ready · Reload';
  button.onclick=()=>location.reload();
  document.body.append(button);
 });
 navigator.serviceWorker.register('./sw.js').then(reg=>{
  // Installed apps can stay open for days, so check again on return and hourly.
  const check=()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})};
  document.addEventListener('visibilitychange',check);
  setInterval(check,60*60*1000);
  const status=()=>{if(cacheLabel)cacheLabel.textContent='Saved offline · Guides, skills, pages & stickers. Model downloads need internet.'};
  if(reg.installing)reg.installing.addEventListener('statechange',event=>{
   if(event.target.state==='redundant'&&!reg.active&&cacheLabel)cacheLabel.textContent='Offline save failed. Reconnect and reload.';
  });
  return navigator.serviceWorker.ready.then(status);
 }).catch(()=>{if(cacheLabel)cacheLabel.textContent='Offline saving unavailable here. Open the site in a browser over HTTPS or localhost.'});
}
