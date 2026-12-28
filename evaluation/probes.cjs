// Run actual top-level pure functions without booting the DOM or networking.
const fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync('web/app.js','utf8');
const api = {};
for (const name of ['messageBudget','inferPreference','cleanCommand','itemCategory',
  'resolveRemoval','resolveAddition','resolveSwap','confirmsItem','storeLeaders','chooseBasket']) {
  const start=src.indexOf('\nfunction '+name+'('), end=src.indexOf('\n}',start);
  if(start<0||end<0)throw Error('Missing helper '+name);
  vm.runInNewContext(src.slice(start,end+2),api);
}
const pendingRules=src.split('\n').filter(line=>line.includes('if(pending&&/^')).map(line=>
  new RegExp(line.split('pending&&/')[1].split('/i.test(q)')[0],'i'));
if(pendingRules.length!==2)throw Error('Check pending reply handlers');
function probe({query:q,context:c}) {
  const result={budget:api.messageBudget(q)?.amount??null,preference:api.inferPreference(q)};
  if(!c)return result;
  if(c.startsWith('Same basket.'))return result;
  if(c.startsWith('Blinkit ')){
    const rows=[...c.matchAll(/(\w+) (\d+)\/(\d+) INR (\d+)/g)]
      .map(([,store,n,m,price])=>({store,total:n===m?Number(price)*100:null}));
    result.winner=api.storeLeaders(rows,'price',0).leaders[0]?.store;
  }else if(c.startsWith('Rice ')){
    const offers=[...c.matchAll(/(\d+) (kg|g) INR (\d+)/g)].map(([,n,u,p])=>({
      name:'Rice',pack:n+' '+u,price:p*100,unit:'kg',unitPrice:p*100/(u==='kg'?n:n/1000)
    }));
    result.value=api.chooseBasket([{offers}],{mode:'value',health:''},0,q).cart[0].o.pack;
  }else{
    const items=c.split('. Pending')[0].split(', ').filter(t=>!t.startsWith('budget INR'))
      .map(t=>{const [,name,quantity]=t.match(/^(.*?) (\d+ .+)$/);return {name,quantity}});
    if(c.includes('. Pending')){
      const after=items.filter(i=>i.name!=='Coca-Cola');
      result.reply=api.confirmsItem(q,items,after)||pendingRules[0].test(q)?'confirm':pendingRules[1].test(q)?'cancel':'unresolved';
      return result;
    }
    const cmd=api.cleanCommand(q);
    result.action=api.resolveSwap(cmd,items)||api.resolveRemoval(q,items)||api.resolveAddition(cmd,{items,owned:[]});
  }
  return result;
}
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(probe)));
