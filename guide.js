/* ---------- Guide box: built-in help about the app and the company (no AI, works offline) ---------- */
const GUIDE=[
 ['Start here','Open Training, choose a task and tap Demonstration to watch it, then Guided to try it with help. Practice is on your own. Assessment counts towards your skills.'],
 ['The apps','File Desk: folders and files. Docs: documents. Sheets: calculations. Present: slides. Mailroom: email practice. Web Desk: safe browsing. System Lab: fault finding. Portfolio: your records. Settings: learner, backup, PIN and class code.'],
 ['AI instructor','Start a task in Guided mode and tap Instructor. To ask your own questions, enter your class code in Settings. Adults (18+) only. Do not type names or personal details.'],
 ['Proofprint','The woven form on your desktop is grown from your own results. Each thread is one skill: faint means not started, violet watched or guided, teal practised, gold proven in assessment. Drag to turn it, tap a thread to name it.'],
 ['Missions and drill','A new mission opens each month from January to August 2027. Prove every skill to earn the Season Seal in September. The daily drill gives five new questions a day.'],
 ['Saving your work','Your work is stored on this device only. Use Settings > Export backup to keep a copy.'],
 ['About the company','PixelProTech Solutions (Pty) Ltd, Reg 2026/622131/07, Centurion, Gauteng. Founder and Director: Lindokuhle Rojas Mabika.'],
 ['Contact us','Website: pixelprotechsolutions.co.za\nEmail: pixelprotechsolutions@proton.me\nPhone: 065 197 1461']
];
function openGuide(){
  const out=h('p',{style:'white-space:pre-wrap','aria-live':'polite'},'Tap a topic.');
  modal('Guide',h('div',null,h('div',{class:'btns',style:'flex-wrap:wrap'},GUIDE.map(([t,a])=>btn(t,()=>{out.textContent=a;}))),out),'Close');
}
$('#btnGuide').onclick=openGuide;
boot();
