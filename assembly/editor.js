// The display can complete an unfinished expression. Clipboard operations use only input tokens.
const slots = @@PATTERNS@@;
const sources = @@SOURCES@@;
const rawText = () => String.fromCodePoint(...tokens.map(code));
const placeHolder = @@GUIDE@@;
const joinTokens = ['hj','vj'];
const rotation = k => /^(mh|m?r(90|180|270))$/.test(k);
const weight = k => /^C[123]$/.test(k);
const isDamage = k => /^d[0-9]+$/.test(k);
const symbol = k => k==='guide' ? placeHolder : code(k);

// Parse the editor's supported subset with the same vertical-first precedence as mot.parse.
function analyze(input) {
  let pos=0, pending=false, open=0;
  const blocks=[], display=[];
  const take=()=>input[pos++];
  const peek=()=>input[pos];
  const boundary=()=>!peek()||peek()==='space';
  function fail(reason){throw new Error(reason)}
  function leaf(depth) {
    let node;
    if(peek()==='BS'){
      if(depth>=2)fail('Only two nested groups are supported. Close a group before starting another.');
      take();
      const child=expression(0,depth+1);
      if(peek()==='ES')take();
      else if(boundary())open++;
      else fail('Close the group with End ) or insert a join between signs.');
      node={parts:[child],shape:['BS',...child.shape,'ES'],ids:['BS',...child.ids,'ES'],
            signs:child.signs,caption:'Group'};
    }else{
      let id;
      if(boundary()){id='guide';pending=true}
      else if(byId.has(peek()))id=take();
      else fail(peek()==='ES'?'Check the closing bracket. A group needs a sign and a matching start.':'Choose a sign or start a group before this control.');
      const ids=[id],shape=['S'];
      const transform=rotation(peek())?take():'';
      if(transform)ids.push(transform);
      if(peek()==='cm')ids.push(take());
      if(ids.length>1)shape[0]='T';
      if(isDamage(peek())){ids.push(take());shape.push('D')}
      node={shape,ids,signs:[{id,transform}],caption:id==='guide'?'Next sign':byId.get(id).label};
    }
    if(weight(peek())){
      const w=take();
      node.ids.push(w);node.shape.push(w);node.caption+=' · weight '+w[1];
    }
    return node;
  }
  function expression(level,depth){
    if(level===2)return leaf(depth);
    const parts=[expression(level+1,depth)];
    const join=joinTokens[level];
    while(peek()===join){take();parts.push(expression(level+1,depth))}
    if(parts.length===1)return parts[0];
    if(parts.length>6)fail('A row or column can contain at most six signs. Start another quadrat.');
    const merge=field=>parts.flatMap((part,i)=>i?[join,...part[field]]:part[field]);
    return {parts,ids:merge('ids'),shape:merge('shape'),signs:parts.flatMap(p=>p.signs),
            caption:level?'Stack':'Row'};
  }
  while(pos<input.length){
    if(peek()==='space'){display.push(take());continue}
    const node=expression(0,0);
    const recipe=node.ids.map(k=>byId.has(k)?'='+k:k).join(' ');
    const boxes=slots[recipe]||slots[node.shape.join(' ')];
    if(!boxes){
      if(node.shape.includes('T')||node.shape.includes('D'))
        fail('Rotation, color and damage work on single signs or unweighted pairs. Remove the modifier or split the block.');
      if(node.shape.some(weight))
        fail('Try a two-part join. Put a weight after each sign or closed group. Group rows for a vertical join and columns for a horizontal join.');
      fail('This layout has no font rule. Try grouping the row or column first, or split the block.');
    }
    blocks.push({...node,boxes});
    display.push(...node.ids);
  }
  return {blocks,display,pending,open};
}
const cellUnits=n=>Number((n/100).toFixed(2));
function describe(node){
  if(!node.parts)return node.caption;
  return node.caption+' ('+node.parts.map(describe).join(', ')+')';
}
let snapshot;
function inspectBlock(){
  const host=el('geometry'), list=el('measurements');
  host.replaceChildren();list.replaceChildren();
  const block=snapshot?.blocks[+el('whichBlock').value];
  el('hierarchy').textContent=block?describe(block):'';
  el('emptyLayout').hidden=!!block;
  el('layoutData').hidden=!block;
  if(!block||!el('inspector').open)return;
  const svg=(tag,attrs,label)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
    if(label)n.textContent=label;
    host.append(n);return n;
  };
  for(let i=1;i<6;i++){
    svg('path',{d:'M'+i*100+' 0v600 M0 '+i*100+'h600',stroke:'#afc4bc','stroke-width':2,'stroke-dasharray':'6 6'});
  }
  block.boxes.forEach(([x,y,w,h],i)=>{
    const {id,transform}=block.signs[i];
    const turned=transform.endsWith('90')||transform.endsWith('270');
    const size=turned?h+'x'+w:w+'x'+h;
    const label=id==='guide'?'Next sign':byId.get(id).label;
    const filename=id==='guide'?'Preview only':sources[id][size];
    const color=['#196c61','#9a5621','#375e90','#824264'][i%4];
    const rect=svg('rect',{x,y:600-y-h,width:w,height:h,fill:color,'fill-opacity':.08,stroke:color,'stroke-width':4});
    svg('text',{x:x+w/2,y:600-y-h/2+12,'text-anchor':'middle','font-size':34,'font-weight':600,fill:color},String(i+1));
    const row=document.createElement('li');
    const title=document.createElement('b');
    title.textContent=(i+1)+' · '+label+(transform?' · '+transform:'');
    title.style.color=color;
    const dims=document.createElement('span');
    dims.textContent=cellUnits(w)+' × '+cellUnits(h)+' at ('+cellUnits(x)+', '+cellUnits(y)+')';
    const file=document.createElement('code');file.textContent=filename;
    row.append(title,dims,file);
    row.onmouseenter=()=>rect.setAttribute('fill-opacity',.25);
    row.onmouseleave=()=>rect.setAttribute('fill-opacity',.08);
    list.append(row);
  });
}
function previewLine(){
  let note='';
  try{
    snapshot=analyze(tokens);
    const {display,pending,open}=snapshot;
    el('line').textContent=String.fromCodePoint(...display.map(symbol));
    note=[pending?'Outline shows the next sign.':'',open?open+' open group'+(open===1?'':'s')+' · choose End ) to close.':''].filter(Boolean).join(' ');
  }catch(e){
    snapshot=null;
    el('line').textContent=rawText();
    note=e.message;
  }
  el('feedback').textContent=note;
  el('line').classList.toggle('open',!!snapshot?.open);
  const picker=el('whichBlock'), blocks=snapshot?.blocks||[];
  picker.replaceChildren(...blocks.map((b,i)=>new Option('Quadrat '+(i+1),i)));
  picker.hidden=blocks.length<2;
  picker.selectedIndex=blocks.length-1;
  el('emptyLayout').textContent=tokens.length?'Check the layout message above.':'Choose a sign to inspect its dimensions.';
  inspectBlock();
}
el('whichBlock').onchange=inspectBlock;
el('inspector').ontoggle=inspectBlock;
el('line').oncopy=e=>{e.preventDefault();e.clipboardData.setData('text/plain',rawText())};
