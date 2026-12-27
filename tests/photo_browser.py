"""Offline image attachment replay. Run with python -m tests.photo_browser from the repository root."""
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from kosha.web import App
def server(handler):
    s=ThreadingHTTPServer(('127.0.0.1',0),handler)
    s.preview=False
    Thread(target=s.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:'+str(s.server_port)

class OfflineApp(App):
    def do_POST(self):
        self.send_error(403, 'Mock missing')

live=server(OfflineApp)+'/market'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True)
    errors=[]
    for w,h,device in [(1440,960,'Desktop'),(390,844,'Mobile')]:
        page=b.new_page(viewport=dict(width=w,height=h))
        page.set_default_timeout(4800)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
        page.goto(live,wait_until='networkidle')
        def paste(selector):
            page.eval_on_selector(selector, """el=>{
                const dt=new DataTransfer();
                dt.items.add(new File(['image'],'list.png',{type:'image/png'}));
                el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
            }""")
        requests=[]
        basket=dict(goal='List',items=[dict(name='Milk',quantity='2 L')],owned=[],constraints=[])
        def response(route):
            data=route.request.post_data_json
            requests.append(data)
            route.fulfill(json=dict(shopping=basket) if 'text' in data else dict(answer="Six eggs."))
        page.route('**/photo-plan',response)
        page.route('**/photo-ask',response)
        page.route('**/products',lambda r:r.fulfill(json=dict(stores={},offers=[])))
        paste('#query')
        page.click('.photoChip button')
        assert not requests
        def fail(route):
            assert 'attached list' in route.request.post_data_json['text']
            route.fulfill(json=dict(error='Unreadable photo'),status=400)
        page.route('**/photo-plan',fail,times=1)
        paste('#query')
        page.click('#plan')
        page.wait_for_selector('#error:text("Unreadable photo")')
        assert page.is_visible('.photoChip img') and len(errors)==1 and errors.pop().endswith('/photo-plan')
        page.fill('#query','skip eggs')
        paste('#query')
        assert page.input_value('#query')=='skip eggs' and not requests
        page.press('#query','Enter')
        page.wait_for_selector('#shopping[open]')
        assert requests[0]['text']=='skip eggs' and requests[0]['photo']['data']=='aW1hZ2U='
        page.click('#openAsk')
        page.fill('#askInput','What else is in this image?')
        paste('#askInput')
        page.click('#askForm button:last-child')
        page.wait_for_selector('#askLog .kosha')
        assert requests[1]['message']=='What else is in this image?' and requests[1]['photo']['mime']=='image/png'
        assert 'Six eggs' in page.inner_text('#askLog')
        paste('#askInput')
        page.press('#askInput','Enter')
        page.wait_for_function("document.querySelectorAll('#askLog .kosha').length===2")
        assert 'Add the groceries' in requests[2]['message']
        assert not errors,errors
        print(device,'OK')
        page.close()
    b.close()
