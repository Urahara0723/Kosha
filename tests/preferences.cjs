const fs=require('node:fs');
const assert=require('node:assert/strict');
const code=fs.readFileSync('web/app.js','utf8');
eval(code.slice(code.indexOf('function inferPreference(')));
const rows=[
  {offers:[{store:'zepto',name:'Milk',price:3000},{store:'blinkit',name:'Premium milk',price:6000}]},
  {offers:[{store:'blinkit',name:'Bread',price:2500},{store:'zepto',name:'Premium bread',price:4500}]}
];
function choose(mode,limit){
  return chooseBasket(rows,{mode,health:'',brand:''},limit,'').cart.map(entry=>entry.o);
}
assert.deepEqual(choose('price',10000).map(o=>o.price),[3000,2500]);
assert.deepEqual(choose('premium',8000).map(o=>o.price),[3000,4500]);
assert.deepEqual(choose('single',10000).map(o=>o.store),['zepto','zepto']);
assert.deepEqual(choose('quality',8000).map(o=>o.price),[3000,2500]);
assert.equal(inferPreference('sabse sasta wala'),'price');
assert.equal(inferPreference('paise vasool'),'value');
assert.equal(inferPreference('monthly groceries'),'bulk');
console.log('Preference checks passed');
const fixture=[{offers:[
  {store:'blinkit',price:5000,unit:'100 g',unitPrice:20,rating:3},
  {store:'zepto',price:6000,unit:'100 g',unitPrice:10,rating:4.6},
  {store:'instamart',price:8000,unit:'100 g',unitPrice:16,rating:4.9},
  {store:'blinkit',price:7000,unit:'100 g',unitPrice:15,rating:4.8}
]}];
function winners(mode,budget=0,groups=fixture){
  const stores=chooseBasket(groups,{mode,health:'',brand:''},budget,'',true);
  return storeLeaders(stores.map(r=>({...r,total:r.price})),mode,budget).leaders.map(r=>r.store);
}
assert.deepEqual(winners('price'),['blinkit']);
assert.deepEqual(winners('value'),['zepto']);
assert.deepEqual(winners('balanced'),['blinkit']);
assert.deepEqual(winners('quality'),['instamart']);
assert.deepEqual(winners('quality',7500),['blinkit']);
assert.deepEqual(winners('quality',4900),[]);
assert.deepEqual(winners('value',0,[...fixture,{offers:[fixture[0].offers[0]]}]),['blinkit']);
assert.deepEqual(winners('quality',0,rows),['zepto']);
assert.deepEqual(winners('price',0,[{offers:['blinkit','zepto'].map(store=>({store,price:200}))}]),['blinkit','zepto']);
console.log('Store winner checks passed');
const curry=['Eggs','Spices','Salt','Cooking Oil'].map(name=>({name}));
const removed=resolveRemoval('You remove spices and salt and oil.',curry);
assert.deepEqual(removed.names,['Spices','Salt','Cooking Oil']);
assert.match(resolveRemoval('You say that I want to remove that.',curry.slice(0,1),removed.names).message,/already removed/);
assert.deepEqual(resolveRemoval('Masale, namak aur tel hata do',curry).names,removed.names);
assert.match(resolveRemoval('remove oil',[...curry,{name:'Olive Oil'}]).message,/Which/);
assert.match(resolveRemoval('remove spices and pepper',curry).message,/Nothing changed/);
assert.match(resolveRemoval("Don't remove salt",curry).message,/unchanged/);
assert.deepEqual(resolveRemoval('Can you remove olive oil from the list?', [{name:'Olive Oil'}]).names,['Olive Oil']);
assert.equal(resolveRemoval('What if I remove oil?',curry),null);
console.log('Multi-item removal checks passed');

const pasta={items:[{name:'Parmesan Cheese'},{name:'Bread'}],owned:['Chips']};
const parmesan=resolveRemoval('So can you please remove the parmesan parmesan cheese.',pasta.items);
assert.deepEqual(parmesan.names,['Parmesan Cheese']);
assert.match(resolveRemoval('uh, I wanted to like uh remove it from every else like Zepto, Instamart and Blinkit altogether. Because I have it.',pasta.items.slice(1),parmesan.names).message,/already removed/);
assert.match(resolveRemoval('Remove Parmesan from Blinkit',pasta.items).message,/shared/);
assert.match(resolveRemoval('Remove cheese',[...pasta.items,{name:'Cheddar Cheese'}]).message,/Which/);
const expanded=resolveAddition(cleanCommand('So can you please add two packs of chips and milk to my basket?'),pasta).plan;
assert.deepEqual(expanded.items.slice(2),[{name:'Chips',quantity:'2 packs'},{name:'Milk',quantity:'1 pack'}]);
assert.deepEqual(expanded.owned,[]);
assert.equal(pasta.items.length,2);
assert.match(resolveAddition('add milk and bread',pasta).message,/already/);
assert.equal(resolveAddition('add earbuds',pasta),null);
assert.equal(resolveAddition('what if I add milk',pasta),null);
console.log('Conversational basket checks passed');

const snacks=['Coca-Cola cold drink','Marie biscuit','Rose flowers'].map(name=>({name,quantity:'2 packs'}));
const direct=resolveRemoval('Please remove the cold drink from the list.',snacks);
assert.deepEqual(direct.names,['Coca-Cola cold drink']);
assert.equal(direct.confirm,false);
assert.equal(resolveRemoval('Remove cold drink',[{name:'Soft drink'}]).confirm,false);
assert.equal(resolveRemoval('Remove Maddy biscuit',snacks).confirm,true);
assert.equal(confirmsItem('Yes, Coca-Cola Gold drink.',snacks,snacks.slice(1)),true);
assert.equal(confirmsItem('Yes, but keep the drink',snacks,snacks.slice(1)),false);
const change=resolveSwap(cleanCommand('I want you to remove Maddy biscuit and add some another biscuit.'),snacks);
assert.deepEqual(change.item,{name:'Biscuit',quantity:'2 packs',excludeVariant:'Marie'});
assert.match(resolveSwap('replace Maddy biscuit with another biscuit',[...snacks,{name:'Oreo biscuit'}]).message,/Which/);
console.log('Category and replacement checks passed');

const compare=chooseBasket(fixture,{mode:'balanced',brand:'',health:''},0,'',true);
assert.equal(Math.max(...compare.map(x=>x.match)),100);
assert.ok(compare.every(x=>x.match>0&&x.match<=100));
assert.equal(compare[0].cheapest,5000);
const partial=chooseBasket([{offers:[rows[0].offers[0]]},rows[1]],{mode:'price',brand:'',health:''},0,'',true);
assert.equal(partial[0].match,null);
assert.equal(partial[0].cheapest,Infinity);
assert.equal(partial[0].picks.length,1);
assert.equal(partial[1].cheapest,7500);
assert.deepEqual(comparePicks([{rating:4.8,unit:'100 g',unitPrice:10}],[{rating:4,unit:'100 ml',unitPrice:20}],'balanced'),['higher ratings on 1 item']);
assert.deepEqual(comparePicks([{rating:4.8}],[{}],'quality'),[]);
console.log('Dashboard checks passed');

const duel=(a,b)=>[{offers:[{store:'blinkit',price:10000,...a},{store:'zepto',price:10200,...b}]}];
const strong=duel({rating:3.6,reviews:500},{rating:4.9,reviews:500});
assert.deepEqual(winners('balanced',0,strong),['zepto']);
assert.deepEqual(winners('balanced',10100,strong),['blinkit']);
assert.deepEqual(winners('balanced',0,duel({rating:3.6,reviews:500},{rating:5,reviews:1})),['blinkit']);
assert.deepEqual(winners('balanced',0,duel({},{rating:5,reviews:500})),['blinkit']);
const pack={unit:'100 ml',unitPrice:100};
assert.deepEqual(winners('balanced',0,duel(pack,{unit:'100 ml',unitPrice:65,requestedShare:.25})),['blinkit']);
assert.deepEqual(winners('balanced',0,duel(pack,{unit:'100 ml',unitPrice:65,requestedShare:.72})),['zepto']);
assert.deepEqual(winners('balanced',0,duel(pack,{unit:'100 g',unitPrice:65})),['blinkit']);
assert.deepEqual(winners('balanced',0,duel({},{preferred:true})),['blinkit']);
assert.deepEqual(winners('balanced',0,duel({price:40600,rating:2,reviews:500,...pack},
  {price:47100,rating:5,reviews:500,preferred:true,unit:'100 ml',unitPrice:30})),['blinkit']);
const spend=[...duel({price:30000},{price:34000}),...duel({price:1100},{price:500})];
assert.deepEqual(winners('balanced',0,spend),['blinkit']);
console.log('Balanced cost, review confidence, budget and pack checks passed');

const pohaList=['Poha','Onion','Green Chilli','Cumin Seeds','Turmeric Powder','Lemon','Salt','Oil','Coriander Leaves'].map(name=>({name}));
assert.match(resolveRemoval('So can you please remove it from the basket and make it accordingly.',pohaList).message,/Which items/);
for(const sentence of ['Have oil and coriander leaves, so can you please remove it?', 'I already have oil and coriander leaves at home, remove them from the basket.', 'Mere paas tel aur coriander leaves hai, dono hata do']){
  const edit=resolveRemoval(sentence,pohaList);
  assert.deepEqual(edit.names,['Oil','Coriander Leaves']);
  assert.ok(edit.confirm&&edit.owned);
}
assert.ok(!resolveRemoval('I have oil and pepper, please remove them',pohaList).names);
assert.ok(!resolveRemoval('I have oil but not salt, remove it',pohaList).names);
