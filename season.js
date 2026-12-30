'use strict';
/* ---------- Season 2027: one new mission a month, marked from the real workspace ---------- */
const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
const isOpen=t=>!t.opens||!!S?.allOpen||monthNow()>=t.opens;
const opensText=t=>new Date(t.opens+'-01T12:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});

// Extra practice material in every fresh workspace.
const baseWorkspace=newWorkspace;
newWorkspace=function(){
  const ws=baseWorkspace(),prev=WS;WS=ws;
  const dl=at('Downloads'),docs=at('Documents');
  const file=(p,n,t)=>{FS.add(p.id,n,'file',t).kind='txt';};
  file(dl,'new doc (3).txt','MINUTES: youth committee meeting');
  file(dl,'asdfgh.txt','ELECTRICITY BILL: account for February');
  file(dl,'final-FINAL2.txt','OLD DRAFT - replaced, please delete');
  const sheet=(name,cells)=>{FS.add(docs.id,name,'file',{...newSheet(),cells}).kind='sheet';};
  const rows=(head,data)=>{const c={};[head,...data].forEach((r,i)=>r.forEach((v,j)=>c[colName(j)+(i+1)]=String(v)));return c;};
  sheet('Budget.psheet',{...rows(['Item','Planned','Actual','Difference','Status'],[['Transport',900,1050],['Data',300,250],['Food',1500,1500],['Stationery',200,320]]),A6:'Total'});
  sheet('Stock.psheet',{...rows(['Item','In stock','Minimum','Status'],[['Paper reams',4,10],['Toner',6,2],['Pens',12,20],['Staplers',5,3],['Folders',1,15]]),A8:'Items to order'});
  ws.mail.list.push({id:uid(),box:'Inbox',from:'sipho@customer.training.local',to:'you@training.local',subject:'My laptop is still not ready',body:'Hello,\n\nYou told me my laptop would be ready on Monday. It is now Wednesday and nobody has phoned me. When can I collect it?\n\nSipho',att:[]});
  WS=prev;return ws;
};

// A formula counts only if it stays right when the numbers change.
function tracks(d,ref,cols,expected){
  if(!String(d?.cells[ref]||'').startsWith('='))return false;
  return [[1,0],[3,7],[0,50]].every(([m,k],n)=>{
    const cells={...d.cells};
    Object.keys(cells).forEach(key=>{const x=key.match(/^([A-Z])(\d+)$/);if(x&&cols.includes(x[1])&&+x[2]>1&&!String(cells[key]).startsWith('='))cells[key]=String(Math.abs(+cells[key]*m+k-(n===2?+x[2]*9:0)));});
    const ev=evaluator(cells),got=ev(ref),want=expected(ev);
    return typeof want==='number'?typeof got==='number'&&Math.abs(got-want)<0.005:String(got).toUpperCase()===want;});
}
const data=p=>at(p)?.data;
const html=p=>data(p)?.html;
const saveAs=(path,kind,d)=>{const i=path.lastIndexOf('/'),f=FS.write(at(path.slice(0,i)).id,path.slice(i+1),d);f.kind=kind;return f;};
const reply=()=>sent('sipho@customer.training.local');

TASKS.push(
{id:'cv',opens:'2026-12',app:'docs',title:'A CV that gets read',
 brief:'Make a CV for a practice person, Thandi Mokoena. Heading 1 with the name. Headings "Profile", "Education", "Experience" and "Skills". A bulleted list of at least 3 skills. An email address. Between 60 and 350 words. Save as Thandi CV.pdoc in Documents.',
 concept:'An employer scans a CV in seconds. Clear headings and short points beat long paragraphs.',
 criteria:[
  crit('Saved as Thandi CV.pdoc in Documents',10,()=>at('Documents/Thandi CV.pdoc')?.kind==='doc','Press Save and pick Documents.',true),
  crit('Name as the main heading',15,()=>/thandi mokoena/i.test(domOf(html('Documents/Thandi CV.pdoc')).querySelector('h1')?.textContent||''),'Style → Heading 1.'),
  crit('Four section headings',30,()=>{const t=[...domOf(html('Documents/Thandi CV.pdoc')).querySelectorAll('h2,h3')].map(e=>e.textContent.trim().toLowerCase());return ['profile','education','experience','skills'].every(x=>t.includes(x));},'Use Style → Heading 2 for each.',true),
  crit('Skills as a bulleted list',20,()=>domOf(html('Documents/Thandi CV.pdoc')).querySelectorAll('ul li').length>=3,'Press • List.'),
  crit('Email address included',15,()=>/[\w.]+@[\w.]+\.\w+/.test(textOf(html('Documents/Thandi CV.pdoc'))),'For example thandi@training.local.'),
  crit('60 to 350 words',10,()=>{const n=words(textOf(html('Documents/Thandi CV.pdoc')));return n>=60&&n<=350;},'Say enough, then stop.')],
 demo:[['Open Docs.',()=>show_('docs',null)],['Write the CV with headings and a skills list, then save.',()=>{const f=saveAs('Documents/Thandi CV.pdoc','doc',{...newDoc(),html:'<h1>Thandi Mokoena</h1><p>thandi@training.local · Pretoria</p><h2>Profile</h2><p>Reliable matric graduate who learns quickly, arrives on time and enjoys helping people solve everyday computer problems at school and at home.</p><h2>Education</h2><p>National Senior Certificate, with Computer Applications Technology.</p><h2>Experience</h2><p>Volunteer at the community library computer room: helped visitors print, type letters and send email every Saturday.</p><h2>Skills</h2><ul><li>Typing and formatting documents</li><li>Spreadsheets with formulas</li><li>Professional email</li></ul>'});show_('docs',f.id);}]]},
{id:'budget',opens:'2027-01',app:'sheets',title:'Month-end budget',
 brief:'Open Documents / Budget.psheet. In D2:D5 calculate Planned minus Actual. In E2:E5 use IF to show OVER when the difference is below zero, otherwise OK. Total B, C and D in row 6. Save.',
 concept:'IF lets a sheet make a decision: =IF(test, value if true, value if false).',
 criteria:[
  crit('Differences are formulas',30,()=>[2,3,4,5].every(r=>tracks(data('Documents/Budget.psheet'),'D'+r,['B','C'],ev=>ev('B'+r)-ev('C'+r))),'D2 is =B2-C2. Fill down.',true),
  crit('OVER / OK decided with IF',40,()=>[2,3,4,5].every(r=>tracks(data('Documents/Budget.psheet'),'E'+r,['B','C'],ev=>ev('B'+r)-ev('C'+r)<0?'OVER':'OK')),'E2 is =IF(D2<0,"OVER","OK").',true),
  crit('Totals in row 6',30,()=>['B','C','D'].every(c=>tracks(data('Documents/Budget.psheet'),c+'6',['B','C'],ev=>[2,3,4,5].reduce((a,r)=>a+(c==='D'?ev('B'+r)-ev('C'+r):ev(c+r)),0))),'Use =SUM(B2:B5).')],
 demo:[['Open Budget.psheet.',()=>show_('sheets',at('Documents/Budget.psheet').id)],['Add the formulas and save.',()=>{const f=at('Documents/Budget.psheet');[2,3,4,5].forEach(r=>{f.data.cells['D'+r]=`=B${r}-C${r}`;f.data.cells['E'+r]=`=IF(D${r}<0,"OVER","OK")`;});['B','C','D'].forEach(c=>f.data.cells[c+'6']=`=SUM(${c}2:${c}5)`);show_('sheets',f.id);}]]},
{id:'cleanup',opens:'2027-02',app:'files',title:'Rescue the Downloads folder',
 brief:'Open the three badly named files in Downloads to see what they are. Move the minutes to Documents / Meetings as Minutes.txt. Move the bill to Documents / Bills as Electricity-bill.txt. Send the old draft to the Recycle area.',
 concept:'A file name should say what is inside, so you can find it again without opening it.',
 criteria:[
  crit('Minutes.txt filed in Documents / Meetings',35,()=>/^MINUTES/.test(data('Documents/Meetings/Minutes.txt')||''),'Rename, then Move to…',true),
  crit('Electricity-bill.txt filed in Documents / Bills',35,()=>/^ELECTRICITY/.test(data('Documents/Bills/Electricity-bill.txt')||''),'Open each file first to find the bill.',true),
  crit('Old draft in the Recycle area, nothing else',30,()=>{const bin=Object.values(WS.nodes).filter(x=>x.trash);return bin.length===1&&/^OLD DRAFT/.test(bin[0].data);},'Use ⋮ then Delete on the old draft only.',true)],
 demo:[['Look inside Downloads.',()=>showDir(at('Downloads').id)],['Rename and file the two real documents, then delete the draft.',()=>{const docs=at('Documents').id;[['new doc (3).txt','Meetings','Minutes.txt'],['asdfgh.txt','Bills','Electricity-bill.txt']].forEach(([a,dir,b])=>{const f=at('Downloads/'+a);FS.move(f.id,FS.dir(docs,dir).id);f.name=b;});FS.trash(at('Downloads/final-FINAL2.txt').id);showDir(docs);}]]},
{id:'wifi',opens:'2027-03',app:'lab',title:'Wi-Fi connected, no internet',
 brief:'In System Lab, open "Laptop shows Wi-Fi but no internet". Choose the five safe steps in order, leave out unsafe actions, pick the likely cause and press Record diagnosis.',
 concept:'Work outwards: this laptop, then the router, then the internet, then names (DNS).',
 criteria:(()=>{const run=()=>WS.flags.lab?.wifi?.done?WS.flags.lab.wifi:null,c=CASES.wifi;return[
  crit('All safe steps chosen',30,()=>c.steps.every(s=>run()?.steps.includes(s)),'Select every sensible check.'),
  crit('Steps in a logical order',30,()=>run()?.steps.filter(s=>c.steps.includes(s)).join()===c.steps.join(),'Start with what fails, finish with DNS.'),
  crit('No unsafe action',20,()=>!!run()&&!run().steps.some(s=>c.unsafe.includes(s)),'Do not reset or disable things to guess.',true),
  crit('Correct likely cause',20,()=>run()?.cause===c.cause,'Phones work, so think about this laptop.',true)];})(),
 demo:[['Read the fault report.',()=>show_('lab')],['Test outwards from the laptop, then record.',()=>{(WS.flags.lab||={}).wifi={steps:[...CASES.wifi.steps],cause:0,done:true};show_('lab');WINS.lab.state.case='wifi';draw('lab');}]]},
{id:'customer',opens:'2027-04',app:'mail',title:'Answer an unhappy customer',
 brief:'Reply to Sipho. Apologise, give him a day he can collect, thank him, and end with Kind regards. At least 25 words, no shouting in capitals. Then move his message to Archive.',
 concept:'Say sorry once, give a clear next step, keep it calm.',
 criteria:[
  crit('Replied to Sipho',20,()=>!!reply(),'Open his message and press Reply.',true),
  crit('Apologises and thanks him',25,()=>/sorry|apolog/i.test(reply()?.body||'')&&/thank/i.test(reply()?.body||''),'One honest apology, one thank you.'),
  crit('Gives a clear day',25,()=>/monday|tuesday|wednesday|thursday|friday|saturday|today|tomorrow/i.test(reply()?.body||''),'He asked when. Answer that.',true),
  crit('Calm, complete and signed off',20,()=>{const b=reply()?.body||'';return words(b)>=25&&/regards/i.test(b)&&!/\b[A-Z]{4,}\b/.test(b)&&!b.includes('!!');},'25 words or more, then Kind regards.'),
  crit('His message archived',10,()=>WS.mail.list.some(m=>m.from.startsWith('sipho@')&&m.box==='Archive'),'Use Move to… Archive.')],
 demo:[['Read Sipho’s message.',()=>show_('mail')],['Reply calmly, then archive it.',()=>{WS.mail.list.unshift({id:uid(),box:'Sent',from:'you@training.local',to:'sipho@customer.training.local',subject:'Re: My laptop is still not ready',body:'Good day Sipho\n\nI am sorry we did not phone you. Your laptop has been tested and you can collect it tomorrow from ten in the morning. Thank you for your patience.\n\nKind regards',att:[],read:true});WS.mail.list.find(m=>m.from.startsWith('sipho@')).box='Archive';show_('mail');WINS.mail.state.box='Sent';draw('mail');}]]},
{id:'programme',opens:'2027-05',app:'docs',title:'Community day programme',
 brief:'Make a landscape page with a heading, and a table headed Time and Activity with at least 4 activities. Write times like 09:00, earliest first. Save as Community Programme.pdoc in Documents.',
 concept:'A programme is read at a glance: one row per activity, times in order.',
 criteria:[
  crit('Saved in Documents, landscape',25,()=>data('Documents/Community Programme.pdoc')?.orient==='landscape','Use the orientation menu, then Save.',true),
  crit('Has a heading',15,()=>!!domOf(html('Documents/Community Programme.pdoc')).querySelector('h1,h2'),'Style → Heading 1.'),
  crit('Table headed Time and Activity',30,()=>{const r=domOf(html('Documents/Community Programme.pdoc')).querySelector('tr');return /time/i.test(r?.cells[0]?.textContent)&&/activity/i.test(r?.cells[1]?.textContent);},'Press Table and type 5x2.',true),
  crit('Four or more times, in order',30,()=>{const r=[...domOf(html('Documents/Community Programme.pdoc')).querySelectorAll('tr')].slice(1).map(x=>x.cells[0]?.textContent.trim()).filter(Boolean);return r.length>=4&&r.every((t,i)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)&&(!i||t>r[i-1]));},'Use 24-hour times, two digits for the hour.',true)],
 demo:[['Open Docs.',()=>show_('docs',null)],['Set landscape, add the heading and table, save.',()=>{const f=saveAs('Documents/Community Programme.pdoc','doc',{...newDoc(),orient:'landscape',html:'<h1>Community Day</h1><table><tr><td>Time</td><td>Activity</td></tr><tr><td>09:00</td><td>Welcome</td></tr><tr><td>10:00</td><td>Computer help desk</td></tr><tr><td>12:00</td><td>Lunch</td></tr><tr><td>13:00</td><td>Prize giving</td></tr></table>'});show_('docs',f.id);}]]},
{id:'stock',opens:'2027-06',app:'sheets',title:'Stock count: what to reorder',
 brief:'Open Documents / Stock.psheet. In D2:D6 show ORDER when stock is below the minimum, otherwise OK. In B8 count how many items need ordering. Save.',
 concept:'COUNTIF counts the cells that match: =COUNTIF(D2:D6,"ORDER").',
 criteria:[
  crit('Status worked out with a formula',55,()=>[2,3,4,5,6].every(r=>tracks(data('Documents/Stock.psheet'),'D'+r,['B','C'],ev=>ev('B'+r)<ev('C'+r)?'ORDER':'OK')),'D2 is =IF(B2<C2,"ORDER","OK").',true),
  crit('B8 counts the items to order',45,()=>tracks(data('Documents/Stock.psheet'),'B8',['B','C'],ev=>[2,3,4,5,6].filter(r=>ev('B'+r)<ev('C'+r)).length),'Use COUNTIF on column D.',true)],
 demo:[['Open Stock.psheet.',()=>show_('sheets',at('Documents/Stock.psheet').id)],['Add IF and COUNTIF, then save.',()=>{const f=at('Documents/Stock.psheet');[2,3,4,5,6].forEach(r=>f.data.cells['D'+r]=`=IF(B${r}<C${r},"ORDER","OK")`);f.data.cells.B8='=COUNTIF(D2:D6,"ORDER")';show_('sheets',f.id);}]]},
{id:'pitch',opens:'2027-07',app:'present',title:'Pitch your service',
 brief:'Make 4 slides titled Problem, Solution, Price and Contact, in that order. Use the dark or teal theme. Each slide has 1 to 3 points of 10 words or fewer. The Price slide shows an amount in Rand, such as R150. Save as My Pitch.pdeck in Documents.',
 concept:'People remember a problem, what fixes it, what it costs and how to reach you.',
 criteria:[
  crit('Saved as My Pitch.pdeck in Documents',15,()=>at('Documents/My Pitch.pdeck')?.kind==='deck','Press Save.',true),
  crit('Four titles in order',30,()=>(data('Documents/My Pitch.pdeck')?.slides||[]).map(s=>s.title.trim().toLowerCase()).join('|')==='problem|solution|price|contact','Problem, Solution, Price, Contact.',true),
  crit('Dark or teal theme',10,()=>['dark','teal'].includes(data('Documents/My Pitch.pdeck')?.theme),'Change the theme menu.'),
  crit('Short points on every slide',25,()=>{const s=data('Documents/My Pitch.pdeck')?.slides;return s?.length===4&&s.every(x=>{const p=x.body.split('\n').filter(l=>l.trim());return p.length>=1&&p.length<=3&&p.every(l=>words(l)<=10);});},'Cut every extra word.'),
  crit('Price in Rand',20,()=>/R\s?\d/.test(data('Documents/My Pitch.pdeck')?.slides.find(s=>/price/i.test(s.title))?.body||''),'For example R150 per visit.')],
 demo:[['Open Present.',()=>show_('present',null)],['Four short slides, dark theme, then save.',()=>{const f=saveAs('Documents/My Pitch.pdeck','deck',{theme:'dark',slides:[['Problem','Offices lose hours to slow computers'],['Solution','We clean, repair and train on site'],['Price','R150 per computer'],['Contact','hello@training.local']].map(([title,body])=>({title,body,layout:'bullets'}))});show_('present',f.id);}]]},
{id:'backup',opens:'2027-08',app:'files',title:'Back up before it breaks',
 brief:'Create Home / Backup. Copy Documents / Sales.psheet and Downloads / monthly-report.txt into it. The originals must stay where they are.',
 concept:'A backup is a second copy. If you move the only copy, you have no backup.',
 criteria:[
  crit('Backup holds the sales sheet',35,()=>!!at('Backup/Sales.psheet'),'Use ⋮ then Copy to…',true),
  crit('Backup holds the monthly report',35,()=>!!at('Backup/monthly-report.txt'),'Copy it from Downloads.',true),
  crit('Originals still in place',30,()=>!!at('Documents/Sales.psheet')&&!!at('Downloads/monthly-report.txt')&&!!at('Backup'),'Copy, do not move.',true)],
 demo:[['Go to Home.',()=>showDir('root')],['Make Backup and copy both files into it.',()=>{const b=FS.dir('root','Backup').id;FS.copy(at('Documents/Sales.psheet').id,b);FS.copy(at('Downloads/monthly-report.txt').id,b);showDir(b);}]]}
);
