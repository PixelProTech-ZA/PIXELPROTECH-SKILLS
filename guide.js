/* ---------- Guide box: built-in help about the app and the company (no AI, works offline) ---------- */
const GUIDE=[
 ['Start here','Open Training, choose a task and tap Demonstration to watch it, then Guided to try it with help. Practice is on your own. Assessment counts towards your skills.'],
 ['The apps','File Desk: folders and files. Docs: documents. Sheets: calculations. Present: slides. Mailroom: email practice. Web Desk: safe browsing. System Lab: fault finding. Portfolio: your records. Settings: learner, backup, PIN and class code.'],
 ['AI instructor','Start a task in Guided mode and tap Instructor. To ask your own questions, enter your class code in Settings. Adults (18+) only. Do not type names or personal details.'],
 ['Saving your work','Your work is stored on this device only. Use Settings > Export backup to keep a copy.'],
 ['About the company','PixelProTech Solutions (Pty) Ltd, Reg 2026/622131/07, Centurion, Gauteng. Founder and Director: Lindokuhle Rojas Mabika.'],
 ['Contact us','Website: pixelprotechsolutions.co.za\nEmail: pixelprotechsolutions@proton.me\nPhone: 065 197 1461']
];
function openGuide(){
  const out=h('p',{style:'white-space:pre-wrap','aria-live':'polite'},'Tap a topic.');
  modal('Guide',h('div',null,h('div',{class:'btns',style:'flex-wrap:wrap'},GUIDE.map(([t,a])=>btn(t,()=>{out.textContent=a;}))),out),'Close');
}
const gb=btn('? Guide',openGuide,'primary');
gb.style.cssText='position:fixed;right:16px;bottom:calc(160px + env(safe-area-inset-bottom,0px));z-index:50';
document.body.append(gb);
