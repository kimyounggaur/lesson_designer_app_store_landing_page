"""Optional browser acceptance checks: python3 tests/browser-regression.py
Requires Python Playwright and installed Chromium. Run npm run build first."""
import json
import os
import subprocess
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
fixtures=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {STAGES} from './src/music-theory/content.js'; console.log(JSON.stringify(STAGES))"],cwd=ROOT,text=True))
viewports=[(320,640),(360,800),(390,844),(430,932),(768,1024),(844,390),(1280,800)]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page=ctx.new_page()
    errors=[];responses=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:responses.append((r.status,r.url)) if r.status>=400 else None)
    page.goto(url+'/music-theory/');page.wait_for_selector('.stage-card')
    assert page.locator('.stage-card').count()==4
    assert page.locator('.stage-card').nth(1).is_disabled()
    page.evaluate("""() => { sessionStorage.setItem('lesson-claw-machine:shelf','["original"]'); window.qaEvents=[]; for(const event of ['token-caught','answer-checked','stage-complete','mission-open','audio-played']) document.addEventListener('music-theory:'+event,e=>window.qaEvents.push([event,e.detail])); }""")
    page.click('#start-button')
    page.wait_for_selector('#machine-canvas')
    # The wrong A selection produces C6 and does not complete Cmaj7.
    page.click('#list-toggle');page.locator('[data-token-id="n:A4"]').click()
    page.wait_for_selector('#result-dialog[open]')
    assert 'C6' in page.locator('#result-title').inner_text()
    assert page.locator('#result-next').is_hidden()
    assert page.evaluate("window.qaEvents.filter(x=>x[0]==='answer-checked').at(-1)[1].correct") is False
    page.click('#result-retry');page.wait_for_function("!document.querySelector('#result-dialog').open")
    # Complete every curated mission using the same domain judgement via the accessible list.
    completed=0
    for i,stage in enumerate(fixtures):
        if i:
            page.locator('.stage-card').nth(i).click()
        for mission in stage['missions']:
            assert mission['prompt'] == page.locator('#prompt').inner_text()
            if page.locator('#token-list').is_hidden(): page.click('#list-toggle')
            for slot in mission['slots']:
                if slot.get('initial'):continue
                page.locator(f'[data-slot-id="{slot["id"]}"]').click()
                choice=page.locator(f'[data-token-id="{slot["expected"]}"]')
                choice.click()
            page.wait_for_selector('#result-dialog[open]')
            assert page.locator('#result-next').is_visible()
            assert page.locator('.piano-key.active').count()>0
            if completed==0:
                page.click('#result-close')
                page.wait_for_function("!document.querySelector('#result-dialog').open")
                assert page.locator('#next-button').is_visible()
                page.click('#next-button')
            else:
                page.click('#result-next')
            completed+=1
        page.wait_for_selector('#stage-map')
        assert 'complete' in page.locator('.stage-card').nth(i).get_attribute('class')
    assert completed==sum(len(x['missions']) for x in fixtures)
    assert page.evaluate("JSON.parse(localStorage.getItem('music-theory:progress:v1')).completed") 
    assert page.evaluate("sessionStorage.getItem('lesson-claw-machine:shelf')")=='["original"]'
    assert page.evaluate("window.qaEvents.filter(x=>x[0]==='stage-complete').length")==4
    # New session in same browser context restores progress and audio preference.
    page.reload();page.wait_for_selector('.stage-card')
    assert page.locator('.stage-card.complete').count()==4
    page.locator('.stage-card').nth(0).click()
    page.evaluate("""() => { window.audioEvents=0; document.addEventListener('music-theory:audio-played',()=>window.audioEvents++); }""")
    page.click('#sound-toggle');page.click('#listen-target')
    page.wait_for_function('window.audioEvents === 1')
    page.wait_for_timeout(1300)
    page.click('#sound-toggle')
    # Device layouts, touch controls, visibility/rotation, no horizontal overflow.
    for w,h in viewports:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(150)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1"),(w,h)
        assert page.locator('#grab-button').is_visible(),(w,h)
        assert page.locator('[data-dir="left"]').bounding_box()['width']>=44,(w,h)
    # Landing remains a separate component with original catalog.
    landing=ctx.new_page()
    landing.on('pageerror',lambda e:errors.append(str(e)))
    landing.goto(url+'/demo.html?seed=42')
    landing.wait_for_function("document.querySelector('lesson-claw-machine')?.shadowRoot?.querySelector('.root')?.dataset.state==='ready'")
    assert landing.locator('lesson-claw-machine').count()==1
    assert landing.evaluate("fetch('/apps.json').then(r=>r.json()).then(d=>d.apps.length)")==len(json.loads((ROOT/'catalog/data.json').read_text()))
    assert not errors,errors
    assert not responses,responses
    print(f'PASS: {completed} missions, 4 stage completions, {len(viewports)} viewport widths, incorrect feedback, save/reload, audio request and landing load')
    browser.close()
server.shutdown()
