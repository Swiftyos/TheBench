const list=document.querySelector('.catalogue');
const search=document.querySelector('.filters input'), gpu=document.querySelector('.filters select');
for(const item of recipes){
 const card=element('article');
 const link=element('a',null,'dish-link');link.href='recipe.html?id='+encodeURIComponent(item.id);
 link.append(element('small',item.hw),element('b',item.name),element('span',item.engine),element('em',item.kind==='rig'?'OPEN RIG ↗':'OPEN RECIPE ↗'));
 card.append(link);
 list.append(card);
}
function filterGuides(){
 let count=0;
 recipes.forEach((r,i)=>{
  const ram=Number(r.hw.match(/(\d+) GB RAM/)?.[1])||0;
  const hardware=!gpu.value||(gpu.value==='rig'?r.gpu.split(' ').includes('rig'):ram<=Number(gpu.value));
  const match=hardware && [r.name,r.engine,r.hw].join(' ').toLowerCase().includes(search.value.trim().toLowerCase());
  list.children[i].hidden=!match;
  if(match)count++;
 });
 document.querySelector('#matches').textContent=count ? count+' / '+recipes.length+' rigs and recipes · RAM estimates are for short prompts.' : 'No matches. Try a different word or filter.';
}
search.oninput=gpu.onchange=filterGuides;
filterGuides();
// Keep bookmarks from the old popup reader working.
if(location.hash.startsWith('#recipe/'))location.replace('recipe.html?id='+encodeURIComponent(location.hash.slice(8)));
window.addEventListener('pageshow',filterGuides);
