const $ = id => document.getElementById(id);
const money = n => '₹' + (n / 100).toLocaleString('en-IN');
const examples = [
  ['₹150 mein 1 litre Amul doodh aur 400g bread chahiye.', 150, [['milk',1,'Amul'],['bread',1]]],
  ['₹120 for 2 packs of chips and 1 litre of Coke.',120,[['chips',2],['cola',1,'Coke']]],
  ['₹300 में 2 किलो आटा और 1 किलो चावल चाहिए।',300,[['atta',2],['rice',1]]]
];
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
function mode(){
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
  $('result').focus({preventScroll:true});
  if(matchMedia('(max-width:800px)').matches)$('result').scrollIntoView({block:'start'});
}
function setBusy(state){
  busy=state;
  document.querySelectorAll('button,textarea').forEach(b=>{if(!b.closest('dialog'))b.disabled=state});
  $('plan').innerHTML=state?(selected?'Comparing…':'Reading your list…'):promptButton;
}
async function run(){
  if(busy)return;
  if(!$('query').value.trim()){
    $('error').textContent='Enter a shopping list or choose an example below.';
    $('query').focus();
    return;
  }
  resetResult();
  if(selected?.index===0 && sampleData)return render(sampleData);
  setBusy(true);
  try{
    const res=await fetch(selected?'/basket':'/plan',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(selected||{text:$('query').value}),signal:AbortSignal.timeout(26000)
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
    $('amount').value=selected?.budget??300;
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
$('closeResult').onclick=()=>{resetResult();$('query').focus()};
$('query').readOnly=preview;
refreshCounts();
if(preview)choose(0);
else{
  $('query').value=examples[0][0];
  mode();
}

if(location.pathname==='/market'){
  const hero=document.querySelector('.hero');
  const welcome=$('welcome');
  welcome.hidden=false;
  hero.hidden=true;
  function openPlanner(){
    welcome.hidden=true;
    hero.hidden=false;
  }
  $('start').onclick=()=>{openPlanner();$('query').focus()};
  $('custom').addEventListener('submit',openPlanner);
}
