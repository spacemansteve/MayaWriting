from pathlib import Path
p=Path('build/syllabary/Study.html')
script="""<script>
document.fonts.ready.then(async()=>{
let errors=[],widths=0,forced=0
const expect=(b,m)=>{if(!b)errors.push(m)}
const span=document.createElement('span');span.style.font='100px Witten';document.body.append(span);
const pageButtons=[...el('pages').children];
const visible=()=>[...el('grid').children].map(b=>b.dataset.key);
const seen=new Set();
expect(el('line').textContent===String.fromCodePoint(0xe001,0x156f0,0xe023,0x156f1,0xe028),'balama');
span.textContent=el('line').textContent;
expect(Math.abs(span.getBoundingClientRect().width-60)<.1,'balama width');
expect(el('composition').contains(el('line')),'separate preview');
expect(el('palette').nextElementSibling===el('layout'),'panel order');
expect(document.querySelectorAll('#layout details:not([open])').length===2,'closed sections');
const privateTotal=records.filter(s=>s.status==='private').length;
expect(el('clear').nextElementSibling===el('copy'),'copy order');
for(const prop of ['color','backgroundColor','padding','border']){
  expect(getComputedStyle(el('copy'))[prop]===getComputedStyle(el('undo'))[prop],'copy '+prop);
}
let lowest=0;
for(const b of pageButtons){
  b.click();
  const keys=visible(),name=b.textContent;
  lowest=Math.max(lowest,el('grid').getBoundingClientRect().bottom);
  expect(keys.length<=20&&keys.length>=17,'count '+name);
  if(name==='Numbers')expect(keys.length===20&&keys.every((k,i)=>k==='num'+i),'numbers');
  else{
    expect(keys[0]===name,'first '+name);
    expect(keys.every(k=>byId.get(k).reading.endsWith(name)),'ending '+name);
    if(name==='a')expect(keys.join(' ')==='a ba cha ch_a ha ja ka ka_square k_a la ma na pa sa ta tza tz_a wa xa ya','order');
  }
  keys.forEach(k=>seen.add(k));
}
expect(seen.size===112,'coverage');
if(innerWidth>860&&innerHeight>=720)expect(lowest<=innerHeight,'palette overflow '+lowest);
for(let item of records){
pageButtons.find(b=>b.textContent===(item.status==='number'?'Numbers':item.reading.at(-1))).click();
for(let cp of [0x15559,0xe000,0x1D2E1])for(let join of [0x156f0,0x156f1]){
span.textContent=String.fromCodePoint(item.cp,join,cp);
expect(Math.abs(span.getBoundingClientRect().width-60)<.1,item.id);widths++}
el('clear').click()
document.querySelector('button[data-key="'+item.id+'"]').click()
expect(el('line').textContent===String.fromCodePoint(item.cp),'button '+item.id)
expect(el('privateCount').textContent.startsWith(privateTotal+' sign'),'font count')
for(let btn of el('forms').children){
btn.click();expect(el('forms').dataset.sign===item.id,'preview changed');span.textContent=el('line').textContent;forced++;expect(Math.abs(span.getBoundingClientRect().width-60)<.1,item.id+'slot')}
}
expect(forced===443,'preview count');
expect(document.documentElement.scrollWidth<=innerWidth,'horizontal overflow');
for(const [id,cp] of Object.entries(controls)){
  el('clear').click();
  const btn=document.querySelector('[data-op="'+id+'"]');
  expect(btn.title.includes(hex(cp))&&btn.title.includes(' · '),'tooltip '+id);
  btn.click();
  expect(el('tokens').querySelector('.operator')?.textContent!==id&&el('hex').textContent===hex(cp),'op '+id);
}
el('scope').value='private';el('scope').dispatchEvent(new Event('change'));
const paged=new Set(visible());
for(let i=1;i<Math.ceil(privateTotal/20);i++){el('next').click();visible().forEach(k=>paged.add(k))}
expect(paged.size===privateTotal&&el('next').disabled,'pagination');
el('scope').value='reviewed';el('scope').dispatchEvent(new Event('change'));expect(el('grid').childElementCount===9,'filter')
el('query').value="k’u";el('query').dispatchEvent(new Event('input'));expect(el('grid').childElementCount===1,'query')
for(let k of el('preset').options){el('preset').value=k.value;el('preset').dispatchEvent(new Event('change'));expect(!el('line').textContent.includes(String.fromCharCode(0)),'NUL')}
el('clear').click();expect(el('line').textContent==='','clear');
document.body.textContent=JSON.stringify({errors:errors.slice(0,8),count:errors.length,lowest,widths,forced,loaded:document.fonts.check('100px Witten')})
})
</script>"""
p.with_name('ui.html').write_text(p.read_text().replace('</html>',script+'</html>'))
