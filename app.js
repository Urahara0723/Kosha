const $ = id => document.getElementById(id);
const money = n => '₹' + (n / 100).toLocaleString('en-IN');
const examples = [
  ['1 litre of Amul milk and 400 g of bread for INR 150.', 150, [['milk',1,'Amul'],['bread',1]]],
  ['₹120 for 2 packs of chips and 1 litre of Coke.',120,[['chips',2],['cola',1,'Coke']]],
  ['2 kg of flour and 1 kg of rice for INR 300.',300,[['atta',2],['rice',1]]]
];
const browserDemo=typeof demoPrices!=='undefined';
let deliveryPin='110065';
async function applyLocation(){
  const input=$('deliveryPin'),status=$('pinStatus');
  const pin=input.value.trim();
  if(!input.reportValidity())return false;
  try{
    const res=await fetch('/location',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin})});
    const data=await res.json();
    if(input.value.trim()!==pin)return false;
    if(!res.ok){status.textContent=data.error;return false}
    deliveryPin=pin;
    try{localStorage.setItem('kosha.pin',pin)}catch{}
    status.textContent='Using '+pin+' for live searches';
    return true;
  }catch{status.textContent='Cannot check the PIN. Restart Kosha and try again.';return false}
}
const market=browserDemo || location.pathname==='/market';
if(market){
  examples.push(['Milk, bread and eggs',200,[['milk',1],['bread',1],['eggs',1]]]);
  $('plan').innerHTML='<span>Find prices</span><svg><use href="#arrow"/></svg>';
  $('plan').setAttribute('aria-label','Find prices');
}
const promptButton = $('plan').innerHTML;
const restart = 'Open Start-Kosha.cmd in your Kosha folder and use the new tab.';
let selected = null, busy = false, homeImage;
let readPreference=()=>({mode:'auto',brand:'',health:''});
const customMarket=market&&!preview&&!browserDemo;

function resetResult(){
  $('error').textContent='';
  $('result').hidden=true;
  $('art').hidden=false;
}
function updateComposer(){
  if(!market)return;
  if(selected){
    $('query').value=selected.items.map(i=>i.name?i.name+' '+i.quantity:i.packs+' × '+(i.brand?i.brand+' ':'')+catalogue[i.id].join(' ')).join(', ');
  }
  $('query').style.height='auto';
  $('query').style.height=Math.min(110,$('query').scrollHeight)+'px';
}
function mode(){
  updateComposer();
  const ready = selected;
  $('modeInfo').textContent = preview ? 'Offline preview · Choose a list or add items to plan without AI.' :
    selected?.manual ? 'Ready to compare your list.' : ready ? 'Using a sample list · No AI request needed.' :
    'Your request will be sent to Sarvam 105B. Prices are illustrative.';
  $('badge').hidden=!selected;
  $('badge').textContent=selected?.items.length || '';
  document.querySelectorAll('[data-list]').forEach(b=>b.setAttribute('aria-pressed', String(selected?.index===Number(b.dataset.list))));
}
function choose(i){
  homeImage?.clear();
  const [text,budget,items] = examples[i];
  selected={index:i,budget,items:items.map(([id,packs,brand=null])=>({id,packs,brand}))};
  if(market)$('limit').value=budget;
  $('query').value=text;
  resetResult();
  mode();
}
function row(name, detail, price){
  const div=document.createElement('div'), label=document.createElement('div');
  const meta=document.createElement('div'), cost=document.createElement('strong');
  div.className='pair line';
  meta.className='meta';
  label.textContent=name;
  meta.textContent=detail;
  cost.textContent=money(price);
  label.append(meta);
  div.append(label,cost);
  $('lines').append(div);
}
function liveBasket(plan,rows,signal,session){
  const button=$('calculate'),summary=$('liveSummary'),info=$('liveInfo');
  const selected=new Map();
  const request=plan.request||$('query').value;
  let stop=false,running=false,blocked=false;
  const pinned=new Set();
  let followMix=false;
  $('pricePause').hidden=true;
  info.textContent='Before fees. Prices cached for 10 min. Automatic retries reserve up to INR 2 per basket.';
  $('comparePanel').open=false;
  $('storeRace').replaceChildren();
  summary.textContent='';
  button.disabled=false;
  button.textContent='Calculate live basket';
  const comparisons=new Map(),areas=new Map(),matches=new Map();
  let tab='store';
  const initial={...(session.pref||readPreference())};
  if(initial.mode==='auto'){
    const inferred=inferPreference(request);
    initial.mode=inferred==='balanced'?(plan.preference||inferred):inferred;
  }
  $('preferenceNote').textContent='';
  const readResult=preferenceControl($('preferenceResult'),initial,()=>{pinned.clear();followMix=false;rerank()});
  const askState={plan,session,signal,selected,comparisons,readResult,
    refresh:()=>{pinned.clear();followMix=false;rerank()},running:()=>running};
  mountAsk(askState);
  function rerank(draw=true){
    const groups=[...comparisons.values()].filter(c=>c.offers.length).sort((a,b)=>a.i-b.i);
    for(const c of comparisons.values())for(const o of c.offers)o.recommended=false;
    if(!groups.length){
      $('preferenceNote').textContent='';
      if(draw)total();
      return;
    }
    const pref=readResult();
    const {cart,notice}=chooseBasket(groups,pref,plan.budget*100,request);
    $('preferenceNote').textContent=notice;
    cart.forEach(({o,reason})=>{o.recommended=true;o.reason=reason});
    const free=groups.filter(c=>!pinned.has(c.i));
    const fixed=[...pinned].reduce((n,i)=>n+(selected.get(i)?.price||0),0);
    const remaining=plan.budget?Math.max(1,plan.budget*100-fixed):0;
    const picks=followMix?free.map(c=>({o:c.offers.reduce((a,b)=>a.price<=b.price?a:b)})):
      pinned.size&&free.length?chooseBasket(free,pref,remaining,request).cart:cart;
    free.forEach((c,i)=>{
      const o=picks[i].o;
      c.pick.value=String(c.all.indexOf(o));
      selected.set(c.i,o);
    });
    if(draw)total();
  }
  const size=plan.items.length;
  $('byStore').onclick=()=>{tab='store';total()};
  $('byItem').onclick=()=>{tab='item';total()};
  $('copyList').textContent='Copy list';
  $('copyList').onclick=async()=>{
    const text=plan.items.map((item,i)=>{
      const offer=selected.get(i);
      return item.name+' - '+item.quantity+(offer?.alternative?' (alternative: '+offer.name+')':'')+(offer?' / '+offer.store+' / '+offer.count+' x '+offer.pack+' / '+money(offer.price):'');
    }).join('\n');
    try{await navigator.clipboard.writeText(text);$('copyList').textContent='Copied'}
    catch{$('copyList').textContent='Copy unavailable'}
  };
  function total(){
    askState.metrics();
    for(const c of comparisons.values())c.explain();
    for(const [i,row] of [...rows.children].entries()){
      row.querySelector('.linePrice').textContent=selected.has(i)?money(selected.get(i).price):running?'...':'—';
    }
    const sum=[...selected.values()].reduce((n,o)=>n+o.price,0);
    const diff=plan.budget*100-sum,full=selected.size===size && ![...selected.values()].some(o=>o.alternative);
    const percent=Math.round(100*(plan.budget?sum/(plan.budget*100):selected.size/Math.max(size,1)));
    $('totalLabel').textContent=!selected.size?(plan.budget?'Budget':'Shopping list'):full?'Estimated total':'Subtotal';
    $('basketAmount').textContent=selected.size?money(sum):plan.budget?money(plan.budget*100):size+' items';
    $('budgetState').textContent=!selected.size?(running?'Checking stores':'No packs selected'):!full?'Partial prices':!plan.budget?'Before checkout fees':money(Math.abs(diff))+(diff<0?' over budget':' left before fees');
    $('budgetRing').style.setProperty('--fill',Math.min(percent,100)+'%');
    $('budgetRing').classList.toggle('excess',!!plan.budget&&diff<0);
    $('ringValue').textContent=plan.budget&&selected.size?percent+'%':selected.size+'/'+size;
    const swaps=[...selected.values()].filter(o=>o.alternative).length;
    const single=size===1&&selected.get(0);
    summary.textContent=single?.totalPieces?single.totalPieces+(single.totalPieces===1?' piece':' pieces')+' · Before checkout fees':(selected.size-swaps)+' of '+size+(swaps?' matched / '+swaps+' alternative'+(swaps===1?'':'s'):' matched')+(full?' / Before checkout fees':'');
    $('copyList').textContent='Copy list';
    $('byStore').setAttribute('aria-pressed',tab==='store');
    $('byItem').setAttribute('aria-pressed',tab==='item');
    const chart=$('costChart');
    chart.replaceChildren();
    $('comparePanel').hidden=!comparisons.size;
    chart.hidden=!comparisons.size;
    $('byStore').parentElement.hidden=!comparisons.size;
    $('chartHint').hidden=!comparisons.size;
    $('storeRace').hidden=!size||(blocked&&!comparisons.size);
    if(!size){
      $('storeRace').replaceChildren();
      summary.textContent='Your list is empty. Ask Kosha to add an item or undo.';
      $('basketAmount').textContent=money(0);
      $('totalLabel').textContent='Total';
      $('budgetState').textContent='No items';
      return;
    }
    if(blocked&&!comparisons.size){
      summary.textContent='List ready · Prices paused';
      $('budgetState').textContent='Prices paused';
    }
    const entries=[];
    {
      for(const [store,label,color] of [['rank','Recommended','#128067'],['','Kosha Mix','#0877db']]){
        let price=0;
        const picks=[];
        for(let i=0;i<size;i++){
          const data=comparisons.get(i);
          const options=data?.alternative?[]:data?.offers;
          const offer=options?.filter(o=>store==='rank'?o.recommended:!store||o.store===store)
            .reduce((low,o)=>!low||o.price<low.price?o:low,null);
          if(offer){price+=offer.price;picks.push([data,offer])}
        }
        if(store==='rank' && (picks.length!==size || (plan.budget&&price>plan.budget*100)))continue;
        entries.push({store,label,color,price,complete:picks.length===size,picks});
      }
      const pref=readResult();
      const groups=plan.items.map((_,i)=>{
        const group=comparisons.get(i);
        return group&&!group.alternative?group:{offers:[]};
      });
      const stores=chooseBasket(groups,pref,plan.budget*100,request,true);
      askState.stores=stores;
      const mix=entries.find(e=>e.store==='');
      const cheapestSingle=Math.min(...stores.map(e=>e.cheapest));
      const mixInfo=mix.complete?{
        price:mix.price,cheapestSingle,stores:new Set(mix.picks.map(([,o])=>o.store)).size,
        active:mix.picks.every(([d,o])=>selected.get(d.i)===o),apply:()=>applyOffers(mix),
        lines:mix.picks.map(([d,o])=>plan.items[d.i].name+' / '+o.store+' / '+money(o.price))
      }:null;
      showRace($('storeRace'),stores.map(e=>({
        match:e.match,credits:e.credits,offers:e.picks.map(([,o])=>o),
        breakdown:plan.items.map((item,i)=>({name:item.name,offer:e.picks.find(([d])=>d.i===i)?.[1],...matches.get(i)?.[e.store]})),
        area:areas.get(e.store),store:e.label,total:e.complete?e.price:null,coverage:e.coverage+'/'+size,score:e.score,fallback:e.fallback,
        pieces:size===1?e.picks[0]?.[1].totalPieces:null,
        active:e.complete&&e.picks.every(([d,o])=>selected.get(d.i)===o),
        apply:()=>applyOffers(e)
      })),running,false,plan.budget*100,pref.mode,mixInfo);
      if(tab==='item'){
        entries.length=0;
        plan.items.forEach((item,i)=>entries.push({label:item.name,price:selected.get(i)?.price||0,complete:selected.has(i),color:'#0877db'}));
      }
    }
    function applyOffers(e){
      pinned.clear();
      followMix=e.store==='';
      for(const [d,o] of e.picks){
        if(!followMix&&e.store!=='rank')pinned.add(d.i);
        d.pick.value=String(d.offers.indexOf(o));
        selected.set(d.i,o);
      }
      total();
    }
    const max=Math.max(1,...entries.filter(e=>e.complete).map(e=>e.price));
    for(const e of entries){
      const line=document.createElement('button');
      line.className='costBar';
      const label=document.createElement('span'),value=document.createElement('b'),rail=document.createElement('span'),fill=document.createElement('span');
      label.textContent=e.label;
      value.textContent=e.complete?money(e.price):!comparisons.size?'–':e.picks?e.picks.length+'/'+size+' matched':'Unpriced';
      rail.className='rail';
      fill.style.width=(e.complete?100*e.price/max:0)+'%';
      fill.style.background=e.color;
      rail.append(fill);
      line.append(label,value,rail);
      line.disabled=!e.complete||!e.picks||running;
      if(!line.disabled){
        const active=e.picks.every(([d,o])=>selected.get(d.i)===o);
        line.setAttribute('aria-pressed',active);
        line.title='Apply '+e.label+' to all items';
        line.onclick=()=>applyOffers(e);
      }
      chart.append(line);
    }
    $('chartHint').textContent=!comparisons.size?'Calculate live prices to compare your basket.':tab==='item'?'Selected product costs, before fees.':'Select a complete basket to apply its offers. Kosha Mix uses the cheapest matches across stores.';
  }
  total();
  session.searched??=new Set();
  session.autoRetries??=new Set();
  let initialLookup=true;
  button.onclick=async()=>{
    const automatic=initialLookup;
    initialLookup=false;
    if(running){stop=true;button.disabled=true;button.textContent='Finishing active searches';return}
    if(!automatic&&comparisons.size===size)return;
    running=true;
    askState.busy(true);
    total();
    stop=false;
    button.hidden=false;
    button.textContent='Stop search';
    const retryQueue=[];
    const queue=[...plan.items.entries()].filter(([i])=>!comparisons.has(i));
    for(const [i] of queue)rows.children[i].querySelector('.liveMatch').textContent='Queued';
    async function checkItem(i,item,expandStore){
      const box=rows.children[i].querySelector('.liveMatch');
      if(!expandStore)box.textContent='Checking stores...';
      try{
        const cacheKey=offerKey(item,plan);
        const hit=session.cache.get(cacheKey);
        const retryMissing=!automatic&&!expandStore;
        const cached=!retryMissing&&!expandStore&&hit&&Date.now()-hit.at<600000;
        const term=item.name.trim().toLowerCase();
        const cacheOnly=!expandStore&&automatic&&session.searched.has(term);
        session.searched.add(term);
        if(!cached)session.searches++;
        const res=browserDemo||cached?null:await fetch('/products',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({...item,query:item.name,pin:session.pin,rank:true,request,cacheOnly,expandStore,retryMissing,
            preferences:plan.constraints,budget:size===1?plan.budget:null}),signal});
        const data=browserDemo?demoOffers(item):cached?structuredClone(hit.data):await res.json();
        if(signal.aborted)return;
        if(res&&!res.ok)throw Error(data.error);
        if(automatic&&!cached&&!cacheOnly&&!expandStore&&!data.cached&&!data.budgetBlocked&&data.retryStores?.length){
          retryQueue.push({i,item,term,stores:data.retryStores,missing:!data.offers?.length});
        }
        const priorPick=expandStore&&selected.get(i);
        if(expandStore){comparisons.delete(i);selected.delete(i)}
        if(retryMissing)session.cache.delete(cacheKey);
        if(!cached&&(data.offers?.length||expandStore))session.cache.set(cacheKey,{at:Date.now(),data:structuredClone(data)});
        if(cached)data.cached=true;
        for(const [store,info] of Object.entries(data.stores)){
          if(info.unserved)areas.set(store,'No coverage within 10 km');
          if(info.location&&info.location.pin!==session.pin){
            const area=info.location;
            areas.set(store,'Nearby '+area.pin+' (~'+area.km+' km)');
          }
        }
        if(areas.size){
          $('serviceNote').hidden=false;
          $('serviceNote').textContent=[...areas].map(([key,value])=>key[0].toUpperCase()+key.slice(1)+' - '+value).join(' / ')+'. Distances are between PIN centres. Confirm delivery before ordering.';
        }
        if(data.budgetBlocked||Object.values(data.stores).some(v=>v.error==='Budget limit reached')){
          blocked=true;
          $('pauseReason').textContent=data.ceilingPaise?
            'The '+money(data.ceilingPaise)+' reservation limit has been reached. Cached prices remain available.':
            'This server is out of date. Run Start-Kosha.cmd and use the new tab.';
          $('pricePause').hidden=false;
          if(!Object.values(data.stores).some(v=>v.rows?.length)){
            box.textContent='Price unavailable';
            return;
          }
        }
        const errors=Object.entries(data.stores).filter(([,v])=>v.error&&v.error!=='Budget limit reached').map(([k,v])=>k+' '+v.error);
        box.replaceChildren();
        matches.set(i,data.storeMatches);
        const exact=data.offers;
        const extra=data.alternatives||[];
        const alternative=!exact.length&&extra.length>0;
        const all=[...exact,...extra];
        if(alternative)data.offers=data.alternatives;
        if(data.offers.length){
          const pick=document.createElement('select');
          pick.setAttribute('aria-label',item.name+' offer');
          const note=document.createElement('div');
          note.className='rankNote';
          all.forEach((o,j)=>pick.add(new Option((o.alternative?'Alternative - ':'')+money(o.price)+' / '+o.store+' / '+o.count+' x '+o.pack+' / '+o.name+
            (o.rating?' / '+o.rating+' stars':''),j)));
          if(alternative){
            const warning=document.createElement('div');
            warning.className='alternativeNote';
            warning.textContent='Alternative packs · '+(data.reason||'No exact match.')+
              ' Each price is for one pack. Check size and preferences before adding.';
            box.append(warning);
            pick.insertBefore(new Option('Choose an alternative pack',''),pick.firstChild);
            pick.value='';
          }
          const best=data.offers.findIndex(o=>o.recommended);
          if(size===1 && best>=0)pick.value=String(best);
          const explain=()=>{
            const o=selected.get(i);
            note.textContent=!o?(alternative?'Not included yet':'Excluded from subtotal'):o.alternative?'Alternative: one '+o.pack+' pack included.':[
              o.totalPieces?o.count+' × '+o.piecesPerPack+' pc = '+o.totalPieces+' pcs · '+money(o.price/o.totalPieces)+' each':'',
              o.recommended?[data.ranker,o.reason||data.ranking].filter(Boolean).join(' / '):'',
              o.unit?money(Math.round(o.unitPrice))+' per '+o.unit:'',
              o.rating?o.rating+' / 5 stars'+(o.reviews?' ('+o.reviews+' reviews)':''):''
            ].filter(Boolean).join(' / ');
          };
          if(!alternative)pick.add(new Option('Exclude from subtotal',''));
          const change=()=>{
            if(pick.value==='')selected.delete(i);
            else selected.set(i,all[Number(pick.value)]);
            total();
          };
          const group={i,pick,offers:exact,all,explain,alternative};
          comparisons.set(i,group);
          pick.onchange=()=>{followMix=false;pinned.add(i);change()};
          box.append(pick,note);
          if(/^((cold|soft) drinks?)$/i.test(item.name)&&!item.brand&&exact.length){
            const brands=new Map();
            for(const o of exact){
              const brand=o.name.match(/\b(coca[ -]?cola|coke|pepsi|sprite|fanta|limca|mirinda|thums up|7 ?up|mountain dew|campa)\b/i)?.[0];
              if(brand)brands.set(brand.toLowerCase().replace(/[- ]/g,'').replace(/^coke$/,'cocacola'),brand);
            }
            if(brands.size>1){
              const hint=document.createElement('div');
              hint.className='meta';
              hint.textContent='In the offer menu: '+[...brands.values()].join(', ');
              box.append(hint);
            }
          }
          if(extra.length){
            const panel=document.createElement('details'),head=document.createElement('summary');
            panel.className='substitutes';
            head.textContent='Review alternatives ('+extra.length+')';
            panel.append(head);
            extra.forEach((o,j)=>{
              const line=document.createElement('div'),use=document.createElement('button');
              line.textContent=o.store+' / '+o.name+' / '+o.pack+' / '+money(o.price)+' - '+o.difference+' ';
              use.type='button';use.textContent='Use one pack';
              use.onclick=()=>{pick.value=String(exact.length+j);pick.onchange()};
              line.append(use);panel.append(line);
            });
            box.append(panel);
          }
          if(pinned.has(i)&&expandStore){
            const idx=all.findIndex(o=>o.store===priorPick?.store&&o.pack===priorPick.pack&&o.name===priorPick.name);
            if(idx>=0)pick.value=String(idx);
            else if(!priorPick)pick.value='';
            else pinned.delete(i);
          }
          change();

        }else if(Object.values(data.stores).every(v=>v.unserved))box.textContent='Outside store coverage.';
        else box.textContent=(data.reason||'No comparable offer.')+' ';
        if(errors.length)box.append(document.createTextNode(errors.join('; ')));
        if(data.cached)box.append(document.createTextNode(' Cached'));
        if(data.expanded?.length){
          const note=document.createElement('div');
          note.className='meta';
          note.textContent='Extended search: '+data.expanded.join(', ')+'.';
          box.append(note);
        }
        if(data.expandable?.length){
          const more=document.createElement('div');
          more.className='deepSearch';
          more.textContent='Search up to 10 listings per store. Up to INR 1 reserved per tap.';
          for(const store of data.expandable){
            const btn=document.createElement('button');
            btn.type='button';
            btn.textContent='Search '+store[0].toUpperCase()+store.slice(1)+' again';
            btn.onclick=async()=>{
              if(running||signal.aborted)return;
              const title=btn.textContent;
              btn.textContent='Searching...';
              running=true;askState.busy(true);total();
              try{await checkItem(i,item,store)}
              finally{
                running=false;
                if(!signal.aborted){
                  btn.textContent=title;finishSearch();
                }
              }
            };
            more.append(btn);
          }
          box.append(more);
        }
        if(errors.some(x=>/limit reached|pricing changed/i.test(x)))stop=true;
      }catch(err){
        if(signal.aborted)return;
        if(expandStore){
          const notice=document.createElement('div');
          notice.textContent=err.message+' Previous results kept.';
          box.append(notice);
        }else box.textContent=err.message;
        if(err instanceof TypeError || /ledger|key|request is already/i.test(err.message))stop=true;
      }
      total();
    }
    async function worker(){
      while(queue.length&&!signal.aborted&&!stop)await checkItem(...queue.shift());
    }
    await Promise.all(Array.from({length:Math.min(5,queue.length)},worker));
    // Prefer products missing everywhere, then stores closest to a complete basket.
    const coverage=store=>[...matches.values()].filter(m=>m?.[store]?.status==='exact').length;
    retryQueue.sort((a,b)=>Number(b.missing)-Number(a.missing)||a.i-b.i);
    for(const {i,item,term,stores} of retryQueue){
      if(signal.aborted||stop||blocked||session.autoRetries.size>=2)break;
      if(session.autoRetries.has(term))continue;
      const store=stores.filter(k=>['blinkit','zepto','instamart'].includes(k))
        .sort((a,b)=>coverage(b)-coverage(a))[0];
      if(!store)continue;
      session.autoRetries.add(term);
      button.textContent='Stop extended search';
      await checkItem(i,item,store);
    }
    if(signal.aborted)return;
    for(const [i] of queue)rows.children[i].querySelector('.liveMatch').textContent='Search stopped.';
    running=false;
    finishSearch();
    askState.resume();
  };
  function finishSearch(){
    rerank(false);
    if(session.restore){
      const priorItems=new Map(session.restore);
      for(const [i,g] of comparisons)if(!priorItems.has(i)){selected.delete(i);g.pick.value='';pinned.add(i)}
      for(const [i,prior] of session.restore){
        const group=comparisons.get(i);
        if(!group)continue;
        const idx=group.all.findIndex(o=>o.store===prior.store&&o.name===prior.name&&o.pack===prior.pack&&o.price===prior.price);
        if(idx>=0){group.pick.value=String(idx);selected.set(i,group.all[idx]);pinned.add(i)}
      }
      delete session.restore;
    }
    askState.busy(false);
    if(selected.size<size && readResult().mode==='single')$('preferenceNote').textContent='No complete single-store basket. Showing partial matches.';
    button.disabled=false;
    button.hidden=blocked||comparisons.size===size;
    button.textContent='Retry missing prices'+(button.hidden?'':' (up to '+money((size-comparisons.size)*300)+')');
    button.title='May reserve up to '+money((size-comparisons.size)*300)+' for missing prices';
    total();
  }
}

function showShopping(plan,session={cache:new Map(),history:[],undo:[],searches:0,tokens:0,calls:0}){
  session.dispose?.();
  session.plan=plan;
  session.pin??=deliveryPin;
  $('basketPin').textContent=session.pin;
  $('serviceNote').hidden=true;
  const dialog=$('shopping'),rows=$('shoppingRows'),listen=$('listen'),status=$('speechStatus');
  $('shoppingTitle').textContent=plan.goal;
  $('shoppingMeta').textContent=[
    plan.people && plan.people+(plan.people===1?' person':' people'),plan.budget && money(plan.budget*100)+' budget',
    plan.items.length===1?plan.items[0].quantity:plan.items.length+' products'
  ].filter(Boolean).join(' / ');
  rows.replaceChildren();
  for(const item of plan.items){
    const line=document.createElement('div'),name=document.createElement('strong');
    const amount=document.createElement('div');
    line.className='pair line';
    name.textContent=item.name;
    amount.className='meta';
    amount.textContent=item.quantity;
    name.append(amount);
    const match=document.createElement('div');
    match.className='liveMatch';
    const price=document.createElement('strong');
    price.className='linePrice';
    price.textContent='...';
    line.append(name,price,match);
    rows.append(line);
  }
  $('shoppingNotes').textContent=[
    plan.owned.length?'Already at home: '+plan.owned.join(', ')+'.':'',
    plan.constraints.join(' / '),
    ''
  ].filter(Boolean).join(' ');
  const list=plan.items.map(i=>i.name+', '+i.quantity).join('. ');
  const text='Your shopping list. '+list+'.';
  const controller=new AbortController();
  if(!browserDemo)setupBasketTools(list,controller.signal);
  else{
    $('basketPin').textContent='Sample prices and ratings';
    $('basketTools').hidden=true;
    $('askLanguage').hidden=true;
    $('talkKosha').parentElement.hidden=true;
    $('askMetrics').parentElement.hidden=true;
    listen.parentElement.parentElement.hidden=true;
    const fees=$('demoFees');
    fees.hidden=!plan.items.length||!plan.budget;
    fees.onclick=()=>render(demoQuote(plan));
  }
  liveBasket(plan,rows,controller.signal,session);
  if(browserDemo)$('liveInfo').textContent='Sample prices and ratings. Subtotals exclude delivery.';
  let audio;
  const reset=()=>{listen.textContent='Listen in English'};
  reset();
  listen.disabled=false;
  status.textContent='Read aloud uses Sarvam credits.';
  session.dispose=dialog.onclose=()=>{controller.abort();audio?.pause()};
  listen.onclick=async()=>{
    if(audio&&!audio.paused){audio.pause();reset();return}
    listen.disabled=true;
    try{
      if(!audio){
        status.textContent='Preparing audio...';
        const res=await fetch('/speak',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({text,language:plan.language}),signal:controller.signal});
        const data=await res.json();
        if(!res.ok)throw Error(data.error);
        if(controller.signal.aborted)return;
        audio=new Audio('data:audio/wav;base64,'+data.audio);
        audio.onended=reset;
      }
      await audio.play();
      status.textContent='';
      listen.textContent='Pause';
    }catch(err){if(!controller.signal.aborted)status.textContent=err.message}
    finally{if(!controller.signal.aborted)listen.disabled=false}
  };
  if(!dialog.open)dialog.showModal();
  $('basketView').scrollTop=0;
  $('calculate').click();
}

function showRace(root,rows,pending,sample,budget,mode="price",mix=null){
  const opened=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.id));
  root.replaceChildren();
  if(!rows.length)return;
  function add(parent,tag,cls,text){
    const el=document.createElement(tag);
    el.className=cls;
    if(text!=null)el.textContent=text;
    parent.append(el);
    return el;
  }
  function details(parent,id,title){
    const d=add(parent,'details','storeDetails');
    d.dataset.id=id;d.open=opened.has(id);
    add(d,'summary','',title);
    return d;
  }
  function use(parent,id,active,action,title){
    const button=add(parent,'button','basketChoice',active?'Selected \u2713':title);
    button.type='button';
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',title);
    button.onclick=()=>{action();root.querySelector('.'+id+' .basketChoice')?.focus({preventScroll:true})};
  }
  const valid=rows.filter(r=>Number.isFinite(r.total)).sort((a,b)=>a.total-b.total);
  const best=valid[0]?.total;
  const {leaders,ranked,fallback}=storeLeaders(valid,mode,budget);
  const label={balanced:'Balanced',value:'Best Value',quality:'Best Quality',price:'Cheapest',speed:'Fastest',saving:'Cheapest',single:'Single store'}[mode]||'Best match';
  const winner=leaders[0];
  const score=r=>ranked?r.match:100*best/r.total;
  const points=r=>Number(score(r).toFixed(1))+'/100';
  const key=pending?'':JSON.stringify([mode,budget,rows.map(r=>[r.total,r.score])]);
  const reveal=!pending&&root.dataset.key!==key;
  root.dataset.key=key;
  const head=add(root,'div','raceTitle');
  head.setAttribute('role','status');
  const title=pending?'Comparing stores\u2026':!valid.length?'No single store has a full match':
    !winner?'All complete store baskets exceed your budget':leaders.length>1?'Joint winners for '+label:
    valid.length===1?winner.store+' has the only complete basket':winner.store+' wins for '+label;
  add(head,'div','',title);
  let reason='';
  if(!pending){
    if(!winner)reason=valid.length?'The lowest complete store basket is '+money(best-budget)+' over budget.':
      mix?'Kosha Mix covers your list across stores.':'Check the missing items and alternatives below.';
    else if(leaders.length>1)reason=leaders.map(r=>r.store).join(' and ')+' tie on '+(ranked?'preference score.':'price.');
    else if(valid.length===1)reason='The other stores are missing one or more matches.';
    else if(winner.total>best)reason=valid[0].store+' costs '+money(winner.total-best)+' less. '+winner.store+' scores '+points(winner)+' versus '+points(valid[0])+' for '+label+'.';
    else if(valid[1].total>best)reason='Save '+money(valid[1].total-best)+' versus '+valid[1].store+' on the displayed baskets.';
    else reason='Same price as '+valid.find(r=>r!==winner).store+', with a higher preference score.';
    if(winner&&ranked&&leaders.length===1&&valid.length>1){
      const other=valid.find(r=>r!==winner);
      const advantages=mode==='balanced'?
        [['value','better unit value for the quantity requested'],['reviews','a stronger review score'],['preference','a better preference match']]
          .filter(([k])=>winner.credits[k]>other.credits[k]).map(([,label])=>label):
        comparePicks(winner.offers,other.offers,mode);
      if(advantages.length){
        const difference=winner.total-other.total;
        reason=(difference>0?other.store+' costs '+money(difference)+' less. ':
          difference<0?winner.store+' saves '+money(-difference)+' vs '+other.store+'. ':'Both cost '+money(winner.total)+'. ')+
          winner.store+' has '+advantages.join(' and ')+'.';
      }
    }
    if(winner&&budget)reason+=' '+money(budget-winner.total)+' left with '+winner.store+'.';
    if(fallback)reason+=' Missing data, so price decides.';
    add(head,'div','raceWhy',reason);
  }
  const grid=add(root,'div','storeGrid');
  for(const row of rows){
    const id=row.store.toLowerCase(),ready=Number.isFinite(row.total),wins=!pending&&leaders.includes(row);
    const card=add(grid,'section','shopCard '+id+(wins?' leads':'')+(reveal?' reveal':''));
    card.setAttribute('aria-label',row.store);
    const top=add(card,'div','shopTop');
    const mark=[...document.querySelectorAll('.marks .storeBadge')].find(el=>el.textContent===id);
    if(mark)top.append(mark.cloneNode(true));else add(top,'b','',row.store);
    const outside=!sample&&!ready&&row.breakdown?.length&&row.breakdown.every(item=>item.issue==='coverage');
    const partial=!ready&&!sample&&row.offers?.length?row.offers.reduce((sum,o)=>sum+o.price,0):null;
    add(top,'span','shopStatus',pending?'Checking':outside?'Outside coverage':wins?(leaders.length>1?'Joint winner':'Winner'):!ready?'Partial':
      budget&&row.total>budget?'Over budget':row.total===best?'Lowest price':'Complete');
    if(pending)continue;
    const total=add(card,'div','shopPrice');
    add(total,'strong','',ready?money(row.total):partial?money(partial):'\u2014');
    add(total,'span','',outside?'No local listings':partial?'Partial subtotal':!ready?(sample?'Incomplete':'No matches'):budget&&row.total>budget?money(row.total-budget)+' over budget':
      row.total===best?'Lowest total':'+'+money(row.total-best)+' vs lowest');
    if(ready){
      const pct=score(row);
      const meter=add(card,'div','shopMeter');
      add(meter,'span','',ranked?'Preference score':'Price score');
      add(meter,'b','',points(row));
      const rail=add(card,'div','matchRail');
      add(rail,'div','').style.width=Math.min(100,pct)+'%';
    }
    if(!sample){
      const metrics=add(card,'div','shopMetrics');
      function metric(label,value){const line=add(metrics,'div','');add(line,'span','',label);add(line,'b','',value)}
      metric('Matched',row.coverage+' items');
      const rated=row.offers.filter(o=>o.rating>0),minutes=row.offers.map(o=>o.minutes);
      if(rated.length)metric('Avg. rating', (rated.reduce((n,o)=>n+o.rating,0)/rated.length).toFixed(1)+'/5 ('+rated.length+' rated)');
      if(ready&&minutes.length&&minutes.every(m=>m>0))metric('Est. delivery',Math.max(...minutes)+' min');
      if(row.pieces)metric('Quantity',row.pieces+' pieces');
      if(row.area)add(card,'small','shopArea',row.area);
      const missing=row.breakdown.filter(x=>!x.offer);
      if(outside){
        add(card,'div','shopMissing','No supported PIN in the provider directory nearby. Delivery availability is unknown.');
        continue;
      }
      if(missing.length){
        const labels={empty:'No listings',irrelevant:'Different products',stock:'Stock unconfirmed',size:'Pack mismatch',
          variant:'Variant unverified',error:'Search failed',coverage:'Outside coverage'};
        const groups=new Map();
        for(const x of missing){
          const label=labels[x.issue]||'Missing';
          if(!groups.has(label))groups.set(label,[]);
          groups.get(label).push(x.name);
        }
        const box=add(card,'div','shopMissing');
        for(const [label,names] of groups)add(box,'div','',label+': '+names.join(', '));
      }
      const more=details(card,id,'View items & prices');
      if(row.credits){
        const c=row.credits;
        add(more,'div','', 'Ranking only: '+money(row.total)+' minus '+money(c.value)+' for value, '+
          money(c.reviews)+' for ratings and '+money(c.preference)+' for preferences. No checkout discount.');
      }
      for(const item of row.breakdown){
        const o=item.offer;
        const line=add(more,'div',o?'exact':item.status||'unknown');
        add(line,'b','',item.name+(o?' \u00b7 '+money(o.price):item.status==='alternative'?' \u00b7 Alternative only':''));
        add(line,'div','',o?o.count+' \u00d7 '+o.pack+' / '+o.name+(o.unitPrice?' / '+money(Math.round(o.unitPrice))+' per '+o.unit:''):item.reason||'No verified match');
      }
      if(ready)use(card,id,row.active,row.apply,'Use '+row.store);
    }
  }
  if(pending)return;
  if(mix){
    const bar=add(root,'div','mixBar');
    const body=add(bar,'div','');
    add(body,'strong','','Kosha Mix \u00b7 '+money(mix.price));
    const diff=mix.cheapestSingle-mix.price;
    add(body,'div','',mix.stores+' store'+(mix.stores===1?'':'s')+' \u00b7 '+
      (!Number.isFinite(diff)?'Cheapest complete combination':diff>0?'Save '+money(diff)+' vs the cheapest single-store combination':'Same price as the cheapest single-store combination')+
      (budget&&mix.price>budget?' \u00b7 '+money(mix.price-budget)+' over budget':''));
    const more=details(body,'mix','View split');
    for(const line of mix.lines)add(more,'div','',line);
    use(bar,'mixBar',mix.active,mix.apply,'Use Kosha Mix');
  }
  const note=add(root,'div','raceNote',sample?'Sample totals include delivery.':'Before checkout fees. Separate orders may add delivery fees. Only complete stores within budget can win.');
  const guide=details(note,'scores','How scores work');
  const rules={balanced:'Start with actual pack totals. Each item can earn ranking credits worth up to 10% of its lowest matched price. Unit savings earn up to 4% at 25% savings versus the cheapest pack, reduced for extra quantity. Ratings earn up to 4% for a one-star advantage over the lowest adjusted rating. Ratings with fewer reviews shift toward the pooled average, using a weight of 20 reviews. A preferred match earns 2%. Missing comparisons earn no credit. The lowest adjusted cost wins. Scores compare the ideal mixed adjusted cost to each adjusted basket, out of 100. Your budget always uses real prices.',
    quality:'Rated products get 2 points plus rating divided by 5 and a small review bonus (up to 0.015). Unrated products use price.',
    value:'Comparable unit prices get 2 points plus the lowest unit price divided by this unit price. Other items use price.',
    speed:'Listings with delivery estimates get 2 points plus 1 divided by minutes. Others use price.'};
  add(guide,'div','',mode==='balanced'?rules.balanced:ranked?(rules[mode]||'Products matching your preference get a bonus over price alone.')+
    ' The basket score is the sum of item points divided by the best possible sum across stores, scaled to 100. Price and unit value compare each item with the cheapest matching offer.':
    'The lowest complete total divided by each store total, multiplied by 100.');
}

function render(d){
  const answer=$('sampleAnswer');
  answer.textContent='Sample basket \u00b7 Choose a question.';
  $('sampleQuestions').onclick=event=>{
    const topic=event.target.dataset.topic;
    const stores=(d.totals||[]).filter(r=>Number.isFinite(r.total)).sort((a,b)=>a.total-b.total);
    if(topic==='stores')answer.textContent=stores.length?
      stores.map(r=>r.store+' '+money(r.total)).join(' \u00b7 ')+'. Totals include delivery.':
      'No single store covers the full basket.';
    if(topic==='fees')answer.textContent=Object.entries(d.fees).map(([name,fee])=>name+' '+money(fee)).join(' + ')+' included in '+money(d.total)+'.';
    if(topic==='savings')answer.textContent=d.baseline>d.total?
      'You save '+money(d.baseline-d.total)+' versus '+money(d.baseline)+' for the lowest individual prices plus delivery.':
      'The lowest individual prices already give the best total including fees.';
  };
  showRace($('demoChart'),d.totals||[],false,true,d.budget);
  $('source').textContent=d.live?'Sarvam 105B · Live':'Sample basket';
  $('budget').textContent=money(d.budget)+' budget'+(d.people?' · '+d.people+' people':'');
  $('sum').textContent=money(d.total);
  $('balance').classList.toggle('over',!!d.shortfall);
  $('balance').textContent=d.shortfall?money(d.shortfall)+' over budget':money(d.remaining)+' left';
  $('lines').replaceChildren();
  d.basket.forEach(i=>row(i.brand+' '+i.item,i.count+' × '+i.unit+' · '+i.store+(i.locked?' · Brand locked':''),i.price));
  row('Delivery fees',Object.keys(d.fees).join(' + '),Object.values(d.fees).reduce((a,b)=>a+b,0));
  $('delta').textContent=d.baseline>d.total?'You save '+money(d.baseline-d.total)+' compared with picking the cheapest items separately ('+money(d.baseline)+').':'The cheapest items also give the lowest total after delivery.';
  $('art').hidden=true;
  $('result').hidden=false;
  if(market){$('receipt').showModal();$('receipt').scrollTop=0}
  $('result').focus({preventScroll:true});
  if(!market && matchMedia('(max-width:800px)').matches)$('result').scrollIntoView({block:'start'});
}
function setBusy(state){
  busy=state;
  if(market)$('limit').disabled=state;
  document.querySelectorAll('button,textarea').forEach(b=>{if(!b.closest('dialog'))b.disabled=state});
  $('plan').innerHTML=state?(selected?'Comparing…':'Reading your list…'):promptButton;
}
// Only accept unambiguous catalogue names offline. Never guess quantities or brands.
async function marketRequest(){
  const budget=Number($('limit').value);
  const text=$('query').value.trim();
  if(!selected && !preview){
    if(!budget)return {text};
    const stated=messageBudget(text);
    if(!stated)return {text:'Budget: \u20b9'+budget+'. '+text};
    if(stated.amount===budget)return {text};
    const spoken=money(stated.amount*100),field=money(budget*100);
    const choice=await askProduct('Use '+spoken+' from your message?', [spoken,'use '+field]);
    if(!choice)return null;
    if(choice===spoken){
      $('limit').value=stated.amount;
      return {text};
    }
    return {text:text.slice(0,stated.start)+field+text.slice(stated.end)};
  }
  if(selected?.manual)return {...selected,budget:budget||null};
  if(!budget&&browserDemo&&selected)return {...selected,budget:null};
  if(!budget)throw Error('Enter your budget in rupees.');
  if(selected)return {...selected,budget};
  const ids=text.toLowerCase().split(/,|\band\b/).map(name=>name.trim());
  if(ids.some(id=>!Object.hasOwn(catalogue,id)) || new Set(ids).size!==ids.length)
    throw Error('Offline preview accepts names like milk, bread, eggs. Use + for quantities or choose a card.');
  return {budget,items:ids.map(id=>({id,packs:1,brand:null}))};
}
function askProduct(question,choices){
  const dialog=$('clarify');
  $('clarifyTitle').textContent=question;
  return new Promise(resolve=>{
    const finish=value=>{dialog.close();resolve(value)};
    $('answerYes').textContent='Yes, '+choices[0];
    $('answerNo').textContent='No, '+choices[1];
    $('answerYes').onclick=()=>finish(choices[0]);
    $('answerNo').onclick=()=>finish(choices[1]);
    $('editRequest').onclick=()=>finish(null);
    dialog.oncancel=e=>{e.preventDefault();finish(null)};
    dialog.showModal();
  });
}

async function resolveProduct(text){
  const buds=/\bear[ -]?buds?\b/i;
  if(buds.test(text)&&! /\b(cotton|swabs?|hygiene|cleaning|wireless|bluetooth|audio|music|tws|wired|noise cancelling|headphones?|earphones?|charging|airpods?|jbl|boat|sony|samsung)\b/i.test(text)){
    const product=await askProduct('Do you mean earbuds for listening to audio?',
      ['audio earbuds','cotton ear buds']);
    return product?text.replace(buds,product):null;
  }
  return text;
}

async function run(){
  if(busy)return;
  const attached=homeImage?.has();
  if(!attached&&!$('query').value.trim()){
    $('error').textContent='Enter a shopping list or choose an example.';
    $('query').focus();
    return;
  }
  resetResult();
  let payload=selected||{text:$('query').value};
  if(market){
    if(!$('chat').reportValidity())return;
    if(!preview&&$('deliveryPin').value!==deliveryPin&&!(await applyLocation()))return;
    try{
      busy=true;
      if(attached&&browserDemo){
        payload={budget:Number($('limit').value)||messageBudget($('query').value)?.amount||null};
      }else if(attached&&!$('query').value.trim()){
        payload={text:'Compare the groceries in the attached list.'+($('limit').value?' Budget INR '+$('limit').value+'.':'')};
      }else payload=await marketRequest();
      if(!payload){$('query').focus();return}
    }catch(e){$('error').textContent=e.message;return}
    finally{busy=false}
  }
  if(market && !preview && !browserDemo && selected && selected.index===undefined){
    const items=selected.manual?structuredClone(selected.items):selected.items.map(({id,brand,packs})=>{
      const [title,unit]=catalogue[id];
      const name=(brand?brand+' ':'')+title;
      const quantity=packs===1?unit:packs+' x '+unit;
      return {name,brand,quantity};
    });
    return showShopping({items,budget:payload.budget,goal:'Shopping list',language:'en-IN',owned:[],constraints:[]});
  }
  if(payload.index===0 && payload.budget===150 && sampleData)return render(sampleData);
  setBusy(true);
  if(attached)homeImage.lock(true);
  try{
    if(browserDemo){
      if(attached){
        $('plan').textContent='Reading...';
        const result=await demoPhoto(homeImage.file(),$('query').value);
        const plan=demoPlan({items:result.items,budget:payload.budget});
        plan.constraints=[result.note];
        homeImage.clear();
        selected={items:result.items,budget:payload.budget};
        $('limit').value=payload.budget||'';
        mode();
        return showShopping(plan);
      }
      return showShopping(demoPlan(payload));
    }
    if(attached){
      $('plan').textContent='Reading...';
      payload.photo=await homeImage.encode();
    }
    if(!attached&&payload.text){
      payload.text=await resolveProduct(payload.text);
      if(!payload.text)return;
    }
    for(let turn=0;turn<3;turn++){
    const res=await fetch(attached?'/photo-plan':payload.items?'/basket':'/plan',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(attached?95000:36000)
    });
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error(restart);
    const data=await res.json();
    if(!res.ok)throw Error(data.error);
    if(!attached && data.question && data.choices && turn<2){
      const answer=await askProduct(data.question,data.choices);
      if(!answer)return;
      payload.text+=' (Clarification: '+answer+')';
      if(payload.text.length>400)throw Error('Please shorten your request and include the product type.');
      continue;
    }
    if(data.question){
      $('error').textContent=data.question+' Add the answer to your request and submit again.';
      return;
    }
    if(data.shopping){
      if(attached){
        homeImage.clear();
        const list=data.shopping.items.map(i=>i.name+' '+i.quantity).join(', ');
        $('query').value=list;updateComposer();
        payload.text=[payload.text,list].join(' ');
      }
      return showShopping({...data.shopping,request:payload.text});
    }
    return render(data);
    }
  }catch(e){
    $('error').textContent=e instanceof TypeError?'Server disconnected. '+restart+' The Breakfast example still works.':
      e.name==='TimeoutError'?'Request timed out. Try again or choose Breakfast.':e.message;
  }finally{if(attached)homeImage.lock(false);setBusy(false);if(!$('shopping').open&&!$('receipt').open)$('query').focus()}
}
const groceryRows=()=>Array.from($('products').children);
const groceryLimit=customMarket?15:Object.keys(catalogue).length;
function groceryStatus(){
  const rows=groceryRows(),count=rows.filter(r=>r.firstChild.value.trim()).length;
  $('lineCount').textContent=count+' of '+groceryLimit+' items';
  $('useList').disabled=!count;
  $('reset').disabled=!count&&rows.length<=1;
  $('newLine').disabled=rows.length>=groceryLimit;
  $('listWarning').textContent='';
  for(const chip of $('quickItems').children)
    chip.disabled=rows.some(r=>r.firstChild.value.trim().toLowerCase()===chip.dataset.item)
      ||(rows.length>=groceryLimit&&count===rows.length);
}
function groceryRow(item={},focus=true){
  const row=document.createElement('div');
  row.className='groceryRow';
  const name=document.createElement(customMarket?'input':'select');
  name.setAttribute('aria-label','Product name');
  const qty=document.createElement('input'),unit=document.createElement('select');
  qty.type='number';qty.required=true;qty.setAttribute('aria-label','Quantity');
  unit.setAttribute('aria-label','Unit');
  const updateUnit=()=>{
    const whole=!customMarket||['pieces','packs','bunch'].includes(unit.value);
    qty.step=qty.min=whole?'1':'0.001';
    qty.inputMode=whole?'numeric':'decimal';
    qty.max=customMarket?'100000':'100';
  };
  if(customMarket){
    name.placeholder='Item or brand, e.g. Amul milk';name.maxLength=80;
    name.value=item.name||'';
    for(const u of ['pieces','packs','kg','g','L','ml','bunch'])unit.add(new Option(u,u));
    qty.value=item.qty||1;unit.value=item.unit||'pieces';
    unit.onchange=updateUnit;
  }else{
    name.add(new Option('Choose an item',''));
    for(const [id,[title,size]] of Object.entries(catalogue))name.add(new Option(title+' / '+size,id));
    name.value=item.id||'';qty.value=item.packs||1;
    unit.add(new Option('packs'));unit.disabled=true;
    if(item.brand)name.selectedOptions[0].textContent=item.brand+' '+name.selectedOptions[0].textContent;
  }
  updateUnit();
  const remove=document.createElement('button');
  remove.type='button';remove.textContent='\u00d7';remove.setAttribute('aria-label','Remove item');
  remove.onclick=()=>{const next=row.nextElementSibling||row.previousElementSibling;row.remove();
    if(!next)groceryRow();else next.firstChild.focus();groceryStatus()};
  row.append(name,qty,unit,remove);
  row.original=item;
  row.oninput=groceryStatus;
  row.onkeydown=e=>{
    if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){
      e.preventDefault();
      if(!name.value.trim())name.focus();
      else if(!qty.reportValidity())qty.focus();
      else if(groceryRows().length<groceryLimit)groceryRow();
      else $('useList').focus();
    }
  };
  $('products').append(row);groceryStatus();if(focus)name.focus();
}
function openGroceries(){
  $('products').replaceChildren();$('quickItems').replaceChildren();
  $('amount').required=!customMarket;
  $('amount').value=market?($('limit').value||(customMarket?'':300)):(selected?.budget||300);
  $('listHint').textContent=customMarket?'Type a product and choose how much you need. Press Enter for a new row.':'Choose sample products and the number of packs.';
  $('listNext').textContent=!selected&&$('query').value.trim()?'Replaces your current request.':'Review before comparing prices.';
  for(const [id,[title,size]] of Object.entries(catalogue).slice(0,4)){
    const chip=document.createElement('button');chip.type='button';chip.textContent='+ '+title;
    chip.dataset.item=customMarket?title.toLowerCase():id;
    chip.onclick=()=>{
      const empty=groceryRows().find(r=>!r.firstChild.value.trim());
      const [qty,u]=size.split(' ');
      if(empty){
        const [field,amount,unit]=empty.children;
        field.value=customMarket?title:id;
        if(customMarket&&amount.value==='1'&&unit.selectedIndex===0){
          amount.value=qty;unit.value=u==='pcs'?'pieces':u;unit.onchange();
        }
        groceryStatus();amount.focus();amount.select();return;
      }
      groceryRow({id,name:title,qty,unit:u==='pcs'?'pieces':u});
      $('products').lastChild.children[1].select();
    };
    $('quickItems').append(chip);
  }
  for(const item of selected?.items||[]){
    if(!customMarket)groceryRow(item,false);
    else if(item.name){
      const [qty,unit]=item.quantity.split(' ');
      groceryRow({...item,qty,unit},false);
    }else{
      const [title,size]=catalogue[item.id],[qty,u]=size.split(' ');
      groceryRow({name:(item.brand?item.brand+' ':'')+title,brand:item.brand,qty:Number(qty)*item.packs,unit:u==='pcs'?'pieces':u},false);
    }
  }
  if(!groceryRows().length)groceryRow({},false);
}
$('newLine').onclick=()=>groceryRow();
$('reset').onclick=()=>{$('products').replaceChildren();groceryRow()};
$('custom').onsubmit=e=>{
  e.preventDefault();
  const items=[],seen=new Set();
  for(const row of groceryRows()){
    const [field,qty,unit]=row.children,name=field.value.trim().replace(/\s+/g,' ');
    if(!name&&qty.value==='1'&&unit.selectedIndex===0)continue;
    if(!name||seen.has(name.toLowerCase())){
      $('listWarning').textContent=name?'Combine duplicate products in one row.':'Add a product name for this quantity.';
      field.focus();return;
    }
    seen.add(name.toLowerCase());
    const brand=(customMarket?row.original.name:row.original.id)===name?row.original.brand||null:null;
    items.push(customMarket?{name,quantity:Number(qty.value)+' '+unit.value,brand}:{id:name,packs:Number(qty.value),brand});
  }
  if(!items.length)return;
  if(customMarket&&items.map(i=>i.name+' '+i.quantity).join(', ').length>400){
    $('listWarning').textContent='Shorten the list to 400 characters or split it into two searches.';return;
  }
  const budget=Number($('amount').value)||null;
  homeImage?.clear();
  selected=customMarket?{manual:true,items,budget}:{items,budget};
  if(market)$('limit').value=budget||'';
  else $('query').value=money(budget*100)+' for '+items.map(i=>i.packs+' x '+(i.brand?i.brand+' ':'')+catalogue[i.id].join(' ')).join(', ')+'.';
  $('pantry').close();resetResult();mode();
};
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
  if(b.dataset.open==='pantry')openGroceries();
  $(b.dataset.open).showModal();
  if(b.dataset.open==='pantry')$('products').firstChild.firstChild.focus();
});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('[data-list]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.list)));
$('request').onsubmit=e=>{e.preventDefault();run()};
$('query').oninput=()=>{
  if(market && selected?.index!==undefined && Number($('limit').value)===selected.budget)$('limit').value='';
  selected=null;resetResult();mode();
};
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();run()}};
$('closeResult').onclick=()=>{if(market)return $('receipt').close();resetResult();$('query').focus()};
if(market){
  $('welcome').hidden=false;
  document.querySelector('.hero').hidden=true;
  // Reuse the planner controls so both layouts share one basket and request flow.
  $('chat').insertBefore($('query'),$('limit').parentElement);
  if(!preview||browserDemo)setupListTools();
  if(!preview){
    installVoice();
    installVoice(true);
    readPreference=preferenceControl($('preferenceHome'),{auto:true,mode:'auto'});

  }
  if(browserDemo)readPreference=preferenceControl($('preferenceHome'),{auto:true,mode:'auto'});
  $('chat').append($('plan'));
  $('composer').append($('error'));
  $('receipt').append($('result'));
  $('receipt').onclose=()=>{if(!$('receipt').open)resetResult()};
  window.addEventListener('resize',updateComposer);
  $('query').placeholder=preview?'Try milk, bread, eggs':'What’s on your grocery list?';
  $('query').rows=1;
  $('query').maxLength=370;
  $('chat').onsubmit=e=>{e.preventDefault();run()};
  $('limit').oninput=resetResult;
  $('tryList').onclick=()=>choose(3);
  const badge=$('welcome').querySelector('small');
  badge.textContent='Interactive demo';
  if(browserDemo)badge.textContent='Interactive demo / Sample prices';
  if(!preview){
    badge.style.display='none';
    $('locationForm').hidden=false;
    try{const saved=localStorage.getItem('kosha.pin');if(/^[1-9][0-9]{5}$/.test(saved))$('deliveryPin').value=deliveryPin=saved}catch{}
    $('locationForm').onsubmit=e=>{e.preventDefault();applyLocation()};
    $('deliveryPin').oninput=()=>{$('pinStatus').textContent=''};
  }
  if(!preview){
    const note=document.createElement('small');
    note.id='searchNotice';
    note.textContent='Searches use Sarvam credits and reserve up to INR 3 per product plus up to INR 2 for automatic retries per basket. Examples use sample prices.';
    $('composer').append(note);
  }
  mode();
}else{
  $('query').readOnly=preview;
  if(preview)choose(0);
  else{
    $('query').value=examples[0][0];
    mode();
  }
}

function installVoice(chatVoice=false){
  const mic=document.createElement('button');
  mic.type='button';
  mic.id=chatVoice?'askMic':'mic';
  mic.setAttribute('aria-label','Speak your list');
  mic.innerHTML='<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4"/></svg>';
  if(chatVoice)$('askInput').after(mic);
  else $('chat').append(mic);
  const status=document.createElement('div');
  status.id=chatVoice?'askVoiceStatus':'voiceStatus';
  status.setAttribute('role','status');
  $(chatVoice?'askForm':'chat').after(status);
  const query=$(chatVoice?'askInput':'query');
  let finish=null;
  const idle='Speak your list. Sarvam Dictate cleans it after you pause.';
  mic.title=chatVoice?'Speak a follow-up':idle;
  mic.setAttribute('aria-label',mic.title);
  mic.onclick=async()=>{
    if(finish)return finish();
    if(busy)return;
    const clean=!chatVoice;
    let ctx,socket,limit,pause,timeout,closed=false,stopping=false;
    const candidates=[];
    let winner,check,selection;
    function discard(c){
      c.node?.disconnect();
      c.source?.disconnect();
      c.stream.getTracks().forEach(t=>t.stop());
      c.buffer.length=0;
    }
    let sound=false,finalText='',speaking=false;
    const queued=[];
    setBusy(true);
    if(chatVoice){
      mic.cancelCapture=cancel;
      $('askConfirm').inert=true;
      $('askVoiceStatus').textContent='';
      $('shopping').addEventListener('close',cancel,{once:true});
      $('askInput').disabled=true;
      $('askChoices').inert=true;
      $('askLanguage').disabled=true;
      $('askUndo').disabled=true;
    }
    $('plan').innerHTML=promptButton;
    $('error').textContent='';
    status.textContent='Connecting to Sarvam...';
    function release(){
      clearTimeout(check);
      clearTimeout(selection);
      candidates.forEach(discard);
      clearTimeout(limit);
      clearTimeout(pause);

      if(ctx){ctx.close().catch(()=>{});ctx=null}
    }
    function done(message='',apply=false){
      if(closed)return;
      closed=true;
      release();
      clearTimeout(timeout);
      socket?.close();
      document.removeEventListener('keydown',escape);
      window.removeEventListener('pagehide',cancel);
      finish=null;
      setBusy(false);
      if(chatVoice){
        mic.cancelCapture=null;
        $('askConfirm').inert=false;
        $('shopping').removeEventListener('close',cancel);
        $('askInput').disabled=false;
        $('askChoices').inert=false;
        $('askLanguage').disabled=false;
        $('askUndo').disabled=false;
        mic.disabled=false;
      }
      mic.setAttribute('aria-pressed','false');
      mic.title=chatVoice?'Speak a follow-up':idle;
      mic.setAttribute('aria-label',mic.title);
      status.textContent=message;
      const text=finalText.trim();
      if(chatVoice&&mic.onTurn){
        mic.onTurn(apply&&text.length<=370?text:'',message||'No clear speech. Tap Talk to Kosha to try again.');
        return;
      }
      if(!apply)return;
      if(!text){
        status.textContent=sound?'Sarvam returned no words. Try again closer to the mic.':
          'No microphone signal. Check the input device and mute switch.';
        return;
      }
      if(text.length>370){status.textContent='Please speak a shorter list.';return}
      query.value=text;
      query.dispatchEvent(new Event('input'));
      query.focus();
    }
    function cancel(){done()}
    function escape(e){if(e.key==='Escape')cancel()}
    function stop(){
      if(stopping||closed)return;
      if(!winner)chooseMic();
      stopping=true;
      release();
      mic.disabled=true;
      status.textContent='Finishing your list...';
      if(!sound)return silent();
      if(socket.readyState===1)socket.send('stop');
      timeout=setTimeout(()=>done('Voice processing timed out. Please try again.'),19000);
    }
    function silent(){
      if(closed)return;
      done('No sound from any available microphone. Check Windows input access and mute.');
    }
    function chooseMic(){
      if(winner||closed||stopping)return;
      selection=null;
      const active=candidates.filter(c=>c.score>0 && c.track.readyState==='live' && !c.track.muted);
      winner=active.sort((a,b)=>b.score-a.score)[0];
      if(!winner)return;
      for(const c of candidates)if(c!==winner)discard(c);
      clearTimeout(check);
      sound=true;
      queued.push(...winner.buffer);
      winner.buffer.length=0;
      winner.connect();
    }
    try{
      ctx=new AudioContext();
      await ctx.resume();
      const response=await fetch('/voice-port').catch(()=>null);
      if(!response?.ok)return done('Local server unavailable. Restart Start-Kosha.cmd and use the new tab.');
      const {port}=await response.json();
      if(closed)return;
      if(!port)return done('Restart using Start-Kosha.cmd to enable voice.');
      if(!navigator.mediaDevices?.getUserMedia)return done('Microphone access requires localhost in Chrome or Edge.');
      let worklet=false;
      try{await ctx.audioWorklet.addModule('/capture.js');worklet=true}catch{}
      if(closed)return;
      status.textContent='Allow microphone access to speak your list.';
      finish=cancel;
      mic.disabled=false;
      document.addEventListener('keydown',escape);
      window.addEventListener('pagehide',cancel);
      async function probe(id){
        const stream=await navigator.mediaDevices.getUserMedia({audio:{
          ...(id?{deviceId:{exact:id}}:{}),
          noiseSuppression:true,autoGainControl:true,echoCancellation:true
        }});
        const track=stream.getAudioTracks()[0];
        const actual=track.getSettings().deviceId||id;
        if(closed||winner||stopping||candidates.some(c=>actual && c.id===actual)){
          stream.getTracks().forEach(t=>t.stop());
          return;
        }
        const c={stream,track,id:actual,buffer:[],score:0,levels:[],connect};
        candidates.push(c);
        let node;
        if(worklet){
          try{node=new AudioWorkletNode(ctx,'kosha-capture')}catch{}
        }
        if(!node)node=ctx.createScriptProcessor(4096,1,1);
        c.node=node;
        c.source=ctx.createMediaStreamSource(stream);
        c.source.connect(node);
        node.connect(ctx.destination);
        track.onended=()=>{if(winner===c&&!closed&&!stopping)done('Microphone disconnected. Tap the mic to retry.')};
        const receive=({data})=>{
          if(closed||stopping)return;
          if(winner){
            if(winner!==c)return;
            if(socket?.readyState===1)socket.send(data);
            else queued.push(data);
            return;
          }
          c.buffer.push(data);
          if(c.buffer.length>12)c.buffer.shift();
          let sum=0;
          for(const sample of data)sum+=sample*sample;
          const rms=Math.sqrt(sum/data.length);
          c.levels.push(rms);
          if(c.levels.length>8)c.levels.shift();
          const array=/microphone array/i.test(track.label);
          const line=/\bline\b|stereo mix|loopback|virtual cable/i.test(track.label);
          const high=Math.max(...c.levels),low=Math.min(...c.levels);
          // Prefer varying audio over a constant hum. Keep very quiet microphones eligible.
          c.score=(Math.log1p(high-low)+0.1*Math.log1p(high))*(array?2:line?0.15:1);
          if(!selection && high>0)selection=setTimeout(chooseMic,650);
        };
        if(node.port)node.port.onmessage=receive;
        else{
          let phase=0,sum=0,n=0;
          node.onaudioprocess=e=>{
            const out=[];
            for(const value of e.inputBuffer.getChannelData(0)){
              sum+=value;n++;phase+=16000;
              if(phase>=e.inputBuffer.sampleRate){
                phase-=e.inputBuffer.sampleRate;
                out.push(Math.max(-32768,Math.min(32767,Math.round(sum*32768/n))));
                sum=0;n=0;
              }
            }
            receive({data:Int16Array.from(out)});
          };
        }
      }
      const list=async()=> (await navigator.mediaDevices.enumerateDevices()).filter(d=>
        d.kind==='audioinput' && d.deviceId && !['default','communications'].includes(d.deviceId));
      let devices=await list();
      if(!devices.length||!devices.some(d=>d.label)){
        await probe('');
        devices=await list();
      }
      if(closed)return;
      devices.sort((a,b)=>Number(/microphone array/i.test(b.label))-Number(/microphone array/i.test(a.label)));
      const opening=devices.filter(d=>!candidates.some(c=>c.id===d.deviceId)).map(d=>probe(d.deviceId));
      if(opening.length){
        if(candidates.length)void Promise.allSettled(opening);
        else try{await Promise.any(opening)}catch(err){
          if(err.errors?.some(e=>e.name==='NotAllowedError'))throw err;
          await probe('');
        }
      }
      if(closed)return;
      if(!candidates.length)return silent();
      check=setTimeout(()=>{if(!sound)silent()},7000);
      function connect(){
        socket=new WebSocket('ws://127.0.0.1:'+port+(clean?'/dictate':chatVoice?'/ask/'+$('askLanguage').value:''));
        socket.onopen=()=>{
          for(const data of queued)socket.send(data);
          queued.length=0;
          if(stopping)socket.send('stop');
        };
        socket.onclose=()=>done('Voice connection closed. Restart Kosha and try again.');
        socket.onmessage=({data})=>{
          if(closed)return;
          const event=JSON.parse(data);
          if(event.error)return done(event.error);
          if(event.processing){
            stopping=true;release();mic.disabled=true;
            status.textContent='Cleaning your list with Dictate...';
            clearTimeout(timeout);timeout=setTimeout(()=>done('Dictate timed out.'),30000);
            return;
          }
          if(event.done){
            finalText=event.text||'';
            return done(event.warning||'',true);
          }
          if(event.speaking!==undefined)speaking=event.speaking;
          if(stopping)return;
          if(event.speaking===true){
            clearTimeout(pause);
            status.textContent='Listening...';
          }else if(event.speaking===false || (event.segment&&!speaking)){
            clearTimeout(pause);
            pause=setTimeout(stop,850);
          }
        };
      }
      finish=stop;
      mic.disabled=false;
      mic.title='Stop recording';
      mic.setAttribute('aria-label',mic.title);
      mic.setAttribute('aria-pressed','true');
      status.textContent='Listening... Esc cancels.';
      document.addEventListener('keydown',escape);
      window.addEventListener('pagehide',cancel);
      limit=setTimeout(stop,15000);
    }catch(err){
      if(err.errors?.length)err=err.errors[0];
      const messages={NotAllowedError:'Allow microphone access in browser and Windows privacy settings.',
        NotFoundError:'Windows reports no recording device.',
        NotReadableError:'Windows could not open the microphone. Close other recording apps and retry.',
        OverconstrainedError:'The input device changed. Tap the mic again.'};
      done(messages[err.name]||('Voice startup failed ('+err.name+'): '+err.message));
    }
  };
}

function messageBudget(text){
  const pattern=/(?:\u20b9|\b(?:rs\.?|inr|rupees?)\s*)\s*([0-9][0-9,]*(?:\.\d+)?)|\b([0-9][0-9,]*(?:\.\d+)?)\s*(?:rs\.?|inr|rupees?|rupaye|rupay|\u0930\u0941\u092a\u092f\u0947|\u0930\u0941\u092a\u090f|\u0930\u0941\u092a\u092f\u093e)(?![a-z])|\b(?:under|budget(?: of| is)?|up to|within)\s*:?\s*(\d[\d,]*)(?![\d,.]*\d|\s*(?:kg|g|ml|litres?|l|pieces?|packs?|people|minutes?)\b)/gi;
  const matches=[...text.matchAll(pattern)];
  if(matches.length!==1)return null;
  const m=matches[0],amount=Number((m[1]||m[2]||m[3]).replaceAll(',',''));
  if(!Number.isInteger(amount)||amount<1||amount>1000000)return null;
  const prefix=m[3]?m[0].length-m[3].length:0;
  return {amount,start:m.index+prefix,end:m.index+m[0].length};
}

// Old Python processes can serve today's assets but lack the current API.
if(!preview && !browserDemo && typeof currentKosha!=='undefined' && !currentKosha && ['127.0.0.1','localhost'].includes(location.hostname)){
  setBusy(true);
  $('error').textContent='Connecting to the current Kosha server...';
  (async()=>{
    for(const port of [8765,8767,8768]){
      if(String(port)===location.port)continue;
      const base='http://127.0.0.1:'+port;
      try{
        const res=await fetch(base+'/kosha-health',{signal:AbortSignal.timeout(1000)});
        const data=await res.json();
        if(data.app==='kosha'&&!data.preview){
          location.replace(base+'/market');
          return;
        }
      }catch{}
    }
    $('error').textContent='This tab is connected to an outdated server. '+restart;
  })();
}

function inferPreference(text){
  const rules=[
    ['single',/single store|one (store|shop|platform)|ek hi (dukan|store|jagah)/i],
    ['speed',/fastest|quickest|jaldi|urgent|asap|soonest/i],
    ['saving',/maximum savings?|save the most|lowest total|including fees/i],
    ['quality',/highest rated|top rated|quality|ratings?|reviews?|achhi quality/i],
    ['price',/cheapest|lowest price|least expensive|budget[- ]first|sast[ai]|kam daam/i],
    ['premium',/premium|luxury|high.end|price (doesn.t|does not) matter/i],
    ['gift',/gift|present for|girlfriend|boyfriend|hamper/i],
    ['bulk',/bulk|monthly|stock up|family pack|wholesale/i],
    ['health',/sugar.free|gluten.free|vegan|high.protein|low.sugar|no added sugar|organic/i],
    ['brand',/trusted brands?|preferred brands?/i],
    ['value',/best|value|paise? vasool|paisa vasool|per (gram|unit|piece)/i]
  ];
  return rules.find(([,re])=>re.test(text))?.[0]||'balanced';
}

function preferenceControl(host,initial,changed){
  const wrap=document.createElement('div');
  wrap.className='preference';
  const menu=document.createElement('div'),detail=document.createElement('input');
  menu.className='preferenceChoices';
  menu.setAttribute('role','group');
  menu.setAttribute('aria-label','Shopping preference');
  let mode=initial.mode==='auto'?'balanced':initial.mode;
  const options={auto:'Auto',balanced:'Balanced',price:'Cheapest',value:'Best Value',
    quality:'Best Quality',premium:'Premium',gift:'Gift Shopping',bulk:'Bulk Shopping',
    single:'Single Store',speed:'Fastest Delivery',saving:'Maximum Savings',
    brand:'Trusted Brands',health:'Health Conscious'};
  for(const [id,name] of Object.entries(options)){
    if(!['balanced','price','value','quality'].includes(id) && (id!==mode||initial.auto))continue;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.mode=id;
    button.textContent=name;
    if(initial.auto && id==='balanced')button.title='Follow your request, or balance price, pack value and ratings';
    button.onclick=()=>{
      mode=id;
      update();
      changed?.(current());
    };
    menu.append(button);
  }
  const values={brand:initial.brand||'',health:initial.health||''};
  function update(){
    for(const button of menu.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    detail.hidden=!['brand','health'].includes(mode);
    detail.value=values[mode]||'';
    detail.placeholder=mode==='brand'?'Brands, e.g. Amul, Nestle':'Label, e.g. no added sugar';
    detail.setAttribute('aria-label',detail.placeholder);
  }
  detail.maxLength=100;
  detail.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  const current=()=>({mode:initial.auto&&mode==='balanced'?'auto':mode,...values});
  detail.oninput=()=>{values[mode]=detail.value;changed?.(current())};
  update();
  wrap.append(menu,detail);
  host.replaceChildren(wrap);
  return current;
}

// Balanced compares what shoppers actually pay. Credits affect ranking only.
// Cap all credits together at 10% of the cheapest eligible line price.
function balancedScorer(offers,min){
  const rated=offers.filter(o=>o.rating>0&&o.rating<=5&&o.reviews>0);
  const prior=rated.reduce((n,o)=>n+o.rating*o.reviews,0)/(rated.reduce((n,o)=>n+o.reviews,0)||1);
  const adjusted=o=>prior+(o.rating-prior)*o.reviews/(o.reviews+20);
  const low=Math.min(...rated.map(adjusted));
  const base=offers.filter(o=>o.price===min&&o.unit&&o.unitPrice>0);
  return o=>{
    const same=base.filter(b=>b.unit===o.unit);
    const reference=Math.max(...same.map(b=>b.unitPrice));
    const saving=reference>0&&o.unitPrice>0?Math.max(0,1-o.unitPrice/reference):0;
    const share=Math.max(0,Math.min(1,o.requestedShare??1));
    const value=Math.floor(min*.04*Math.min(1,saving/.25)*share);
    const reviews=rated.includes(o)?Math.floor(min*.04*Math.min(1,Math.max(0,adjusted(o)-low))):0;
    const preference=o.preferred?Math.floor(min*.02):0;
    const credit=value+reviews+preference;
    const reasons=[value&&'lower unit price',reviews&&'review-backed rating',preference&&'preferred match'].filter(Boolean);
    return {o,score:credit-o.price,credits:{value,reviews,preference},
      reason:reasons.length?'Balanced / '+reasons.join(', '):'Balanced / price'};
  };
}

function chooseBasket(groups,pref,budget,request,storesOnly=false){
  const mode=pref.mode;
  const notices=new Set();
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const phrase=(name,t)=>(' '+norm(name)+' ').includes(' '+norm(t)+' ');
  const terms=(mode==='brand'?pref.brand:pref.health).split(',').map(norm).filter(Boolean);
  if(mode==='health'&&!terms.length){
    for(const t of ['sugar free','gluten free','vegan','high protein','low sugar','no added sugar','organic']){
      if(phrase(request,t))terms.push(t);
    }
  }
  const rows=groups.map(({offers})=>{
    const min=Math.min(...offers.map(o=>o.price));
    if(mode==='balanced')return offers.map(balancedScorer(offers,min));
    const units=new Set(offers.map(o=>o.unit).filter(Boolean));
    const comparable=units.size===1;
    const bestUnit=Math.min(...offers.map(o=>o.unitPrice||Infinity));
    const popularity=o=>o.rating?o.rating/5:0;
    return offers.map(o=>{
      let score=min/o.price,reason='Lowest item cost';
      const value=comparable&&o.unitPrice?bestUnit/o.unitPrice:0;
      if(mode==='quality'){
        if(o.rating){score=2+popularity(o)+Math.min(.015,Math.log1p(o.reviews||0)/1000);reason='Store rating'}
        else reason='No rating. Price fallback';
      }else if(mode==='value'||mode==='bulk'){
        if(value){
          score=mode==='bulk'?2+.6*value+.4*(o.price/o.unitPrice)/Math.max(...offers.map(a=>a.unitPrice?a.price/a.unitPrice:0)):2+value;
          reason=mode==='bulk'?'Quantity and unit price':'Unit price';
        }else reason='No comparable unit. Price fallback';
      }else if(mode==='speed'){
        if(o.minutes){score=2+1/o.minutes;reason=o.minutes+' min estimate'}
        else reason='No ETA. Price fallback';
      }else if(['gift','premium','brand','health'].includes(mode)){
        const match=mode==='gift'?/\b(gift|gifting|hamper|assorted|assortment|celebration|celebrations|festive|bouquet|boxed)\b/i.test(o.name):
          mode==='premium'?/\b(premium|luxury|gourmet|reserve|deluxe|artisan|signature)\b/i.test(o.name):
          mode==='brand'?terms.some(t=>phrase(o.name,t)):terms.length&&terms.every(t=>phrase(o.name,t));
        if(match){score+=2;reason='Matches listing label'}
        else reason='No matching label. Price fallback';
      }
      return {o,score,reason};
    });
  });
  const cost=cart=>cart.reduce((a,b)=>a+b.o.price,0);
  function solve(sets){
    if(sets.some(a=>!a.length))return null;
    const cheap=sets.map(a=>a.reduce((x,y)=>x.o.price<=y.o.price?x:y));
    if(budget&&cost(cheap)>budget)return cheap;
    // Keep only combinations that improve on every cheaper basket.
    let frontier=[{cost:0,score:0,items:[]}];
    for(const set of sets){
      const next=[];
      for(const prev of frontier)for(const entry of set){
        const price=prev.cost+entry.o.price;
        if(!budget||price<=budget)next.push({cost:price,score:prev.score+entry.score,items:[...prev.items,entry]});
      }
      next.sort((a,b)=>a.cost-b.cost||b.score-a.score);
      let high=-Infinity;
      frontier=next.filter(x=>{if(x.score<=high)return false;high=x.score;return true});
      if(frontier.length>512)frontier=frontier.filter((x,i)=>i%Math.ceil(frontier.length/512)===0||i===frontier.length-1);
    }
    return frontier.at(-1)?.items||cheap;
  }
  if(storesOnly){
    const ideal=rows.reduce((sum,set)=>sum+(set.length?Math.max(...set.map(x=>x.score)):0),0);
    return ['blinkit','zepto','instamart'].map(store=>{
      const sets=rows.map(a=>a.filter(x=>x.o.store===store));
      const cart=solve(sets);
      const picks=sets.flatMap((set,i)=>set.length?[[groups[i],(cart?.[i]||set.reduce((a,b)=>a.score>=b.score?a:b)).o]]:[]);
      const cheapest=sets.reduce((sum,set)=>sum+Math.min(...set.map(x=>x.o.price)),0);
      const score=cart?cart.reduce((sum,x)=>sum+x.score,0):null;
      return {store,label:store[0].toUpperCase()+store.slice(1),picks,
        coverage:sets.filter(a=>a.length).length,complete:!!cart,price:cart?cost(cart):null,
        credits:mode==='balanced'&&cart?cart.reduce((tot,x)=>{
          for(const key of Object.keys(x.credits))tot[key]+=x.credits[key];
          return tot;
        },{value:0,reviews:0,preference:0}):null,
        score,cheapest,match:cart&&ideal?100*(mode==='balanced'?ideal/score:score/ideal):null,
        fallback:cart?.every(x=>x.reason.includes('fallback'))};
    });
  }
  let cart;
  if(mode==='single'){
    const choices=['blinkit','zepto','instamart'].map(store=>solve(rows.map(a=>a.filter(x=>x.o.store===store)))).filter(Boolean);
    cart=choices.sort((a,b)=>cost(a)-cost(b))[0];
    if(!cart)notices.add('No store covers all matched items. Showing a mixed basket.');
  }
  cart=cart||solve(rows);
  if(mode==='saving')notices.add('Lowest product subtotal. Checkout fees are unavailable.');
  if(mode==='quality')notices.add('Quality uses reported ratings where available.');
  if(mode==='health')notices.add('Title matches only. Verify ingredients and allergens on the pack.');
  if(mode==='brand'&&!terms.length)notices.add('Enter preferred brands to prioritise them.');
  if(mode==='health'&&!terms.length)notices.add('Enter a dietary label to prioritise it.');
  if(budget&&cost(cart)>budget)notices.add('No matching combination fits the budget.');
  return {cart,notice:[...notices].join(' ')};
}

function comparePicks(left,right,mode){
  const counts={rated:0,value:0,preferred:0};
  left.forEach((o,i)=>{
    const b=right[i];
    if(!b)return;
    if(o.rating&&b.rating&&o.rating>b.rating)counts.rated++;
    if(o.unit&&o.unit===b.unit&&o.unitPrice>0&&o.unitPrice<b.unitPrice)counts.value++;
    if(o.preferred&&!b.preferred)counts.preferred++;
  });
  const advantages=[];
  const items=n=>n+(n===1?' item':' items');
  if(counts.rated&&['quality','balanced'].includes(mode))advantages.push('higher ratings on '+items(counts.rated));
  if(counts.value&&['value','balanced','bulk'].includes(mode))advantages.push('lower unit prices on '+items(counts.value));
  if(counts.preferred&&mode==='balanced')advantages.push('preferred options on '+items(counts.preferred));
  return advantages;
}

function storeLeaders(rows,mode,budget){
  const eligible=rows.filter(r=>Number.isFinite(r.total)&&(!budget||r.total<=budget));
  const fallback=eligible.length>0&&eligible.every(r=>r.fallback);
  const ranked=!fallback&&!['price','saving','single'].includes(mode);
  const metric=r=>ranked?Math.round(r.score*1e8):-r.total;
  const best=Math.max(...eligible.map(metric));
  let leaders=eligible.filter(r=>metric(r)===best);
  if(mode==='balanced'&&leaders.length){
    const cheapest=Math.min(...leaders.map(r=>r.total));
    leaders=leaders.filter(r=>r.total===cheapest);
  }
  return {leaders,ranked,fallback};
}

function offerKey(item,plan){
  return JSON.stringify([item.name.toLowerCase(),item.quantity,item.brand||'',item.excludeVariant||'',plan.constraints]);
}

function mountAsk(state){
  const {session:s,plan,selected,comparisons,signal,readResult}=state;
  const log=$('askLog'),choices=$('askChoices'),input=$('askInput'),status=$('askStatus');
  const language=$('askLanguage'),play=$('playReply');
  const picker=document.createElement('input');
  picker.type='file';picker.accept='image/jpeg,image/png';
  const askImage=photoComposer($('askForm'),input,picker,$('askAttach'),signal);
  const names=askLanguages.names||{};
  const talk=$('talkKosha'),mic=$('askMic'),indicator=$('talkState'),confirm=$('askConfirm');
  let pending=null,turnTimer,replyVersion=0;
  const dialog=$('shopping'),launcher=$('openAsk');
  function panel(open,focus=true){
    s.chatOpen=open;
    dialog.classList.toggle('chatOpen',open);
    $('ask').hidden=!open;
    launcher.setAttribute('aria-expanded',String(open));
    if(open){
      $('askTip').hidden=true;
      log.scrollTop=log.scrollHeight;
      if(focus)(input.disabled?$('hideAsk'):input).focus({preventScroll:true});
    }else if(focus){
      if($('agentHost').childElementCount)$('agentLaunch').click();
      endTalk('Conversation ended.');
      launcher.focus({preventScroll:true});
    }
  }
  $('askTip').hidden=!!s.seenAssistant;
  launcher.onclick=()=>{s.seenAssistant=true;panel(true)};
  $('hideAsk').onclick=()=>panel(false);
  panel(!!s.chatOpen,false);
  confirm.hidden=true;
  function talkUI(message){
    talk.setAttribute('aria-pressed',String(!!s.talking));
    talk.querySelector('b').textContent=s.talking?'End conversation':'Talk to Kosha';
    indicator.textContent=message||'Voice and text · Uses Sarvam credits';
  }
  function endTalk(message){
    s.talking=false;
    clearTimeout(turnTimer);
    if(mic){mic.onTurn=null;mic.cancelCapture?.()}
    stopReply();
    talkUI(message);
    talk.disabled=state.running()||input.disabled;
  }
  function listenNext(){
    if(!s.talking||signal.aborted)return;
    clearTimeout(turnTimer);
    turnTimer=setTimeout(()=>{
      if(signal.aborted||!s.talking||!$('shopping').open)return;
      if(input.disabled||busy||!mic||mic.disabled)return endTalk('Voice paused. Tap to resume.');
      talkUI('Listening… Pause to send.');
      mic.onTurn=(text,error)=>{
        mic.onTurn=null;
        if(!text||/^(stop listening|end conversation|stop talking)[.!?]?$/i.test(text.trim()))return endTalk(text?'Stopped.':error);
        talkUI('Thinking…');
        send(text);
      };
      mic.click();
    },340);
  }
  talk.onclick=()=>{
    if(s.talking)return endTalk('Conversation ended.');
    if(!mic||busy||input.disabled)return;
    stopReply();s.talking=true;talkUI('Starting microphone…');listenNext();
  };
  talkUI();
  signal.addEventListener('abort',()=>{
    clearTimeout(turnTimer);
    if(mic){mic.onTurn=null;mic.cancelCapture?.()}
  },{once:true});
  dialog.addEventListener('cancel',event=>{
    if(s.chatOpen){event.preventDefault();panel(false)}
    else endTalk('Stopped.');
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.talking)endTalk('Voice paused.')},{signal});
  if(language.options.length===1){
    for(const [code,name] of Object.entries(names).sort((a,b)=>a[1].localeCompare(b[1])))
      language.add(new Option(name,code));
  }
  language.value=s.language||'auto';
  let audio=null;
  play.hidden=true;
  function stopReply(){
    replyVersion++;audio?.pause();audio=null;play.hidden=true;play.onclick=null;
  }
  signal.addEventListener('abort',stopReply,{once:true});
  language.onchange=()=>{if(s.talking)endTalk('Language changed. Tap to resume.');s.language=language.value;stopReply();hint()};
  function hint(){
    const code=language.value;
    if(browserDemo){status.textContent='Offline demo. Try "add eggs", "remove bread" or "undo".';return}
    status.textContent=code==='auto'?'Reply in the language I use. AI and speech use Sarvam credits.':
      names[code]+(askLanguages.spoken.includes(code)?' · Text, microphone and read-aloud':' · Text and microphone only');
  }
  function spokenResponse(text,code,display=true){
    if(display)say(text);
    const version=++replyVersion;
    if(s.talking&&!askLanguages.spoken.includes(code))return endTalk('Text only for this language.');
    if(browserDemo||!askLanguages.spoken.includes(code)||text.length>2450)return;
    play.hidden=false;
    play.disabled=false;
    const title='Listen in '+names[code];
    play.textContent=title;
    play.onclick=async()=>{
      if(audio&&!audio.paused){audio.pause();play.textContent=title;return}
      play.disabled=true;
      try{
        if(!audio){
          const res=await fetch('/speak',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({text,language:code}),signal});
          const data=await res.json();
          if(signal.aborted||version!==replyVersion||play.textContent!==title)return;
          if(!res.ok)throw Error(data.error);
          audio=new Audio('data:audio/wav;base64,'+data.audio);
          audio.onended=()=>{play.textContent=title;if(version===replyVersion)listenNext()};
          audio.onerror=()=>{if(s.talking)endTalk('Playback unavailable. Read the reply below.')};
        }
        await audio.play();play.textContent='Pause';
      }catch(err){if(!signal.aborted&&version===replyVersion){status.textContent=err.message;if(s.talking)endTalk('Playback paused. Read the reply below.')}}
      finally{if(!signal.aborted)play.disabled=false}
    };
    if(s.talking){talkUI('Speaking…');play.click();play.hidden=true}
  }
  const prompts=['Make it cheaper','Why this store?','What if…','Find alternatives','Review basket'];
  s.feedback??={before:[],after:[]};
  const sum=()=>[...selected.values()].reduce((a,o)=>a+o.price,0);
  const complete=()=>plan.items.length>0&&selected.size===plan.items.length&&![...selected.values()].some(o=>o.alternative);
  const describe=p=>p.items.map(i=>[i.quantity,i.brand,i.name].filter(Boolean).join(' ')).join(', ')+
    (p.budget?' · '+money(p.budget*100):' · No budget')+(p.people?' · '+p.people+' people':'')+
    (p.constraints.length?' · '+p.constraints.join(', '):'')+(p.owned.length?' · At home: '+p.owned.join(', '):'');
  function draw(){
    log.replaceChildren();
    for(const [who,text] of s.history.slice(-12)){
      const div=document.createElement('div');
      div.dir='auto';div.className=who;
      div.textContent=text;
      log.append(div);
    }
    log.scrollTop=log.scrollHeight;
  }
  function say(text,who='kosha'){
    s.history.push([who,text]);
    s.history=s.history.slice(-24);
    draw();
  }
  const insight=document.createElement('button');
  insight.type='button';insight.className='askInsight';
  $('ask').querySelector('.askInsight')?.remove();
  log.before(insight);
  signal.addEventListener('abort',()=>insight.remove(),{once:true});
  const keyOf=()=>JSON.stringify([plan.budget,readResult().mode,[...selected].map(([i,o])=>[i,o.store,o.name,o.pack,o.count,o.price])]);
  s.avoid??=[];
  const allowed=o=>!o.alternative&&!s.avoid.some(term=>(' '+normalize(o.name)+' ').includes(' '+term+' '));
  function normalize(text){return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
  let options=[],optionKey='',lastSwap=null;
  const storeName=o=>o.store[0].toUpperCase()+o.store.slice(1);
  const offerKeyForChat=o=>JSON.stringify([o.name,o.pack,o.count,o.store,o.price]);
  const packText=o=>o.count>1?o.count+' packs of '+o.pack:o.pack;
  function suggestions(index=null){
    const all=[];
    for(const [i,old] of selected){
      const g=comparisons.get(i);
      if(!g||g.alternative||old.alternative||(index!==null&&index!==i))continue;
      const seen=new Set([offerKeyForChat(old)]);
      for(const o of g.offers){
        const id=offerKeyForChat(o);
        if(!allowed(o)||seen.has(id))continue;
        seen.add(id);
        const delta=old.price-o.price;
        const unit=o.unit&&o.unit===old.unit&&o.unitPrice>0&&old.unitPrice>0;
        const value=unit&&o.unitPrice<old.unitPrice;
        const reason=value?money(o.unitPrice)+' per '+o.unit+' vs '+money(old.unitPrice):
          o.rating&&old.rating&&o.rating>old.rating?'Rated '+o.rating+' vs '+old.rating:
          o.pack!==old.pack?'Different pack size. You requested '+plan.items[i].quantity+'.':
          o.store!==old.store?'Same pack size at another store.':'Another match for '+plan.items[i].name+'.';
        all.push({i,g,o,old,delta,value,reason,next:sum()-delta});
      }
    }
    return all.sort((a,b)=>b.delta-a.delta||Number(b.value)-Number(a.value));
  }
  function advise(){
    insight.hidden=true;
    if(state.running()||input.disabled||!plan.items.length||pending)return;
    const gap=plan.budget?sum()-plan.budget*100:0;
    const deals=suggestions(),best=deals[0],value=deals.find(x=>x.value&&(!plan.budget||x.next<=plan.budget*100));
    let text='',action='Find alternatives';
    if(!complete()){
      text=selected.size<plan.items.length?'Some items are missing prices. Check the matches.':'Check substitute pack sizes before relying on this total.';
      action=null;
    }else if(gap>0){text=money(gap)+' over budget. See cheaper combinations.';action='Make it cheaper'}
    else if(best?.delta>0)text='Save '+money(best.delta)+' on '+plan.items[best.i].name+' at '+storeName(best.o)+'.';
    else if(value){text='Lower unit price on '+plan.items[value.i].name+(value.delta<0?' for '+money(-value.delta)+' more.':' at the same price.');action=value.i}
    if(!text){
      const stores=(state.stores||[]).filter(r=>r.complete).sort((a,b)=>a.price-b.price);
      if(stores.length<2||stores[0].price===stores[1].price)return;
      text=stores[0].label+' is '+money(stores[1].price-stores[0].price)+' below '+stores[1].label+' on the displayed baskets.';
      action='Why this store?';
    }
    insight.hidden=false;insight.textContent=text;
    insight.onclick=()=>{if(action===null){panel(false);$('shoppingRows').scrollIntoView({block:'center'})}
      else if(typeof action==='number'){choices.replaceChildren();alternatives(action);option('Back',reset)}
      else send(action)};
  }
  function metrics(){
    advise();
    if(options.length&&keyOf()!==optionKey){options=[];choices.querySelectorAll('.dealCard').forEach(c=>c.remove())}
    const missing=plan.items.length-selected.size;
    const uncertain=[...selected.values()].filter(o=>o.alternative).length;
    $('askMetrics').textContent=[missing+' missing',uncertain+' unverified packs',
      !plan.budget?'No limit':sum()>plan.budget*100?'Over budget':complete()?'Within budget':'Partial total',
      s.searches+' product requests',s.calls+' Ask AI requests',s.tokens+' reported Ask tokens',
      s.elapsed==null?'':s.elapsed+' ms last AI response',s.review||'No AI review yet',
      'Actual billing unavailable'].filter(Boolean).join(' · ');
    const metric=$('askMetrics');
    for(const [phase,votes] of Object.entries(s.feedback)){
      const row=document.createElement('div');
      row.textContent=(phase==='before'?'Before':'After')+' review · helpful: '+votes.filter(Boolean).length+'/'+votes.length;
      metric.append(row);
    }
    const review=s.reviewKey===JSON.stringify([...selected.values()]);
    if(complete()&&!state.running()){
      for(const label of ['Helpful','Needs work']){
        const b=document.createElement('button');
        b.type='button';b.textContent=label;
        b.onclick=()=>{
          const phase=review?'after':'before';
          const key=phase+JSON.stringify([...selected.values()]);
          s.rated??=new Set();
          if(s.rated.has(key))return;
          s.rated.add(key);
          s.feedback[phase].push(label==='Helpful');
          metrics();
        };
        metric.append(b);
      }
    }
  }
  state.metrics=metrics;
  function option(text,run){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.onclick=run;choices.append(b);
  }
  function reset(){
    choices.replaceChildren();
    options=[];
    for(const title of prompts){
      const prompt=title==='Make it cheaper'&&plan.budget&&sum()>plan.budget*100?'Bring it within my budget':title;
      option(prompt,()=>send(prompt));
    }
    hint();
    metrics();
  }
  state.busy=on=>{
    talk.disabled=!s.talking&&on;
    confirm.inert=on;
    language.disabled=on;
    if($('askMic'))$('askMic').disabled=on;
    input.disabled=on;askImage.lock(on);
    if(!state.running())$('calculate').disabled=on;
    $('shoppingRows').inert=on;
    $('preferenceResult').inert=on&&!state.running();
    $('storeRace').inert=on;
    $('comparePanel').inert=on;
    $('askUndo').disabled=on;
    $('askForm').querySelector('button:last-child').disabled=on;
    choices.replaceChildren();
    if(on)status.textContent='Checking your basket…';
    else reset();
  };
  $('askUndo').hidden=!s.undo.length;
  $('askUndo').onclick=()=>{
    s.lastRemoval=null;
    const last=s.undo.pop();
    if(last){s.restore=last.picks;s.pref=last.pref;s.receipt='Restored your previous list and preference. I will use the same picks where still available.';say(s.receipt);showShopping(last.plan,s)}
  };
  function save(){
    $('askUndo').hidden=false;
    s.undo.push({plan:structuredClone(plan),pref:readResult(),picks:structuredClone([...selected])});
    if(s.undo.length>8)s.undo.shift();
  }
  async function decide(accept){
    if(!pending)return;
    const next=pending;
    pending=null;confirm.hidden=true;
    if(!accept){say('Okay, I kept your list as it was.');reset();return}
    // A proposed substitute must have a real compatible offer before replacing its source.
    const swap=next.items.find(i=>i.excludeVariant&&!plan.items.some(old=>old.name===i.name&&old.excludeVariant===i.excludeVariant));
    if(swap){
      const key=offerKey(swap,next),hit=s.cache.get(key);
      if(!hit||Date.now()-hit.at>=600000){
        state.busy(true);
        const term=swap.name.toLowerCase(),cacheOnly=s.searched.has(term);
        s.searched.add(term);s.searches++;
        try{
          const res=await fetch('/products',{method:'POST',headers:{'Content-Type':'application/json'},signal,
            body:JSON.stringify({...swap,query:swap.name,pin:s.pin,rank:true,request:describe(next),cacheOnly,
              preferences:next.constraints,budget:next.items.length===1?next.budget:null})});
          const data=await res.json();
          if(signal.aborted)return;
          if(!res.ok||!data.offers?.length)throw Error();
          s.cache.set(key,{at:Date.now(),data});
        }catch{
          if(!signal.aborted){
            state.busy(false);
            say('I could not verify a different '+swap.name.toLowerCase()+'. I kept your original list.');
          }
          return;
        }
        state.busy(false);
      }
    }
    save();s.pref=readResult();
    const removed=plan.items.filter(i=>!next.items.some(n=>n.name===i.name));
    const added=next.items.filter(i=>!plan.items.some(n=>n.name===i.name));
    s.lastRemoval=removed.length?removed.map(i=>i.name):null;
    const receipt=!next.items.length?'Removed '+s.lastRemoval.join(', ')+'. Your list is empty.':
      swap?'Replaced '+swap.excludeVariant+' with a different '+swap.name.toLowerCase()+'.':
      added.length&&!removed.length?'Added '+added.map(i=>i.quantity+' '+i.name).join(', ')+'.':
      removed.length&&next.items.length+removed.length===plan.items.length?
      'Removed '+removed.map(i=>i.name).join(', ')+'. Still on your list: '+next.items.map(i=>i.name).join(', ')+'.':
      'Your list is updated. '+describe(next);
    showShopping({...next,request:describe(next)},s);
    // Only acknowledge a committed plan. The new view owns speech and history.
    s.receipt=receipt;
    say(receipt);
  }
  $('applyAsk').onclick=()=>decide(true);
  $('keepAsk').onclick=()=>{decide(false);if(s.talking){stopReply();spokenResponse('I kept your current list.','en-IN',false)}};
  function propose(next,direct=false,question=""){
    const lookups=browserDemo?0:new Set(next.items.map(i=>i.name.trim().toLowerCase())
      .filter(name=>!s.searched.has(name))).size;
    if(describe(next)===describe(plan)){
      pending=null;confirm.hidden=true;
      say('That would leave your list unchanged. Which item and quantity should I change?');
      return;
    }
    pending=next;
    if(direct&&!lookups)return decide(true);
    confirm.hidden=false;
    $('askPreview').textContent=describe(next)+(lookups?' · Up to '+money(lookups*300+Math.max(0,2-(s.autoRetries?.size||0))*100)+' reserved including possible retries.':' · Cached prices only.');
    say(question||'Your list is unchanged so far. '+describe(next)+'. Say yes or select Apply to update it.');
  }
  state.resume=()=>{
    if(!s.receipt){if(s.talking)listenNext();return}
    const text=s.receipt;
    delete s.receipt;
    if(s.talking)spokenResponse(text.slice(0,800),'en-IN',false);
  };
  function explainStore(){
    const mode=readResult().mode;
    const rows=(state.stores||[]).filter(r=>r.complete).map(r=>({...r,total:r.price})).sort((a,b)=>a.total-b.total);
    const {leaders}=storeLeaders(rows,mode,plan.budget*100);
    const w=leaders[0],other=rows.find(r=>r!==w);
    if(!plan.items.length)return 'Your basket is empty.';
    if(!w)return rows.length?'The lowest complete store basket is '+money(rows[0].price-plan.budget*100)+' over budget before fees.':'No single store has confirmed every requested item.';
    const preference={price:'Cheapest',value:'Best Value',balanced:'Balanced',quality:'Best Quality'}[mode]||mode;
    let text=leaders.length>1?leaders.map(x=>x.label).join(' and ')+' tie for '+preference+' at the top of the comparison. '+w.label+' costs '+money(w.price)+' before fees. ':
      w.label+' wins for '+preference+' and covers your full list for '+money(w.price)+' before fees. ';
    if(!other)text+='The other stores are missing matches.';
    else{
      const diff=other.price-w.price;
      const benefits=comparePicks(w.picks.map(x=>x[1]),other.picks.map(x=>x[1]),mode);
      text+=other.label+' costs '+money(other.price)+(diff?' ('+money(Math.abs(diff))+(diff>0?' more).':' less).'):'.');
      const tradeoffs=w.picks.map(([g,o],i)=>{
        const alt=other.picks[i][1];
        if(!o.unit||o.unit!==alt.unit||!o.unitPrice||!alt.unitPrice||o.unitPrice===alt.unitPrice)return '';
        return plan.items[g.i].name+' costs '+money(o.unitPrice)+' per '+o.unit+' at '+w.label+' vs '+money(alt.unitPrice)+' at '+other.label+'.';
      }).filter(Boolean);
      if(tradeoffs.length)text+=' '+tradeoffs[0];
      if(benefits.length)text+=' '+w.label+' has '+benefits.join(' and ')+'.';
      if(diff<0&&w.match!=null&&other.match!=null)text+=' '+preference+' scores are '+w.match.toFixed(1)+' vs '+other.match.toFixed(1)+' out of 100.';
    }
    if(complete()&&!w.picks.every(([g,o])=>selected.get(g.i)===o))text+=' Your current picks total '+money(sum())+' and differ from this store basket.';
    return text;
  }
  function reviewSummary(){
    const lines=plan.items.map((item,i)=>item.name+' '+(selected.has(i)?money(selected.get(i).price):'unpriced'));
    const gap=plan.budget*100-sum(),deal=suggestions()[0];
    return (complete()?'Your basket is ':'Your partial subtotal is ')+money(sum())+' before fees. '+
      (plan.budget&&(complete()||gap<0)?money(Math.abs(gap))+(gap<0?' over budget. ':' left. '):'')+
      lines.slice(0,5).join(', ')+(lines.length>5?' and '+(lines.length-5)+' more':'')+'.'+
      (deal?.delta>0?'\nYou could save '+money(deal.delta)+' on '+plan.items[deal.i].name+' at '+storeName(deal.o)+'.':'');
  }
  function replaceDeal(n){
    const d=options[n];
    if(!d){say('Please choose a number from the displayed options.');return reset()}
    if(optionKey!==keyOf()||comparisons.get(d.i)!==d.g||!allowed(d.o)||state.running()){
      say('Those options are out of date. Ask for alternatives again.');return reset();
    }
    const {i,g,o,old,next,reason}=d;
    const idx=g.all.indexOf(o);
    if(idx<0||selected.get(i)!==old)return say('That offer has changed. Refresh alternatives.');
    if(plan.budget&&next>plan.budget*100)return say('That would exceed your budget by '+money(next-plan.budget*100)+'. I kept your current pick.');
    save();options=[];g.pick.value=String(idx);g.pick.onchange();
    lastSwap={i,o,old,reason};
    say('Changed '+plan.items[i].name+' to '+o.name+' at '+storeName(o)+' for '+money(o.price)+'. Your subtotal is now '+money(sum())+' before fees.');
    reset();
  }
  function alternatives(index=null){
    const deals=suggestions(index);
    if(index!==null)deals.sort((a,b)=>Number(b.value)-Number(a.value));
    const byItem=new Map();
    for(const d of deals){
      if(!byItem.has(d.i))byItem.set(d.i,[]);
      byItem.get(d.i).push(d);
    }
    options=[];
    for(let round=0;round<deals.length&&options.length<4;round++)
      for(const group of byItem.values())if(group[round]&&options.length<4)options.push(group[round]);
    optionKey=keyOf();
    if(!options.length)return say('I found no other confirmed packs for this selection. Your basket is unchanged.');
    const first=options[0];
    const spokenOptions=options.map(({o},i)=>(i+1)+'. '+o.name.slice(0,55)+' at '+storeName(o)+' for '+money(o.price)+'.').join(' ');
    say('I found '+options.length+' option'+(options.length===1?'':'s')+'. '+(first.delta>0?'Option 1 saves '+money(first.delta)+' on '+plan.items[first.i].name+'. ':'')+(s.talking?spokenOptions+' ':'')+'Choose a replacement or say its option number.');
    options.forEach(({o,i,delta,next,reason},n)=>{
      const card=document.createElement('div');card.className='dealCard';
      const title=document.createElement('strong'),detail=document.createElement('span'),why=document.createElement('span'),cost=document.createElement('b');
      title.textContent=(n+1)+'. '+o.name;
      detail.textContent=storeName(o)+' \u00b7 '+packText(o)+' \u00b7 '+money(o.price);
      why.textContent=reason;
      cost.textContent=(delta>0?'Save '+money(delta):delta<0?money(-delta)+' more':'Same price')+' \u00b7 Subtotal '+money(next);
      const button=document.createElement('button');
      button.type='button';button.disabled=!!plan.budget&&next>plan.budget*100;
      button.textContent=button.disabled?'Over budget':'Replace';
      button.setAttribute('aria-label',button.textContent+' '+plan.items[i].name+' with option '+(n+1));
      button.onclick=()=>replaceDeal(n);
      card.append(title,detail,why,cost,button);choices.append(card);
    });
  }
  function simulate(onlyCheap){
    if(!complete())return say('Some quantities are unconfirmed. Resolve missing items before comparing full totals.');
    const groups=plan.items.map((_,i)=>{
      const group=comparisons.get(i);
      return {...group,offers:group.offers.filter(allowed)};
    });
    if(groups.some(g=>!g.offers.length))return say('I cannot cover every item after excluding those brands. Your picks are unchanged.');
    const modes=onlyCheap?['price']:['price','balanced','value','quality','single'];
    const names={price:'Cheapest',balanced:'Balanced',value:'Best value',quality:'Best quality',single:'One store'};
    const output=[];
    for(const mode of modes){
      const {cart}=chooseBasket(groups,{...readResult(),mode},plan.budget*100,plan.request||'');
      if(mode==='single'&&new Set(cart.map(c=>c.o.store)).size>1)continue;
      const total=cart.reduce((a,c)=>a+c.o.price,0);
      const changes=cart.flatMap(({o},i)=>o===selected.get(i)?[]:[o.name+' ('+o.store+', '+o.count+' × '+o.pack+')']);
      const over=plan.budget&&total>plan.budget*100;
      if(onlyCheap){
        const saving=sum()-total;
        output.push((saving>0?'You can save '+money(saving)+' by switching to '+money(total)+' before fees. '+changes.join(', ')+'.':
          saving===0?'Your basket is already at the lowest subtotal I found, '+money(total)+', for the requested quantities before fees.':
          'The lowest subtotal with your exclusions is '+money(total)+', above your current picks.')+
          (over?' You would still be '+money(total-plan.budget*100)+' over budget.':''));
      }else output.push(names[mode]+' · '+money(total)+(total<sum()?' · save '+money(sum()-total):'')+
        (over?' · '+money(total-plan.budget*100)+' over budget':'')+
        (changes.length?'\n'+changes.join(', '):' · current picks'));
      const before=keyOf();
      if(changes.length&&!over&&(!onlyCheap||total<sum()))option((onlyCheap?'Apply savings \u00b7 ':names[mode]+' ')+money(total),()=>{
        if(before!==keyOf()||cart.some(({o},i)=>!comparisons.get(i)?.offers.includes(o)||!allowed(o))){
          say('Your basket changed. Please compare again.');return reset();
        }
        save();
        if(mode!=='single')$('preferenceResult').querySelector('[data-mode="'+mode+'"]').click();
        cart.forEach(({o},i)=>{const g=groups[i];g.pick.value=String(g.all.indexOf(o));g.pick.onchange()});
        say('Applied '+names[mode]+' · '+money(sum()));reset();
      });
      if(onlyCheap&&total<sum()&&!over)output[0]+=' Say "apply savings" or choose the button to switch.';
      if(mode==='price'&&over){
        const gap=total-plan.budget*100;
        option('Raise limit to '+money(total),()=>{choices.replaceChildren();propose({...plan,budget:Math.ceil(total/100)})});
        cart.forEach(({o},i)=>{
          if(o.price<gap)return;
          if(cart.length>1)option('Without '+plan.items[i].name+' · '+money(total-o.price),()=>{
            choices.replaceChildren();propose({...plan,items:plan.items.filter((_,j)=>i!==j)});
          });
          else if(o.count>1){
            const count=Math.floor(plan.budget*100*o.count/o.price);
            if(count>0)option(count+' packs · '+money(count*o.price/o.count),()=>{
              choices.replaceChildren();propose({...plan,items:[{...plan.items[i],quantity:count+' packs'}]});
            });
          }
        });
      }
    }
    say(output.join('\n\n'));
  }
  async function send(message){
    const attached=askImage.has();
    const q=message.trim()||(attached?'Add the groceries from this photo to my basket.':'');
    if(!q||input.disabled)return;
    if(attached&&pending){status.textContent='Apply or dismiss your pending change first.';return}
    clearTimeout(turnTimer);
    const applySavings=[...choices.children].find(b=>b.textContent.startsWith('Apply savings'));
    stopReply();input.value='';choices.replaceChildren();
    let voiceReply='',voiceCode='en-IN',failed=false;
    if(s.talking)talkUI('Thinking…');
    const history=s.history.slice(-6).map(([role,text])=>[role,text.slice(-500)]);
    const snapshot=JSON.stringify([...selected.values()]);
    say((attached?'[Photo] ':'')+q,'user');
    const english=language.value==='auto'||language.value==='en-IN';
    try{
      if(attached)return await askModel();
      if(pending&&confirmsItem(q,plan.items,pending.items))return await decide(true);
      if(pending&&/^(yes|yes please|please do that|do that|apply( changes)?|ok(ay)?|confirm|go ahead|haan|han|हाँ|हां|जी हाँ|कर दो)[.!।, ]*$/i.test(q))return await decide(true);
      if(pending&&/^(no|no thanks|cancel|keep current basket|nahi|नहीं)[.!।, ]*$/i.test(q))return decide(false);
      const budget=q.match(/^(?:set |change |my |new |bring it )*(?:budget|limit|under|within)(?: to| is| of)?\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})$/i);
      const command=cleanCommand(q);
      const base=pending||plan;
      if(!pending&&english){
        if(/^(?:apply (?:the )?savings|use (?:the )?cheapest(?: basket)?)$/i.test(command)){
          if(applySavings)return applySavings.click();
        }
        if(/^(undo|undo (that|last change)|go back to (my |the )?previous basket|restore (my |the )?previous basket)$/i.test(command)){
          if(!s.undo.length)return say('There is no earlier basket in this session.');
          return $('askUndo').click();
        }
        const pick=command.match(/^(?:(?:use|choose|select|replace with|go with|take) )?(?:the )?(?:option )?([1-4]|one|two|three|four|first|second|third|fourth)(?: option| one)?(?: please)?$/i);
        if(pick&&options.length){
          const n=pick[1].toLowerCase();
          return replaceDeal((Number(n)||['one','two','three','four','first','second','third','fourth'].indexOf(n)%4+1)-1);
        }
        if(/^(?:why|how).*(?:more expensive|cost more|pricier|more costly)$/i.test(command)&&lastSwap){
          const {o,old,reason,i}=lastSwap;
          if(selected.get(i)!==o)return say('Which product should I compare? Your picks have changed.');
          const diff=o.price-old.price;
          return say(o.name+' costs '+money(o.price)+' for '+packText(o)+' versus '+money(old.price)+' for '+packText(old)+'. '+
            (diff>0?'That is '+money(diff)+' more. ':diff<0?'That is '+money(-diff)+' less. ':'The prices are equal. ')+reason);
        }
        const avoid=command.match(/^(?:avoid|skip|don['\u2019]?t suggest|do not suggest|never suggest) (.+?)(?: again)?$/i);
        const brandReply=s.waitingBrand&&!avoid&&/^[\p{L}\p{N} '&.-]{1,40}$/u.test(command)&&
          [...comparisons.values()].some(g=>g.offers.some(o=>(' '+normalize(o.name)+' ').includes(' '+normalize(command)+' ')));
        if(s.waitingBrand&&/^cancel$/i.test(command)){s.waitingBrand=false;return say('No brands were excluded.')}
        s.waitingBrand=false;
        if(avoid||brandReply){
          let term=normalize(avoid?avoid[1]:command);
          if(/^(this|that) brand$/.test(term)){
            const d=lastSwap&&selected.get(lastSwap.i)===lastSwap.o?lastSwap:null;
            term=normalize(d?.o.brand||plan.items[d?.i]?.brand||'');
            if(!term){
              s.waitingBrand=true;
              return say('Which brand should I avoid? Type its name or say cancel.');
            }
          }
          if(!term||term.length>60)return say('Please give me one brand name.');
          if(!s.avoid.includes(term))s.avoid.push(term);
          options=[];
          return say('I will leave '+term+' out of Ask Kosha alternatives and savings suggestions for this basket. Your current picks are unchanged.');
        }
        if(/^clear (brand )?exclusions$/i.test(command)){s.avoid=[];return say('I cleared your brand exclusions.')}
        const change=command.match(/^(?:keep .+? (?:and|but) )?(?:change|replace|swap|find alternatives for|show alternatives for) (?:the )?(.+)$/i);
        if(change&&!/\b(with|for|to|and|instead)\b/i.test(change[1])){
          const word=normalize(change[1]);
          const ids=plan.items.flatMap((item,i)=>(' '+normalize(item.name+' '+(selected.get(i)?.name||''))+' ').includes(' '+word+' ')?[i]:[]);
          if(ids.length===1)return alternatives(ids[0]);
          if(ids.length>1)return say('Which one do you mean? '+ids.map(i=>plan.items[i].name).join(' or ')+'?');
        }
        const raise=command.match(/^(what if (?:i )?)?(increase|raise|decrease|reduce|lower) (?:my |the )?budget by (?:\u20b9|rs\.? ?|inr ?)?(\d{1,7})(?: rupees| inr)?$/i);
        if(raise){
          if(!plan.budget)return say('What budget should I start with? Try "budget 500".');
          const next=plan.budget+(/increase|raise/i.test(raise[2])?1:-1)*Number(raise[3]);
          if(next<1||next>1000000)return say('Choose a limit between 1 and 1,000,000 rupees.');
          if(!raise[1])return propose({...plan,budget:next},true);
          const gap=next*100-sum();
          say('At '+money(next*100)+', '+(complete()?'your basket':'the priced items')+' would leave you '+money(Math.abs(gap))+(gap<0?' over budget':' under budget')+' before fees. Your limit is unchanged.');
          option('Set budget to '+money(next*100),()=>propose({...plan,budget:next},true));return;
        }
      }
      if(!pending&&s.lastRemoval?.length===1&&confirmsItem(q,[{name:s.lastRemoval[0]}],[])){
        say(s.lastRemoval[0]+' is already off your list.');return;
      }
      const swap=resolveSwap(command,base.items);
      if(swap){
        if(browserDemo)return alternatives();
        if(swap.message){say(swap.message);return}
        const {old,item}=swap;
        const items=base.items.map(i=>i===old?item:i);
        return propose({...base,items},false,'Replace '+old.name+' with a different '+item.name.toLowerCase()+
          ' ('+item.quantity+') across all stores? Say yes to check prices or no to keep it.');
      }
      const removal=resolveRemoval(command,base.items,s.lastRemoval);
      if(removal){
        if(removal.message){say(removal.message);return}
        const items=base.items.filter(i=>!removal.names.includes(i.name));
        const owned=removal.owned?[...new Set([...base.owned,...removal.names])]:base.owned;
        propose({...base,items,owned},!pending&&!removal.confirm,
          removal.confirm?'Remove '+removal.names.join(', ')+' across all stores? Say yes or no.':'');
        return;
      }
      const addition=resolveAddition(command,base);
      if(addition){
        if(addition.message){say(addition.message);return}
        if(browserDemo){
          const items=addition.plan.items.map(i=>i.id?i:demoAddition(i));
          if(items.some(i=>!i))return say('Use whole sample packs of milk, bread, eggs, paneer, chips, cola, atta or rice.');
          addition.plan.items=items;
        }
        return propose(addition.plan,!pending);
      }
      if(!plan.items.length){say('Your list is empty. Try "add milk" or undo.');return}
      const local=!pending&&english;
      if(local&&budget&&+budget[1]>0&&+budget[1]<=1000000)propose({...plan,budget:+budget[1]},true);
      else if(local&&/^(why|explain).*(store|winner|blinkit|zepto|instamart)/i.test(q)){
        say(explainStore());
      }else if(local&&/^(what if…|compare stores|compare quality|explain my savings|show options)$/i.test(q))simulate(false);
      else if(local&&/^(?:find|show)(?: me)? alternatives$/i.test(command))alternatives();
      else if(local&&/^(make it cheaper|cheapest|bring it within my budget)$/i.test(command))simulate(true);
      else return await askModel();
      async function askModel(){
        const review=!attached&&/^(review|check|validate|audit)( my)? basket[.?]?$/i.test(q);
        if(browserDemo&&attached){
          state.busy(true);status.textContent='Reading the list on this device...';
          const result=await demoPhoto(askImage.file(),message);
          if(signal.aborted)return;
          state.busy(false);choices.replaceChildren();askImage.clear();
          const extra=result.items.filter(i=>!plan.items.some(old=>old.id===i.id)).map(demoItem);
          if(!extra.length)return say('Those sample items are already in your basket. '+result.note);
          return propose({...plan,items:[...plan.items,...extra]},false,result.note+' Add '+extra.map(i=>i.name+' '+i.quantity).join(', ')+'?');
        }
        if(browserDemo)return say(review?reviewSummary():'Try a suggested question, change the budget, or add or remove a sample product. Free-form AI runs in the local app.');
        const {goal,items,budget:limit,people,owned,constraints}=plan;
        const picks=items.map((_,i)=>{
          const o=selected.get(i);
          if(!o)return null;
          const {name,pack,store,count,price,totalPieces,alternative,rating,reviews,unit,unitPrice}=o;
          return {name,pack,store,count,price,totalPieces,alternative,rating,reviews,unit,unitPrice};
        });
        state.busy(true);
        status.textContent=review?'Token Factory · Gemma 4 is checking your basket…':'Kosha is thinking…';
        const start=performance.now();s.calls++;
        if(attached)status.textContent='Reading the photo with your message...';
        const photo=attached?await askImage.encode():undefined;
        const res=await fetch(attached?'/photo-ask':'/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal,
          body:JSON.stringify({photo,action:review?'review':'edit',plan:{goal,items,budget:limit,people,owned,constraints},language:language.value,pending,
            comparison:'Avoid recommending '+(s.avoid.join(', ')||'no excluded brands')+'. '+readResult().mode+' · '+$('storeRace').innerText,message:q,history,picks})});
        const data=await res.json();
        if(signal.aborted)return;
        s.elapsed=Math.round(performance.now()-start);
        if(!res.ok)throw Error(data.error);
        if(attached&&!data.question)askImage.clear();
        s.tokens+=data.tokens||0;
        state.busy(false);choices.replaceChildren();
        if(review){
          s.reviewKey=snapshot;
          s.review=data.issues.length+' flags last review';
          say((english?reviewSummary()+'\n':'')+(data.issues.length?data.issues.join('\n'):'Gemma 4 flagged no additional concerns.'));
          if(english&&suggestions().length)option('See replacements',()=>{choices.replaceChildren();alternatives();option('Back',reset)});
        }else{
          if(data.decision&&pending)return await decide(data.decision==='apply');
          const reply=data.question||(data.shopping?null:data.answer);
          voiceCode=data.language||'en-IN';
          if(reply){say(reply);voiceReply=reply}
          if(data.shopping){
            propose(data.shopping);
            voiceReply=s.history.at(-1)[1];
            voiceCode='en-IN';
          }
          if(!reply&&!data.shopping)throw Error('Please ask again.');
        }
      }
    }catch(e){
      if(signal.aborted)return;
      if(attached)input.value=message;
      if(/^review( my)? basket/i.test(q))say(reviewSummary());
      failed=true;say(e.message+' Your basket is unchanged.');
    }finally{
      if(!signal.aborted){
        if(input.disabled||!choices.childElementCount)state.busy(false);
        else {option('Back',reset);metrics()}
        if(failed&&s.talking)endTalk('Conversation paused.');
        else if(voiceReply||s.talking){
          const text=voiceReply||s.history.at(-1)[1];
          spokenResponse(text.slice(0,1800),voiceCode,false);
        }
      }
    }
  }
  $('askForm').onsubmit=e=>{e.preventDefault();send(input.value)};
  if($('askVoiceStatus'))$('askVoiceStatus').textContent='';
  input.value='';draw();reset();
}


// Resolve the whole request against the current list before changing any row.
function resolveRemoval(message,items,previous){
  const text=cleanCommand(message).toLowerCase()
    .replace(/\s+from\s+(?=[^.!?]*(?:everywhere|every else|all stores|all (?:three|3)|blinkit.*zepto.*instamart|zepto.*instamart.*blinkit))[^.!?]+(?:\.\s*because i have it)?$/,'');
  if(/\bfrom (?:only )?(?:blinkit|zepto|instamart)\b/.test(text)&&/\b(remove|delete|drop)\b/.test(text))
    return {message:'The list is shared across stores. Say "remove [item] from all stores" to change it everywhere. Nothing changed.'};
  const negated=/\b(?:do not|don['’]?t|never|mat|not)\s+(?:remove|delete|drop|hatao|hata)\b/.test(text);
  if(negated)return {message:'Okay, I kept your list unchanged.'};
  const prefix=/^(?:no[, ]+)?(?:(?:you say that |i said |i meant |actually )?i want (?:you )?to |(?:can|could|would|will) you |you |just )?(?:please )?(remove|delete|drop|take out|i already have)\s+(.+)$/i;
  const match=text.match(prefix);
  const suffix=text.match(/^(.+?)\s+(?:ko\s+)?(?:hata do|hatao|nikal do|remove kar do|\u0939\u091f\u093e \u0926\u094b)$/u);
  if(!match&&!suffix)return null;
  if(/\b(?:and add|and replace|instead of)\b/.test(text))return null;
  const target=(match?match[2]:suffix[1]).replace(/(?:,? please)?$/,'').replace(/\s+from (?:the |my )?(?:shopping list|list|basket|cart)$/,'').trim();
  const reference=/^(?:that|those|them|it|these|all of them|those items)$/.test(target);
  if(reference&&!previous?.length)return {message:'Which items should I remove? Please name them.'};
  const aliases={masala:'spices',masale:'spices',spice:'spices',namak:'salt',tel:'oil',
    '\u0928\u092e\u0915':'salt','\u0924\u0947\u0932':'oil','\u092e\u0938\u093e\u0932\u0947':'spices'};
  const normal=x=>x.toLowerCase().trim().replace(/^(?:the|my) /,'');
  const parts=reference?previous.map(normal):target.split(/\s*(?:[,;&]|\band\b|\baur\b|\u0914\u0930)\s*/u).filter(Boolean).map(normal);
  const names=new Set();
  let confirm=false;
  if(!parts.length)return {message:'Which items should I remove?'};
  for(const part of parts){
    const term=Object.hasOwn(aliases,part)?aliases[part]:part;
    const exact=items.filter(i=>normal(i.name)===term);
    const matches=reference||exact.length?exact:items.filter(i=>(' '+normal(i.name)+' ').includes(' '+term+' '));
    if(!matches.length&&!reference){
      const category=itemCategory(term);
      const nearby=category?items.filter(i=>itemCategory(i.name)===category):[];
      matches.push(...nearby);
      if(!/^(?:cold drinks?|soft drinks?|biscuits?|chocolates?|chips)$/.test(term)||nearby.some(i=>!/(?:cold|soft) drinks?/i.test(i.name)&&category==='Soft drink'))confirm=true;
    }
    if(matches.length>1)return {message:'Which '+term+' should I remove? '+matches.map(i=>i.name).join(' or ')+'? Nothing changed.'};
    if(!matches.length){
      if(reference)continue;
      if(parts.length===1&&previous?.some(n=>normal(n)===term))return {message:previous.join(', ')+' already removed.'};
      return {message:'I could not identify “'+part+'” on your list. Please use the item names. Nothing changed.'};
    }
    names.add(matches[0].name);
  }
  if(!names.size)return {message:previous.join(', ')+' already removed. Your list is unchanged.'};
  return {names:[...names],confirm,owned:match?.[1]==='i already have'};
}


function cleanCommand(message){
  return message.trim().replace(/[.?!\u0964]+$/u,'')
    .replace(/^(?:(?:so|okay|ok|uh+|um+|hey kosha)[,\s]+)+/i,'')
    .replace(/^i (?:wanted|want) (?:you )?to (?:like )?(?:uh+ |um+ )?/i,'')
    .replace(/\b([a-z]{3,})(?:\s+\1)+\b/gi,'$1').trim();
}

// Keep simple additions local. New price lookups still require approval.
function resolveAddition(command,plan){
  const m=command.match(/^(?:(?:can|could|would|will) you )?(?:please )?add\s+(.+)$/i);
  if(!m)return null;
  const target=m[1].replace(/(?:,? please)?$/i,'').replace(/\s+to (?:the |my )?(?:shopping list|list|basket|cart)$/i,'');
  if(/\b(?:remove|replace|instead|without|except|under|budget|from|with|if|it|them|that|more|some|cheapest|best|of these)\b/i.test(target))return null;
  const items=[...plan.items],owned=[...plan.owned];
  for(const part of target.split(/\s*(?:[,;&]|\band\b)\s*/i)){
    const numbers=['one','two','three','four','five','six','seven','eight','nine','ten'];
    const normalized=part.replace(/^(one|two|three|four|five|six|seven|eight|nine|ten)\s+/i,
      word=>(numbers.indexOf(word.trim().toLowerCase())+1)+' ').replace(/^(?:a|an|the)\s+/i,'');
    const parsed=normalized.match(/^(?:(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pieces?|packs?|packets?)?\s+(?:of )?)?([a-z][a-z -]{0,65})$/i);
    if(!parsed||/^(half|dozen|kilos?|litres?|liters?|grams?|bottles?|boxes?|bags?|more)\b/i.test(parsed[3]))return null;
    const name=parsed[3].trim().replace(/^(cold|soft) drinks?$/i,'Soft drink'),key=name.toLowerCase();
    if(/^(ear ?buds?|buds|this|those|something|anything|another|these)$/.test(key))return null;
    if(items.some(i=>i.name.toLowerCase()===key))return {message:name+' is already on the list. What total quantity do you want? Nothing changed.'};
    if(items.length>=15)return {message:'The list holds 15 products. Nothing changed.'};
    const n=parsed[1]||'1',unit=(parsed[2]||(parsed[1]?'pieces':'pack')).replace(/packet/i,'pack');
    if(+n<=0||+n>10000)return {message:'Please give a valid quantity. Nothing changed.'};
    items.push({name:name[0].toUpperCase()+name.slice(1),quantity:n+' '+unit});
    const index=owned.findIndex(x=>x.toLowerCase()===key);
    if(index>=0)owned.splice(index,1);
  }
  return {plan:{...plan,items,owned}};
}


function itemCategory(text){
  const name=text.toLowerCase();
  if(/\b(?:cold drinks?|soft drinks?|cola|coke|pepsi|sprite|fanta|limca|drinks?)\b/.test(name))return 'Soft drink';
  if(/\b(?:biscuits?|cookies?)\b/.test(name))return 'Biscuit';
  if(/\bchocolates?\b/.test(name))return 'Chocolate';
  if(/\bchips\b/.test(name))return 'Chips';
  return '';
}

function confirmsItem(q,before,after){
  const match=q.match(/^yes[,\s]+([^.!?]+)[.!?]*$/i);
  if(!match||/\b(but|except|instead|no|not|add|remove|keep|and|only|don't|change)\b/i.test(q))return false;
  const removed=before.filter(i=>!after.some(n=>n.name===i.name));
  if(removed.length!==1)return false;
  const words=x=>x.toLowerCase().match(/[a-z0-9]+/g)||[];
  const a=words(match[1]),b=words(removed[0].name);
  return a.length>=2&&a.length===b.length&&a.filter((w,i)=>w===b[i]).length>=Math.max(2,a.length-1);
}

function resolveSwap(command,items){
  const m=command.match(/^(?:(?:can|could|would) you )?(?:please )?(?:remove|replace|swap|drop)\s+(?:the )?(.+?)\s+(?:and (?:add|get|buy)|with|for)\s+(?:(?:some|a|an|another|other|different|new|any)\s+)+(.+)$/i);
  if(!m)return null;
  const kind=itemCategory(m[2]);
  if(!kind||itemCategory(m[1])!==kind||!/^(?:(?:soft|cold) drinks?|biscuits?|cookies?|chocolates?|chips)$/i.test(m[2]))return null;
  const candidates=items.filter(i=>itemCategory(i.name)===kind);
  const old=candidates.find(i=>i.name.toLowerCase()===m[1].toLowerCase())||(candidates.length===1?candidates[0]:null);
  if(!old||candidates.some(i=>i!==old&&i.name.toLowerCase()===kind.toLowerCase()))
    return {message:'Which '+kind.toLowerCase()+' should I replace? '+candidates.map(i=>i.name).join(' or ')+'?'};
  const excludeVariant=old.brand||old.name.replace(/\b(?:cold drinks?|soft drinks?|biscuits?|cookies?|chocolates?|chips)\b/ig,'').trim();
  if(!excludeVariant)return {message:'Which brand or variant should I avoid?'};
  return {old,item:{name:kind,quantity:old.quantity,excludeVariant}};
}


async function sarvamTool(path,data,signal){
  const response=await fetch(path,{method:'POST',signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Unable to complete this request.');
  return result.text;
}
function setupListTools(){
  const add=$('addItems'),menu=$('addMenu');
  add.onclick=null;
  add.popoverTargetElement=menu;
  add.title='Add a photo or grocery list';
  function place(){
    const r=add.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,r.top>menu.offsetHeight+12?r.top-menu.offsetHeight-8:r.bottom+8)+'px';
  }
  menu.ontoggle=()=>{if(menu.matches(':popover-open'))place()};
  window.addEventListener('resize',()=>{if(menu.matches(':popover-open'))place()});
  menu.querySelector('[data-open]').addEventListener('click',()=>menu.hidePopover());
  homeImage=photoComposer($('chat'),$('query'),$('photoList'),$('pickPhoto'),null,menu);
}

function photoComposer(form,input,picker,trigger,signal,menu){
  let file=null,url='',locked=false;
  const home=!!menu;
  const card=document.createElement('div');
  card.className='photoChip';card.hidden=true;card.setAttribute('role','status');
  const thumb=document.createElement('img'),note=document.createElement('span'),remove=document.createElement('button');
  thumb.alt='Attached grocery photo';
  remove.type='button';remove.textContent='\u00d7';remove.setAttribute('aria-label','Remove photo');
  card.append(thumb,note,remove);form.before(card);
  const placeholder=()=>home?'What\u2019s on your grocery list?':'Ask about your list';
  function clear(){
    if(url)URL.revokeObjectURL(url);
    file=null;url='';picker.value='';thumb.removeAttribute('src');card.hidden=true;
    input.placeholder=placeholder();
  }
  function attach(files){
    if(locked||input.disabled||!files.length)return;
    const f=files[0];
    clear();card.hidden=false;thumb.hidden=true;
    if(files.length!==1||!['image/png','image/jpeg'].includes(f.type)||!f.size||f.size>4000000){
      note.textContent='Attach one JPG or PNG up to 4 MB.';return;
    }
    if(home&&selected){input.value='';input.dispatchEvent(new Event('input'))}
    file=f;url=URL.createObjectURL(f);thumb.src=url;thumb.hidden=false;
    note.textContent=browserDemo?'On-device scan. Printed English lists only. Sample items and pack sizes.':(home?'Compare this list':'Photo attached')+' \u00b7 Sends to Sarvam on submit';
    input.placeholder=browserDemo?'Optional: skip eggs':home?'Add instructions, e.g. skip eggs':'Add items or ask a question';
    input.focus();
  }
  trigger.hidden=false;
  trigger.onclick=()=>{menu?.hidePopover();if(!locked&&!input.disabled)picker.click()};
  picker.onchange=()=>attach([...picker.files]);
  remove.onclick=()=>{if(!locked){clear();input.focus()}};
  const opts=signal?{signal}:{};
  form.addEventListener('paste',e=>{
    const files=[...e.clipboardData.files];
    if(files.length){e.preventDefault();attach(files)}
  },opts);
  form.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()},opts);
  form.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();attach([...e.dataTransfer.files])}},opts);
  signal?.addEventListener('abort',()=>{clear();card.remove()},{once:true});
  return {clear,file:()=>file,has:()=>!!file,lock(on){locked=on;remove.disabled=trigger.disabled=on},
    encode:()=>new Promise((resolve,reject)=>{
      const reader=new FileReader(),mime=file.type;
      reader.onload=()=>resolve({mime,data:reader.result.split(',')[1]});
      reader.onerror=()=>reject(Error('Cannot read this photo. Attach it again.'));
      reader.readAsDataURL(file);
    })};
}

function setupBasketTools(list,signal){
  const lang=$('listLanguage'),out=$('basketToolResult'),launch=$('agentLaunch');
  if(!lang.length)for(const [code,name] of Object.entries(askLanguages.names||{}))
    if(code!=='en-IN')lang.add(new Option(name,code));
  out.textContent='';
  const buttons=[$('translateList'),$('romanList'),$('weekPlan')];
  $('weekPlan').hidden=!askLanguages.cowork;
  const enable=()=>{buttons.forEach(b=>b.disabled=!list);$('romanList').disabled=!list||!askLanguages.spoken.includes(lang.value)};
  enable();lang.disabled=false;lang.onchange=()=>{enable();out.textContent=''};
  for(const b of buttons)b.onclick=async()=>{
    buttons.forEach(x=>x.disabled=true);lang.disabled=true;
    out.textContent='Working on your list...';
    try{
      const text=await sarvamTool(b.id==='weekPlan'?'/weekly':'/translate',{text:list,target:lang.value,roman:b.id==='romanList'},signal);
      if(!signal.aborted)out.textContent=text;
    }catch(e){if(!signal.aborted)out.textContent=e.message}
    finally{if(!signal.aborted){enable();lang.disabled=false}}
  };
  launch.hidden=$('agentHint').hidden=!askLanguages.agent;
  const host=$('agentHost');
  function closeAgent(){host.replaceChildren();launch.textContent='Open hosted voice guide'}
  signal.addEventListener('abort',closeAgent,{once:true});
  launch.disabled=false;
  launch.onclick=async()=>{
    if(host.childElementCount)return closeAgent();
    launch.disabled=true;
    try{
      const config=await (await fetch('/agent-widget',{signal})).json();
      if(!config['app-id'])throw Error('Missing widget configuration.');
      if(!customElements.get('sarvam-widget'))await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://cdn.jsdelivr.net/npm/@sarvam/voice-agents-embed@1.0.0/index.js';
        script.integrity='sha384-P6Wo3WEJPwO7WIRFZ+ehF/nb+EOT82WdXnMGMhWwxDHSSCXjwqclh7tH/xp+YNDR';
        script.crossOrigin='anonymous';
        script.onload=resolve;script.onerror=()=>reject(Error('Could not load the voice guide.'));
        document.head.append(script);
      });
      if(signal.aborted||!$('ask').checkVisibility())return;
      const widget=document.createElement('sarvam-widget');
      for(const [k,v] of Object.entries(config))widget.setAttribute(k,v);
      host.append(widget);launch.textContent='Close voice guide';
    }catch(e){if(!signal.aborted)out.textContent=e.message}
    finally{if(!signal.aborted)launch.disabled=false}
  };
}
