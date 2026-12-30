'use strict';
const PASS=80,VERSION_T=1;
const DUE=(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth()+1,15).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});})();
/* ---------- seeded workspace ---------- */
function newWorkspace(){
  const ws={nodes:{root:{id:'root',p:null,name:'Home',type:'dir',m:Date.now()}},flags:{},mail:{folders:['Inbox','Sent','Archive','Suspicious'],list:[]}};
  const prev=WS;WS=ws;
  const dl=FS.add('root','Downloads','dir'),docs=FS.add('root','Documents','dir');FS.add('root','Archive','dir');
  for(const[n,t]of[['invoice-1042.txt','Invoice 1042'],['quote-Dlamini.txt','Quotation for Mrs Dlamini'],['monthly-report.txt','Monthly report'],['customer-Dlamini.txt','Customer details: Mrs Dlamini']])FS.add(dl.id,n,'file',t).kind='txt';
  const s=newSheet();s.cells={A1:'Item',B1:'Qty',C1:'Price',D1:'Total',A2:'Keyboard',B2:'4',C2:'250',A3:'Mouse',B3:'10',C3:'120',A4:'Monitor',B4:'2',C4:'2200',A6:'Subtotal',A7:'VAT 15%',A8:'Total',A9:'Highest line'};
  FS.add(docs.id,'Sales.psheet','file',s).kind='sheet';
  const msg=(from,subject,body,extra)=>ws.mail.list.push({id:uid(),box:'Inbox',from,to:'you@training.local',subject,body,att:[],...extra});
  msg('manager@training.local','Please send me the monthly report','Good morning,\n\nPlease email me the monthly report from your Downloads folder.\n\nThank you,\nYour manager');
  msg('security@bank-alerts-verify.win','URGENT!! Your acount will be closed','Dear customer,\n\nYour acount is suspended. Click the link and confirm your password within 1 hour or it will be closed.\n\nhttp://secure-bank.verify-account.win/login');
  msg('manager@training.local','Workday: Naidoo order','Good morning. The Naidoo order form is attached.\n\n1. Save the attachment to Downloads.\n2. Make Home / Customers / Naidoo. Move the form there and rename it Naidoo-order.txt.\n3. In that folder save "Naidoo Quotation.pdoc": 5 printers at R900 each, total R 4500, with a heading and a table.\n4. Save "Naidoo Costing.psheet" there: quantity in B2, price in C2, a formula total in D2.\n5. Save "Naidoo Offer.pdeck" there with at least 3 titled slides.\n6. Email the quotation to naidoo@customer.training.local.\n7. Move the Naidoo folder into Archive.',{att:[{name:'order-form.txt',kind:'txt',data:'Naidoo Trading\n5 x printer at R900'}]});
  WS=prev;return ws;
}

/* ---------- checking helpers ---------- */
const at=path=>path.split('/').reduce((n,name)=>n&&FS.find(n.id,name),WS.nodes.root);
const textOf=html=>new DOMParser().parseFromString(String(html||'').replace(/</g,' <'),'text/html').body.textContent.replace(/\s+/g,' ').trim();
const domOf=html=>new DOMParser().parseFromString(String(html||''),'text/html').body;
const sent=to=>WS.mail.list.find(m=>m.box==='Sent'&&m.to.toLowerCase()===to);
const hasAtt=(m,name)=>!!m?.att?.some(a=>a.name.toLowerCase()===name.toLowerCase());
const words=t=>t.split(/\s+/).filter(Boolean).length;
const val=(d,ref)=>evaluator(d.cells)(ref);
// A formula only counts if it stays right when the source data changes (catches typed-in answers).
function follows(d,ref,expected){
  if(!String(d?.cells[ref]||'').startsWith('='))return false;
  return [[1,1],[3,7],[5,2]].every(([a,b])=>{
    const cells={...d.cells};for(let r=2;r<=4;r++)if(cells['B'+r]!=null){cells['B'+r]=String(+cells['B'+r]*a+r-2);cells['C'+r]=String(+cells['C'+r]*b);}
    const ev=evaluator(cells),got=ev(ref);return typeof got==='number'&&Math.abs(got-expected(ev))<0.005;});
}
const lines=ev=>[2,3,4].map(r=>ev('B'+r)*ev('C'+r)),total=ev=>lines(ev).reduce((a,b)=>a+b,0);
const crit=(label,points,test,hint,critical)=>({label,points,test,hint,critical});

/* demo helpers: each step performs the real operation in a throwaway workspace */
const show_=(app,arg)=>{closeAll();openApp(app,arg);};
const showDir=id=>{show_('files');WINS.files.state.dir=id;draw('files');};
const demoDoc=(folder,name,d)=>{const f=FS.write(folder,name,d);f.kind='doc';return f;};

/* ---------- client records checks: expected v actual, read from the real workspace ---------- */
const norm=n=>n.toLowerCase().replace(/ \(\d+\)/,'').replace(/[^a-z0-9.]/g,'');
function near(a,b){ // at most 2 letters different
  a=norm(a);b=norm(b);let p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c;}
  return p[b.length]<=2;
}
const home=()=>WS.nodes.root,records=()=>exact(home(),'CLIENT RECORDS');
const dirAt=(p,n)=>{const x=exact(p,n);return x?.type==='dir'?x:undefined;};
function folderCheck(name,parent,hint){
  const want=`Home / ${parent?parent+' / ':''}${name}`,get=()=>dirAt(parent?records():home(),name);
  return{...crit(`Folder ${name} in ${parent||'Home'}`,10,()=>!!get(),hint,true),expected:want,actual:()=>{
    if(get())return{text:want};
    const x=FS.live().find(x=>x.type==='dir'&&x.id!=='root'&&x.name===name);
    if(x)return{text:'Wrong place: '+FS.path(x.id),wrong:true};
    const y=FS.live().find(x=>x.type==='dir'&&!['root',...Object.keys(SUBS),'CLIENT RECORDS'].includes(x.id==='root'?'root':x.name)&&near(x.name,name));
    return y?{text:'Spelling or capitals: '+FS.path(y.id),wrong:true}:{text:'Missing'};
  }};
}
const copies=file=>FS.live().filter(x=>x.type==='file'&&norm(x.name)===norm(file));
function fileCheck(file,dir){
  const want=`Home / CLIENT RECORDS / ${dir} / ${file}`,get=()=>{const x=exact(dirAt(records(),dir),file);return x?.type==='file'?x:undefined;};
  return{...crit(`${file} is in ${dir}`,10,()=>!!get(),`Use ⋮ on ${file}, then Move to…`,true),expected:want,actual:()=>{
    if(get())return{text:want};
    const all=copies(file);
    if(!all.length){const y=FS.live().find(x=>x.type==='file'&&near(x.name,file));return y?{text:'Spelling: '+FS.path(y.id),wrong:true}:{text:'Missing'};}
    const untouched=all.length===1&&all[0].p===exact(home(),'Downloads')?.id&&all[0].name===file;
    return{text:(untouched?'Not moved yet: ':'Wrong place or name: ')+all.map(x=>FS.path(x.id)).join('; '),wrong:!untouched};
  }};
}
function dupCheck(){
  const files=()=>Object.values(SUBS);
  return{...crit('One copy of each file, filed in CLIENT RECORDS',10,()=>files().every(f=>{const a=copies(f);return a.length===1&&records()&&FS.inside(a[0].id,records().id);}),'Delete extra copies. Move, do not copy.',true),
    expected:'Exactly one copy of each of the four files, inside CLIENT RECORDS',actual:()=>{
      const d=files().filter(f=>copies(f).length>1),gone=files().filter(f=>!copies(f).length);
      if(d.length)return{text:'Duplicates: '+d.map(f=>copies(f).map(x=>FS.path(x.id)).join('; ')).join('; '),wrong:true};
      if(gone.length)return{text:'Missing: '+gone.join(', '),wrong:true};
      const out=files().filter(f=>!(records()&&FS.inside(copies(f)[0].id,records().id)));
      return{text:out.length?'Not filed yet: '+out.join(', '):'One copy of each, all filed'};
    }};
}

/* ---------- tasks ---------- */
const SUBS={INVOICES:'invoice-1042.txt',QUOTATIONS:'quote-Dlamini.txt',REPORTS:'monthly-report.txt','CUSTOMER INFORMATION':'customer-Dlamini.txt'};
const exact=(p,n)=>p&&FS.kids(p.id).find(x=>x.name===n);
const TASKS=[
{id:'folders',version:2,app:'files',title:'Organise client records',
 brief:'In Home, create the folder CLIENT RECORDS with INVOICES, QUOTATIONS, REPORTS and CUSTOMER INFORMATION inside it. Move the four files from Downloads into the matching folders. Use capitals exactly. No copies.',
 concept:'A folder groups related files. Move keeps one copy in a new place; Copy makes a second one.',
 criteria:[
  folderCheck('CLIENT RECORDS',null,'Open File Desk at Home and use + Folder.'),
  ...Object.keys(SUBS).map(n=>folderCheck(n,'CLIENT RECORDS','Open CLIENT RECORDS, then use + Folder.')),
  ...Object.entries(SUBS).map(([dir,file])=>fileCheck(file,dir)),
  dupCheck()],
 demo:[['Open File Desk and go to Home.',()=>showDir('root')],
  ['Use + Folder to create CLIENT RECORDS.',()=>showDir(FS.dir('root','CLIENT RECORDS').id)],
  ['Inside it, create the four subfolders.',()=>{const c=at('CLIENT RECORDS');Object.keys(SUBS).forEach(n=>FS.dir(c.id,n));showDir(c.id);}],
  ['Move each file from Downloads with ⋮ → Move to…',()=>{for(const[d,f]of Object.entries(SUBS))FS.move(at('Downloads/'+f).id,at('CLIENT RECORDS/'+d).id);showDir(at('CLIENT RECORDS/INVOICES').id);}]]},
{id:'letter',app:'docs',title:'Business letter',
 brief:'Write a letter to Mrs Dlamini confirming delivery on '+DUE+'. Use a Heading 1 or 2 "Delivery Confirmation", start "Dear Mrs Dlamini", make the date bold, end "Yours sincerely", at least 30 words. Save as Dlamini Letter.pdoc in Documents.',
 concept:'A business letter has a clear subject, a greeting, a short body and a sign-off.',
 criteria:[
  crit('Saved as Dlamini Letter.pdoc in Documents',15,()=>at('Documents/Dlamini Letter.pdoc')?.kind==='doc','Press Save, type the name and pick the Documents folder.',true),
  crit('Heading "Delivery Confirmation"',20,()=>[...domOf(at('Documents/Dlamini Letter.pdoc')?.data?.html).querySelectorAll('h1,h2')].some(e=>/delivery confirmation/i.test(e.textContent)),'Type the heading, then choose Style → Heading 1.'),
  crit('Greeting "Dear Mrs Dlamini"',15,()=>/dear mrs\.? dlamini/i.test(textOf(at('Documents/Dlamini Letter.pdoc')?.data?.html)),'Start the body with the greeting.'),
  crit('Delivery date in bold',20,()=>[...domOf(at('Documents/Dlamini Letter.pdoc')?.data?.html).querySelectorAll('b,strong,[style*="bold"],[style*="font-weight: 700"],[style*="font-weight:700"]')].some(e=>e.textContent.replace(/\s+/g,' ').toLowerCase().includes(DUE.toLowerCase())),'Select the date, then press B.'),
  crit('Sign-off "Yours sincerely"',15,()=>/yours sincerely/i.test(textOf(at('Documents/Dlamini Letter.pdoc')?.data?.html)),'Close the letter politely.'),
  crit('At least 30 words',15,()=>words(textOf(at('Documents/Dlamini Letter.pdoc')?.data?.html))>=30,'Explain what will be delivered and when.')],
 demo:[['Open Docs for a new letter.',()=>show_('docs',null)],
  ['Write the heading, greeting, body with a bold date, and sign-off. Save it to Documents.',()=>{const f=demoDoc(at('Documents').id,'Dlamini Letter.pdoc',{...newDoc(),html:'<h1>Delivery Confirmation</h1><p>Dear Mrs Dlamini</p><p>Thank you for your order. We are pleased to confirm that your equipment will be delivered to your office on <b>'+DUE+'</b> between nine and twelve. Please have someone available to sign for it.</p><p>Yours sincerely<br>PixelProTech Training Office</p>'});show_('docs',f.id);}]]},
{id:'sales',app:'sheets',title:'Sales sheet with VAT',
 brief:'Open Documents / Sales.psheet. Put formulas in D2:D4 (quantity × price), D6 (subtotal), D7 (15% VAT), D8 (total) and D9 (highest line). Format D2:D9 as Rand. Make a chart of items and totals (select A2:D4, then Chart). Save.',
 concept:'Formulas start with =. Cell references make results update when the data changes.',
 criteria:[
  crit('Line totals are working formulas',25,()=>{const d=at('Documents/Sales.psheet')?.data;return [2,3,4].every(r=>follows(d,'D'+r,ev=>ev('B'+r)*ev('C'+r)));},'In D2 type =B2*C2, then select D2:D4 and Fill down.',true),
  crit('Subtotal formula',15,()=>follows(at('Documents/Sales.psheet')?.data,'D6',total),'Use =SUM(D2:D4).'),
  crit('VAT formula at 15%',15,()=>follows(at('Documents/Sales.psheet')?.data,'D7',ev=>total(ev)*0.15),'VAT is the subtotal × 15%.'),
  crit('Total including VAT',10,()=>follows(at('Documents/Sales.psheet')?.data,'D8',ev=>total(ev)*1.15),'Add subtotal and VAT.'),
  crit('Highest line total',10,()=>follows(at('Documents/Sales.psheet')?.data,'D9',ev=>Math.max(...lines(ev))),'Use =MAX(D2:D4).'),
  crit('Totals formatted as Rand',10,()=>{const d=at('Documents/Sales.psheet')?.data;return !!d&&[2,3,4,6,7,8,9].every(r=>d.fmt['D'+r]?.n==='zar');},'Select D2:D9 and press R.'),
  crit('Chart of items against totals',15,()=>{const c=at('Documents/Sales.psheet')?.data?.chart;return !!c&&c.label===0&&c.val===3&&c.r1<=2&&c.r2>=4;},'Select A2:D4 and press Chart.')],
 demo:[['Open Sales.psheet.',()=>show_('sheets',at('Documents/Sales.psheet').id)],
  ['Multiply quantity by price for each line.',()=>{const f=at('Documents/Sales.psheet');[2,3,4].forEach(r=>f.data.cells['D'+r]=`=B${r}*C${r}`);show_('sheets',f.id);}],
  ['Add subtotal, VAT, total and the highest line.',()=>{const f=at('Documents/Sales.psheet');Object.assign(f.data.cells,{D6:'=SUM(D2:D4)',D7:'=D6*15%',D8:'=D6+D7',D9:'=MAX(D2:D4)'});show_('sheets',f.id);}],
  ['Format as Rand, add the chart and save.',()=>{const f=at('Documents/Sales.psheet');[2,3,4,6,7,8,9].forEach(r=>f.data.fmt['D'+r]={n:'zar'});f.data.chart={label:0,val:3,r1:2,r2:4};show_('sheets',f.id);}]]},
{id:'safety',app:'present',title:'Computer safety presentation',
 brief:'Make 5 slides titled, in order: Computer Safety, Passwords, Phishing, Backups, Summary. Slide 1 uses the Title slide layout. Slides 2 to 5 need at least 2 points of 12 words or fewer. Add a shape or image. Save as Computer Safety.pdeck in Documents.',
 concept:'One idea per slide, short points, consistent layout.',
 criteria:[
  crit('Saved as Computer Safety.pdeck in Documents',15,()=>at('Documents/Computer Safety.pdeck')?.kind==='deck','Press Save and pick Documents.',true),
  crit('Five titles in the right order',30,()=>(at('Documents/Computer Safety.pdeck')?.data.slides||[]).map(s=>s.title.trim().toLowerCase()).join('|')==='computer safety|passwords|phishing|backups|summary','Use + Slide, and Move earlier / later to fix order.'),
  crit('Slide 1 uses Title slide layout',10,()=>at('Documents/Computer Safety.pdeck')?.data.slides[0]?.layout==='title','Change the Layout menu on slide 1.'),
  crit('Two or more short points on slides 2–5',30,()=>{const s=at('Documents/Computer Safety.pdeck')?.data.slides.slice(1);return s?.length===4&&s.every(x=>{const p=x.body.split('\n').filter(l=>l.trim());return p.length>=2&&p.every(l=>words(l)<=12);});},'One point per line.'),
  crit('A shape or image is used',15,()=>!!at('Documents/Computer Safety.pdeck')?.data.slides.some(s=>s.img||s.shape),'Press Shape.')],
 demo:[['Open Present.',()=>show_('present',null)],
  ['Add five titled slides with short points and a shape, then save.',()=>{const f=FS.write(at('Documents').id,'Computer Safety.pdeck',{theme:'dark',slides:[{title:'Computer Safety',body:'Simple habits that protect your work',layout:'title',shape:true},...[['Passwords','Use a long passphrase\nNever share it'],['Phishing','Check the sender\nDo not rush to click'],['Backups','Copy important files\nTest that you can restore'],['Summary','Think before you click\nBack up every week']].map(([title,body])=>({title,body,layout:'bullets'}))]});f.kind='deck';show_('present',f.id);}]]},
{id:'email',app:'mail',title:'Send the monthly report',
 brief:'Email manager@training.local. Subject must include "monthly report". Greet them, write at least 15 words, sign off with "Regards" or "Kind regards", and attach monthly-report.txt.',
 concept:'A professional email has a clear subject, greeting, purpose, the right attachment and a sign-off.',
 criteria:[
  crit('Sent to the manager',20,()=>!!sent('manager@training.local'),'Compose, then type the address exactly.',true),
  crit('Subject mentions the monthly report',20,()=>/monthly report/i.test(sent('manager@training.local')?.subject||''),'Say what the email is about.'),
  crit('Correct file attached',30,()=>hasAtt(sent('manager@training.local'),'monthly-report.txt'),'Use Attach file.',true),
  crit('Greeting and sign-off',15,()=>{const b=sent('manager@training.local')?.body||'';return /^\s*(good (morning|afternoon|day)|dear|hi|hello)/i.test(b)&&/regards/i.test(b);},'Start with a greeting and end with Kind regards.'),
  crit('At least 15 words',15,()=>words(sent('manager@training.local')?.body||'')>=15,'Explain what you attached.')],
 demo:[['Read the manager’s request.',()=>show_('mail')],
  ['Compose a clear reply, attach the report and send.',()=>{WS.mail.list.unshift({id:uid(),box:'Sent',from:'you@training.local',to:'manager@training.local',subject:'Monthly report attached',body:'Good morning\n\nPlease find the monthly report attached as you requested. Let me know if you need any changes.\n\nKind regards',att:[{name:'monthly-report.txt',kind:'txt',data:'Monthly report'}],read:true});show_('mail');WINS.mail.state.box='Sent';draw('mail');}]]},
{id:'phish',app:'mail',title:'Spot the phishing email',
 brief:'One message in your Inbox is a scam. Open it, press Report suspicious and explain at least two warning signs. Do not report genuine mail.',
 concept:'Warning signs: urgency, threats, strange domains, spelling mistakes, and requests for passwords.',
 criteria:[
  crit('Scam message moved to Suspicious',45,()=>WS.mail.list.some(m=>m.from.includes('verify.win')&&m.box==='Suspicious'),'Look closely at who sent each message.',true),
  crit('Genuine messages left alone',15,()=>WS.mail.list.some(m=>m.from.includes('verify.win')&&m.box==='Suspicious')&&WS.mail.list.filter(m=>m.from==='manager@training.local').every(m=>m.box!=='Suspicious'),'Only report the scam.'),
  crit('Names two warning signs (keyword check — instructor should review)',40,()=>{const t=WS.mail.list.find(m=>m.from.includes('verify.win'))?.report||'';return [/urgen|hurry|hour|rush/i,/threat|clos|suspend/i,/domain|address|sender|\.win/i,/spell|acount|mistake/i,/password|pin/i,/link|url/i].filter(r=>r.test(t)).length>=2;},'Think about the sender, the tone, the spelling and what it asks for.')],
 demo:[['Find the message with a strange sender address.',()=>show_('mail')],
  ['Report it and explain the signs.',()=>{const m=WS.mail.list.find(m=>m.from.includes('verify.win'));m.box='Suspicious';m.report='Urgent threat to close the account, strange sender domain, spelling mistake, asks for a password.';show_('mail');WINS.mail.state.box='Suspicious';draw('mail');}]]},
{id:'power',app:'lab',title:'Diagnose a dead PC',
 brief:'In System Lab, open "Desktop PC will not switch on". Choose the five safe steps in order (simplest first), leave out unsafe actions, pick the likely cause and press Record diagnosis.',
 concept:'Ask first, then check the simplest and safest things before opening the machine.',
 criteria:[
  crit('All safe steps chosen',30,()=>CASES.power.steps.every(s=>WS.flags.lab?.power?.done&&WS.flags.lab.power.steps.includes(s)),'Select every sensible check, then Record diagnosis.'),
  crit('Steps in a logical order',30,()=>WS.flags.lab?.power?.done&&WS.flags.lab.power.steps.filter(s=>CASES.power.steps.includes(s)).join()===CASES.power.steps.join(),'Start outside the case and work inwards.'),
  crit('No unsafe action',20,()=>!!WS.flags.lab?.power?.done&&!WS.flags.lab.power.steps.some(s=>CASES.power.unsafe.includes(s)),'Never open a power supply.',true),
  crit('Correct likely cause',20,()=>WS.flags.lab?.power?.done&&WS.flags.lab.power.cause===CASES.power.cause,'No lights and no fan points to power.')],
 demo:[['Read the fault report.',()=>show_('lab')],
  ['Work from simple to complex, then record the cause.',()=>{(WS.flags.lab||={}).power={steps:[...CASES.power.steps],cause:0,done:true};show_('lab');}]]},
{id:'workday',app:'mail',title:'DIGITAL WORKDAY CHALLENGE',
 brief:'You are the office administrator. Open the manager’s "Workday: Naidoo order" email and complete all seven instructions.',
 concept:'Read all instructions first. Save each file in the customer folder, and archive the folder last.',
 criteria:(()=>{const F=n=>at('Archive/Naidoo/'+n)||at('Customers/Naidoo/'+n);return[
  crit('Customer folder archived (Archive / Naidoo)',10,()=>!!at('Archive/Naidoo')&&!at('Customers/Naidoo'),'Archiving is the last step: move the Naidoo folder.'),
  crit('Order form stored and renamed',10,()=>!!F('Naidoo-order.txt'),'Save the attachment, move it, then rename it.'),
  crit('Quotation has heading, table and total',20,()=>{const d=F('Naidoo Quotation.pdoc')?.data;return !!d&&!!domOf(d.html).querySelector('table')&&!!domOf(d.html).querySelector('h1,h2,h3')&&/naidoo/i.test(textOf(d.html))&&/R\s?4[ ,]?500/.test(textOf(d.html));},'Name, table of items, total R 4500.',true),
  crit('Costing calculates R4500 with a formula',20,()=>{const d=F('Naidoo Costing.psheet')?.data;return !!d&&/^=.*B2.*C2|^=.*C2.*B2/i.test(d.cells.D2||'')&&val(d,'B2')===5&&val(d,'C2')===900&&val(d,'D2')===4500;},'B2 = 5, C2 = 900, D2 = =B2*C2.'),
  crit('Presentation with 3+ titled slides',15,()=>{const s=F('Naidoo Offer.pdeck')?.data.slides;return s?.length>=3&&s.every(x=>x.title.trim());},'Give every slide a title.'),
  crit('Quotation emailed to the customer',15,()=>hasAtt(sent('naidoo@customer.training.local'),'Naidoo Quotation.pdoc')&&words(sent('naidoo@customer.training.local').body)>=8,'Attach the quotation and write a short message.',true),
  crit('Professional email',10,()=>{const m=sent('naidoo@customer.training.local');return !!m&&m.subject.trim().length>5&&/regards/i.test(m.body)&&/(dear|good (morning|afternoon|day)|hello|hi)/i.test(m.body);},'Subject, greeting and Kind regards.')];})(),
 demo:[['Read the manager’s instructions and save the attachment.',()=>{const f=FS.add(at('Downloads').id,'order-form.txt','file','Naidoo Trading');f.kind='txt';show_('mail');}],
  ['Create the customer folder, move and rename the form.',()=>{const c=FS.dir(FS.dir('root','Customers').id,'Naidoo'),f=at('Downloads/order-form.txt');FS.move(f.id,c.id);f.name='Naidoo-order.txt';showDir(c.id);}],
  ['Write the quotation.',()=>{const f=demoDoc(at('Customers/Naidoo').id,'Naidoo Quotation.pdoc',{...newDoc(),html:'<h1>Quotation for Naidoo Trading</h1><table><tr><td>Item</td><td>Qty</td><td>Total</td></tr><tr><td>Printer</td><td>5</td><td>R 4500</td></tr></table>'});show_('docs',f.id);}],
  ['Calculate the cost with a formula.',()=>{const f=FS.write(at('Customers/Naidoo').id,'Naidoo Costing.psheet',{...newSheet(),cells:{A1:'Item',B1:'Qty',C1:'Price',D1:'Total',A2:'Printer',B2:'5',C2:'900',D2:'=B2*C2'}});f.kind='sheet';show_('sheets',f.id);}],
  ['Build a three-slide offer.',()=>{const f=FS.write(at('Customers/Naidoo').id,'Naidoo Offer.pdeck',{theme:'teal',slides:['Our offer','What you get','Next steps'].map(title=>({title,body:'Five printers\nDelivered and set up',layout:'bullets'}))});f.kind='deck';show_('present',f.id);}],
  ['Email the quotation, then archive the folder.',()=>{WS.mail.list.unshift({id:uid(),box:'Sent',from:'you@training.local',to:'naidoo@customer.training.local',subject:'Your printer quotation',body:'Good day\n\nPlease find your quotation for five printers attached.\n\nKind regards',att:[{name:'Naidoo Quotation.pdoc',kind:'doc',data:clone(at('Customers/Naidoo/Naidoo Quotation.pdoc').data)}],read:true});FS.move(at('Customers/Naidoo').id,at('Archive').id);showDir(at('Archive').id);}]]}
];
const taskBy=id=>TASKS.find(t=>t.id===id);

/* ---------- assessment engine ---------- */
function assess(task){
  const items=task.criteria.map(c=>{let ok=false,a;try{ok=!!c.test();a=c.actual?.();}catch{ok=false;}
    return{label:c.label,points:c.points,ok,hint:c.hint,critical:!!c.critical,status:ok?'COMPLETED':a?.wrong?'INCORRECT':'NOT_STARTED',expected:c.expected,actual:a?.text};});
  const max=items.reduce((a,c)=>a+c.points,0),got=items.reduce((a,c)=>a+(c.ok?c.points:0),0);
  const score=Math.round(got/max*100);
  const status=items.every(c=>c.ok)?'COMPLETED':items.some(c=>c.status==='INCORRECT')?'INCORRECT':items.some(c=>c.ok)?'IN_PROGRESS':'NOT_STARTED';
  return{items,score,status,pass:score>=PASS&&items.every(c=>c.ok||!c.critical)};
}
const finalResult=r=>r.reviews.at(-1)?.result??(r.abandoned?'Abandoned':r.pass?'Pass':'Not yet');
const passed=(task,mode)=>S.records.some(r=>r.task===task&&r.mode===mode&&finalResult(r)==='Pass');
function level(t){return passed(t,'assessment')?'Independently competent':passed(t,'practice')?'Task completed':passed(t,'guided')?'Guided ability':S.watched[t]?'Demonstration watched':'Not started';}

// Works for old records too, which have no status of their own.
function statusOf(r){
  if(!r.reviews.length&&r.items.some(c=>c.label.includes('instructor should review')))return'NEEDS_REVIEW';
  return finalResult(r)==='Pass'?'COMPLETED':'INCORRECT';
}
function taskState(id){
  const past=S.records.filter(r=>r.task===id),on=S.active?.task===id;
  return{attempts:past.length+(on?1:0),status:on?'IN_PROGRESS':past.length?statusOf(past.at(-1)):'NOT_STARTED'};
}
// Live progress. Not shown in Assessment, which gives no hints.
function progress(){
  if(!S?.active||DEMO||WS!==S.attempt)return;
  const r=assess(taskBy(S.active.task)),done=S.active.done||={};
  r.items.forEach(c=>{if(c.ok)done[c.label]||=Date.now();else delete done[c.label];});
  const el=$('#prog');
  if(el)el.textContent=S.active.mode==='assessment'?'':` · ${r.items.filter(c=>c.ok).length} of ${r.items.length} verified`+(r.status==='INCORRECT'?' · needs correction':'');
}
addEventListener('pps-change',()=>queueMicrotask(progress));

/* ---------- sessions and task bar ---------- */
let DEMO=null;
function useWS(ws){closeAll();WS=ws;}
function record(extra){
  const a=S.active,t=taskBy(a.task);
  S.records.push({id:uid(),task:t.id,title:t.title,version:t.version||VERSION_T,attempt:S.records.filter(r=>r.task===t.id).length+1,mode:a.mode,learner:S.name,learnerId:S.id,brief:t.brief,hints:a.hints,started:a.started,submitted:Date.now(),work:clone(S.attempt),reviews:[],...extra});
}
async function start(id,mode){
  const t=taskBy(id);
  if(!isOpen(t))return note('This mission opens in '+opensText(t));
  if(S.active&&!await modal('Leave the current task?',h('p',null,'Your unsubmitted attempt will be closed.'),'Leave'))return;
  if(S.active)quit();
  stopDemo();
  if(mode==='demo')return runDemo(t);
  if(mode==='assessment'&&!await modal('Independent assessment',h('div',null,h('p',null,t.brief),h('p',{class:'mute'},`No hints. Pass mark ${PASS}% and every essential item.`)),'Begin'))return;
  S.active={task:id,mode,hints:0,started:Date.now()};S.attempt=newWorkspace();useWS(S.attempt);save();drawBar();openApp(t.app);note('Fresh practice files loaded for this task');
}
function quit(){
  if(S.active?.mode==='assessment')record({abandoned:true,pass:false,score:0,items:[]});
  S.active=null;S.attempt=null;useWS(S.free);save();drawBar();
}
async function submit(){
  const t=taskBy(S.active.task);
  if(!await modal('Submit for marking?',h('p',null,'Only saved files and sent messages are marked.'),'Submit'))return;
  const r=assess(t),done=S.active.done||{};r.items.forEach(c=>{if(c.ok)c.completedAt=done[c.label]||Date.now();});record(r);const rec=S.records.at(-1);S.active=null;S.attempt=null;useWS(S.free);save();drawBar();openApp('portfolio',rec.id);note(r.pass?'Passed: '+r.score+'%':'Not yet: '+r.score+'%');
}
function drawBar(){
  const bar=$('#bar');bar.className=S.active||DEMO?'on':'';bar.replaceChildren();
  if(DEMO){
    const d=DEMO;
    bar.append(h('span',{class:'grow','aria-live':'polite'},h('b',null,`DEMO ${d.i+1}/${d.task.demo.length} `),d.task.demo[d.i][0]),
      btn(d.timer?'Pause':'Play',()=>d.timer?pauseDemo():playDemo()),btn('Next',()=>{pauseDemo();stepDemo();}),btn('Replay',()=>runDemo(d.task)),btn('Exit',()=>{stopDemo();openApp('learn');},'violet'));
    return;
  }
  if(!S.active)return;
  const t=taskBy(S.active.task),m=S.active.mode;
  bar.append(h('span',{class:'grow'},h('b',null,m.toUpperCase()+': '),t.title,h('span',{id:'prog','aria-live':'polite'})),
    btn('Brief',()=>modal(t.title,h('div',null,h('p',null,t.brief),h('h3',null,'Marked on'),h('ul',null,t.criteria.map(c=>h('li',null,`${c.label} (${c.points})`)))),'Close')),
    m==='guided'?btn('Instructor',instructor):null,
    btn('Submit',submit,'primary'),btn('Quit',async()=>{if(await modal('Quit task?',h('p',null,m==='assessment'?'This is recorded as an abandoned assessment.':'This attempt is discarded.'),'Quit'))quit();}));
  progress();
}
function stepDemo(){
  const d=DEMO;if(!d)return;
  if(d.i>=d.task.demo.length-1){pauseDemo();S.watched[d.task.id]=true;save();note('Demonstration finished. Watching is not yet competence.');return;}
  d.i++;d.task.demo[d.i][1]();drawBar();
}
function playDemo(){if(!DEMO)return;DEMO.timer=setInterval(stepDemo,3200);drawBar();}
function pauseDemo(){if(!DEMO)return;clearInterval(DEMO.timer);DEMO.timer=null;drawBar();}
function runDemo(task){stopDemo();DEMO={task,i:0,timer:null};useWS(newWorkspace());task.demo[0][1]();playDemo();}
function stopDemo(){if(!DEMO)return;clearInterval(DEMO.timer);DEMO=null;useWS(S.attempt||S.free);drawBar();}

/* ---------- instructor (rule-based, optional local AI) ---------- */
function instructor(){
  const t=taskBy(S.active.task),r=assess(t),miss=r.items.filter(c=>!c.ok);
  const next=miss[0],fails=S.active.fails||={};if(next){fails[next.label]=(fails[next.label]||0)+1;S.active.hints++;save();}
  const q=h('input',{placeholder:'Ask a question…',style:'width:100%'}),ans=h('p',{style:'white-space:pre-wrap'});
  const askAI=async()=>{
    const question=q.value.trim();if(!question)return;
    const now=assess(t),task=t.brief,left=now.items.filter(c=>!c.ok),ok=now.items.filter(c=>c.ok);
    const missing=`Checked by the app: ${ok.length} of ${now.items.length} done. NOT DONE: ${left.map(c=>c.label+(c.actual?' ['+c.actual+']':'')).join('; ')||'none'}. DONE: ${ok.map(c=>c.label).join('; ')||'none'}.`;
    const post=(url,headers,body)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},signal:AbortSignal.timeout(60000),body:JSON.stringify(body)});
    ans.textContent='Thinking…';
    try{
      if(CLOUD_URL&&S.code){
        const res=await post(CLOUD_URL.replace(/\/$/,'')+'/hint',{'X-Class-Code':S.code},{task,missing:missing.slice(0,1900),question}),d=await res.json();
        ans.textContent=res.ok?d.answer:d.error+'\n\n'+t.concept;
      }else if(S.ai?.url){
        const res=await post(S.ai.url.replace(/\/$/,'')+'/api/generate',{},{model:S.ai.model,stream:false,prompt:`You are a patient computer literacy instructor. Give a hint, not the finished answer.\nTask: ${task}\nStill missing: ${missing}\nQuestion: ${question}`});
        if(!res.ok)throw 0;ans.textContent=(await res.json()).response;
      }else ans.textContent=t.concept+'\n\nFor your own questions, enter the class code in Settings.';
    }catch{ans.textContent='The AI instructor is not reachable.\n\n'+t.concept;}
  };
  modal('Instructor',h('div',null,h('p',null,t.concept),h('p',null,`${r.items.length-miss.length} of ${r.items.length} items complete.`),
    next?h('div',{class:'panel'},h('b',null,'Next: '+next.label),h('p',null,next.hint),next.actual?h('p',{class:'mute'},'Now: '+next.actual):null,fails[next.label]>2?h('p',{class:'warn'},'Take it one small step: do only this item, then ask again. You can also watch the demonstration after leaving the task.'):null)
      :h('p',{class:'pass'},'Everything checks out. Submit when ready.'),
    q,h('small',null,'Adults (18+) only. Questions go to Google Gemini and may be reviewed. Do not type names or personal details.'),h('div',{class:'btns'},btn('Ask',askAI)),ans),'Close');
}

/* ---------- Training, Portfolio, Settings ---------- */
APPS.learn={name:'Training',glyph:'★',render(root){
  const nextT=TASKS.find(t=>isOpen(t)&&!passed(t.id,'assessment'));
  root.append(h('div',{class:'scroll'},h('h2',null,'Don’t tell us you know computers. Show us what you can do with them.'),
    h('p',{class:'mute'},nextT?'Recommended next: '+nextT.title:'Every open mission passed independently.'),
    TASKS.map(t=>!isOpen(t)?h('div',{class:'panel locked'},h('b',null,t.title),h('small',null,'Opens '+opensText(t))):h('div',{class:'panel'},h('b',null,t.title),h('div',{class:passed(t.id,'assessment')?'pass':'mute'},level(t.id)),h('small',{class:'mute'},`${taskState(t.id).status} · attempts: ${taskState(t.id).attempts}`),h('p',null,t.brief),
      h('div',{class:'btns'},[['demo','Demonstration'],['guided','Guided'],['practice','Practice'],['assessment','Assessment']].map(([m,l])=>btn(l,()=>start(t.id,m),m==='assessment'?'violet':''))))),
    !S.allOpen&&TASKS.some(t=>!isOpen(t))?btn('Instructor: open all missions now',async()=>{
      if(!S.pin)return note('Set an instructor PIN in Settings first');
      const p=await ask('Instructor PIN');if(p===null)return;if(await hash(p)!==S.pin)return note('Wrong PIN');
      S.allOpen=true;save();draw('learn');drawDesk();}):null));
}};
const when=t=>new Date(t).toLocaleString('en-ZA',{dateStyle:'medium',timeStyle:'short'});
const workSummary=ws=>{const saved=WS;WS=ws;const out=[...FS.live().filter(x=>x.id!=='root').map(x=>FS.path(x.id)),...ws.mail.list.filter(m=>m.box==='Sent').map(m=>`Sent → ${m.to}: ${m.subject}`)];WS=saved;return out.sort();};
function report(r){
  return ['PIXELPROTECH SKILLS — ASSESSMENT RECORD','Practice evidence stored on the learner device. Not tamper-proof certification.',`Status: ${statusOf(r)}`,`Learner: ${r.learner} (${r.learnerId})`,`Task: ${r.title} v${r.version} — ${r.mode}`,`Started: ${when(r.started)}`,`Submitted: ${when(r.submitted)}`,`Automatic score: ${r.score}%  Result: ${finalResult(r)}  Hints: ${r.hints}`,'',...r.items.map(c=>`${c.ok?'[x]':'[ ]'} ${c.label} (${c.points})`+(c.expected?`\n    Expected: ${c.expected}\n    Actual: ${c.actual}`:'')),'',...r.reviews.map(v=>`Review ${when(v.t)} by ${v.by}: ${v.result} — ${v.reason}`),'',"Files and messages submitted:",...workSummary(r.work)].join('\n');
}
async function review(r){
  if(!S.pin)return note('Set an instructor PIN in Settings first');
  const pin=h('input',{type:'password',inputMode:'numeric'}),by=h('input'),res=h('select',null,['Pass','Not yet'].map(v=>h('option',{value:v},v))),why=h('textarea',{rows:3});
  if(!await modal('Instructor review',h('div',null,[['PIN',pin],['Your name',by],['Decision',res],['Reason',why]].map(([l,e])=>h('label',{class:'field'},l,e))),'Record'))return;
  if(await hash(pin.value)!==S.pin)return note('Wrong PIN');
  if(!by.value.trim()||!why.value.trim())return note('Name and reason are required');
  r.reviews.push({by:by.value.trim(),result:res.value,reason:why.value.trim(),t:Date.now()});save();draw('portfolio');
}
APPS.portfolio={name:'Portfolio',glyph:'✓',render(root,st){
  if(st.arg){st.id=st.arg;st.arg=null;}
  const r=S.records.find(x=>x.id===st.id),again=()=>draw('portfolio');
  if(r){root.append(h('div',{class:'scroll'},btn('‹ All records',()=>{st.id=null;again();}),h('h2',null,r.title),
    h('p',{class:finalResult(r)==='Pass'?'pass':'fail'},`${finalResult(r)} · ${r.score}% · ${r.mode}`),h('p',{class:'mute'},when(r.submitted)+(r.hints?` · ${r.hints} hint(s)`:'')),h('p',null,`Status: ${statusOf(r)}`+(r.attempt?` · attempt ${r.attempt}`:'')),h('p',{class:'warn'},'Practice evidence stored on this device. Not tamper-proof certification.'),
    r.items.map(c=>h('div',{class:'row'},h('span',{class:c.ok?'pass':'fail'},c.ok?'✓':'✕'),h('span',{class:'grow'},c.label,c.expected?h('div',{class:'mute'},`Expected: ${c.expected}`):null,c.actual?h('div',{class:'mute'},`Actual: ${c.actual}`):null,c.completedAt?h('div',{class:'mute'},`Completed: ${when(c.completedAt)}`):null,!c.ok&&r.mode!=='assessment'?h('div',{class:'mute'},c.hint):null),h('small',null,c.points))),
    h('h3',null,'Submitted work'),h('ul',null,workSummary(r.work).map(x=>h('li',null,x))),
    r.reviews.map(v=>h('div',{class:'panel'},`${v.result} — ${v.reason}`,h('div',{class:'mute'},`${v.by}, ${when(v.t)}`))),
    h('div',{class:'btns'},btn('Instructor review',()=>review(r)),btn('Download record',()=>download(`record-${r.task}-${r.id}.txt`,report(r))))));return;}
  const gaps={};S.records.forEach(x=>x.items.filter(c=>!c.ok).forEach(c=>gaps[c.label]=(gaps[c.label]||0)+1));
  const repeat=Object.entries(gaps).filter(g=>g[1]>1).sort((a,b)=>b[1]-a[1]).slice(0,5);
  root.append(h('div',{class:'scroll'},h('h2',null,S.name),h('h3',null,'Skills'),TASKS.map(t=>h('div',{class:'row'},h('span',{class:'grow'},t.title),h('small',{class:passed(t.id,'assessment')?'pass':''},level(t.id)))),
    repeat.length?[h('h3',null,'Needs practice'),h('ul',null,repeat.map(([l,n])=>h('li',null,`${l} (missed ${n} times)`)))]:null,
    h('h3',null,'History'),[...S.records].reverse().map(x=>h('div',{class:'row'},h('button',{type:'button',class:'grow',onclick:()=>{st.id=x.id;again();}},x.title,h('div',{class:'mute'},`${x.mode} · ${when(x.submitted)}`)),h('span',{class:finalResult(x)==='Pass'?'pass':'fail'},finalResult(x)))),
    S.records.length?null:h('p',{class:'mute'},'No attempts yet.')));
}};
const hash=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pps:'+s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
let META,installEvt;
async function switchLearner(id,name){
  if(S)await flush();
  S=await DB.get('learner:'+id);
  if(!S)S={id,name:name||'Learner',records:[],watched:{},free:newWorkspace(),active:null,attempt:null,pin:'',ai:null};
  META.current=id;await DB.set('meta',META);await flush();
  DEMO=null;useWS(S.active?S.attempt:S.free);drawBar();
}
APPS.settings={name:'Settings',glyph:'⛭',render(root){
  const again=()=>draw('settings');
  const imp=h('input',{type:'file',accept:'.json',hidden:true,onchange:async e=>{
    try{const d=JSON.parse(await e.target.files[0].text());if(d.app!=='pps'||!d.learner?.free?.nodes?.root||!Array.isArray(d.learner.records))throw 0;
      if(!await modal('Restore backup?',h('p',null,'This adds it as a separate learner.'),'Restore'))return;
      const L=d.learner;L.id=uid();L.name+=' (restored)';L.active=L.attempt=null;L.ai=null;L.code='';L.pin=S.pin;await DB.set('learner:'+L.id,L);META.list.push({id:L.id,name:L.name});await switchLearner(L.id);openApp('settings');}
    catch{note('That is not a valid backup file');}}});
  root.append(h('div',{class:'scroll'},
    h('h3',null,'Learner'),h('select',{'aria-label':'Current learner',onchange:async e=>{await switchLearner(e.target.value);openApp('settings');}},META.list.map(l=>h('option',{value:l.id,selected:l.id===S.id},l.name))),
    h('div',{class:'btns'},btn('Rename',async()=>{const n=await ask('Learner name',S.name);if(n){S.name=n;META.list.find(l=>l.id===S.id).name=n;await DB.set('meta',META);save();again();}}),
      btn('New learner',async()=>{const n=await ask('New learner name');if(n){const id=uid();META.list.push({id,name:n});await switchLearner(id,n);openApp('settings');}})),
    h('h3',null,'Backup'),h('div',{class:'btns'},btn('Export backup',()=>download('pps-backup.json',JSON.stringify({app:'pps',learner:{...S,pin:'',ai:null,code:''}}),'application/json')),btn('Restore backup',()=>imp.click()),imp,
      btn('Reset practice desktop',async()=>{if(S.active)return note('Finish the task first');if(await modal('Reset?',h('p',null,'Your free-practice files and mail are replaced. Assessment records stay.'),'Reset')){S.free=newWorkspace();useWS(S.free);save();openApp('settings');}})),
    h('h3',null,'Instructor'),h('div',{class:'btns'},btn(S.pin?'Change PIN':'Set PIN',async()=>{
      if(S.pin){const old=await ask('Current PIN');if(old===null||await hash(old)!==S.pin)return note('Wrong PIN');}
      const p=await ask('New instructor PIN (4 or more characters)');if(p&&p.length>=4){S.pin=await hash(p);save();again();note('PIN saved');}})),
    h('p',{class:'mute'},'Records live on this device. The PIN deters casual changes but is not tamper-proof.'),
    h('h3',null,'AI instructor (optional)'),h('label',{class:'field'},'Class code',h('input',{type:'password',value:S.code||'',autocomplete:'off',onchange:e=>{S.code=e.target.value.trim();save();note('Class code saved');}})),h('label',{class:'field'},'Ollama address',h('input',{value:S.ai?.url||'',placeholder:'http://localhost:11434',onchange:e=>{S.ai={...S.ai,url:e.target.value.trim(),model:S.ai?.model||'llama3.2'};save();}})),
    h('label',{class:'field'},'Model',h('input',{value:S.ai?.model||'llama3.2',onchange:e=>{S.ai={...S.ai,model:e.target.value.trim()};save();}})),
    installEvt?[h('h3',null,'Install'),btn('Install on this device',async()=>{installEvt.prompt();await installEvt.userChoice;installEvt=null;again();},'primary')]:null,
    h('h3',null,'About'),h('div',{class:'panel director'},h('img',{src:'director.jpg',alt:'Lindokuhle Rojas Mabika'}),h('div',null,h('img',{src:'icon-192.png',alt:'PixelProTech logo',style:'width:72px;height:72px;border:0'}),h('h2',null,'Lindokuhle Rojas Mabika'),h('p',{class:'pass'},'Founder & Director'),h('p',null,'PixelProTech Solutions (Pty) Ltd'),h('small',null,'Reg 2026/622131/07 · Centurion, Gauteng'))),
    h('p',null,'pixelprotechsolutions.co.za'),h('p',null,'pixelprotechsolutions@proton.me · 065 197 1461')));
}};

/* ---------- shell ---------- */
$('#btnNotes').onclick=()=>{modal('Notifications',h('div',null,NOTES.length?NOTES.map(n=>h('p',null,h('small',null,n.t.toLocaleTimeString('en-ZA',{hour:'2-digit',minute:'2-digit'})+' '),n.msg)):h('p',null,'Nothing new.')),'Close');$('#badge').textContent='';};
$('#btnSearch').onclick=()=>{
  const out=h('div'),go=fn=>{$('#dlg').close();fn();};
  const q=h('input',{type:'search',placeholder:'Apps, tasks, files',style:'width:100%',oninput:()=>{const s=q.value.toLowerCase();if(!s)return out.replaceChildren();
    out.replaceChildren(...[...Object.entries(APPS).filter(([,a])=>a.name.toLowerCase().includes(s)).map(([id,a])=>['App: '+a.name,()=>openApp(id)]),
      ...TASKS.filter(t=>t.title.toLowerCase().includes(s)).map(t=>['Task: '+t.title,()=>openApp('learn')]),
      ...FS.live().filter(f=>f.id!=='root'&&f.name.toLowerCase().includes(s)).slice(0,20).map(f=>['File: '+f.name,()=>{if(f.type==='dir')showDirOnly(f.id);else openFile(f);}])
    ].map(([l,fn])=>h('p',null,btn(l,()=>go(fn)))));}});
  modal('Search',h('div',null,q,out),'Close');q.focus();
};
function showDirOnly(id){openApp('files');WINS.files.state.dir=id;draw('files');}
function tick(){const d=new Date();$('#clock').textContent=d.toLocaleTimeString('en-ZA',{hour:'2-digit',minute:'2-digit'})+'\n'+d.toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'short'});}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;note('You can install this app from Settings');});
// Android back button: close a dialog or minimise the front window before leaving the app.
addEventListener('popstate',()=>{
  const dlg=$('#dlg'),open=Object.values(WINS).filter(w=>w.el.style.display!=='none').sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0];
  if(dlg.open)dlg.close();else if(open){open.el.style.display='none';drawDock();}else return history.back();
  history.pushState({pps:1},'');
});
async function boot(){
  try{
    META=await DB.get('meta');
    if(!META){META={list:[{id:uid(),name:'Learner'}],current:null};META.current=META.list[0].id;}
    await switchLearner(META.current);
  }catch(e){$('#icons').textContent='Storage is blocked on this browser. Turn off private mode and reload.';console.error(e);return;}
  drawDesk();drawDock();tick();setInterval(tick,15000);
  if(!history.state?.pps)history.pushState({pps:1},'');
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
  document.body.dataset.ready='1';
}
