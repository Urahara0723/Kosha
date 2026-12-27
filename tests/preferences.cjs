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
assert.deepEqual(winners('balanced'),['zepto']);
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
