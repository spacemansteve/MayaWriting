"""Generate an instrumented local page to exercise presets and palette controls."""

import sys
from pathlib import Path

p = Path(sys.argv[1])
script = """<script>
document.fonts.ready.then(()=>{
  let errors=[];
  const span=document.createElement('span');
  span.style.font='100px Witten';
  span.style.whiteSpace='pre';
  document.body.append(span);
  const expect=(b,name)=>{if(!b)errors.push(name)};
  expect(document.fonts.check('100px Witten'),'font');
  for(const [name,value] of Object.entries(presets)){
    el('preset').value=value;load();
    expect(!el('feedback').textContent,name+' warning');
    expect(rawText()===el('line').textContent,name+' text');
    span.textContent=rawText();
    const expected=value.includes('space')?150:value==='bu hj tu na vj ku'?120:60;
    expect(Math.abs(span.getBoundingClientRect().width-expected)<0.5,name+' width');
  }
  el('clear').click();
  for(const k of ['BS','bu','hj','bu','hj','bu','ES','vj','tu']){
    document.querySelector('[data-op="'+k+'"],[data-key="'+k+'"]').click();
    if(k==='hj'||k==='vj'){
      expect(el('line').textContent.includes(String.fromCodePoint(0xE100)),'guide');
      expect(!rawText().includes(String.fromCodePoint(0xE100)),'clipboard');
    }
  }
  expect(tokens.join(' ')===Object.values(presets)[0],'typing');
  expect(!el('feedback').textContent,'end group');
  el('undo').click();
  span.remove();
  const test=document.createElement('b');
  test.textContent=errors.length?errors.join(' / '):'PASS · All presets and typing checks';
  document.body.prepend(test);
})
</script>"""
p.with_name("ui-check.html").write_text(
    p.read_text().replace("</html>", script + "</html>")
)
