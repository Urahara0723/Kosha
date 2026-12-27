"""Offline Ask Kosha replay. Run with python -m tests.ask_browser from the repository root."""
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
        calls=[]



        def products(route):
            q=route.request.post_data_json['query']
            calls.append(q)
            rows=[('Cadbury Dairy Milk','20.2 g',20,'zepto'),('Cadbury Dairy Milk','2 x 20.2 g',40,'instamart'),('Nestle chocolate','22 g',24,'instamart')] if q=='Chocolate' else [('White eggs','6 pcs',60,'zepto'),('Hen eggs','6 pcs',69,'instamart')]
            offers=[dict(name=n,pack=p,price=v*100,count=1,store=k) for n,p,v,k in rows]
            route.fulfill(json=dict(offers=offers,stores={},storeMatches={o['store']:dict(status='exact') for o in offers}))
        page.route('**/products',products)
        page.route('**/ask',lambda r:r.fulfill(json={'issues':[],'tokens':0}))
        page.evaluate("showShopping({goal:'Shopping',budget:150,items:['Chocolate','Eggs'].map(name=>({name,quantity:'1 pack'})),owned:[],constraints:[]})")
        page.wait_for_selector('#calculate:enabled',state='attached')
        page.click('#openAsk')
        def send(q):
            page.fill('#askInput',q)
            page.press('#askInput','Enter')
            page.wait_for_selector('#askInput:enabled')
            page.wait_for_timeout(100)
            text=page.locator('#askLog .kosha').last.text_content()
            return text
        assert 'lowest subtotal' in send('Make it cheaper')
        assert 'Zepto' in send('Why this store?')
        send('Keep the eggs but change the chocolate')
        assert page.locator('.dealCard').count()==2
        page.locator('.dealCard button').last.click()
        assert '100' in page.text_content('#basketAmount')
        assert '20' in page.text_content('.askInsight')
        assert 'more' in send('Why is this one more expensive?')
        assert '100' in send('Review basket')
        assert '200' in send('What if I increase my budget by 50?')
        send('Make it cheaper')
        assert 'Applied' in send('Apply savings')
        assert '80' in page.text_content('#basketAmount')
        send('Undo')
        page.wait_for_selector('#calculate:enabled',state='attached')
        assert '100' in page.text_content('#basketAmount')
        assert '20' in page.text_content('.askInsight')
        assert 'Which brand' in send("Don't suggest this brand again")
        send('Cadbury')
        send('Find alternatives')
        assert 'Cadbury' not in page.inner_text('#askChoices')
        send('option 1')
        assert '84' in page.text_content('#basketAmount')
        assert len(calls)==2 and not errors,(calls,errors)
        print('OK',device,calls)
        page.close()
    b.close()
