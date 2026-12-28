const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync('web/app.js','utf8');
eval(src.slice(src.indexOf('function messageBudget('),src.indexOf('// Old Python processes')));
eval(src.slice(src.indexOf('function inferPreference(')));
for(const [query,n] of [
 ['चार सौ तक चावल',400], ['₹७५० में सब्ज़ियाँ',750], ['dedh sau mein snacks',150],
 ['two biscuits under INR 120',120],['पिन 247667 पर दूध',null],
 ['3 bottles 500 ml',null],['budget 200 ya 350',null],
 ['budget 300 and ₹200',null],['पाँच सौ ग्राम आटा',null]
])assert.equal(messageBudget(query)?.amount??null,n,query);
const plan={items:[{name:'Eggs',quantity:'8 pcs'},{name:'Tea',quantity:'1 pack'}],owned:[]};
assert.equal(resolveAddition('add another four eggs',plan).plan.items[0].quantity,'12 pcs');
assert.equal(resolveAddition('make the eggs 4 pieces',plan).plan.items[0].quantity,'4 pieces');
assert.equal(plan.items[0].quantity,'8 pcs');
assert.equal(resolveAddition('add another six biscuits',plan),null);
assert.equal(inferPreference('lowest price per kg'),'value');
assert.equal(inferPreference('सबसे सस्ती दाल'),'price');
assert.equal(inferPreference('highest rated curd'),'quality');
console.log('Additional budget, preference and editing checks passed');

for(const [query,expected] of [
  ['budget 2.75k for party supplies',2750],['Sector 18 mein milk',null],
  ['पौने तीन सौ रुपये',275],['सवा दो सौ में फल',225],['₹९०० या ₹५००',null],
  ['It was Rs 130 last week',null],['2 kg apples, under Rs 240',240]
])assert.equal(messageBudget(query)?.amount??null,expected,query);
const initial={items:[{name:'Milk',quantity:'1 L'},{name:'Tea',quantity:'1 pack'}],owned:[]};
const edit=q=>resolveAddition(cleanCommand(q),initial);
assert.equal(edit('double the milk').plan.items[0].quantity,'2 L');
assert.equal(edit('Milk 2 litre kar do aur bread ka ek loaf add karo').plan.items.length,3);
assert.equal(resolveRemoval('Tea rehne do',initial.items).confirm,true);
assert.equal(resolveRemoval('चाय मत हटाना',initial.items).names,undefined);
assert.equal(edit('Make the milk three kg'),null);
assert.equal(edit('add another tea')?.plan,undefined);
console.log('Corrections, ambiguity and multi-step edits passed');
