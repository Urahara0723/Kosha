"""Offline brand conversation via real HTTP handlers with simulated providers."""
import os
from threading import Thread
from http.server import ThreadingHTTPServer
from unittest.mock import patch
from playwright.sync_api import sync_playwright
from kosha.web import App

def listing(name,price):
    return dict(name=name,pack='50 g',available=True,price=price*100)

def search(query,pin,cache_only=False,refresh=False):
    calls.append((query,cache_only))
    rows=[]
    if 'Milk' in query:
        rows=[listing('Country Delight Protein Milk',60)]
    elif query=='Protein Bar':
        rows=[listing('SuperYou Protein Bar',20)]
        if scenario=='cached':
            rows.append(listing('RiteBite Max Protein Bar',45))
        if scenario=='other' and cache_only:
            rows.append(listing('Yoga Bar Protein Bar',40))
    return dict(terms=query,cached=cache_only,stores={'instamart':dict(rows=rows,location=dict(pin=pin))})

def expand(query,pin,store,cached_only=False):
    if cached_only:
        return None
    deep.append(store)
    return dict(stores={store:dict(location=dict(pin=pin),rows=[listing('RiteBite Max Protein Bar',45)])})

def send(q):
    page.fill('#askInput',q)
    page.press('#askInput','Enter')
    page.wait_for_function("() => !document.querySelector('#askInput').disabled")
    page.wait_for_timeout(120)
    return page.inner_text('#askLog')

with patch('kosha.web.widget_config',return_value={'app-id':'demo'}), \
     patch('kosha.web.setting',return_value='test-agent'), \
     patch('kosha.sarvam_tools.weekly_plan',return_value={'text':'Try milk and oats.'}) as agent, \
     patch('kosha.web.search',search),patch('kosha.web.expand_store',expand), \
     patch('kosha.ranking.decide',side_effect=RuntimeError),patch('kosha.ranking.classify',side_effect=RuntimeError), \
     patch('kosha.ask.chat_json',side_effect=RuntimeError) as model, sync_playwright() as pw:
    server=ThreadingHTTPServer(('127.0.0.1',0),App)
    server.preview=False
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('KOSHA_TEST_BROWSER') or None)
    for scenario in ('cached','recheck','other'):
        calls,deep,errors=[],[],[]
        page=browser.new_page(viewport=dict(width=390 if scenario=='recheck' else 1280,height=850))
        page.set_default_timeout(4000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/market')
        page.evaluate("""showShopping({goal:'Snacks',budget:null,people:null,owned:[],constraints:[],items:[
        {name:'Country Delight Protein Milk',brand:'Country Delight',quantity:'1 pack'},
        {name:'Protein Bar',quantity:'1 pack'}]})""")
        page.wait_for_selector('#calculate:enabled',state='attached')
        page.click('#openAsk')
        page.evaluate("customElements.define('sarvam-widget',class extends HTMLElement {})")
        assert not page.is_visible('#agentLaunch') and not page.is_visible('#askMic')
        assert page.is_visible('#talkKosha')
        page.click('#askSettings')
        page.click('#agentLaunch')
        page.wait_for_selector('#agentHost sarvam-widget',state='attached')
        page.click('#askSettings')
        assert not page.locator('#agentHost sarvam-widget').count()
        page.click('#hideAsk')
        assert not page.locator('#agentHost sarvam-widget').count()
        page.click('#openAsk')
        before=list(calls)
        assert page.locator('#askChoices button').count()==3
        page.route('**/speak',lambda route:route.fulfill(status=503,json={'error':'Offline test'}))
        page.evaluate("""() => {
          const mic=document.querySelector('#askMic');
          mic.addEventListener('click',e=>{
            e.stopImmediatePropagation();
            mic.onTurn('Plan two breakfasts');
          },{capture:true,once:true});
        }""")
        page.click('#talkKosha')
        page.wait_for_function("document.querySelector('#askLog').innerText.includes('Try milk and oats.')")
        assert agent.call_args.args[1]=='Plan two breakfasts'
        page.wait_for_function("document.querySelector('#talkKosha').getAttribute('aria-pressed')==='false'")
        assert 'Try milk and oats.' in send('Suggest a breakfast')
        assert 'current offers' in send('Cowork')
        assert 'before fees' in send('Cowork, compare stores')
        assert 'Try milk and oats.' in send('/cowork plan two breakfasts')
        assert agent.call_args.args[1]=='plan two breakfasts' and calls==before
        log=send('Help me buy the protein bar of Right Bite and not Super You.')
        assert 'Check RiteBite' in log and 'Country Delight Country Delight' not in page.inner_text('#askPreview'),log
        log=send('Yes, yes.')
        if scenario!='cached':
            assert 'other brands' in log,log
            assert '₹80' in page.inner_text('#basketAmount'),log
        if scenario=='recheck':
            log=send('I saw that Right Bite was available at Instamart, but after you updated, it is not showing.')
            assert 'Recheck' in log and not deep,log
            log=send('Yes.')
            assert deep==['instamart'],(deep,log)
        if scenario=='other':
            log=send('Yes, I can try any other plan.')
        page.wait_for_selector('#calculate:enabled',state='attached')
        assert ('₹100' if scenario=='other' else '₹105') in page.inner_text('#basketAmount'),(log,calls)
        assert 'SuperYou' not in page.locator('#shopping select[aria-label$=" offer"]').all_text_contents()[-1]
        assert len([x for x in calls if 'Milk' in x[0]])==1,calls
        if scenario=='cached':
            assert all(only for _,only in calls[2:]),calls
        if scenario=='cached':
            count=len(calls)
            log=send('I saw Right Bite at Instamart.')
            assert 'offer menu' in log and len(calls)==count,log
        assert not errors,errors
        model.assert_not_called()
        print(scenario,calls,deep)
        page.close()
    for scenario,question,reply,correction,count in [
        ('ownership','So can you please remove it from the basket and make it accordingly.',
         'Have oil and coriander leaves, so can you please remove it?',None,7),
        ('short answer','Remove it','Oil and coriander leaves','No, just oil',8),
        ('context','Find alternatives for Oil','Remove it',None,8)]:
        calls,deep,errors=[],[],[]
        page=browser.new_page(viewport=dict(width=390,height=850))
        page.set_default_timeout(5000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/market')
        page.evaluate("""showShopping({goal:'Poha',budget:750,people:10,owned:[],constraints:[],items:
        ['Poha','Onion','Green Chilli','Cumin Seeds','Turmeric Powder','Lemon','Salt','Oil','Coriander Leaves'].map(name=>({name,quantity:'1 pack'}))})""")
        page.wait_for_selector('#calculate:enabled',state='attached')
        page.click('#openAsk')
        send(question)
        log=send(reply)
        assert 'Remove Oil' in log,log
        if correction:
            send(correction)
            assert page.inner_text('#askPreview').startswith('Remove Oil'),page.inner_text('#askPreview')
        log=send('Yes.')
        assert 'Removed Oil' in log,log
        assert page.locator('#shoppingRows').evaluate('e=>e.children.length')==count
        assert ('Coriander Leaves' in page.inner_text('#shoppingRows'))==(count==8)
        assert not errors,errors
        model.assert_not_called()
        print('Passed',scenario)
        page.close()
    browser.close()
    server.shutdown()
