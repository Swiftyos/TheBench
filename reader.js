const requested=new URLSearchParams(location.search).get('id');
const id=['skills','laptop'].includes(requested)?'setup':requested;
const lesson=workshop.find(r=>r.id===id);
const item=lesson||recipes.find(r=>r.id===id);
if(item){
 const guide=lesson||guides[item.id];
 document.title=item.name+' — PALWARE';
 document.querySelector('h1').textContent=item.name;
 document.querySelector('#hardware').textContent=item.hw+' · '+item.engine;
 if(item.kind==='rig')document.querySelector('.issue').textContent='BENCH RIG';
 const article=document.querySelector('#markdown');
 // Static, allowlisted HTML compiled from Markdown. Never use URL input as HTML.
 article.innerHTML=guide.html;
 if(lesson?.mount)lesson.mount(article);
 const contents=document.querySelector('#contents');
 const sections=article.querySelectorAll('h2');
 for(const heading of sections.length?sections:article.querySelectorAll('h3')){
  const link=element('a',heading.textContent);link.href='#'+heading.id;contents.append(link);
 }
 if(matchMedia('(max-width:760px)').matches)document.querySelector('aside details').open=false;
 if(lesson){
  document.querySelector('.issue').textContent='ENGINEERING WORKSHOP';
  for(const back of document.querySelectorAll('a[href="index.html#recipes"]')){
   back.href='index.html#workshop';back.textContent='← WORKSHOP';
  }
  const next=workshop[workshop.indexOf(lesson)+1];
  const link=element('a',next?'Next: '+next.name+' →':'Back to the workshop →','source');
  link.href=next?'recipe.html?id='+next.id:'index.html#workshop';article.append(link);
  const tilt=article.querySelector('#tilt');
  if(tilt)tilt.oninput=()=>{
   article.querySelector('#face').setAttribute('transform','rotate('+tilt.value+' 120 84)');
   article.querySelector('output').textContent=tilt.value+'°';
  };
 }else{
  const src=external(item.cmd?'Model details ↗':'Source repository ↗',item.repo);
  src.className='source';document.querySelector('aside').append(src);
 }
 const terms=document.querySelector('#terms');
 if(guide.license)terms.querySelector('pre').textContent=guide.license;
 else terms.hidden=true;
 for(const code of article.querySelectorAll('pre > code')){
  const pre=code.parentNode,box=element('div',null,'snippet');
  const bar=element('div',null,'bar'),copy=element('button','Copy');
  bar.append(element('span',code.className.replace(/^language-/,'')||'Plain text'),copy);
  pre.before(box);box.append(bar,pre);
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(code.textContent.trimEnd());copy.textContent='Copied!'}
   catch{getSelection().selectAllChildren(code);copy.textContent='Copy manually'}
   setTimeout(()=>copy.textContent='Copy',2000);
  };
 }
 const anchor=location.hash.slice(1)||(requested==='skills'?'skills':'');
 const target=anchor&&document.getElementById(anchor);
 if(target){
  const disclosure=target.closest('details');
  if(disclosure)disclosure.open=true;
  target.scrollIntoView();
 }
}else document.querySelector('.reading').hidden=true;
