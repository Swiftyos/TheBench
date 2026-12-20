// Small Markdown renderer for chat replies. Builds DOM nodes only, so model output is never parsed as HTML.
function renderMarkdown(root,source){
 const make=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node};
 function inline(parent,text){
  const pattern=/`([^`\n]+)`|\*\*(?=\S)([\s\S]*?\S)\*\*|\*(?=[^\s*])([^*\n]*[^\s*])\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let end=0;
  for(const m of text.matchAll(pattern)){
   parent.append(text.slice(end,m.index));end=m.index+m[0].length;
   if(m[1])parent.append(make('code',m[1]));
   else if(m[2]||m[3]){const node=make(m[2]?'strong':'em');inline(node,m[2]||m[3]);parent.append(node)}
   else{const a=make('a',m[4]);a.href=m[5];a.target='_blank';a.rel='noopener noreferrer';parent.append(a)}
  }
  parent.append(text.slice(end));
 }
 const lines=String(source).replace(/\r/g,'').split('\n');
 const block=/^\s*(```|#{1,6}\s|[-*+]\s|\d+[.)]\s|>)/;
 root.replaceChildren();
 for(let i=0;i<lines.length;){
  const line=lines[i];let m;
  if(!line.trim()){i++;continue}
  if(/^\s*```/.test(line)){
   const code=[];
   for(i++;i<lines.length&&!/^\s*```/.test(lines[i]);i++)code.push(lines[i]);
   i++;const pre=make('pre');pre.append(make('code',code.join('\n')));root.append(pre);
  }else if(m=line.match(/^\s*#{1,6}\s+(.*)/)){
   const heading=make('h4');inline(heading,m[1]);root.append(heading);i++;
  }else if(m=line.match(/^\s*([-*+]|\d+[.)])\s+/)){
   const ordered=/\d/.test(m[1]),item=ordered?/^\s*\d+[.)]\s+(.*)/:/^\s*[-*+]\s+(.*)/;
   const list=make(ordered?'ol':'ul');if(ordered)list.start=parseInt(m[1],10);
   for(;i<lines.length&&(m=lines[i].match(item));i++){const li=make('li');inline(li,m[1]);list.append(li)}
   root.append(list);
  }else if(/^\s*>/.test(line)){
   const quoted=[];
   for(;i<lines.length&&/^\s*>/.test(lines[i]);i++)quoted.push(lines[i].replace(/^\s*>\s?/,''));
   const quote=make('blockquote');inline(quote,quoted.join('\n'));root.append(quote);
  }else{
   const text=[line];
   for(i++;i<lines.length&&lines[i].trim()&&!block.test(lines[i]);i++)text.push(lines[i]);
   const p=make('p');inline(p,text.join('\n'));root.append(p);
  }
 }
}
