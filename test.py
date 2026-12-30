"""End-to-end test. Run:  python3 test.py   (needs: pip install playwright && playwright install chromium)"""
import threading, functools, http.server, sys, os
from playwright.sync_api import sync_playwright
here=os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=here))
threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/'
bad=[]
def check(name,ok):
    print(('PASS ' if ok else 'FAIL ')+name)
    if not ok: bad.append(name)
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto(url); pg.wait_for_selector('body[data-ready]')
    res=pg.evaluate("""()=>TASKS.map(t=>{const run=solve=>{const ws=newWorkspace();useWS(ws);if(solve)t.demo.forEach(s=>s[1]());const r=assess(t);closeAll();return r;};
      const a=run(false),b=run(true);useWS(S.free);return{id:t.id,empty:a,solved:b};})""")
    for r in res:
        check(f"{r['id']}: reference solution scores 100",r['solved']['score']==100 and r['solved']['pass'])
        check(f"{r['id']}: untouched work fails",not r['empty']['pass'])
    check('typed-in answers rejected',pg.evaluate("""()=>{const d={cells:{B2:'4',C2:'250',D2:'=1000'}};return !follows(d,'D2',e=>e('B2')*e('C2'))}"""))
    check('formula library',pg.evaluate("""()=>{const v=evaluator({A1:'10',A2:'20',A3:'Paid',B1:'=SUM(A1:A2)',B2:'=AVERAGE(A1:A2)',B3:'=IF(B1>25,"Y","N")',B4:'=COUNTIF(A1:A3,">15")',B5:'=SUMIF(A1:A2,">15")',B6:'=ROUND(10/3,2)',B7:'=COUNTA(A1:A3)',B8:'=1/0',B9:'=B9',C1:'=$A$1*2'});
      return [1,2,3,4,5,6,7,8,9].map(i=>v('B'+i)).join()==='30,15,Y,1,20,3.33,3,#DIV/0!,#CYCLE!'&&v('C1')===20&&shiftFormula('=A1+$B$1',1,0)==='=A2+$B$1'}"""))
    # client records: ten separate checks against the real folders
    R="()=>{const r=assess(TASKS[0]);return r}"
    def run(js): return pg.evaluate("()=>{useWS(newWorkspace());const t=TASKS[0];"+js+";const r=assess(t);useWS(S.free);return r}")
    solve="t.demo.forEach(s=>s[1]());closeAll()"
    check('every mission has a passing solution',len(res)==17)
    r=run("0"); check('ten checks, none credited at start',len(r['items'])==10 and not any(c['ok'] for c in r['items']) and r['status']=='NOT_STARTED')
    r=run(solve); check('all ten verified',sum(c['ok'] for c in r['items'])==10 and r['status']=='COMPLETED')
    r=run("FS.add('root','INVOICES','dir')"); check('wrong folder place named',r['items'][1]['status']=='INCORRECT' and 'Wrong place' in r['items'][1]['actual'])
    r=run("FS.add('root','CLIENT RECORD','dir')"); check('misspelling named',not r['items'][0]['ok'] and 'Spelling' in r['items'][0]['actual'])
    r=run("FS.add('root','client records','dir')"); check('wrong capitals fail',not r['items'][0]['ok'] and r['status']=='INCORRECT')
    r=run(solve+";FS.trash(at('CLIENT RECORDS/REPORTS/monthly-report.txt').id)"); check('missing file named and fails',not r['pass'] and r['items'][7]['actual']=='Missing')
    r=run(solve+";FS.copy(at('CLIENT RECORDS/INVOICES/invoice-1042.txt').id,at('Downloads').id)"); check('duplicate named and fails',not r['pass'] and 'Duplicates' in r['items'][9]['actual'])
    check('old record still readable',pg.evaluate("""()=>{S.records.push({id:'old',task:'folders',title:'Old',version:1,mode:'practice',learner:'L',learnerId:'x',hints:0,started:1,submitted:2,work:newWorkspace(),reviews:[],pass:true,score:100,items:[{label:'a',points:10,ok:true}]});openApp('portfolio','old');const ok=statusOf(S.records.at(-1))==='COMPLETED'&&report(S.records.at(-1)).includes('[x] a');S.records.pop();closeAll();return ok}"""))
    pg.evaluate("start('folders','guided')"); pg.wait_for_timeout(300)
    pg.evaluate("FS.add('root','CLIENT RECORDS','dir')"); pg.wait_for_timeout(100)
    check('progress updates at once',pg.locator('#prog').inner_text().strip().startswith('· 1 of 10'))
    pg.evaluate("quit();closeAll()")
    z=pg.evaluate("()=>{useWS(newWorkspace());const r=assess(TASKS[5]);useWS(S.free);return r.score}"); check('phishing gives no credit for doing nothing',z==0)
    # real taps: create a folder, then do a phishing assessment through the interface
    pg.get_by_role('button',name='File Desk').first.click(); pg.get_by_role('button',name='+ Folder').click()
    pg.locator('#dlg input').fill('Tap Test'); pg.locator('#dlg button[type=submit]').click()
    check('folder created by tapping',pg.get_by_role('button',name='Tap Test',exact=True).is_visible())
    pg.wait_for_timeout(500); pg.reload(); pg.wait_for_selector('body[data-ready]')
    check('files survive reload',pg.evaluate("()=>!!at('Tap Test')"))
    pg.get_by_role('button',name='Training').first.click()
    pg.locator('.panel',has_text='Spot the phishing').get_by_role('button',name='Assessment').click(); pg.locator('#dlg button[type=submit]').click()
    pg.get_by_text('URGENT!!').click(); pg.get_by_role('button',name='Report suspicious').click()
    pg.locator('#dlg textarea').fill('Urgent threat and a strange sender domain asking for my password'); pg.locator('#dlg button[type=submit]').click()
    pg.locator('#bar').get_by_role('button',name='Submit').click(); pg.locator('#dlg button[type=submit]').click()
    check('assessment passed through the interface',pg.get_by_text('Pass · 100% · assessment').is_visible())
    # type into Docs and Sheets the way a learner does
    pg.evaluate("closeAll();openApp('docs',null)")
    body=pg.locator('.doc-body'); body.click(); pg.keyboard.type('Hello learner'); pg.keyboard.press('Control+A')
    pg.get_by_role('button',name='Bold').click(); pg.get_by_role('button',name='Save',exact=True).click()
    pg.locator('#dlg input').fill('Typed'); pg.locator('#dlg button[type=submit]').click()
    check('Docs: type, bold, save',pg.evaluate("()=>/<(b|strong)>|bold/.test(FS.live().find(f=>f.name==='Typed.pdoc')?.data.html||'')"))
    pg.evaluate("closeAll();openApp('sheets',null)")
    for v in ['5','7','=SUM(A1:A2)']:
        pg.get_by_label('Cell content').fill(v); pg.get_by_label('Cell content').press('Enter')
    check('Sheets: typed formula calculates',pg.locator('td[data-r=A3]').inner_text()=='12')
    for app in pg.evaluate("Object.keys(APPS)"):
        pg.evaluate(f"closeAll();openApp('{app}')")
        check(app+' opens without sideways page scroll',pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    pg.evaluate("closeAll();drawDesk()")
    with pg.expect_download() as dl: pg.get_by_role('button',name='Share my print').click()
    check('Proofprint saves as a real PNG',open(dl.value.path(),'rb').read(8)==b'\x89PNG\r\n\x1a\n')
    check('drill: 1000 days of valid questions',pg.evaluate("""()=>{for(let i=0;i<1000;i++)for(const q of drillFor(dayKey(new Date(2027,0,1+i))))if(new Set(q.options).size!==4||q.options.filter(o=>o===q.right).length!==1)return false;return true}"""))
    check('drill: a 0/5 day still counts',pg.evaluate("()=>{S.drill={days:{[dayKey()]:0}};const n=streak();delete S.drill;return n===1}"))
    pg.evaluate("navigator.serviceWorker.ready"); pg.wait_for_timeout(800); ctx.set_offline(True); pg.reload(); pg.wait_for_selector('body[data-ready]')
    check('works offline',True)
    ctx.set_offline(False)
    out=os.environ.get('SHOTS')
    if out:
        pg.evaluate("closeAll()"); pg.screenshot(path=out+'/1.png')
        pg.evaluate("openApp('learn')"); pg.screenshot(path=out+'/2.png')
        pg.evaluate("useWS(newWorkspace());taskBy('sales').demo.forEach(s=>s[1]())"); pg.screenshot(path=out+'/3.png')
        pg.evaluate("closeAll();openApp('settings');document.querySelector('.director').scrollIntoView()"); pg.wait_for_timeout(300); pg.screenshot(path=out+'/4.png')
        pg.set_viewport_size({'width':1280,'height':800}); pg.evaluate("useWS(S.free);openApp('files');openApp('docs')"); pg.screenshot(path=out+'/5.png')
    check('no console errors',not errs)
    if errs: print(errs)
    b.close()
sys.exit(1 if bad else 0)
