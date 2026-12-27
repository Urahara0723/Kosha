const $ = id => document.getElementById(id);
const money = n => '₹' + (n / 100).toLocaleString('en-IN');
const examples = [
  ['1 litre of Amul milk and 400 g of bread for INR 150.', 150, [['milk',1,'Amul'],['bread',1]]],
  ['₹120 for 2 packs of chips and 1 litre of Coke.',120,[['chips',2],['cola',1,'Coke']]],
  ['2 kg of flour and 1 kg of rice for INR 300.',300,[['atta',2],['rice',1]]]
];
const browserDemo=typeof demoPrices!=='undefined';
const market=browserDemo || location.pathname==='/market';
if(market){
  examples.push(['Milk, bread and eggs',200,[['milk',1],['bread',1],['eggs',1]]]);
  $('plan').innerHTML='<span>Find prices</span><svg><use href="#arrow"/></svg>';
  $('plan').setAttribute('aria-label','Find prices');
}
const promptButton = $('plan').innerHTML;
const restart = 'Open Start-Kosha.cmd in your Kosha folder and use the new tab.';
let selected = null, busy = false;
let readPreference=()=>({mode:'auto',brand:'',health:''});
let locks = {};
const counts = Object.fromEntries(Object.keys(catalogue).map(id=>[id,0]));

function resetResult(){
  $('error').textContent='';
  $('result').hidden=true;
  $('art').hidden=false;
}
function updateComposer(){
  if(!market)return;
  if(selected){
    $('query').value=selected.items.map(i=>i.packs+' × '+(i.brand?i.brand+' ':'')+catalogue[i.id].join(' ')).join(', ');
  }
  $('query').style.height='auto';
  $('query').style.height=Math.min(110,$('query').scrollHeight)+'px';
}
function mode(){
  updateComposer();
  const ready = selected;
  $('modeInfo').textContent = preview ? 'Offline preview · Choose a list or add items to plan without AI.' :
    ready ? 'Using a sample list · No AI request needed.' :
    'Your request will be sent to Sarvam 105B. Prices are illustrative.';
  $('badge').hidden=!selected;
  $('badge').textContent=selected?.items.length || '';
  document.querySelectorAll('[data-list]').forEach(b=>b.setAttribute('aria-pressed', String(selected?.index===Number(b.dataset.list))));
}
function choose(i){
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
  let stop=false,running=false,manual=false,blocked=false;
  $('pricePause').hidden=true;
  info.textContent='Excludes checkout fees. Prices cached for 10 min.';
  $('comparePanel').open=false;
  $('storeRace').replaceChildren();
  summary.textContent='';
  button.disabled=false;
  button.textContent='Calculate live basket';
  const comparisons=new Map();
  let tab='store';
  const initial={...(session.pref||readPreference())};
  if(initial.mode==='auto'){
    const inferred=inferPreference(request);
    initial.mode=inferred==='balanced'?(plan.preference||inferred):inferred;
  }
  $('preferenceNote').textContent='';
  const readResult=preferenceControl($('preferenceResult'),initial,()=>{manual=false;rerank()});
  const askState={plan,session,signal,selected,comparisons,readResult,
    refresh:()=>{manual=false;rerank()},running:()=>running};
  mountAsk(askState);
  function rerank(){
    const groups=[...comparisons.values()].filter(c=>selected.has(c.i));
    if(!groups.length){
      $('preferenceNote').textContent='';
      return total();
    }
    const ranked=groups.map(c=>c.alternative?{offers:[selected.get(c.i)]}:c);
    const {cart,notice}=chooseBasket(ranked,readResult(),plan.budget*100,request);
    $('preferenceNote').textContent=notice;
    for(const c of comparisons.values())for(const o of c.offers)o.recommended=false;
    groups.forEach((c,i)=>{
      const {o,reason}=cart[i];
      o.recommended=true;
      o.reason=reason;
      c.pick.value=String(c.offers.indexOf(o));
      selected.set(c.i,o);
    });
    total();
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
    const percent=Math.round(100*(plan.budget?sum/(plan.budget*100):selected.size/size));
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
    $('storeRace').hidden=blocked&&!comparisons.size;
    if(blocked&&!comparisons.size){
      summary.textContent='List ready · Prices paused';
      $('budgetState').textContent='Prices paused';
    }
    const entries=[];
    {
      for(const [store,label,color] of [['rank','Recommended','#128067'],['','Best mix','#0877db']]){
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
      showRace($('storeRace'),stores.map(e=>({
        store:e.label,total:e.complete?e.price:null,coverage:e.coverage+'/'+size,score:e.score,fallback:e.fallback,
        pieces:size===1?e.picks[0]?.[1].totalPieces:null,
        active:e.complete&&e.picks.every(([d,o])=>selected.get(d.i)===o),
        apply:()=>applyOffers(e)
      })),running,false,plan.budget*100,pref.mode);
      if(tab==='item'){
        entries.length=0;
        plan.items.forEach((item,i)=>entries.push({label:item.name,price:selected.get(i)?.price||0,complete:selected.has(i),color:'#0877db'}));
      }
    }
    function applyOffers(e){
      manual=true;
      for(const [d,o] of e.picks){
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
    $('chartHint').textContent=!comparisons.size?'Calculate live prices to compare your basket.':tab==='item'?'Selected product costs, before fees.':'Select a complete basket to apply its offers. Best mix uses the cheapest matches across stores.';
  }
  total();
  session.searched??=new Set();
  let initialLookup=true;
  button.onclick=async()=>{
    const automatic=initialLookup;
    initialLookup=false;
    if(running){stop=true;button.disabled=true;button.textContent='Finishing active searches';return}
    if(comparisons.size===size){
      comparisons.clear();
      selected.clear();
      for(const box of rows.querySelectorAll('.liveMatch'))box.replaceChildren();
    }
    running=true;
    askState.busy(true);
    total();
    stop=false;
    button.hidden=false;
    button.textContent='Stop search';
    const queue=[...plan.items.entries()].filter(([i])=>!comparisons.has(i));
    for(const [i] of queue)rows.children[i].querySelector('.liveMatch').textContent='Queued';
    async function checkItem(i,item){
      const box=rows.children[i].querySelector('.liveMatch');
      box.textContent='Checking stores...';
      try{
        const cacheKey=offerKey(item,plan);
        const hit=session.cache.get(cacheKey);
        const cached=hit&&Date.now()-hit.at<600000;
        const term=item.name.trim().toLowerCase();
        const cacheOnly=automatic&&session.searched.has(term);
        session.searched.add(term);
        if(!cached)session.searches++;
        const res=cached?null:await fetch('/products',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({...item,query:item.name,pin:'110065',rank:true,request,cacheOnly,
            preferences:plan.constraints,budget:size===1?plan.budget:null}),signal});
        const data=cached?structuredClone(hit.data):await res.json();
        if(signal.aborted)return;
        if(res&&!res.ok)throw Error(data.error);
        if(!cached&&data.offers?.length)session.cache.set(cacheKey,{at:Date.now(),data:structuredClone(data)});
        if(cached)data.cached=true;
        if(data.budgetBlocked||Object.values(data.stores).some(v=>v.error==='Budget limit reached')){
          blocked=true;
          $('pricePause').hidden=false;
          if(!Object.values(data.stores).some(v=>v.rows?.length)){
            box.textContent='Price unavailable';
            return;
          }
        }
        const errors=Object.entries(data.stores).filter(([,v])=>v.error&&v.error!=='Budget limit reached').map(([k,v])=>k+' '+v.error);
        box.replaceChildren();
        const alternative=!data.offers.length&&data.alternatives?.length;
        if(alternative)data.offers=data.alternatives;
        if(data.offers.length){
          const pick=document.createElement('select');
          pick.setAttribute('aria-label',item.name+' offer');
          const note=document.createElement('div');
          note.className='rankNote';
          data.offers.forEach((o,j)=>pick.add(new Option(money(o.price)+' / '+o.store+' / '+o.count+' x '+o.pack+' / '+o.name+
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
            else selected.set(i,data.offers[Number(pick.value)]);
            total();
          };
          const group={i,pick,offers:data.offers,explain,alternative};
          comparisons.set(i,group);
          pick.onchange=()=>{manual=true;change()};
          box.append(pick,note);
          change();
          if(!manual)rerank();
        }else box.textContent=(data.reason||'No comparable offer.')+' ';
        if(errors.length)box.append(document.createTextNode(errors.join('; ')));
        if(data.cached)box.append(document.createTextNode(' Cached'));
        if(errors.some(x=>/limit reached|pricing changed/i.test(x)))stop=true;
      }catch(err){
        if(signal.aborted)return;
        box.textContent=err.message;
        if(err instanceof TypeError || /ledger|key|request is already/i.test(err.message))stop=true;
      }
      total();
    }
    async function worker(){
      while(queue.length&&!signal.aborted&&!stop)await checkItem(...queue.shift());
    }
    await Promise.all(Array.from({length:Math.min(5,queue.length)},worker));
    if(signal.aborted)return;
    for(const [i] of queue)rows.children[i].querySelector('.liveMatch').textContent='Search stopped.';
    running=false;
    if(!manual)rerank();
    if(session.restore){
      for(const [i,prior] of session.restore){
        const group=comparisons.get(i);
        if(!group)continue;
        const idx=group.offers.findIndex(o=>o.store===prior.store&&o.name===prior.name&&o.pack===prior.pack&&o.price===prior.price);
        if(idx>=0){group.pick.value=String(idx);selected.set(i,group.offers[idx])}
      }
      delete session.restore;
    }
    askState.busy(false);
    if(selected.size<size && readResult().mode==='single')$('preferenceNote').textContent='No complete single-store basket. Showing partial matches.';
    button.disabled=false;
    button.hidden=blocked||comparisons.size===size;
    button.textContent='Retry missing prices';
    button.title='May reserve up to '+money((size-comparisons.size)*300)+' for missing prices';
    total();
    askState.resume();
  };
}

function showShopping(plan,session={cache:new Map(),history:[],undo:[],searches:0,tokens:0,calls:0}){
  session.dispose?.();
  session.plan=plan;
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
  liveBasket(plan,rows,controller.signal,session);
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
  dialog.scrollTop=0;
  $('calculate').click();
}

function showRace(root,rows,pending,sample,budget,mode="price"){
  if(!rows.length){root.replaceChildren();return}
  const valid=rows.filter(r=>Number.isFinite(r.total)).sort((a,b)=>a.total-b.total);
  const best=valid[0]?.total;
  const {leaders:tied,ranked,fallback}=storeLeaders(valid,mode,budget);
  const over=Boolean(budget&&best>budget);
  const label={balanced:'Balanced',value:'Best Value',quality:'Best Quality',price:'Cheapest'}[mode]||'Best match';
  const title=pending?'Comparing stores\u2026':!valid.length?'No complete basket':
    over?'No full basket within budget':tied.length>1?(ranked?'Tie for '+label:'Tied for lowest price'):
    ranked?label+' \u00b7 '+tied[0].store:
    valid.length===1?valid[0].store+' has the only full basket':
    valid[0].store+' wins by '+money(valid[1].total-best);
  const key=pending?'':mode+title+best;
  const animate=root.dataset.key!==key;
  root.dataset.key=key;
  root.innerHTML='<div class="raceTitle" role="status"></div><table aria-label="Single-store basket comparison"><thead><tr><th>Store</th><th>Basket</th><th>Total</th></tr></thead><tbody></tbody></table><div class="raceNote"></div>';
  root.firstChild.textContent=title;
  const basis={balanced:'Price, unit value and ratings',quality:'Reported ratings and review counts',value:'Price per comparable unit'}[mode]||'Selected preference';
  root.lastChild.textContent=(budget&&best>budget&&!pending?'Lowest full basket is '+money(best-budget)+' over budget. ':'')+
    (sample?'Sample prices include delivery.':(fallback?'Missing comparison data. Using lowest price':ranked?basis:'Lowest price')+'. Before fees. Select a total to switch stores.');
  for(const row of rows){
    const ready=Number.isFinite(row.total), wins=ready&&!pending&&tied.includes(row);
    const tr=root.querySelector('tbody').insertRow();
    tr.className=row.store.toLowerCase()+(wins?' leads':'')+(animate&&!pending?' reveal':'');
    const name=document.createElement('th');
    name.scope='row';
    name.textContent=row.store;
    tr.append(name);
    const detail=tr.insertCell();
    detail.textContent=pending?'Checking':!ready?(row.coverage?row.coverage+' items':'Unavailable'):
      budget&&row.total>budget?money(row.total-budget)+' over':ranked?
      (wins?(tied.length>1?'Joint winner':'Winner'):row.fallback?'Price fallback':'Complete'):wins?(tied.length>1?'Joint lowest':valid.length===1?'Complete':'Lowest'):'+'+money(row.total-best);
    if(ready&&!pending&&row.pieces)detail.textContent=row.pieces+' pcs · '+detail.textContent;
    const price=tr.insertCell();
    if(!ready||pending){price.textContent='\u2014';continue}
    if(sample){price.textContent=money(row.total);continue}
    const button=document.createElement('button');
    button.textContent=money(row.total)+(row.active?' \u2713':' \u2192');
    button.setAttribute('aria-label','Use '+row.store+' basket for '+money(row.total));
    button.setAttribute('aria-pressed',row.active);
    button.onclick=()=>{row.apply();root.querySelector('.'+row.store.toLowerCase()+' button')?.focus({preventScroll:true})};
    price.append(button);
  }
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
  if(!$('query').value.trim()){
    $('error').textContent='Enter a shopping list or choose an example.';
    $('query').focus();
    return;
  }
  resetResult();
  let payload=selected||{text:$('query').value};
  if(market){
    if(!$('chat').reportValidity())return;
    try{
      busy=true;
      payload=await marketRequest();
      if(!payload){$('query').focus();return}
    }catch(e){$('error').textContent=e.message;return}
    finally{busy=false}
  }
  if(market && !preview && !browserDemo && selected && selected.index===undefined){
    const items=selected.items.map(({id,brand,packs})=>{
      const [title,unit]=catalogue[id];
      const name=(brand?brand+' ':'')+title;
      const quantity=packs===1?unit:packs+' x '+unit;
      return {name,brand,quantity};
    });
    return showShopping({items,budget:payload.budget,goal:'Shopping list',language:'en-IN',owned:[],constraints:[]});
  }
  if(payload.index===0 && payload.budget===150 && sampleData)return render(sampleData);
  setBusy(true);
  try{
    if(browserDemo)return render(demoQuote(payload));
    if(payload.text){
      payload.text=await resolveProduct(payload.text);
      if(!payload.text)return;
    }
    for(let turn=0;turn<3;turn++){
    const res=await fetch(payload.items?'/basket':'/plan',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(36000)
    });
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error(restart);
    const data=await res.json();
    if(!res.ok)throw Error(data.error);
    if(data.question && data.choices && turn<2){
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
    if(data.shopping)return showShopping({...data.shopping,request:payload.text});
    return render(data);
    }
  }catch(e){
    $('error').textContent=e instanceof TypeError?'Server disconnected. '+restart+' The Breakfast example still works.':
      e.name==='TimeoutError'?'Request timed out. Try again or choose Breakfast.':e.message;
  }finally{setBusy(false);if(!$('shopping').open&&!$('receipt').open)$('query').focus()}
}
function refreshCounts(){
  for(const [id,n] of Object.entries(counts)){
    $('qty-'+id).textContent=n;
    $('lock-'+id).textContent=locks[id]?locks[id]+' ':'';
    $('less-'+id).disabled=n===0;
    $('more-'+id).disabled=n===100;
  }
  $('useList').disabled=!Object.values(counts).some(Boolean);
}
for(const [id,[name,unit]] of Object.entries(catalogue)){
  const line=document.createElement('div');
  line.className='pair';
  line.innerHTML='<span><span id="lock-'+id+'"></span>'+name+' <span class="meta">· '+unit+'</span></span>'+
    '<div class="stepper"><button type="button" aria-label="Remove '+name+'" id="less-'+id+'">−</button>'+
    '<output id="qty-'+id+'">0</output><button type="button" aria-label="Add '+name+'" id="more-'+id+'">+</button></div>';
  $('products').append(line);
  $('less-'+id).onclick=()=>{counts[id]--;refreshCounts()};
  $('more-'+id).onclick=()=>{counts[id]++;refreshCounts()};
}
$('custom').onsubmit=e=>{
  e.preventDefault();
  const items=Object.entries(counts).filter(([,n])=>n).map(([id,packs])=>({id,packs,brand:locks[id]||null}));
  if(!items.length)return;
  const budget=Number($('amount').value);
  selected={items,budget};
  if(market)$('limit').value=budget;
  $('query').value='₹'+budget+' for '+items.map(i=>i.packs+' × '+(i.brand?i.brand+' ':'')+catalogue[i.id].join(' ')).join(', ')+'.';
  $('pantry').close();
  resetResult();
  mode();
};
$('reset').onclick=()=>{locks={};Object.keys(counts).forEach(id=>counts[id]=0);refreshCounts()};
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
  if(b.dataset.open==='pantry'){
    locks={};
    Object.keys(counts).forEach(id=>counts[id]=0);
    $('amount').value=(market && Number($('limit').value)) || selected?.budget || 300;
    for(const i of selected?.items||[]){
      counts[i.id]=i.packs;
      if(i.brand)locks[i.id]=i.brand;
    }
    $('listHint').textContent=selected?'Adjust the pack counts. Clear the list to remove brand choices.':
      'Choose packs for a new list. This replaces any typed request when you press Use list.';
    refreshCounts();
  }
  $(b.dataset.open).showModal();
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
refreshCounts();
if(market){
  $('welcome').hidden=false;
  document.querySelector('.hero').hidden=true;
  // Reuse the planner controls so both layouts share one basket and request flow.
  $('chat').insertBefore($('query'),$('limit').parentElement);
  if(!preview){
    installVoice();
    installVoice(true);
    readPreference=preferenceControl($('preferenceHome'),{auto:true,mode:'auto'});

  }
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
  $('welcome').querySelector('small').textContent=preview?'Interactive demo':'New Delhi 110065';
  if(!preview){
    const note=document.createElement('small');
    note.id='searchNotice';
    note.textContent='Searches use Sarvam credits and reserve up to INR 3 per product on Mindcase. Examples use sample prices.';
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
  const idle='Speak your list. Audio streams to Sarvam while recording.';
  mic.title=chatVoice?'Speak a follow-up':idle;
  mic.setAttribute('aria-label',mic.title);
  mic.onclick=async()=>{
    if(finish)return finish();
    if(busy)return;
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
        socket=new WebSocket('ws://127.0.0.1:'+port+(chatVoice?'/ask/'+$('askLanguage').value:''));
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
    const units=new Set(offers.map(o=>o.unit).filter(Boolean));
    const comparable=units.size===1;
    const bestUnit=Math.min(...offers.map(o=>o.unitPrice||Infinity));
    const popularity=o=>o.rating?o.rating/5:0;
    return offers.map(o=>{
      let score=min/o.price,reason='Lowest item cost';
      const value=comparable&&o.unitPrice?bestUnit/o.unitPrice:0;
      if(mode==='balanced'){
        score=.55*score+.2*(value||score)+.25*(o.rating?popularity(o):.7)+(o.preferred ? .15 : 0);
        reason='Price, pack value and available ratings';
      }else if(mode==='quality'){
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
    return ['blinkit','zepto','instamart'].map(store=>{
      const sets=rows.map(a=>a.filter(x=>x.o.store===store));
      const cart=solve(sets);
      const picks=cart?.map(({o},i)=>[groups[i],o])||[];
      return {store,label:store[0].toUpperCase()+store.slice(1),picks,
        coverage:sets.filter(a=>a.length).length,complete:!!cart,price:cart?cost(cart):null,
        score:cart?cart.reduce((sum,x)=>sum+x.score,0):null,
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

function storeLeaders(rows,mode,budget){
  const eligible=rows.filter(r=>Number.isFinite(r.total)&&(!budget||r.total<=budget));
  const fallback=eligible.length>0&&eligible.every(r=>r.fallback);
  const ranked=!fallback&&!['price','saving','single'].includes(mode);
  const metric=r=>ranked?Math.round(r.score*1e8):-r.total;
  const best=Math.max(...eligible.map(metric));
  return {leaders:eligible.filter(r=>metric(r)===best),ranked,fallback};
}

function offerKey(item,plan){
  return JSON.stringify([item.name.toLowerCase(),item.quantity,item.brand||'',plan.constraints]);
}

function mountAsk(state){
  const {session:s,plan,selected,comparisons,signal,readResult}=state;
  const log=$('askLog'),choices=$('askChoices'),input=$('askInput'),status=$('askStatus');
  const language=$('askLanguage'),play=$('playReply');
  const names=askLanguages.names||{};
  const talk=$('talkKosha'),mic=$('askMic'),indicator=$('talkState'),confirm=$('askConfirm');
  let pending=null,turnTimer,replyVersion=0;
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
  $('shopping').addEventListener('cancel',()=>endTalk('Stopped.'),{signal});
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
    status.textContent=code==='auto'?'Reply in the language I use. AI and speech use Sarvam credits.':
      names[code]+(askLanguages.spoken.includes(code)?' · Text, microphone and read-aloud':' · Text and microphone only');
  }
  function spokenResponse(text,code,display=true){
    if(display)say(text);
    const version=++replyVersion;
    if(s.talking&&!askLanguages.spoken.includes(code))return endTalk('Text only for this language.');
    if(!askLanguages.spoken.includes(code)||text.length>2450)return;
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
  const complete=()=>selected.size===plan.items.length&&![...selected.values()].some(o=>o.alternative);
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
  function metrics(){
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
    input.disabled=on;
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
    if(last){s.restore=last.picks;s.pref=last.pref;say('Restored the previous list and preference.');showShopping(last.plan,s)}
  };
  function save(){
    s.undo.push({plan:structuredClone(plan),pref:readResult(),picks:structuredClone([...selected])});
    if(s.undo.length>8)s.undo.shift();
  }
  function decide(accept){
    if(!pending)return;
    const next=pending;
    pending=null;confirm.hidden=true;
    if(!accept){say('Okay, I kept your list as it was.');reset();return}
    save();s.pref=readResult();
    const removed=plan.items.filter(i=>!next.items.some(n=>n.name===i.name));
    s.receipt=removed.length&&next.items.length+removed.length===plan.items.length?
      'Removed '+removed.map(i=>i.name).join(', ')+'. Still on your list: '+next.items.map(i=>i.name).join(', ')+'.':
      'Your list is updated. '+describe(next);
    say(s.receipt);
    showShopping({...next,request:describe(next)},s);
  }
  $('applyAsk').onclick=()=>decide(true);
  $('keepAsk').onclick=()=>{decide(false);if(s.talking){stopReply();spokenResponse('I kept your current list.','en-IN',false)}};
  function propose(next,direct=false){
    const lookups=new Set(next.items.map(i=>i.name.trim().toLowerCase())
      .filter(name=>!s.searched.has(name))).size;
    if(describe(next)===describe(plan)){
      pending=null;confirm.hidden=true;
      say('That would leave your list unchanged. Which item and quantity should I change?');
      return;
    }
    pending=next;
    if(direct&&!lookups)return decide(true);
    confirm.hidden=false;
    $('askPreview').textContent=describe(next)+(lookups?' · Up to '+money(lookups*300)+' reserved for new searches.':' · Cached prices only.');
    say('Here is my suggestion: '+describe(next)+'. Should I update your list?');
  }
  state.resume=()=>{
    if(!s.receipt){if(s.talking)listenNext();return}
    const text=s.receipt;
    delete s.receipt;
    if(s.talking)spokenResponse(text.slice(0,800),'en-IN',false);
  };
  function alternatives(){
    let count=0;
    for(const [i,g] of comparisons){
      if(g.alternative)continue;
      const old=selected.get(i);
      const choicesForItem=g.offers.filter(o=>o!==old).sort((a,b)=>a.price-b.price);
      for(const o of choicesForItem.slice(0,2)){
        const next=sum()-(old?.price||0)+o.price;
        const delta=old?old.price-o.price:0;
        const line=o.name+' · '+o.store+' · '+o.count+' × '+o.pack+' · '+money(o.price);
        const over=plan.budget&&next>plan.budget*100;
        say((count+1)+'. '+line+'\n'+(delta>0?'Save '+money(delta)+' · ':'')+'New subtotal '+money(next)+(over?' (over budget)':''));
        if(!over)option('Use option '+(count+1)+' · '+money(o.price),()=>{
          save();g.pick.value=String(g.offers.indexOf(o));g.pick.onchange();
          say('Selected '+line);reset();
        });
        count++;
        if(count===4)return;
      }
    }
    if(!count)say('No other confirmed packs in these results. Ask me to replace an item by name to propose a different search.');
  }
  function simulate(onlyCheap){
    if(!complete())return say('Some quantities are unconfirmed. Resolve missing items before comparing full totals.');
    const groups=plan.items.map((_,i)=>comparisons.get(i));
    const modes=onlyCheap?['price']:['price','balanced','value','quality','single'];
    const names={price:'Cheapest',balanced:'Balanced',value:'Best value',quality:'Best quality',single:'One store'};
    const output=[];
    for(const mode of modes){
      const {cart}=chooseBasket(groups,{...readResult(),mode},plan.budget*100,plan.request||'');
      if(mode==='single'&&new Set(cart.map(c=>c.o.store)).size>1)continue;
      const total=cart.reduce((a,c)=>a+c.o.price,0);
      const changes=cart.flatMap(({o},i)=>o===selected.get(i)?[]:[o.name+' ('+o.store+', '+o.count+' × '+o.pack+')']);
      const over=plan.budget&&total>plan.budget*100;
      output.push(names[mode]+' · '+money(total)+(total<sum()?' · save '+money(sum()-total):'')+
        (over?' · '+money(total-plan.budget*100)+' over budget':'')+
        (changes.length?'\n'+changes.join(', '):' · current picks'));
      if(changes.length&&!over)option(names[mode]+' '+money(total),()=>{
        save();
        if(mode!=='single')$('preferenceResult').querySelector('[data-mode="'+mode+'"]').click();
        cart.forEach(({o},i)=>{const g=groups[i];g.pick.value=String(g.offers.indexOf(o));g.pick.onchange()});
        say('Applied '+names[mode]+' · '+money(sum()));reset();
      });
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
    const q=message.trim();
    if(!q||input.disabled)return;
    clearTimeout(turnTimer);
    stopReply();input.value='';choices.replaceChildren();
    let voiceReply='',voiceCode='en-IN',failed=false;
    if(s.talking)talkUI('Thinking…');
    const history=s.history.slice(-6).map(([role,text])=>[role,text.slice(-500)]);
    const snapshot=JSON.stringify([...selected.values()]);
    say(q,'user');
    try{
      if(pending&&/^(yes|yes please|please do that|do that|apply( changes)?|ok(ay)?|confirm|go ahead|haan|han|हाँ|हां|जी हाँ|कर दो)[.!।, ]*$/i.test(q))return decide(true);
      if(pending&&/^(no|no thanks|cancel|keep current basket|nahi|नहीं)[.!।, ]*$/i.test(q))return decide(false);
      const budget=q.match(/^(?:set |change |my |new |bring it )*(?:budget|limit|under|within)(?: to| is| of)?\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})$/i);
      const removal=resolveRemoval(q,plan.items,s.lastRemoval);
      if(removal){
        pending=null;confirm.hidden=true;
        if(removal.message){say(removal.message);return}
        s.lastRemoval=removal.names;
        const items=plan.items.filter(i=>!removal.names.includes(i.name));
        if(!items.length){say('That would empty your list. What should replace those items?');return}
        const owned=removal.owned?[...new Set([...plan.owned,...removal.names])]:plan.owned;
        propose({...plan,items,owned},true);
        return;
      }
      s.lastRemoval=null;
      const local=!pending&&!s.talking&&(language.value==='auto'||language.value==='en-IN');
      if(local&&budget&&+budget[1]>0&&+budget[1]<=1000000)propose({...plan,budget:+budget[1]},true);
      else if(local&&/^(why|explain).*(store|winner|blinkit|zepto|instamart)/i.test(q)){
        const winner=$('storeRace').querySelector('.leads th');
        say($('storeRace').innerText+(winner?'\nYour picks can mix stores. The table compares single-store baskets.':'\nNo store qualifies for a win.'));
      }else if(local&&/^(what if…|compare stores|compare quality|explain my savings|show options)$/i.test(q))simulate(false);
      else if(local&&/^find alternatives$/i.test(q))alternatives();
      else if(local&&/^(make it cheaper|cheapest|bring it within my budget)$/i.test(q))simulate(true);
      else{
        const review=/^(review|check|validate|audit)( my)? basket[.?]?$/i.test(q);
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
        const res=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal,
          body:JSON.stringify({action:review?'review':'edit',plan:{goal,items,budget:limit,people,owned,constraints},language:language.value,pending,
            comparison:readResult().mode+' · '+$('storeRace').innerText,message:q,history,picks})});
        const data=await res.json();
        if(signal.aborted)return;
        s.elapsed=Math.round(performance.now()-start);
        if(!res.ok)throw Error(data.error);
        s.tokens+=data.tokens||0;
        state.busy(false);choices.replaceChildren();
        if(review){
          s.reviewKey=snapshot;
          s.review=data.issues.length+' flags last review';
          say('Gemma 4 · Independent review\n'+(data.issues.join('\n')||'No issues flagged. Double-check sizes before buying.'));
        }else{
          if(data.decision&&pending)return decide(data.decision==='apply');
          const reply=data.question||(data.shopping?null:data.answer);
          voiceCode=data.language||'en-IN';
          if(reply){say(reply);voiceReply=reply}
          if(data.shopping){
            propose(data.shopping);
            if(voiceCode==='en-IN'||!pending)voiceReply=s.history.at(-1)[1];
          }
          if(!reply&&!data.shopping)throw Error('Please ask again.');
        }
      }
    }catch(e){
      if(signal.aborted)return;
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
  const text=message.toLowerCase().trim().replace(/[.?!\u0964]+$/u,'').trim();
  const negated=/\b(?:do not|don['’]?t|never|mat|not)\s+(?:remove|delete|drop|hatao|hata)\b/.test(text);
  if(negated)return {message:'Okay, I kept your list unchanged.'};
  const prefix=/^(?:no[, ]+)?(?:(?:you say that |i said |i meant |actually )?i want (?:you )?to |(?:can|could|would|will) you |you |just )?(?:please )?(remove|delete|drop|take out|i already have)\s+(.+)$/i;
  const match=text.match(prefix);
  const suffix=text.match(/^(.+?)\s+(?:ko\s+)?(?:hata do|hatao|nikal do|remove kar do|\u0939\u091f\u093e \u0926\u094b)$/u);
  if(!match&&!suffix)return null;
  const target=(match?match[2]:suffix[1]).replace(/(?:,? please)?$/,'').replace(/\s+from (?:the |my )?(?:shopping list|list|basket|cart)$/,'').trim();
  const reference=/^(?:that|those|them|it|these|all of them|those items)$/.test(target);
  if(reference&&!previous?.length)return {message:'Which items should I remove? Please name them.'};
  const aliases={masala:'spices',masale:'spices',spice:'spices',namak:'salt',tel:'oil',
    '\u0928\u092e\u0915':'salt','\u0924\u0947\u0932':'oil','\u092e\u0938\u093e\u0932\u0947':'spices'};
  const normal=x=>x.toLowerCase().trim().replace(/^(?:the|my) /,'');
  const parts=reference?previous.map(normal):target.split(/\s*(?:[,;&]|\band\b|\baur\b|\u0914\u0930)\s*/u).filter(Boolean).map(normal);
  const names=new Set();
  if(!parts.length)return {message:'Which items should I remove?'};
  for(const part of parts){
    const term=Object.hasOwn(aliases,part)?aliases[part]:part;
    const exact=items.filter(i=>normal(i.name)===term);
    const matches=reference||exact.length?exact:items.filter(i=>(' '+normal(i.name)+' ').includes(' '+term+' '));
    if(matches.length>1)return {message:'Which '+term+' should I remove? '+matches.map(i=>i.name).join(' or ')+'? Nothing changed.'};
    if(!matches.length){
      if(reference)continue;
      return {message:'I could not identify “'+part+'” on your list. Please use the item names. Nothing changed.'};
    }
    if(!exact.length&&!['oil','salt','spices'].includes(term))
      return {message:'Did you mean '+matches[0].name+'? Please repeat the full item name. Nothing changed.'};
    names.add(matches[0].name);
  }
  if(!names.size)return {message:previous.join(', ')+' already removed. Your list is unchanged.'};
  return {names:[...names],owned:match?.[1]==='i already have'};
}
