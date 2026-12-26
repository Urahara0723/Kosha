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
