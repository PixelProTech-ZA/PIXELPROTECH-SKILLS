'use strict';
/* ---------- tiny DOM helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
function h(tag,props,...kids){
  const e=document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){
    if(v==null||v===false)continue;
    if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='class')e.className=v;
    else if(k in e&&k!=='list')e[k]=v;
    else e.setAttribute(k,v);
  }
  e.append(...kids.flat().filter(x=>x!=null&&x!==false));
  return e;
}
const btn=(label,fn,cls,extra)=>h('button',{type:'button',class:cls,onclick:fn,...extra},label);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>JSON.parse(JSON.stringify(o));
function sanitize(html){
  const d=new DOMParser().parseFromString(String(html||''),'text/html');
  d.querySelectorAll('script,style,iframe,object,embed,link,meta,form,svg,math').forEach(n=>n.remove());
  d.body.querySelectorAll('*').forEach(n=>[...n.attributes].forEach(a=>{
    if(a.name.startsWith('on')||(/^(href|src)$/.test(a.name)&&!/^(data:image\/|#)/.test(a.value)))n.removeAttribute(a.name);}));
  return d.body.innerHTML;
}
function download(name,content,type='text/plain'){
  const url=content.startsWith?.('data:')?content:URL.createObjectURL(new Blob([content],{type}));
  h('a',{href:url,download:name}).click();
  if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),2000);
}

/* ---------- messages and dialogs ---------- */
const NOTES=[];
let toastT;
function note(msg){
  NOTES.unshift({msg,t:new Date()});NOTES.length=Math.min(NOTES.length,30);
  $('#badge').textContent=NOTES.length;
  const t=$('#toast');t.textContent=msg;t.className='on';clearTimeout(toastT);toastT=setTimeout(()=>t.className='',2600);
}
function modal(title,content,okLabel='OK'){
  return new Promise(res=>{
    const d=$('#dlg');
    const done=v=>{d.onclose=null;d.close();res(v);};
    d.replaceChildren(h('form',{onsubmit:e=>{e.preventDefault();done(true);}},h('h2',null,title),content,
      h('div',{class:'btns'},h('button',{type:'submit',class:'primary'},okLabel),btn('Cancel',()=>done(false)))));
    d.onclose=()=>res(false);
    d.showModal();
  });
}
async function ask(title,value=''){
  const i=h('input',{value,style:'width:100%'});
  const p=modal(title,i);i.focus();i.select();
  return (await p)?i.value.trim():null;
}
async function choose(title,options){
  const s=h('select',{style:'width:100%'},options.map(([v,l])=>h('option',{value:v},l)));
  return (await modal(title,s))?s.value:null;
}

/* ---------- storage (IndexedDB, one record per learner) ---------- */
const DB={
  open(){return this.p||=new Promise((ok,no)=>{const r=indexedDB.open('pps',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});},
  async tx(mode,fn){const db=await this.open();return new Promise((ok,no)=>{const t=db.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error);});},
  get(k){return this.tx('readonly',s=>s.get(k));},
  set(k,v){return this.tx('readwrite',s=>s.put(v,k));}
};
let S=null;           // current learner record
let WS=null;          // workspace in use (free, task attempt or demo)
let saveT;
function save(){clearTimeout(saveT);saveT=setTimeout(flush,250);dispatchEvent(new Event('pps-change'));}
function flush(){clearTimeout(saveT);if(!S)return;return DB.set('learner:'+S.id,S).catch(()=>note('Could not save: device storage may be full.'));}
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>document.hidden&&flush());

/* ---------- virtual filesystem ---------- */
const FS={
  get n(){return WS.nodes;},
  kids(p,trash=false){return Object.values(this.n).filter(x=>x.p===p&&!!x.trash===trash);},
  find(p,name){return this.kids(p).find(x=>x.name.toLowerCase()===name.toLowerCase());},
  free(p,name){
    if(!this.find(p,name))return name;
    const i=name.lastIndexOf('.'),a=i>0?name.slice(0,i):name,b=i>0?name.slice(i):'';
    let k=2;while(this.find(p,`${a} (${k})${b}`))k++;return `${a} (${k})${b}`;
  },
  clean(name){return String(name||'').replace(/[\\/:*?"<>|]/g,'').trim().slice(0,80)||'Untitled';},
  add(p,name,type,data){const id=uid();this.n[id]={id,p,name:this.free(p,this.clean(name)),type,data:data??(type==='dir'?null:''),m:Date.now()};save();return this.n[id];},
  dir(p,name){return this.find(p,name)||this.add(p,name,'dir');},
  write(p,name,data){const f=this.find(p,this.clean(name));if(f&&f.type==='file'){f.data=data;f.m=Date.now();save();return f;}return this.add(p,name,'file',data);},
  inside(id,anc){for(let x=this.n[id];x;x=this.n[x.p])if(x.id===anc)return true;return false;},
  path(id){const a=[];for(let x=this.n[id];x;x=this.n[x.p])a.unshift(x.name);return ['Home',...a].join(' / ');},
  move(id,p){if(p!=='root'&&this.inside(p,id))return false;const x=this.n[id];if(x.p!==p){x.name=this.free(p,x.name);x.p=p;x.m=Date.now();save();}return true;},
  copy(id,p){
    if(p!=='root'&&this.inside(p,id))return false;
    const x=this.n[id],kids=this.kids(id),c=this.add(p,x.name,x.type,x.data&&clone(x.data));
    kids.forEach(k=>this.copy(k.id,c.id));return c;
  },
  trash(id){this.n[id].trash=true;save();},
  restore(id){const x=this.n[id];if(x.p!=='root'&&(!this.n[x.p]||this.n[x.p].trash))x.p='root';x.name=this.free(x.p,x.name);x.trash=false;save();},
  purge(id){Object.values(this.n).filter(x=>x.p===id).forEach(x=>this.purge(x.id));delete this.n[id];save();},
  live(){return Object.values(this.n).filter(x=>{for(let y=x;y;y=this.n[y.p])if(y.trash)return false;return true;});},
  folders(){return [['root','Home'],...this.live().filter(x=>x.type==='dir').map(x=>[x.id,this.path(x.id)]).sort((a,b)=>a[1].localeCompare(b[1]))];}
};
const ext=n=>(n.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase();

/* ---------- spreadsheet engine ---------- */
const colName=i=>i<26?String.fromCharCode(65+i):colName(Math.floor(i/26)-1)+colName(i%26);
const colNum=s=>[...s].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1;
class FErr extends Error{}
function evaluator(cells){
  const memo={},busy=new Set();
  function value(ref){
    if(ref in memo)return memo[ref];
    const raw=String(cells[ref]??'').trim();
    if(!raw)return memo[ref]='';
    if(raw[0]!=='=')return memo[ref]=literal(raw);
    if(busy.has(ref))return '#CYCLE!';
    busy.add(ref);let v;
    try{v=run(raw.slice(1));if(Array.isArray(v))v='#VALUE!';}
    catch(e){v=e instanceof FErr?e.message:'#ERROR!';}
    busy.delete(ref);return memo[ref]=v;
  }
  function literal(raw){
    const t=raw.replace(/^R\s?(?=-?\d)/,'').replace(/(?<=\d)[ ,](?=\d{3}\b)/g,'');
    if(/^-?\d+(\.\d+)?%$/.test(t))return parseFloat(t)/100;
    return /^-?\d+(\.\d+)?$/.test(t)?+t:raw;
  }
  function run(src){
    const re=/\s*(\$?[A-Z]+\$?\d+|\d+(?:\.\d+)?|"[^"]*"|[A-Z]+(?=\()|<=|>=|<>|[-+*/^%(),:<>=&])/iy;
    const tk=[];let pos=0;src=src.trim();
    while(pos<src.length){re.lastIndex=pos;const m=re.exec(src);if(!m)throw new FErr('#NAME?');tk.push(m[1]);pos=re.lastIndex;}
    let i=0;
    const peek=()=>tk[i],take=t=>{if(t&&tk[i]!==t)throw new FErr('#ERROR!');return tk[i++];};
    const num=v=>{if(Array.isArray(v))throw new FErr('#VALUE!');if(v==='')return 0;if(typeof v==='string'){if(v[0]==='#')throw new FErr(v);throw new FErr('#VALUE!');}return +v;};
    const bin=(next,ops)=>()=>{let a=next();while(peek()in ops){const o=take();a=ops[o](a,next());}return a;};
    const prim=()=>{
      let t=take();
      if(t===undefined)throw new FErr('#ERROR!');
      if(t==='('){const v=expr();take(')');return v;}
      if(t==='-')return -num(prim());
      if(t==='+')return num(prim());
      if(t[0]==='"')return t.slice(1,-1);
      if(/^\d/.test(t))return +t;
      if(/^\$?[A-Z]+\$?\d+$/i.test(t)){
        const a=t.replace(/\$/g,'').toUpperCase();
        if(peek()===':'){take();return range(a,String(take()).replace(/\$/g,'').toUpperCase());}
        return value(a);
      }
      take('(');const args=[];
      while(peek()!==')'){args.push(expr());if(peek()!==',')break;take();}
      take(')');return fn(t.toUpperCase(),args);
    };
    const post=()=>{let v=prim();while(peek()==='%'){take();v=num(v)/100;}return v;};
    const pow=bin(post,{'^':(a,b)=>num(a)**num(b)});
    const mul=bin(pow,{'*':(a,b)=>num(a)*num(b),'/':(a,b)=>{if(!num(b))throw new FErr('#DIV/0!');return num(a)/num(b);}});
    const add=bin(mul,{'+':(a,b)=>num(a)+num(b),'-':(a,b)=>num(a)-num(b)});
    const cat=bin(add,{'&':(a,b)=>String(a)+String(b)});
    const low=v=>typeof v==='string'?v.toLowerCase():v;
    const expr=bin(cat,{'=':(a,b)=>low(a)===low(b),'<>':(a,b)=>low(a)!==low(b),'<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b});
    const out=expr();if(i<tk.length)throw new FErr('#ERROR!');return out;
  }
  function range(a,b){
    const[,ac,ar]=a.match(/^([A-Z]+)(\d+)$/),m=b.match(/^([A-Z]+)(\d+)$/);if(!m)throw new FErr('#REF!');
    const out=[],c1=colNum(ac),c2=colNum(m[1]),r1=+ar,r2=+m[2];
    if((Math.abs(r2-r1)+1)*(Math.abs(c2-c1)+1)>5000)throw new FErr('#REF!');
    for(let r=Math.min(r1,r2);r<=Math.max(r1,r2);r++)for(let c=Math.min(c1,c2);c<=Math.max(c1,c2);c++)out.push(value(colName(c)+r));
    return out;
  }
  function fn(name,args){
    const flat=args.flat(),nums=flat.filter(v=>typeof v==='number');
    const bad=flat.find(v=>typeof v==='string'&&/^#.+[!?]$/.test(v));if(bad)throw new FErr(bad);
    const test=crit=>{const m=String(crit).match(/^(<=|>=|<>|<|>|=)?(.*)$/),op=m[1]||'=',want=m[2]!==''&&!isNaN(m[2])?+m[2]:m[2].toLowerCase();
      return v=>{const x=typeof v==='string'?v.toLowerCase():v;return op==='='?x===want:op==='<>'?x!==want:typeof x===typeof want&&(op==='<'?x<want:op==='>'?x>want:op==='<='?x<=want:x>=want);};};
    const sum=a=>a.reduce((x,y)=>x+y,0);
    switch(name){
      case'SUM':return sum(nums);
      case'AVERAGE':if(!nums.length)throw new FErr('#DIV/0!');return sum(nums)/nums.length;
      case'MIN':return nums.length?Math.min(...nums):0;
      case'MAX':return nums.length?Math.max(...nums):0;
      case'COUNT':return nums.length;
      case'COUNTA':return flat.filter(v=>v!=='').length;
      case'IF':return (args[0]===true||(typeof args[0]==='number'&&args[0]!==0))?args[1]??true:args[2]??false;
      case'ROUND':{const f=10**(args[1]||0);return Math.round((+args[0]+Number.EPSILON)*f)/f;}
      case'COUNTIF':return [].concat(args[0]).filter(test(args[1])).length;
      case'SUMIF':{const r=[].concat(args[0]),s=[].concat(args[2]??args[0]),t=test(args[1]);return r.reduce((a,v,i)=>a+(t(v)&&typeof s[i]==='number'?s[i]:0),0);}
      default:throw new FErr('#NAME?');
    }
  }
  return value;
}
// Shift relative references when a formula is copied; $ keeps a part fixed.
function shiftFormula(raw,dr,dc){
  if(String(raw)[0]!=='=')return raw;
  return raw.replace(/"[^"]*"|(\$?)([A-Z]+)(\$?)(\d+)/gi,(m,a,c,b,r)=>{
    if(m[0]==='"')return m;
    const nc=a?colNum(c.toUpperCase()):colNum(c.toUpperCase())+dc,nr=b?+r:+r+dr;
    return nc<0||nr<1?'#REF!':a+colName(nc)+b+nr;
  });
}

/* ---------- window manager ---------- */
const APPS={},WINS={};
let z=10;
function openApp(id,arg){
  const app=APPS[id];if(!app)return;
  let w=WINS[id];
  if(!w){
    const body=h('div',{class:'body'}),title=h('b',null,app.name),n=Object.keys(WINS).length;
    const el=h('section',{class:'win',style:`left:${12+n*26}px;top:${8+n*20}px`,'aria-label':app.name,onpointerdown:()=>focusWin(id)});
    const bar=h('div',{class:'title'},title,
      btn('—',e=>{e.stopPropagation();el.style.display='none';drawDock();},null,{'aria-label':'Minimise'}),
      btn('▢',()=>el.classList.toggle('max'),'mx',{'aria-label':'Maximise'}),
      btn('✕',e=>{e.stopPropagation();closeApp(id);},null,{'aria-label':'Close'}));
    bar.addEventListener('pointerdown',e=>{
      if(e.target.closest('button')||el.classList.contains('max'))return;
      const x=e.clientX-el.offsetLeft,y=e.clientY-el.offsetTop;bar.setPointerCapture(e.pointerId);
      bar.onpointermove=m=>{el.style.left=Math.max(-200,m.clientX-x)+'px';el.style.top=Math.max(0,Math.min($('#desk').clientHeight-40,m.clientY-y))+'px';};
      bar.onpointerup=bar.onpointercancel=()=>bar.onpointermove=null;
    });
    el.append(bar,body);$('#desk').append(el);
    w=WINS[id]={el,body,title,state:{}};
    if(arg===undefined)arg=null;
  }
  w.el.style.display='';
  if(arg!==undefined){w.state.arg=arg;draw(id,true);}
  focusWin(id);
}
function draw(id,fresh){
  const w=WINS[id];if(!w)return;
  const sc=w.body.querySelector('.scroll'),top=sc?.scrollTop,left=sc?.scrollLeft;
  if(fresh)w.state={arg:w.state.arg};
  w.body.replaceChildren();APPS[id].render(w.body,w.state);
  const n=w.body.querySelector('.scroll');if(n&&!fresh){n.scrollTop=top;n.scrollLeft=left;}
}
function focusWin(id){const w=WINS[id];if(!w)return;w.el.style.zIndex=++z;Object.values(WINS).forEach(o=>o.el.classList.toggle('active',o===w));drawDock();}
function closeApp(id){WINS[id]?.el.remove();delete WINS[id];drawDock();}
function closeAll(){Object.keys(WINS).forEach(closeApp);}
function drawDock(){
  $('#dock').replaceChildren(btn('⌂ Desktop',()=>{Object.values(WINS).forEach(w=>w.el.style.display='none');drawDock();},'violet'),
    ...Object.entries(WINS).map(([id,w])=>btn(APPS[id].name,()=>{w.el.style.display='';focusWin(id);},w.el.style.display!=='none'&&w.el.classList.contains('active')?'on':'')));
  drawDesk();
}
const ICONS={
  files:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 11h18"/>',
  docs:'<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  sheets:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M3 15h18M10 4v16"/>',
  present:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8 21l4-2 4 2M10 8l5 2-5 2z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 6 8-6"/>',
  web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  lab:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  learn:'<path d="m12 4 10 5-10 5L2 9z"/><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
  portfolio:'<circle cx="12" cy="9" r="6"/><path d="m9 9 2 2 4-4M8 14l-2 7 6-3 6 3-2-7"/>',
  settings:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
};
function hero(){
  const open=TASKS.filter(isOpen),done=TASKS.filter(t=>passed(t.id,'assessment')).length,next=open.find(t=>!passed(t.id,'assessment')),soon=TASKS.find(t=>!isOpen(t));
  const today=S.drill?.days?.[dayKey()],all=done===TASKS.length;
  return h('section',{class:'hero'},
    h('div',{class:'herohead'},h('small',null,'PROOFPRINT'),h('h1',null,S.name)),
    proofprint(),
    h('p',{class:'count'},h('b',null,done),` of ${TASKS.length} skills proven`+(all?' · SEASON SEAL EARNED':'')),
    h('p',null,next?'Next: '+next.title:'Every open mission is proven.',soon?h('small',null,` New mission: ${opensText(soon)}.`):null),
    h('div',{class:'btns'},btn('Continue →',()=>openApp('learn'),'primary'),
      btn(today==null?'Daily drill':`Drill ${today}/5 · ${streak()} day${streak()===1?'':'s'}`,openDrill,'violet'),btn('Share my print',shareProofprint)));
}
function drawDesk(){
  if(!S)return;
  $('#icons').replaceChildren(hero(),...Object.entries(APPS).map(([id,a])=>{
    const g=h('span',{class:'glyph','aria-hidden':'true'});
    g.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[id]}</svg>`;
    return h('button',{class:'app',type:'button',onclick:()=>openApp(id)},g,a.name);}));
}
