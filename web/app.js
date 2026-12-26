const $ = id => document.getElementById(id);
const money = n => '₹' + (n / 100).toLocaleString('en-IN');
const examples = [
  ['₹150 mein 1 litre Amul doodh aur 400g bread chahiye.', 150, [['milk',1,'Amul'],['bread',1]]],
  ['₹120 for 2 packs of chips and 1 litre of Coke.',120,[['chips',2],['cola',1,'Coke']]],
  ['₹300 में 2 किलो आटा और 1 किलो चावल चाहिए।',300,[['atta',2],['rice',1]]]
];
const browserDemo=typeof demoPrices!=='undefined';
const market=browserDemo || location.pathname==='/market';
if(market){
  examples.push(['Milk, bread and eggs',200,[['milk',1],['bread',1],['eggs',1]]]);
  $('plan').innerHTML='<span>Plan basket</span><svg><use href="#arrow"/></svg>';
  $('plan').setAttribute('aria-label','Plan basket');
}
const promptButton = $('plan').innerHTML;
const restart = 'Open Start-Kosha.cmd in your Kosha folder and use the new tab.';
let selected = null, busy = false;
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
function render(d){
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
  if(market)$('receipt').showModal();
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
function marketRequest(){
  const budget=Number($('limit').value);
  const text=$('query').value.trim();
  if(!selected && !preview){
    if(budget && hasBudget(text))
      throw Error('Use either the budget field or an amount in your message.');
    return {text:budget?'Budget: ₹'+budget+'. '+text:text};
  }
  if(!budget)throw Error('Enter your budget in rupees.');
  if(selected)return {...selected,budget};
  const ids=text.toLowerCase().split(/,|\band\b/).map(name=>name.trim());
  if(ids.some(id=>!Object.hasOwn(catalogue,id)) || new Set(ids).size!==ids.length)
    throw Error('Offline preview accepts names like milk, bread, eggs. Use + for quantities or choose a card.');
  return {budget,items:ids.map(id=>({id,packs:1,brand:null}))};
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
    try{payload=marketRequest()}catch(e){$('error').textContent=e.message;return}
  }
  if(payload.index===0 && payload.budget===150 && sampleData)return render(sampleData);
  setBusy(true);
  try{
    if(browserDemo)return render(demoQuote(payload));
    const res=await fetch(payload.items?'/basket':'/plan',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(26000)
    });
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error(restart);
    const data=await res.json();
    if(!res.ok)throw Error(data.error);
    render(data);
  }catch(e){
    $('error').textContent=e instanceof TypeError?'Server disconnected. '+restart+' The Breakfast example still works.':
      e.name==='TimeoutError'?'Request timed out. Try again or choose Breakfast.':e.message;
  }finally{setBusy(false)}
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
$('query').oninput=()=>{selected=null;resetResult();mode()};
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
    installSearch();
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
  $('welcome').querySelector('small').textContent=preview?'Offline preview · Sample prices':'Sarvam 105B · Sample prices';
  mode();
}else{
  $('query').readOnly=preview;
  if(preview)choose(0);
  else{
    $('query').value=examples[0][0];
    mode();
  }
}

function installVoice(){
  const mic=document.createElement('button');
  mic.type='button';
  mic.id='mic';
  mic.setAttribute('aria-label','Speak your list');
  mic.innerHTML='<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4"/></svg>';
  $('chat').append(mic);
  const modal=$('voice'), record=$('record'), send=$('transcribe'), draft=$('draft'), status=$('voiceStatus');
  let active, clip, timer, epoch=0;
  function stop(){
    clearTimeout(timer);
    if(active?.state==='recording')active.stop();
    active?.stream.getTracks().forEach(track=>track.stop());
    active=null;
  }
  function reset(){
    epoch++;
    stop();
    clip=null;
    draft.hidden=true;
    draft.value='';
    record.disabled=false;
    record.textContent='Record';
    send.disabled=true;
    send.textContent='Transcribe';
    status.textContent='';
  }
  const file=$('audioFile');
  mic.onclick=()=>{
    reset();
    file.value='';
    record.hidden=!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    modal.showModal();
  };
  file.onchange=()=>{
    const audio=file.files[0];
    if(!audio)return;
    reset();
    const type={wav:'audio/wav',webm:'audio/webm',ogg:'audio/ogg',m4a:'audio/mp4',mp4:'audio/mp4'}[audio.name.split('.').pop().toLowerCase()];
    if(!type || !audio.size || audio.size>1000000){
      status.textContent='Choose a WAV, WebM, OGG or M4A file up to 1 MB.';
      return;
    }
    clip=new Blob([audio],{type});
    send.disabled=false;
    status.textContent='Ready to transcribe.';
  };
  modal.onclose=reset;
  record.onclick=async()=>{
    if(active){stop();return}
    reset();
    const id=epoch;
    record.disabled=true;
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==epoch || !modal.open){stream.getTracks().forEach(t=>t.stop());return}
      const preferred=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      const recorder=new MediaRecorder(stream,preferred?{mimeType:preferred}:{});
      const parts=[];
      recorder.ondataavailable=e=>parts.push(e.data);
      recorder.onstop=()=>{
        if(id!==epoch)return;
        stop();
        clip=new Blob(parts,{type:recorder.mimeType.split(';')[0]});
        send.disabled=!clip.size || clip.size>1000000;
        status.textContent=send.disabled?'Please record a shorter list.':'Ready to transcribe.';
        record.textContent='Record again';
      };
      recorder.start();
      active=recorder;
      record.textContent='Stop';
      status.textContent='Listening...';
      timer=setTimeout(stop,15000);
    }catch{
      stream?.getTracks().forEach(t=>t.stop());
      if(id===epoch)status.textContent='Microphone unavailable. Check permissions or type your list.';
    }finally{if(id===epoch)record.disabled=false}
  };
  send.onclick=async()=>{
    if(!draft.hidden){
      if(!draft.value.trim())return;
      if(hasBudget(draft.value) && $('limit').value){
        if(!confirm('Use the spoken budget instead of the budget field?'))return;
        $('limit').value='';
      }
      $('query').value=draft.value.trim();
      $('query').dispatchEvent(new Event('input'));
      modal.close();
      $('query').focus();
      return;
    }
    const id=epoch;
    send.disabled=record.disabled=true;
    status.textContent='Transcribing...';
    try{
      const res=await fetch('/voice',{method:'POST',body:clip,signal:AbortSignal.timeout(25000)});
      const data=await res.json();
      if(id!==epoch)return;
      if(!res.ok)throw Error(data.error);
      draft.value=data.transcript;
      draft.hidden=false;
      send.textContent='Use transcript';
      status.textContent='Check quantities, brands and budget. Use only one budget.';
      draft.focus();
    }catch(e){if(id===epoch)status.textContent=e instanceof TypeError?'Connection lost. Reopen Start-Kosha.cmd and try again.':e.message}
    finally{if(id===epoch)send.disabled=record.disabled=false}
  };
}

function hasBudget(text){
  return /₹|\b(?:rs|inr|rupees?|rupaye|rupay)\b|रुपये|रुपए|रुपया/i.test(text);
}
function installSearch(){
  $('prices').hidden=false;
  const input=$('product'), output=$('offers'), message=$('lookupStatus');
  $('prices').addEventListener('click',()=>{
    if(!selected && $('query').value.trim() && $('query').value.length<=90){
      input.value=$('query').value.trim();
      output.replaceChildren();
      message.textContent='Check the product name before searching.';
    }
  });
  input.oninput=()=>{output.replaceChildren();message.textContent=''};
  $('lookupForm').onsubmit=async e=>{
    e.preventDefault();
    if(input.disabled)return;
    const query=input.value.trim();
    input.disabled=$('find').disabled=true;
    output.replaceChildren();
    message.textContent='Checking three stores…';
    const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;output.append(el)};
    try{
      const response=await fetch('/products',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query,pin:'110065'}),signal:AbortSignal.timeout(130000)});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      const normal=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
      const words=query.split(/\s+/).map(normal).filter(Boolean);
      message.textContent=(data.cached?'Cached within 10 minutes':'Latest search')+' · Check pack sizes before comparing.';
      for(const [store,info] of Object.entries(data.stores)){
        add('h3',store);
        if(info.error){add('p',info.error);continue}
        const matches=[],others=[];
        for(const r of info.rows){
          const name=normal(r.name);
          (words.length && words.every(w=>name.includes(w))?matches:others).push(r);
        }
        if(!matches.length)add('p','No name match in these results.');
        const line=r=>add('p',r.name+' · '+r.pack+' · '+money(r.price)+(r.available?'':' · Stock unavailable or unconfirmed'));
        matches.forEach(line);
        if(others.length){add('strong','Other results');others.forEach(line)}
      }
    }catch(err){message.textContent=err.message}
    finally{input.disabled=$('find').disabled=false}
  };
}
