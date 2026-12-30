// PixelProTech Skills instructor. The provider key and class code are Worker secrets.
const LIMIT=4000;
export default{
  async fetch(req,env){
    const origin=req.headers.get('Origin')||'';
    const allowed=String(env.ALLOWED_ORIGIN||'').split(',').map(s=>s.trim()).includes(origin);
    const head={'Vary':'Origin','Cache-Control':'no-store',...(allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Class-Code','Access-Control-Max-Age':'86400'}:{})};
    const reply=(status,body)=>Response.json(body,{status,headers:head});
    if(!allowed)return reply(403,{error:'This site is not allowed.'});
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:head});
    if(req.method!=='POST'||new URL(req.url).pathname!=='/hint')return reply(404,{error:'Not found.'});
    if(!env.AI_API_KEY||!env.CLASS_CODE)return reply(503,{error:'The instructor is not set up yet.'});
    const{success}=await env.LIMITER.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});
    if(!success)return reply(429,{error:'Too many questions. Wait a minute and try again.'});
    if(!await same(req.headers.get('X-Class-Code')||'',env.CLASS_CODE))return reply(401,{error:'Wrong class code. Check it in Settings.'});
    let d;
    try{const raw=await req.text();if(raw.length>LIMIT)return reply(413,{error:'Question is too long.'});d=JSON.parse(raw);}catch{return reply(400,{error:'Bad request.'});}
    const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
    const question=str(d?.question,500).trim();
    if(!question)return reply(400,{error:'Type a question first.'});
    try{
      const res=await fetch(env.AI_URL,{method:'POST',signal:AbortSignal.timeout(25000),
        headers:{'Authorization':'Bearer '+env.AI_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({model:env.AI_MODEL,reasoning_effort:'low',messages:[
          {role:'system',content:'You are a patient computer literacy instructor in a practice app called PixelProTech Skills. Give a short hint in plain language, under 90 words. Never give the finished answer. Only help with computer skills and the current task. The learner works inside this app, not Windows or a phone file manager, so describe only these controls. File Desk: + Folder, + Text file, Up, and the three-dot button or long-press on an item for Rename, Move to, Copy to, Delete. Docs: B, I, U, Style, Table, Save. Sheets: cell content box, Select range, Fill down, R for Rand, Chart, Save. Present: + Slide, Layout, Theme, Shape, Image, Save. Mailroom: Compose, Attach file, Send, Report suspicious. System Lab: tap steps in order, then Record diagnosis. If unsure a control exists, say so. The verified status comes from the app. Only items listed as DONE are complete; never say anything else is done. You cannot see the learner\'s screen, so never claim something is done.'},
          {role:'user',content:`Task: ${str(d.task,1200)}\nVerified status: ${str(d.missing,2000)}\nLearner asks: ${question}`}]})});
      if(!res.ok){console.log('provider status',res.status);return reply(502,{error:'The AI service is unavailable right now.'});}
      const answer=(await res.json()).choices?.[0]?.message?.content?.trim();
      return answer?reply(200,{answer}):reply(502,{error:'The AI gave no answer. Try again.'});
    }catch{return reply(502,{error:'The AI service did not respond.'});}
  }
};
async function same(a,b){
  const h=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const[x,y]=await Promise.all([h(a),h(b)]);return x.reduce((d,v,i)=>d|(v^y[i]),0)===0;
}
