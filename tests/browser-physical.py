"""Browser acceptance of blank/miss and actual physical token acquisition.
Run after npm run build: CHROMIUM_EXECUTABLE=/path/to/chromium python3 tests/browser-physical.py.
Requires Python Playwright. The local HTTP test server is confined to this script.
"""
import json
import os

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str((Path(__file__).resolve().parents[1] / 'dist'))))
Thread(target=server.serve_forever,daemon=True).start()
PORT=server.server_address[1]
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'), headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844})
    page.on('pageerror',lambda e: print('PAGE ERROR',e,flush=True))
    page.add_init_script("""window.musicEvents = []; for (const name of ['token-caught','answer-checked']) document.addEventListener('music-theory:'+name, e => musicEvents.push({name,detail:e.detail}));""")
    page.goto(f'http://127.0.0.1:{PORT}/music-theory/')
    page.locator('#start-button').click()
    page.locator('#machine-canvas').wait_for(state='visible')
    page.locator('#grab-button').click()
    page.wait_for_function("document.getElementById('feedback').textContent.includes('집게가 놓쳤어요')",timeout=20000)
    blank=page.evaluate("musicEvents")
    assert blank==[], blank
    page.locator('#grab-button').wait_for()
    page.wait_for_function("!document.querySelector('#grab-button').disabled",timeout=5000)
    rc=page.locator('#machine-canvas').bounding_box()
    position=page.evaluate("""async () => {
      const {STAGES}=await import('/src/music-theory/content.js');
      const {arrangeLearningWorld}=await import('/src/music-theory/engine-adapter.js');
      const {project,WORLD}=await import('/src/world.js');
      const mission=STAGES[0].missions[0];
      let seed=2166136261;
      for(const c of mission.id) seed=Math.imul(seed^c.charCodeAt(0),16777619);
      const world=arrangeLearningWorld(mission.choices,seed>>>0);
      const item=world.items.find(i=>i.app.id===mission.slots[0].expected);
      const canvas=document.querySelector('#machine-canvas');
      const b=canvas.getBoundingClientRect();const w=Math.min(b.width,b.height*1.55),h=b.height,vh=Math.max(h,w*1.05);
      const q=project({w,h:vh},item.x,item.y+WORLD.H/2,item.z);
      return {x:(b.width-w)/2+q.x,y:q.y*h/vh, token:item.app.token.label};
    }""")
    print('blank produced no answer events; token and projected center:',position,'bounds:',rc,flush=True)
    for i in range(5):
      page.locator('#machine-canvas').click(position={'x':position['x'],'y':position['y']})
      page.wait_for_function("label => document.querySelector('#machine-status').textContent === '집게 아래: '+label || document.querySelector('#machine-status').textContent.startsWith('집게 아래: '+label+' ·')",arg=position['token'],timeout=10000)
      # Status can become correct before exact center; wait for the auto aiming
      # movement to finish so physical judge tests the intended target.
      page.wait_for_timeout(600)
      page.locator('#grab-button').click()
      page.wait_for_function("musicEvents.length>0 || !document.querySelector('#grab-button').disabled",timeout=20000)
      if page.evaluate("musicEvents.length"): break
    events=page.evaluate("musicEvents")
    print('final physical events:',json.dumps(events,ensure_ascii=False),flush=True)
    assert len(events)==2,events
    assert [e['name'] for e in events]==['token-caught','answer-checked'],events
    assert events[1]['detail']['correct'] and events[1]['detail']['inputMode']=='claw',events
    assert page.locator('#result-dialog').evaluate('e=>e.open')
    page.wait_for_timeout(500)
    assert page.evaluate("musicEvents.length")==2
    print('PASS: blank 0 events; physical success 1 token-caught, 1 correct answer-checked; no duplicate events',flush=True)
    browser.close()
