"""Run python -m tests.pages_photo with Chrome and Playwright."""
from kosha.export_demo import build
from pathlib import Path
build(Path('.local/release/Kosha'))
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import base64
def server(handler):
    s=ThreadingHTTPServer(('127.0.0.1',0),handler)
    s.preview=False
    Thread(target=s.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:'+str(s.server_port)
demo=server(partial(SimpleHTTPRequestHandler,directory='.local/release'))+'/Kosha/'

with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True)
    errors=[]
    for w,h,device in [(1440,960,'Desktop'),(390,844,'Mobile')]:
        page=b.new_page(viewport=dict(width=w,height=h))
        page.set_default_timeout(4800)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        page.on('request',lambda r: errors.append(r.url) if r.method!='GET' or not r.url.startswith((demo,'blob:'+demo.split('/Kosha/')[0]+'/')) else None)
        page.goto(demo,wait_until='networkidle')
        page.evaluate('document.fonts.ready')


        page.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)

        page.click('#addItems')
        assert page.is_visible("#pickPhoto") and page.is_visible("#addMenu [data-open=pantry]")
        with page.expect_file_chooser() as fc:
            page.click('#pickPhoto')
        png=page.evaluate('''()=>{const c=document.createElement("canvas");c.width=750;c.height=400;const g=c.getContext("2d");g.fillStyle="white";g.fillRect(0,0,750,400);g.fillStyle="black";g.font="54px Arial";["Milk 2 L","Bread 400 g","Eggs 6"].forEach((t,i)=>g.fillText(t,35,90+i*100));return c.toDataURL().split(",")[1]}''')
        fc.value.set_files(dict(name='list.png',mimeType='image/png',buffer=base64.b64decode(png)))
        page.fill('#query','skip eggs')
        page.click('#plan')
        page.wait_for_selector('#shopping[open],#error:not(:empty)',timeout=20000)
        assert 'Milk' in page.input_value('#query') and 'Eggs' not in page.input_value('#query')
        assert page.locator('#shoppingRows .linePrice').count()==2
        page.click('#openAsk')
        with page.expect_file_chooser() as fc:
            page.click('#askAttach')
        fc.value.set_files(dict(name='list.png',mimeType='image/png',buffer=base64.b64decode(png)))
        page.click('#askForm button:last-child')
        page.wait_for_selector('#applyAsk',timeout=20000)
        page.click('#applyAsk')
        page.wait_for_function("document.querySelectorAll('#shoppingRows .linePrice').length===3")
        assert not errors,errors
        print(device, "photo comparison and chat passed")
        page.close()
    b.close()
