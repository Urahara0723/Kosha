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
        # An approved replacement should change the comparison without new lookups.
        page.reload(wait_until='networkidle')
        page.unroute('**/products')
        calls.clear()
        def replacement_products(route):
            q=route.request.post_data_json['query']
            calls.append(q)
            eggs=q=='Eggs'
            rows=[('zepto',60),('instamart',117),('blinkit',67)] if eggs else [('zepto',82),('instamart',60)]
            offers=[dict(name=q,pack='6 pcs' if eggs else '350 g' if k=='zepto' else '250 g',price=v*100,count=1,store=k,alternative=not eggs,difference='Pack mismatch') for k,v in rows]
            route.fulfill(json=dict(offers=offers if eggs else [],alternatives=[] if eggs else offers,stores={},storeMatches={}))
        page.route('**/products',replacement_products)
        page.evaluate("showShopping({goal:'Shopping',budget:0,items:[{name:'Eggs',quantity:'6 pieces'},{name:'Bread Loaf',quantity:'5 loaves'}],owned:[],constraints:[]})")
        page.wait_for_selector('#calculate:enabled',state='attached')
        pick=page.locator('[aria-label="Bread Loaf offer"]')
        pick.select_option('1')
        assert '250 g' in page.inner_text('.raceTitle')
        assert 'Winner' in page.inner_text('.shopCard.instamart')
        assert '120' in page.inner_text('#basketAmount')
        assert '177' in page.inner_text('.shopCard.instamart')
        page.click('.substitutes summary')
        page.locator('.substitutes button').first.click()
        assert '142' in page.inner_text('.shopCard.zepto')
        assert '142' in page.inner_text('#basketAmount')
        pick.select_option('')
        assert '177' not in page.inner_text('.shopCard.instamart')
        assert '142' not in page.inner_text('.shopCard.zepto')
        assert len(calls)==2 and not errors
        page.reload(wait_until='networkidle')
        page.unroute('**/products')
        calls.clear()
        def produce(route):
            q=route.request.post_data_json['query']
            calls.append(q)
            prices={'Potatoes':[53,52,54],'Onion':[38,110,46],'Tomato':[21,18,21],
                    'Coriander Leaves':[15,14,63],'Lemon':[33,118,35]}
            exact,extra=[],[]
            for store,price in zip(('blinkit','zepto','instamart'),prices[q]):
                pack={15:'100 g',14:'100 g',33:'200 g',35:'200 g'}.get(price)
                offer=dict(name=q,store=store,price=price*100,count=1,pack=pack or '1 pack')
                if pack:
                    extra.append(dict(offer,alternative=True,difference='Requested quantity not verified'))
                else:
                    exact.append(offer)
            route.fulfill(json=dict(offers=exact,alternatives=extra,stores={},storeMatches={}))
        page.route('**/products',produce)
        page.evaluate('''showShopping({goal:'Photo',budget:0,items:['Potatoes','Onion','Tomato','Coriander Leaves','Lemon']
            .map((name,i)=>({name,quantity:['2 kg','1 kg','500 g','7 bunch','4 pieces'][i]})),owned:[],constraints:[]})''')
        page.wait_for_selector('#calculate:enabled',state='attached')
        for name in ('Coriander Leaves','Lemon'):
            page.locator(f'[aria-label="{name} offer"]').select_option('1')
        for store,total in [('blinkit',160),('zepto',312),('instamart',219)]:
            card=page.inner_text('.shopCard.'+store)
            assert '5/5' in card and str(total) in card,card
        assert '7 bunch' in page.inner_text('.shopCard.instamart')
        assert '4 pieces' in page.inner_text('.shopCard.zepto')
        assert '156' in page.inner_text('#basketAmount')
        assert '155' in page.inner_text('.mixBar')
        assert len(calls)==5 and not errors,(calls,errors)
        # Exercise confirmations and a compound request using only mocked listings.
        page.reload(wait_until='networkidle')
        page.unroute('**/products')
        page.unroute('**/ask')
        page.route('**/products',products)
        page.route('**/ask',lambda r:r.fulfill(json={'issues':[],'tokens':0}))
        page.evaluate("showShopping({goal:'Shopping',budget:150,items:['Tea','Milk','Eggs'].map(name=>({name,quantity:name==='Eggs'?'6 pcs':name==='Milk'?'1 L':'1 pack'})),owned:[],constraints:[]})")
        page.wait_for_selector('#calculate:enabled',state='attached')
        page.click('#openAsk')
        def send(q):
            page.fill('#askInput',q)
            page.press('#askInput','Enter')
            page.wait_for_selector('#askInput:enabled')
            page.wait_for_timeout(100)
            text=page.locator('#askLog .kosha').last.text_content()
            return text

        send('Add another six eggs.')
        assert '12 pcs' in page.inner_text('#shopping'),page.inner_text('#askLog')
        assert 'Another six eggs' not in page.inner_text('#shopping')

        send('Tea rehne do')
        assert page.is_visible('#applyAsk')
        send('No')
        assert page.locator('[aria-label="Tea offer"]').count()==1
        send('Tea rehne do')
        send('Yes')
        page.wait_for_selector('#calculate:enabled',state='attached')
        assert page.locator('[aria-label="Tea offer"]').count()==0
        send('Milk 2 litre kar do aur bread ka ek loaf add karo')
        assert '2 L' in page.inner_text('#askPreview') and '1 loaf' in page.inner_text('#askPreview')
        send('Yes')
        page.wait_for_selector('#calculate:enabled',state='attached')
        assert page.locator('[aria-label="bread offer"]').count()==1
        assert '12 pcs' in page.inner_text('#shopping')
        assert not errors,errors
        print('OK',device,calls)
        page.close()
    b.close()
