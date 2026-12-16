from pathlib import Path
p=Path('build/syllabary/Study.html')
script="""<script>
document.fonts.ready.then(async()=>{
let errors=[],widths=0,forced=0
const expect=(b,m)=>{if(!b)errors.push(m)}
const span=document.createElement('span');span.style.font='100px Witten';document.body.append(span);
for(let item of records){
for(let cp of [0x15559,0xe000,0x1D2E1])for(let join of [0x156f0,0x156f1]){
span.textContent=String.fromCodePoint(item.cp,join,cp);
expect(Math.abs(span.getBoundingClientRect().width-60)<.1,item.id);widths++}
el('clear').click()
document.querySelector('button[data-key="'+item.id+'"]').click()
expect(el('line').textContent===String.fromCodePoint(item.cp),'button '+item.id)
expect((el('status').className==='private')===(item.status==='private'),'label')
for(let btn of el('forms').children){
btn.click();span.textContent=el('line').textContent;forced++;expect(Math.abs(span.getBoundingClientRect().width-60)<.1,item.id+'slot')}
}
el('scope').value='candidate';el('scope').dispatchEvent(new Event('change'));expect(el('grid').childElementCount===9,'filter')
el('query').value="k’u";el('query').dispatchEvent(new Event('input'));expect(el('grid').childElementCount===1,'query')
for(let k of el('preset').options){el('preset').value=k.value;el('preset').dispatchEvent(new Event('change'));expect(!el('line').textContent.includes(String.fromCharCode(0)),'NUL')}
el('clear').click();expect(el('line').textContent==='','clear');
document.body.textContent=JSON.stringify({errors:errors.slice(0,8),count:errors.length,widths,forced,loaded:document.fonts.check('100px Witten')})
})
</script>"""
p.with_name('ui.html').write_text(p.read_text().replace('</html>',script+'</html>'))
