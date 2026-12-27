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

// The public build supplies fixtures to the same comparison and basket UI as the local app.
function demoItem({id,packs,brand}){
  const [name,size]=demoPrices.products[id];
  return {id,name,packs,brand,quantity:packs===1?size:packs+' x '+size};
}
function demoPlan({items,budget,index}){
  return {goal:['Breakfast','Movie night','Pantry staples','Breakfast with eggs'][index]||'Grocery list',
    items:items.map(demoItem),budget,owned:[],constraints:[],language:'en-IN'};
}
function demoOffers(item){
  const [name,pack,...prices]=demoPrices.products[item.id];
  const stores={},storeMatches={},offers=[];
  Object.keys(demoPrices.fees).forEach((label,i)=>{
    const store=label.toLowerCase(),p=prices[i];
    stores[store]={};
    if(!p||(item.brand&&item.brand!==p[0])){
      storeMatches[store]={status:'unavailable',issue:p?'variant':'empty',
        reason:p?'Requested brand missing in this sample.':'No sample listing.'};
      return;
    }
    storeMatches[store]={status:'exact'};
    offers.push({name:p[0]+' '+name,brand:p[0],pack,store,count:item.packs,price:p[1]*100*item.packs,
      rating:[4.8,4.3,4.6][i],reviews:[120,75,92][i],unit:pack,unitPrice:p[1]*100});
  });
  return {offers,stores,storeMatches,ranker:'Sample data'};
}
function demoAddition(item){
  const id=item.name.toLowerCase();
  if(!Object.hasOwn(demoPrices.products,id))return null;
  const quantity=item.quantity.match(/^(\d+)\s*(packs?|pieces?|kg|g|l|ml)$/i);
  if(!quantity)return null;
  const [size,unit]=demoPrices.products[id][1].toLowerCase().split(' ');
  const requested=quantity[2].toLowerCase().replace(/^pieces?$/,'pcs');
  const packs=/^packs?$/.test(requested)?+quantity[1]:requested===unit?+quantity[1]/Number(size):NaN;
  return Number.isInteger(packs)&&packs>=1&&packs<=100?demoItem({id,packs}):null;
}
