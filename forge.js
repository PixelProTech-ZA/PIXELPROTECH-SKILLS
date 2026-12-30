'use strict';
/* ---------- PROOFPRINT: a woven 3D form grown from a learner's own evidence ---------- */
const KNOTS=[[2,3],[2,5],[3,4],[3,5],[2,7],[3,7]];
const seed=s=>[...String(s)].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
const rng=n=>()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// 0 locked, 1 untouched, 2 watched or guided, 3 practised, 4 proven
const stage=t=>passed(t.id,'assessment')?4:passed(t.id,'practice')?3:passed(t.id,'guided')||S.watched[t.id]?2:isOpen(t)?1:0;
const STYLE=[
  {c:'139,69,255',a:.22,w:.6,dash:[1,6]},{c:'226,218,255',a:.42,w:.8,dash:[]},{c:'139,69,255',a:.9,w:1.6,dash:[]},
  {c:'0,212,170',a:.95,w:2.2,dash:[]},{c:'240,200,96',a:1,w:3,dash:[]}];

function strands(){
  const r=rng(seed(S.id)),[p,q]=KNOTS[seed(S.id)%KNOTS.length],tube=.36+r()*.14,N=TASKS.length,STEPS=180;
  return TASKS.map((t,i)=>{
    const off=i*Math.PI*2/(p*N),pts=[];
    for(let k=0;k<=STEPS;k++){
      const u=k/STEPS*Math.PI*2,th=p*u,ph=q*u+off*p,R=1+tube*Math.cos(ph);
      pts.push([R*Math.cos(th),tube*Math.sin(ph)*1.25,R*Math.sin(th)]);
    }
    return{task:t,stage:stage(t),pts};
  });
}
const VIEW={ry:.6,rx:1.0};
function paintForm(g,list,cx,cy,scale,time,pick){
  const cr=Math.cos(VIEW.ry),sr=Math.sin(VIEW.ry),ct=Math.cos(VIEW.rx),st=Math.sin(VIEW.rx);
  const project=([x,y,z])=>{
    const a=x*cr-z*sr,b=x*sr+z*cr,c=y*ct-b*st,d=y*st+b*ct,f=3.6/(3.6+d);
    return[cx+a*f*scale,cy+c*f*scale,d];
  };
  const segs=[];
  list.forEach((s,i)=>{const P=s.pts.map(project);s.screen=P;
    for(let k=0;k<P.length-1;k+=2)segs.push([(P[k][2]+P[k+2][2])/2,i,P[k],P[k+1],P[k+2],k]);});
  segs.sort((a,b)=>b[0]-a[0]);
  g.lineCap='round';
  for(const[z,i,a,b,c,k]of segs){
    const s=list[i],o=STYLE[s.stage],near=Math.max(.18,Math.min(1,.62-z*.42)),chosen=pick===i;
    g.setLineDash(o.dash);
    g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);
    if(s.stage>1||chosen){g.strokeStyle=`rgba(${chosen?'255,255,255':o.c},${.14*near})`;g.lineWidth=(o.w+5)*scale/150;g.stroke();}
    // a light travels along everything you have proven
    const pulse=s.stage===4&&((k/180-time*.12-i*.07)%1+1)%1<.07;
    g.strokeStyle=pulse?`rgba(255,250,230,${near})`:`rgba(${chosen?'255,255,255':o.c},${o.a*near})`;
    g.lineWidth=Math.max(.5,(chosen?3:o.w)*near*scale/130);g.stroke();
  }
  g.setLineDash([]);
  // one orbiting spark for each day of the daily drill (newest 30)
  const n=Math.min(30,Object.keys(S.drill?.days||{}).length);
  for(let j=0;j<n;j++){
    const u=j*2.4+time*.35,[x,y,z]=project([1.72*Math.cos(u),Math.sin(u*1.7+j)*.32,1.72*Math.sin(u)]);
    g.fillStyle=`rgba(240,200,96,${.75-z*.25})`;g.save();g.translate(x,y);g.rotate(u);g.fillRect(-2,-2,4,4);g.restore();
  }
}

let picked=-1;
function proofprint(){
  const list=strands(),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cv=h('canvas',{class:'form',role:'img','aria-label':`Proofprint: ${list.filter(s=>s.stage===4).length} of ${list.length} skills proven`});
  const tag=h('button',{type:'button',class:'formtag',hidden:true,onclick:()=>openApp('learn')});
  let drag,last=0,dirty=true;
  const frame=now=>{
    if(!cv.isConnected)return;
    const w=cv.clientWidth,hh=cv.clientHeight;
    if(w&&!document.hidden&&cv.checkVisibility?.({visibilityProperty:true})!==false&&(dirty||(!still&&now-last>32))){
      const dpr=Math.min(2,devicePixelRatio||1);
      if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(hh*dpr);}
      const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,hh);
      const t=still?0:now/1000;
      if(!drag&&!still&&last)VIEW.ry+=Math.min(.1,(now-last)/1000)*.18;
      paintForm(g,list,w/2,hh/2+(still?0:Math.sin(t*.9)*7),Math.min(w,hh)*.285*(still?1:1+Math.sin(t*.6)*.025),t,picked);
      last=now;dirty=false;
    }
    requestAnimationFrame(frame);
  };
  cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,ry:VIEW.ry,rx:VIEW.rx,moved:false};cv.setPointerCapture(e.pointerId);};
  cv.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>6)drag.moved=true;VIEW.ry=drag.ry+dx*.01;VIEW.rx=Math.max(-1.4,Math.min(1.4,drag.rx+dy*.008));dirty=true;};
  cv.onpointercancel=()=>drag=null;
  cv.onpointerup=e=>{
    if(drag&&!drag.moved){
      const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let best=18,found=-1;
      list.forEach((s,i)=>s.screen?.forEach(p=>{const d=Math.hypot(p[0]-x,p[1]-y)+p[2]*4;if(d<best){best=d;found=i;}}));
      picked=found;tag.hidden=found<0;
      if(found>=0){const s=list[found];tag.textContent=s.task.title+' · '+(s.stage?level(s.task.id):'Opens '+opensText(s.task))+' ›';}
      dirty=true;
    }
    drag=null;
  };
  requestAnimationFrame(frame);
  return h('div',{class:'formbox'},cv,tag);
}

/* A picture a learner can post: their own form, honestly labelled. */
async function shareProofprint(){
  const c=h('canvas',{width:1080,height:1350}),g=c.getContext('2d'),list=strands(),n=list.filter(s=>s.stage===4).length;
  g.fillStyle='#08060f';g.fillRect(0,0,1080,1350);
  g.strokeStyle='#ffffff0d';for(let y=-1080;y<1350;y+=54){g.beginPath();g.moveTo(0,y);g.lineTo(1080,y+624);g.moveTo(1080,y);g.lineTo(0,y+624);g.stroke();}
  paintForm(g,list,540,650,245,0,-1);
  const text=(s,y,size,colour,weight=400)=>{g.fillStyle=colour;g.textAlign='center';g.font=`${weight} ${size}px ui-monospace,Menlo,monospace`;g.fillText(s,540,y,980);};
  text('P R O O F P R I N T',110,42,'#00d4aa',700);
  text(S.name,190,56,'#f4f2fb',700);
  text(`${n} of ${TASKS.length} skills proven`,1120,48,'#f0c860',700);
  text(new Date().toLocaleDateString('en-GB',{dateStyle:'long'})+' · practice evidence, not a certificate',1185,24,'#aaa4c0');
  text('PIXELPROTECH SKILLS · PixelProTech Solutions (Pty) Ltd',1270,26,'#f4f2fb');
  const blob=await new Promise(r=>c.toBlob(r,'image/png')),file=new File([blob],'proofprint.png',{type:'image/png'});
  try{if(navigator.canShare?.({files:[file]}))return await navigator.share({files:[file],title:'My Proofprint'});}
  catch(e){if(e.name==='AbortError')return;}
  download('proofprint.png',blob,'image/png');
}

/* ---------- DAILY DRILL: five new questions every day, made from the date ---------- */
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function drillFor(key){
  const r=rng(seed('drill'+key)),int=(a,b)=>a+Math.floor(r()*(b-a+1)),one=a=>a[int(0,a.length-1)];
  const mix=a=>{for(let i=a.length-1;i>0;i--){const j=int(0,i);[a[i],a[j]]=[a[j],a[i]];}return a;};
  const q=(ask,right,wrong,why)=>({ask,right,options:mix([right,...wrong]),why});
  const a=int(2,9)*10,b=int(2,9)*5,c=int(2,6);
  const brand=one(['ubuntubank','mzansipost','karoo-power','protea-mobile','tshwane-rates']);
  const key2=mix([['copy','Ctrl + C'],['paste','Ctrl + V'],['undo','Ctrl + Z'],['save','Ctrl + S'],['find','Ctrl + F'],['print','Ctrl + P'],['select everything','Ctrl + A'],['cut','Ctrl + X']]);
  const kind=mix([['a picture','.jpg',['.docx','.mp3','.exe']],['a spreadsheet','.xlsx',['.png','.mp4','.txt']],['a program that can install software','.exe',['.pdf','.jpg','.csv']],['a sound recording','.mp3',['.zip','.docx','.png']],['a compressed folder','.zip',['.jpg','.pptx','.wav']]])[0];
  const num=(v,x)=>[...new Set(x.filter(n=>n!==v))].slice(0,3).map(String);
  return mix([
    q(`A1 is ${a}, A2 is ${b}. What does =SUM(A1:A2)*${c} give?`,String((a+b)*c),num((a+b)*c,[a+b*c,a+b,(a-b)*c,(a+b)*c+10,a*c+b]),'The brackets of SUM are worked out first, then the result is multiplied.'),
    q(`Which link really belongs to ${brand}?`,`https://www.${brand}.co.za/login`,[`https://${brand}.co.za.verify-now.win/login`,`https://secure-${brand}-login.com`,`https://${brand.replace(/[aoie]/,'0')}.co.za`],'Read the part just before the first single slash. It decides who owns the site.'),
    q(`Which shortcut will ${key2[0][0]}?`,key2[0][1],key2.slice(1,4).map(x=>x[1]),'These shortcuts work in most desktop programs.'),
    q(`Which file type is most likely ${kind[0]}?`,kind[1],[...kind[2]],'The ending of a file name tells the computer what opens it.'),
    (()=>{const price=int(2,30)*100,v=price*1.15;return q(`A quote is R ${price} before VAT at 15%. What is the total?`,'R '+v,num('R '+v,['R '+(price+15),'R '+price*0.15,'R '+(price+150),'R '+(v+100)]),'Total = price × 1.15.');})()
  ]);
}
const streak=()=>{const days=S.drill?.days||{},d=new Date();let n=0;if(!(dayKey(d) in days))d.setDate(d.getDate()-1);while(dayKey(d) in days){n++;d.setDate(d.getDate()-1);}return n;};
function openDrill(){
  const key=dayKey(),qs=drillFor(key),box=h('div');let i=0,score=0;
  const show=()=>{
    if(i===qs.length){
      const days=(S.drill||={days:{}}).days;days[key]=Math.max(days[key]||0,score);save();drawDesk();
      box.replaceChildren(h('p',{class:'big'},`${score} / ${qs.length}`),h('p',null,`Streak: ${streak()} day${streak()===1?'':'s'}. A new set arrives tomorrow.`));return;
    }
    const q=qs[i],why=h('p',{'aria-live':'polite'}),next=btn('Next ›',()=>{i++;show();},'primary');next.hidden=true;
    const opts=q.options.map(o=>btn(o,e=>{
      if(!next.hidden)return;const ok=o===q.right;if(ok)score++;
      e.target.classList.add(ok?'right':'wrong');opts.find(x=>x.textContent===q.right).classList.add('right');
      why.textContent=(ok?'Correct. ':'Not this one. ')+q.why;next.hidden=false;},'choice'));
    box.replaceChildren(h('small',null,`Question ${i+1} of ${qs.length}`),h('p',null,h('b',null,q.ask)),...opts,why,next);
  };
  show();modal('Daily drill',box,'Close');
}
