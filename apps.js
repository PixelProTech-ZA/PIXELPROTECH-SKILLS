'use strict';
const refresh=()=>Object.keys(WINS).forEach(k=>k!=='learn'&&['files','mail','web'].includes(k)&&draw(k));
const icon={dir:'▣',doc:'¶',sheet:'▦',deck:'▷',txt:'≡',img:'◩',bin:'◇'};
const APPFOR={doc:'docs',sheet:'sheets',deck:'present'};

/* Save / open helpers shared by Docs, Sheets and Present */
async function saveDocument(st,type,suffix,data,asNew){
  let f=st.file&&WS.nodes[st.file];
  if(f&&!f.trash&&!asNew){f.data=clone(data);f.m=Date.now();save();note('Saved '+f.name);refresh();return f;}
  const name=h('input',{value:f?.name||'Untitled.'+suffix}),dir=h('select',null,FS.folders().map(([v,l])=>h('option',{value:v},l)));
  if(f)dir.value=f.p;
  if(!await modal('Save file',h('div',null,h('label',{class:'field'},'File name',name),h('label',{class:'field'},'Folder',dir)),'Save'))return;
  let n=FS.clean(name.value);if(ext(n)!==suffix)n+='.'+suffix;
  f=FS.write(dir.value,n,clone(data));f.type='file';f.kind=type;st.file=f.id;save();note('Saved to '+FS.path(f.id));refresh();return f;
}
async function openDocument(type){
  const list=FS.live().filter(x=>x.kind===type);
  if(!list.length){note('No saved files of this type yet');return;}
  return choose('Open file',list.map(x=>[x.id,FS.path(x.id)]));
}
function openFile(f){
  if(f.kind&&APPFOR[f.kind])return openApp(APPFOR[f.kind],f.id);
  const body=f.kind==='img'?h('img',{src:f.data,style:'max-width:100%',alt:f.name}):f.kind==='bin'?h('p',null,'This file type cannot be previewed. Use Download.')
    :h('textarea',{style:'width:100%;height:220px',value:f.data||''});
  modal(f.name,body,body.tagName==='TEXTAREA'?'Save':'Close').then(ok=>{if(ok&&body.tagName==='TEXTAREA'){f.data=body.value;f.m=Date.now();save();}});
}
function exportFile(f){
  if(f.kind==='doc')download(f.name.replace(/\.\w+$/,'')+'.html',docHTML(f.data),'text/html');
  else if(f.kind==='sheet')download(f.name.replace(/\.\w+$/,'')+'.csv',sheetCSV(f.data),'text/csv');
  else if(f.kind==='deck')download(f.name.replace(/\.\w+$/,'')+'.html',deckHTML(f.data),'text/html');
  else if(f.kind==='img'||f.kind==='bin')download(f.name,f.data);
  else download(f.name,f.data||'');
}

/* ---------- FILE DESK ---------- */
APPS.files={name:'File Desk',glyph:'FD',render(root,st){
  st.dir??='root';st.q??='';st.sort??='name';
  if(st.dir!=='root'&&st.dir!=='bin'&&!WS.nodes[st.dir])st.dir='root';
  const bin=st.dir==='bin',again=()=>draw('files');
  const list=h('div',{class:'scroll'});
  function fill(){
    let items=bin?Object.values(WS.nodes).filter(x=>x.trash):st.q?FS.live().filter(x=>x.name.toLowerCase().includes(st.q.toLowerCase())):FS.kids(st.dir);
    items.sort((a,b)=>(b.type==='dir')-(a.type==='dir')||(st.sort==='date'?b.m-a.m:st.sort==='type'?ext(a.name).localeCompare(ext(b.name))||a.name.localeCompare(b.name):a.name.localeCompare(b.name)));
    list.replaceChildren(h('p',{class:'mute'},bin?'Recycle area':st.q?'Search results':FS.path(st.dir)));
    items.forEach(f=>{
      const open=()=>{if(bin)return actions(f);if(f.type==='dir'){st.dir=f.id;st.q='';again();}else openFile(f);};
      list.append(h('div',{class:'row',oncontextmenu:e=>{e.preventDefault();actions(f);}},
        h('span',{class:f.type==='dir'?'pass':'mute'},icon[f.type==='dir'?'dir':f.kind||'txt']),
        h('button',{type:'button',class:'grow',onclick:open},f.name,st.q||bin?h('div',{class:'mute'},FS.path(f.p)==='Home'?'Home':FS.path(f.p)):null),
        btn('⋮',()=>actions(f),null,{'aria-label':'Actions for '+f.name})));
    });
    if(!items.length)list.append(h('p',{class:'mute'},'Nothing here.'));
  }
  async function actions(f){
    const opts=bin?[['restore','Restore'],['purge','Delete permanently']]:[['rename','Rename'],['move','Move to…'],['copy','Copy to…'],['dup','Duplicate'],...(f.type==='file'?[['dl','Download']]:[]),['del','Delete']];
    const a=await choose(f.name,opts);if(!a)return;
    if(a==='rename'){const n=await ask('Rename',f.name);if(n){const c=FS.clean(n),o=FS.find(f.p,c);if(o&&o!==f)note('That name is already used here');else{f.name=c;f.m=Date.now();save();}}}
    if(a==='move'||a==='copy'){const to=await choose(a==='move'?'Move to':'Copy to',FS.folders().filter(([id])=>f.type!=='dir'||id==='root'||!FS.inside(id,f.id)));if(to)a==='move'?FS.move(f.id,to):FS.copy(f.id,to);}
    if(a==='dup')FS.copy(f.id,f.p);
    if(a==='dl')exportFile(f);
    if(a==='del')FS.trash(f.id);
    if(a==='restore')FS.restore(f.id);
    if(a==='purge'&&await modal('Delete permanently?',h('p',null,f.name+' cannot be recovered.'),'Delete'))FS.purge(f.id);
    again();
  }
  const upload=h('input',{type:'file',hidden:true,multiple:true,onchange:e=>{[...e.target.files].forEach(file=>{
    if(file.size>2e6)return note(file.name+' is over the 2 MB limit');
    const isImg=file.type.startsWith('image/'),isText=/^(txt|csv|md)$/.test(ext(file.name)),r=new FileReader();
    r.onload=()=>{const f=FS.add(bin?'root':st.dir,file.name,'file',r.result);f.kind=isImg?'img':isText?'txt':'bin';save();again();};
    isText?r.readAsText(file):r.readAsDataURL(file);});}});
  const used=new Blob([JSON.stringify(WS.nodes)]).size;
  root.append(h('div',{class:'tools'},
    btn('↑ Up',()=>{st.dir=bin?'root':WS.nodes[st.dir]?.p||'root';st.q='';again();}),
    btn('+ Folder',async()=>{const n=await ask('New folder name');if(n){FS.add(bin?'root':st.dir,n,'dir');again();}},'primary'),
    btn('+ Text file',async()=>{const n=await ask('New file name','notes.txt');if(n){FS.add(bin?'root':st.dir,n,'file','').kind='txt';save();again();}}),
    btn('Upload',()=>upload.click()),upload,
    btn('Recycle',()=>{st.dir='bin';st.q='';again();},bin?'on':''),
    h('select',{'aria-label':'Sort by',value:st.sort,onchange:e=>{st.sort=e.target.value;fill();}},[['name','Sort: name'],['date','Sort: newest'],['type','Sort: type']].map(([v,l])=>h('option',{value:v,selected:v===st.sort},l))),
    h('input',{type:'search',placeholder:'Search files',value:st.q,oninput:e=>{st.q=e.target.value;fill();}})),
    list,h('div',{class:'tools'},h('small',null,`Storage used: ${(used/1024).toFixed(1)} KB · ${FS.live().length} items · long-press an item for actions`)));
  fill();
}};

/* ---------- DOCS ---------- */
const newDoc=()=>({header:'',footer:'',html:'<p><br></p>',orient:'portrait',margin:20,pageNo:false});
function docHTML(d){
  return `<!doctype html><meta charset="utf-8"><style>@page{size:A4 ${d.orient};margin:${+d.margin}mm}body{font-family:Arial}table{border-collapse:collapse;width:100%}td{border:1px solid #555;padding:5px}img{max-width:100%}</style><header>${sanitize(d.header)}</header>${sanitize(d.html)}<footer>${sanitize(d.footer)}</footer>`;
}
APPS.docs={name:'Docs',glyph:'¶',render(root,st){
  if(!st.doc){const f=st.arg&&WS.nodes[st.arg];st.doc=f?clone(f.data):newDoc();st.file=f?.id;}
  const d=st.doc;
  const editor=(key,cls,label)=>h('div',{class:cls,contentEditable:'true','data-k':key,'aria-label':label,innerHTML:sanitize(d[key]),oninput:e=>d[key]=e.target.innerHTML});
  const head=editor('header','hf','Header'),body=editor('html','doc-body','Document text'),foot=editor('footer','hf','Footer');
  const sync=()=>{d.header=head.innerHTML;d.html=body.innerHTML;d.footer=foot.innerHTML;};
  const keep=e=>e.preventDefault(); // keep the text selection when a toolbar button is tapped
  const cmd=(label,c,v,al)=>btn(label,()=>{document.execCommand(c,false,v);sync();},null,{onpointerdown:keep,onmousedown:keep,'aria-label':al||label});
  let range;
  body.addEventListener('blur',()=>{const s=getSelection();if(s.rangeCount)range=s.getRangeAt(0).cloneRange();});
  const restore=()=>{body.focus();if(range){const s=getSelection();s.removeAllRanges();s.addRange(range);}};
  const pick=(label,opts,fn)=>h('select',{'aria-label':label,onchange:e=>{restore();fn(e.target.value);e.target.selectedIndex=0;sync();}},[h('option',{value:''},label),...opts.map(([v,l])=>h('option',{value:v},l))]);
  const cell=()=>{let n=range?.startContainer;while(n&&n!==body){if(n.nodeName==='TD')return n;n=n.parentNode;}};
  const img=h('input',{type:'file',accept:'image/*',hidden:true,onchange:e=>{const f=e.target.files[0];if(!f||f.size>1e6)return note('Choose an image under 1 MB');const r=new FileReader();r.onload=()=>{restore();document.execCommand('insertImage',false,r.result);sync();};r.readAsDataURL(f);}});
  const paper=h('div',{class:'paper '+d.orient,style:`padding:${d.margin/2}mm`},head,body,foot,d.pageNo?h('div',{class:'pnum'},'Page numbers on · shown when printed as page 1, 2, …'):null);
  root.append(h('div',{class:'tools'},
    btn('New',()=>{st.doc=newDoc();st.file=null;draw('docs');}),
    btn('Open',async()=>{const id=await openDocument('doc');if(id)openApp('docs',id);}),
    btn('Save',()=>{sync();saveDocument(st,'doc','pdoc',d);},'primary'),
    btn('Save as',()=>{sync();saveDocument(st,'doc','pdoc',d,true);}),
    btn('Export',()=>{sync();download((WS.nodes[st.file]?.name.replace(/\.\w+$/,'')||'document')+'.html',docHTML(d),'text/html');}),
    btn('Print / PDF',()=>{sync();printDoc(d);})),
   h('div',{class:'tools'},
    cmd('B','bold',null,'Bold'),cmd('I','italic',null,'Italic'),cmd('U','underline',null,'Underline'),
    pick('Style',[['H1','Heading 1'],['H2','Heading 2'],['H3','Heading 3'],['P','Paragraph']],v=>document.execCommand('formatBlock',false,v)),
    pick('Size',[[2,'Small'],[3,'Normal'],[5,'Large'],[6,'Extra large']],v=>document.execCommand('fontSize',false,v)),
    pick('Font',[['Arial','Arial'],['Georgia','Georgia'],['Courier New','Courier']],v=>document.execCommand('fontName',false,v)),
    cmd('⇤','justifyLeft',null,'Align left'),cmd('↔','justifyCenter',null,'Centre'),cmd('⇥','justifyRight',null,'Align right'),cmd('☰','justifyFull',null,'Justify'),
    cmd('• List','insertUnorderedList'),cmd('1. List','insertOrderedList'),
    btn('Table',async()=>{const v=await ask('Table size (rows x columns)','3x3'),m=v?.match(/^(\d+)\s*x\s*(\d+)$/i);if(!m)return;restore();
      const r=Math.min(30,+m[1]),c=Math.min(8,+m[2]);document.execCommand('insertHTML',false,'<table>'+('<tr>'+'<td><br></td>'.repeat(c)+'</tr>').repeat(r)+'</table><p><br></p>');sync();}),
    pick('Edit table',[['ar','Add row'],['ac','Add column'],['dr','Delete row'],['dc','Delete column']],v=>{
      const td=cell();if(!td)return note('Tap inside a table cell first');const tr=td.parentNode,t=td.closest('table'),i=td.cellIndex;
      if(v==='ar'){const n=tr.cloneNode(true);[...n.cells].forEach(c=>c.innerHTML='<br>');tr.after(n);}
      if(v==='ac')[...t.rows].forEach(r=>r.insertCell(i+1).innerHTML='<br>');
      if(v==='dr')tr.remove();if(v==='dc')[...t.rows].forEach(r=>r.cells[i]&&r.deleteCell(i));}),
    btn('Image',()=>img.click()),img,
    h('select',{'aria-label':'Orientation',onchange:e=>{sync();d.orient=e.target.value;draw('docs');}},['portrait','landscape'].map(v=>h('option',{value:v,selected:d.orient===v},v))),
    h('select',{'aria-label':'Margins',onchange:e=>{sync();d.margin=+e.target.value;draw('docs');}},[[12,'Narrow'],[20,'Normal'],[32,'Wide']].map(([v,l])=>h('option',{value:v,selected:d.margin===v},l+' margins'))),
    btn('Page numbers',()=>{sync();d.pageNo=!d.pageNo;draw('docs');},d.pageNo?'on':'')),
   h('div',{class:'scroll'},paper));
}};
function printDoc(d){
  let p=$('#print');p?.remove();
  p=h('div',{id:'print'});p.innerHTML=sanitize(d.header)+sanitize(d.html)+sanitize(d.footer);
  p.prepend(h('style',null,`@page{size:A4 ${d.orient};margin:${+d.margin}mm;${d.pageNo?'@bottom-center{content:counter(page)}':''}}#print table{border-collapse:collapse;width:100%}#print td{border:1px solid #555;padding:5px}#print img{max-width:100%}@media screen{#print{display:none}}`));
  document.body.append(p);print();
}

/* ---------- SHEETS ---------- */
const newSheet=()=>({cells:{},fmt:{},w:{},rows:30,cols:8,chart:null});
const show=(v,f)=>{
  if(typeof v==='boolean')return v?'TRUE':'FALSE';
  if(typeof v!=='number')return v;
  if(f==='zar')return 'R '+v.toFixed(2).replace(/\B(?=(\d{3})+\.)/g,' ');
  if(f==='pct')return +(v*100).toFixed(2)+'%';
  if(f==='num')return v.toFixed(2);
  return String(+v.toFixed(8));
};
function sheetCSV(d){
  const ev=evaluator(d.cells),out=[];
  for(let r=1;r<=d.rows;r++){const row=[];for(let c=0;c<d.cols;c++){let v=String(ev(colName(c)+r));if(/^[=+\-@]/.test(v)&&isNaN(v))v="'"+v;row.push('"'+v.replace(/"/g,'""')+'"');}out.push(row.join(','));}
  while(out.length&&!out.at(-1).replace(/[",]/g,''))out.pop();return out.join('\r\n');
}
APPS.sheets={name:'Sheets',glyph:'▦',render(root,st){
  if(!st.doc){const f=st.arg&&WS.nodes[st.arg];st.doc=f?clone(f.data):newSheet();st.file=f?.id;st.a='A1';st.b='A1';}
  const d=st.doc,again=()=>draw('sheets');
  const split=ref=>{const m=ref.match(/^([A-Z]+)(\d+)$/);return[colNum(m[1]),+m[2]];};
  const box=()=>{const[a,b]=split(st.a),[c,e]=split(st.b);return{c1:Math.min(a,c),c2:Math.max(a,c),r1:Math.min(b,e),r2:Math.max(b,e)};};
  const each=fn=>{const s=box();for(let r=s.r1;r<=s.r2;r++)for(let c=s.c1;c<=s.c2;c++)fn(colName(c)+r,r-s.r1,c-s.c1);};
  const input=h('input',{value:d.cells[st.a]||'',placeholder:'Value or formula, e.g. =SUM(B2:B6)','aria-label':'Cell content',autocapitalize:'off',autocomplete:'off',spellcheck:false,
    onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();commit(true);}},onchange:()=>commit(false)});
  const nameBox=h('button',{type:'button'},st.a),table=h('table',{class:'grid'});
  function commit(down){
    const v=input.value;v===''?delete d.cells[st.a]:d.cells[st.a]=v;
    if(down){const[c,r]=split(st.a);st.a=st.b=colName(c)+Math.min(d.rows,r+1);input.value=d.cells[st.a]||'';}
    paint();
  }
  function paint(){
    const ev=evaluator(d.cells),s=box();
    for(const td of table.querySelectorAll('td')){
      const ref=td.dataset.r,[c,r]=split(ref),v=ev(ref);
      td.textContent=show(v,d.fmt[ref]?.n);td.title=d.cells[ref]||'';
      td.className=(c>=s.c1&&c<=s.c2&&r>=s.r1&&r<=s.r2?'sel ':'')+(d.fmt[ref]?.b?'b':'');
      td.style.textAlign=typeof v==='number'?'right':'left';
    }
    nameBox.textContent=st.a===st.b?st.a:st.a+':'+st.b;
    drawChart();
  }
  table.append(h('tr',null,h('th'),Array.from({length:d.cols},(_,c)=>h('th',{style:`width:${d.w[c]||96}px;min-width:${d.w[c]||96}px`,onclick:()=>{st.a=colName(c)+'1';st.b=colName(c)+d.rows;input.value=d.cells[st.a]||'';paint();}},colName(c)))));
  for(let r=1;r<=d.rows;r++)table.append(h('tr',null,h('th',null,r),Array.from({length:d.cols},(_,c)=>h('td',{'data-r':colName(c)+r}))));
  table.addEventListener('click',e=>{const td=e.target.closest('td');if(!td)return;
    if(st.range||e.shiftKey){st.b=td.dataset.r;st.range=false;rangeBtn.className='';}else{st.a=st.b=td.dataset.r;input.value=d.cells[st.a]||'';}paint();});
  table.addEventListener('dblclick',()=>input.focus());
  const rangeBtn=btn('Select range',()=>{st.range=!st.range;rangeBtn.className=st.range?'on':'';if(st.range)note('Tap the last cell of the range');});
  const chartBox=h('div',{class:'chart',hidden:true});
  function drawChart(){
    chartBox.hidden=!d.chart;if(!d.chart)return;
    const ev=evaluator(d.cells),pts=[];
    for(let r=d.chart.r1;r<=d.chart.r2;r++){const v=ev(colName(d.chart.val)+r);if(typeof v==='number')pts.push([String(ev(colName(d.chart.label)+r)),v]);}
    const max=Math.max(1,...pts.map(p=>Math.abs(p[1])));
    chartBox.replaceChildren(...pts.map(([l,v])=>h('div',null,h('div',null,+v.toFixed(2)),h('i',{style:`height:${Math.abs(v)/max*125}px`}),h('div',null,l))),btn('Remove chart',()=>{d.chart=null;paint();}));
  }
  const act=(label,fn)=>btn(label,()=>{fn();again();});
  const copy=()=>{const s=box();st.clip={s,c:[]};each((ref,r,c)=>st.clip.c.push({r,c,v:d.cells[ref],f:d.fmt[ref]}));note('Copied');};
  const paste=()=>{if(!st.clip)return note('Copy cells first');const s=box(),{clip}=st,hh=clip.s.r2-clip.s.r1+1,ww=clip.s.c2-clip.s.c1+1;
    for(let r=s.r1;r<=Math.max(s.r2,s.r1+hh-1);r+=hh)for(let c=s.c1;c<=Math.max(s.c2,s.c1+ww-1);c+=ww)for(const x of clip.c){
      const ref=colName(c+x.c)+(r+x.r);if(x.v==null)delete d.cells[ref];else d.cells[ref]=shiftFormula(x.v,r-clip.s.r1,c-clip.s.c1);if(x.f)d.fmt[ref]={...x.f};}
    again();};
  const sortRows=dir=>{const s=box();if(s.r1===s.r2)return note('Select the data rows first (without headings)');
    const ev=evaluator(d.cells),col=split(st.a)[0],rows=[];
    for(let r=s.r1;r<=s.r2;r++)rows.push({r,key:ev(colName(col)+r),cells:Array.from({length:d.cols},(_,c)=>[d.cells[colName(c)+r],d.fmt[colName(c)+r]])});
    rows.sort((a,b)=>dir*(typeof a.key==='number'&&typeof b.key==='number'?a.key-b.key:String(a.key).localeCompare(String(b.key))));
    rows.forEach((row,i)=>row.cells.forEach(([v,f],c)=>{const ref=colName(c)+(s.r1+i);if(v==null)delete d.cells[ref];else d.cells[ref]=shiftFormula(v,s.r1+i-row.r,0);f?d.fmt[ref]=f:delete d.fmt[ref];}));again();};
  const filter=async()=>{const col=split(st.a)[0],q=await ask(`Show rows where column ${colName(col)} contains (blank shows all)`);if(q===null)return;const ev=evaluator(d.cells);
    [...table.rows].forEach((tr,r)=>{if(r>1)tr.hidden=!!q&&!String(ev(colName(col)+r)).toLowerCase().includes(q.toLowerCase());});};
  root.append(h('div',{class:'tools'},
    act('New',()=>{st.doc=null;st.arg=null;}),
    btn('Open',async()=>{const id=await openDocument('sheet');if(id)openApp('sheets',id);}),
    btn('Save',()=>saveDocument(st,'sheet','psheet',d),'primary'),
    btn('Save as',()=>saveDocument(st,'sheet','psheet',d,true)),
    btn('Export CSV',()=>download('sheet.csv',sheetCSV(d),'text/csv'))),
   h('div',{class:'tools'},rangeBtn,btn('Copy',copy),btn('Paste',paste),
    btn('Fill down',()=>{const s=box();each((ref,r,c)=>{if(r){const top=colName(s.c1+c)+s.r1;d.cells[top]==null?delete d.cells[ref]:d.cells[ref]=shiftFormula(d.cells[top],r,0);d.fmt[ref]={...d.fmt[top]};}});paint();}),
    btn('Clear',()=>{each(ref=>delete d.cells[ref]);input.value='';paint();}),
    btn('Bold',()=>{const on=!d.fmt[st.a]?.b;each(ref=>d.fmt[ref]={...d.fmt[ref],b:on});paint();}),
    ...[['R','zar'],['%','pct'],['0.00','num'],['General','']].map(([l,n])=>btn(l,()=>{each(ref=>d.fmt[ref]={...d.fmt[ref],n});paint();})),
    btn('Sort A→Z',()=>sortRows(1)),btn('Sort Z→A',()=>sortRows(-1)),btn('Filter',filter),
    btn('Chart',()=>{const s=box();if(s.r1===s.r2||s.c1===s.c2)return note('Select a label column and a value column');d.chart={label:s.c1,val:s.c2,r1:s.r1,r2:s.r2};paint();}),
    act('+ Row',()=>d.rows=Math.min(200,d.rows+5)),act('+ Column',()=>d.cols=Math.min(26,d.cols+1)),
    act('Wider',()=>{const c=split(st.a)[0];d.w[c]=Math.min(320,(d.w[c]||96)+32);}),act('Narrower',()=>{const c=split(st.a)[0];d.w[c]=Math.max(56,(d.w[c]||96)-32);})),
   h('div',{class:'fx'},nameBox,input,btn('✓',()=>commit(true),'primary',{'aria-label':'Enter'})),
   h('div',{class:'scroll',style:'padding:0'},table),chartBox);
  paint();
}};

/* ---------- PRESENT ---------- */
const newDeck=()=>({theme:'light',slides:[{title:'',body:'',layout:'bullets'}]});
function slideEl(s,theme){
  return h('div',{class:`slide ${theme} ${s.layout==='title'?'centre':''}`},h('h1',null,s.title||'Untitled slide'),
    s.layout==='title'?h('p',null,s.body):h('ul',null,String(s.body).split('\n').filter(x=>x.trim()).map(x=>h('li',null,x))),
    s.img?h('img',{src:s.img,alt:''}):null,s.shape?h('div',{class:'shape'}):null);
}
function deckHTML(d){
  const css=[...document.styleSheets].flatMap(s=>[...s.cssRules]).map(r=>r.cssText).filter(t=>/^\.slide/.test(t)).join('');
  return `<!doctype html><meta charset="utf-8"><style>body{font-family:Arial;margin:0}${css}.slide{margin:0 auto 24px;break-after:page}</style>`+d.slides.map(s=>slideEl(s,d.theme).outerHTML).join('');
}
APPS.present={name:'Present',glyph:'▷',render(root,st){
  if(!st.doc){const f=st.arg&&WS.nodes[st.arg];st.doc=f?clone(f.data):newDeck();st.file=f?.id;st.i=0;}
  const d=st.doc,again=()=>draw('present');st.i=Math.min(st.i,d.slides.length-1);const s=d.slides[st.i];
  let preview=slideEl(s,d.theme);
  const live=()=>{const n=slideEl(s,d.theme);preview.replaceWith(n);preview=n;};
  const img=h('input',{type:'file',accept:'image/*',hidden:true,onchange:e=>{const f=e.target.files[0];if(!f||f.size>1e6)return note('Choose an image under 1 MB');const r=new FileReader();r.onload=()=>{s.img=r.result;again();};r.readAsDataURL(f);}});
  const move=n=>{const j=st.i+n;if(j<0||j>=d.slides.length)return;[d.slides[st.i],d.slides[j]]=[d.slides[j],d.slides[st.i]];st.i=j;again();};
  root.append(h('div',{class:'tools'},
    btn('New',()=>{st.doc=null;st.arg=null;again();}),
    btn('Open',async()=>{const id=await openDocument('deck');if(id)openApp('present',id);}),
    btn('Save',()=>saveDocument(st,'deck','pdeck',d),'primary'),btn('Save as',()=>saveDocument(st,'deck','pdeck',d,true)),
    btn('Export',()=>download('presentation.html',deckHTML(d),'text/html')),
    btn('▶ Preview',async()=>{let i=0;const holder=h('div');const paint=()=>holder.replaceChildren(slideEl(d.slides[i],d.theme),h('div',{class:'btns'},btn('‹ Back',()=>{i=Math.max(0,i-1);paint();}),btn('Next ›',()=>{i=Math.min(d.slides.length-1,i+1);paint();}),h('small',null,`${i+1} / ${d.slides.length}`)));paint();await modal('Slide show',holder,'Close');},'violet')),
   h('div',{class:'tools'},
    btn('+ Slide',()=>{d.slides.splice(st.i+1,0,{title:'',body:'',layout:'bullets'});st.i++;again();}),
    btn('Delete slide',()=>{if(d.slides.length>1){d.slides.splice(st.i,1);st.i=Math.max(0,st.i-1);again();}else note('A presentation needs one slide');}),
    btn('Move earlier',()=>move(-1)),btn('Move later',()=>move(1)),
    h('select',{'aria-label':'Theme',onchange:e=>{d.theme=e.target.value;again();}},['light','dark','teal'].map(v=>h('option',{value:v,selected:d.theme===v},v+' theme'))),
    h('select',{'aria-label':'Layout',onchange:e=>{s.layout=e.target.value;again();}},[['bullets','Title and list'],['title','Title slide']].map(([v,l])=>h('option',{value:v,selected:s.layout===v},l))),
    btn('Image',()=>img.click()),img,btn('Shape',()=>{s.shape=!s.shape;again();},s.shape?'on':'')),
   h('div',{class:'tools'},d.slides.map((x,i)=>btn(`${i+1}. ${x.title||'Untitled'}`,()=>{st.i=i;again();},i===st.i?'on':''))),
   h('div',{class:'scroll'},preview,
    h('label',{class:'field'},'Slide title',h('input',{value:s.title,oninput:e=>{s.title=e.target.value;live();}})),
    h('label',{class:'field'},'Slide text (one point per line)',h('textarea',{rows:5,value:s.body,oninput:e=>{s.body=e.target.value;live();}}))));
}};

/* ---------- MAILROOM (simulated; nothing leaves the device) ---------- */
APPS.mail={name:'Mailroom',glyph:'@',render(root,st){
  st.box??='Inbox';st.q??='';const M=WS.mail,again=()=>draw('mail');
  if(st.draft)return compose();
  const m=st.open&&M.list.find(x=>x.id===st.open);
  const bar=h('div',{class:'tools'},btn('Compose',()=>{st.draft={to:'',subject:'',body:'',att:[]};again();},'primary'),
    M.folders.map(f=>btn(f,()=>{st.box=f;st.open=null;again();},st.box===f?'on':'')),
    btn('+ Folder',async()=>{const n=await ask('Mail folder name');if(n&&!M.folders.includes(n)){M.folders.push(n);save();again();}}));
  if(m){
    const reply=fw=>{st.draft={to:fw?'':m.from,subject:(fw?'Fwd: ':'Re: ')+m.subject,body:fw?'\n\n--- Forwarded ---\n'+m.body:'',att:fw?clone(m.att||[]):[],replyTo:fw?null:m.id};again();};
    root.append(bar,h('div',{class:'scroll'},btn('‹ Back',()=>{st.open=null;again();}),h('h2',null,m.subject),h('p',{class:'mute'},`From: ${m.from}  To: ${m.to}`),
      h('p',{style:'white-space:pre-wrap'},m.body),
      (m.att||[]).map(a=>h('div',{class:'row'},h('span',{class:'grow'},'📎 '+a.name),btn('Save to Downloads',()=>{const dl=FS.dir('root','Downloads');const f=FS.add(dl.id,a.name,'file',clone(a.data));f.kind=a.kind;save();refresh();note('Saved to Downloads');}))),
      h('div',{class:'btns'},btn('Reply',()=>reply(false)),btn('Forward',()=>reply(true)),
        btn('Move to…',async()=>{const f=await choose('Move message',M.folders.map(x=>[x,x]));if(f){m.box=f;save();st.open=null;again();}}),
        btn('Report suspicious',async()=>{const why=h('textarea',{rows:4,style:'width:100%',value:m.report||''});if(await modal('Why is this suspicious?',why,'Report')){m.report=why.value;m.box='Suspicious';save();st.open=null;again();}}))));
    return;
  }
  const list=h('div',{class:'scroll'});
  const fill=()=>{const items=M.list.filter(x=>st.q?(x.subject+x.from+x.to+x.body).toLowerCase().includes(st.q.toLowerCase()):x.box===st.box);
    list.replaceChildren(...items.map(x=>h('div',{class:'row'},h('button',{type:'button',class:'grow',onclick:()=>{st.open=x.id;x.read=true;save();again();}},h(x.read?'span':'b',null,x.subject||'(no subject)'),h('div',{class:'mute'},x.box==='Sent'?'To: '+x.to:x.from)),x.att?.length?'📎':'')));
    if(!items.length)list.append(h('p',{class:'mute'},'No messages.'));};
  root.append(bar,h('div',{class:'tools'},h('input',{type:'search',placeholder:'Search mail',value:st.q,oninput:e=>{st.q=e.target.value;fill();}})),list);fill();
  function compose(){
    const D=st.draft,field=(k,l,tag='input',extra)=>h('label',{class:'field'},l,h(tag,{value:D[k],oninput:e=>D[k]=e.target.value,...extra}));
    root.append(h('div',{class:'scroll'},field('to','To','input',{type:'email',autocapitalize:'off'}),field('subject','Subject'),field('body','Message','textarea',{rows:9}),
      D.att.map((a,i)=>h('div',{class:'row'},h('span',{class:'grow'},'📎 '+a.name),btn('Remove',()=>{D.att.splice(i,1);again();}))),
      h('div',{class:'btns'},btn('Attach file',async()=>{const files=FS.live().filter(x=>x.type==='file');if(!files.length)return note('No files to attach yet');const id=await choose('Attach',files.map(f=>[f.id,FS.path(f.id)]));if(id){const f=WS.nodes[id];D.att.push({name:f.name,kind:f.kind,data:clone(f.data)});again();}}),
        btn('Send',()=>{if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(D.to.trim()))return note('Enter a valid email address');
          M.list.unshift({id:uid(),box:'Sent',from:'you@training.local',to:D.to.trim(),subject:D.subject,body:D.body,att:D.att,read:true,replyTo:D.replyTo,t:Date.now()});save();st.draft=null;st.open=null;note('Sent inside the simulation only');again();},'primary'),
        btn('Discard',()=>{st.draft=null;again();}))));
  }
}};

/* ---------- WEB DESK (offline training pages) ---------- */
const SITES={
  'training.local/home':['Training Home',()=>[h('p',null,'Every page here is a safe training page stored on this device.'),link('search.training.local','Search'),link('bank.training.local/safety','Online banking safety'),link('supplier.training.local/forms','Supplier forms'),link('secure-bank.verify-account.win/login','You have won! Claim now')]],
  'search.training.local':['Training Search',()=>{const out=h('div');return[h('input',{type:'search',placeholder:'Try: password, phishing, url',oninput:e=>{const q=e.target.value.toLowerCase();out.replaceChildren(...(q?Object.entries(SITES).filter(([u,[t,,k]])=>(t+u+(k||'')).toLowerCase().includes(q)).map(([u,[t]])=>link(u,t)):[]));}}),out];}],
  'bank.training.local/safety':['Online banking safety',()=>[h('p',null,'Type the bank address yourself. Never share a PIN, password or one-time PIN. A real bank will not ask for them by email or phone.'),h('p',null,'Check the domain: the part just before the first single slash decides who owns the site.')],'password phishing safety pin'],
  'library.training.local/urls':['Understanding URLs',()=>[h('p',null,'In https://shop.example.co.za/cart the protocol is https, the domain is shop.example.co.za and the path is /cart.'),h('p',null,'HTTPS protects the connection. It does not prove the site is honest.')],'url domain https'],
  'library.training.local/passwords':['Strong passwords',()=>[h('p',null,'Use a long passphrase, a different one for every account, a password manager, and two-step verification.')],'password'],
  'supplier.training.local/forms':['Supplier forms',()=>[h('p',null,'Download the customer order form.'),btn('Download order-form.txt',()=>{const f=FS.add(FS.dir('root','Downloads').id,'order-form.txt','file','ORDER FORM\nCustomer:\nItem:\nQuantity:\n');f.kind='txt';save();refresh();note('Saved to Downloads');})],'download form order'],
  'secure-bank.verify-account.win/login':['URGENT: Verify account',()=>[h('p',{class:'warn'},'“Your account closes in 10 minutes! Enter your details now.”'),h('p',null,'This is a simulated scam page. There is nowhere to type a password, on purpose.'),h('div',{class:'btns'},btn('Report as suspicious',()=>{WS.flags.reported=true;save();note('Reported. Good call.');},'primary'),btn('Continue anyway',()=>{WS.flags.fell=true;save();note('Unsafe choice: urgency and an odd domain are warning signs.');}))]]
};
function link(url,label){return h('p',null,btn(label,()=>{const st=WINS.web.state,t=st.tabs[st.i];t.h.splice(t.p+1,Infinity,url);t.p++;draw('web');}));}
APPS.web={name:'Web Desk',glyph:'◎',render(root,st){
  st.tabs??=[{h:['training.local/home'],p:0}];st.i??=0;const t=st.tabs[st.i],url=t.h[t.p],site=SITES[url],again=()=>draw('web');
  const go=u=>{u=u.trim().replace(/^https?:\/\//,'').replace(/\/$/,'');t.h.splice(t.p+1,Infinity,u);t.p++;again();};
  const marks=WS.flags.marks||=[];
  root.append(h('div',{class:'tools'},st.tabs.map((x,i)=>btn(SITES[x.h[x.p]]?.[0]||'Not found',()=>{st.i=i;again();},i===st.i?'on':'')),btn('+ Tab',()=>{st.tabs.push({h:['training.local/home'],p:0});st.i=st.tabs.length-1;again();}),st.tabs.length>1?btn('Close tab',()=>{st.tabs.splice(st.i,1);st.i=0;again();}):null),
    h('div',{class:'tools'},btn('‹',()=>{if(t.p){t.p--;again();}},null,{'aria-label':'Back'}),btn('›',()=>{if(t.p<t.h.length-1){t.p++;again();}},null,{'aria-label':'Forward'}),
      h('input',{value:url,'aria-label':'Address',style:'min-width:240px',onkeydown:e=>{if(e.key==='Enter')go(e.target.value);}}),
      btn('☆ Bookmark',()=>{if(!marks.includes(url)){marks.push(url);save();again();}}),
      marks.length?h('select',{'aria-label':'Bookmarks',onchange:e=>go(e.target.value)},[h('option',null,'Bookmarks'),...marks.map(u=>h('option',{value:u},SITES[u]?.[0]||u))]):null),
    h('div',{class:'scroll'},h('h2',null,site?.[0]||'Page not found'),site?site[1]():h('p',null,'Web Desk only opens its own training pages.')));
}};

/* ---------- SYSTEM LAB ---------- */
const CASES={
  power:{name:'Desktop PC will not switch on',report:'Reception PC: no lights, no fan, nothing happens on pressing power.',
    steps:['Ask the user what changed recently','Check the wall socket with another device','Check the power cable and PSU switch','Open the case with power unplugged and check the front-panel lead','Test with a known-good power supply'],
    unsafe:['Open the power supply unit and probe inside it','Reinstall the operating system'],causes:['Faulty power supply','Corrupted operating system','Wrong screen resolution'],cause:0},
  wifi:{name:'Laptop shows Wi-Fi but no internet',report:'Accounts laptop: connected to office Wi-Fi, pages do not load. Phones work fine.',
    steps:['Confirm which sites and apps fail','Check the laptop IP configuration','Ping the router (default gateway)','Ping a public IP address','Test name resolution (DNS)'],
    unsafe:['Factory reset the office router immediately','Disable the firewall permanently'],causes:['DNS setting problem on the laptop','Broken laptop screen','Empty printer toner'],cause:0}
};
const INFO=[['Processor (CPU)','Carries out instructions.'],['Memory (RAM)','Short-term working space, cleared at power off.'],['Storage (SSD / HDD)','Keeps files and programs.'],['Input devices','Keyboard, mouse, scanner, microphone.'],['Output devices','Screen, printer, speakers.'],['Operating system','Manages hardware and runs applications.'],['Software installation','Use trusted sources and check what the installer adds.'],['Maintenance','Update, back up, keep vents clear.'],['Safety','Unplug before opening a case. Never open a power supply.']];
APPS.lab={name:'System Lab',glyph:'⚙',render(root,st){
  st.case??='power';const c=CASES[st.case],run=(WS.flags.lab||={})[st.case]||={steps:[],cause:null,done:false},again=()=>draw('lab');
  const opts=[...c.steps,...c.unsafe].sort((a,b)=>a.length-b.length);
  root.append(h('div',{class:'tools'},Object.entries(CASES).map(([k,v])=>btn(v.name,()=>{st.case=k;again();},k===st.case?'on':''))),
    h('div',{class:'scroll'},h('div',{class:'panel'},h('b',null,'Fault report'),h('p',null,c.report)),
      h('h3',null,'Choose diagnostic steps in the order you would do them'),
      opts.map(o=>{const i=run.steps.indexOf(o);return h('div',{class:'row'},h('button',{type:'button',class:'grow',onclick:()=>{i<0?run.steps.push(o):run.steps.splice(i,1);run.done=false;save();again();}},i<0?'○ ':`${i+1}. `,o));}),
      h('label',{class:'field'},'Most likely cause',h('select',{onchange:e=>{run.cause=e.target.value===''?null:+e.target.value;run.done=false;save();}},[h('option',{value:''},'Choose…'),...c.causes.map((x,i)=>h('option',{value:i,selected:run.cause===i},x))])),
      h('div',{class:'btns'},btn('Record diagnosis',()=>{run.done=true;save();note('Diagnosis recorded. Submit it from the task bar to be assessed.');},'primary'),btn('Start again',()=>{delete WS.flags.lab[st.case];save();again();})),
      h('h3',null,'Hardware and systems reference'),INFO.map(([a,b])=>h('p',null,h('b',null,a+': '),b))));
}};
