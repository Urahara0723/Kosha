// Public demo uses the same whole-pack sample data as the Python server.
function demoQuote({budget,items}){
  const {products,fees}=demoPrices;
  const stores=Object.keys(fees);
  const offers=items.map(({id,packs,brand})=>{
    const [item,unit,...prices]=products[id];
    return prices.flatMap((p,i)=>!p || (brand && p[0]!==brand)?[]:
      [{item,unit,brand:p[0],count:packs,locked:!!brand,store:stores[i],price:p[1]*100*packs}]);
  });
  const totals=stores.map(store=>{
    const picks=offers.map(line=>line.find(o=>o.store===store));
    return {store,total:picks.every(Boolean)?picks.reduce((n,o)=>n+o.price,fees[store]):null};
  });
  let best,baseline;
  // Try the full set first to capture the individually cheapest baseline.
  for(let mask=(1<<stores.length)-1;mask;mask--){
    const basket=offers.map(line=>line.filter(o=>mask & (1<<stores.indexOf(o.store)))
      .sort((a,b)=>a.price-b.price)[0]);
    if(basket.some(x=>!x))continue;
    const charges=Object.fromEntries(basket.map(o=>[o.store,fees[o.store]]));
    const total=basket.reduce((v,o)=>v+o.price,0)+Object.values(charges).reduce((v,n)=>v+n,0);
    baseline??=total;
    if(!best || total<best.total || (total===best.total && Object.keys(charges).length<Object.keys(best.fees).length))
      best={total,basket,fees:charges};
  }
  if(!best)throw Error('No matching offer for this list.');
  const left=budget*100-best.total;
  return {...best,totals,baseline,budget:budget*100,remaining:Math.max(0,left),shortfall:Math.max(0,-left),live:false};
}

function drawComparison(d){
  const graph=document.getElementById('demoChart');
  graph.replaceChildren();
  const max=Math.max(1,...d.totals.map(o=>o.total||0));
  for(const {store,total} of d.totals){
    const line=document.createElement('div'),label=document.createElement('span');
    const rail=document.createElement('div'),fill=document.createElement('div');
    const value=document.createElement('strong');
    label.textContent=store;
    value.textContent=total===null?'Unavailable':money(total);
    rail.className='rail';
    fill.style.cssText='height:100%;background:'+(total===d.total?'#008463':'#147bdb')+';width:'+100*(total||0)/max+'%';
    rail.append(fill);
    rail.style.gridColumn='auto';
    line.style.cssText='display:grid;align-items:center;gap:10px;grid-template-columns:78px 1fr auto;font-size:14px;margin:9px 0';
    line.append(label,rail,value);
    graph.append(line);
  }
}
