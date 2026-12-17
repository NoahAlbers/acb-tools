// Run with node --test model.test.cjs (Node 22+).
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./model.js');
test('cent parsing rejects malformed or oversized amounts',()=>{
 for(const [s,n] of [['$1,202.15',120215],['.01',1],['0',0],['2.1',210],['5.009',null],['1,20',null],['',null],['-42',null],['1e2',null],['10,000,000',null]])assert.equal(L.cents(s),n);
 assert.equal(L.cents('-150.50',true),-15050)
});
test('balance follows edited and backdated entries, including overpayments',()=>{
 const b=L.sample('2024-01');
 assert.equal(L.report(b).close,42500);
 b.month='2024-02';
 b.entries.unshift({id:L.id(),date:'2024-02-29',kind:'Rent',note:'',amount:140000});
 assert.equal(L.report(b).open,42500);
 b.entries[2].amount=150010;
 const r=L.report(b);assert.equal(r.open,-17510);assert.equal(r.close,122490);
 const a=L.report(b,true);assert.equal(a.close,r.close);assert.equal(a.payments,150010);assert.equal(a.credits,7500);
 b.entries=b.entries.filter(e=>e.kind!=='Credit');assert.equal(L.report(b).open,-10010);
 assert.equal(L.report(b).close,129990);
});
test('month boundaries do not shift in local time',()=>{
 assert.equal(L.due('2024-02',31),'2024-02-29');
 assert.equal(L.due('2026-02',31),'2026-02-28');
 assert.equal(L.shift('2026-12',1),'2027-01');assert.equal(L.shift('2025-01',-1),'2024-12');
 assert.equal(L.validDate('2025-02-29'),false)
});
test('same-day duplicates are flagged but never silently discarded',()=>{
 const b=L.sample('2026-05');b.entries.push({...b.entries[1],id:L.id()});
 const r=L.report(b);assert.equal(r.rows.filter(x=>x.duplicate).length,1);assert.equal(r.payments,180000)
});
test('only valid ledger backups can be restored',()=>{
 const b=L.sample('2026-05');
 assert.deepEqual(L.validate(JSON.parse(JSON.stringify(b))),b);
 for(const override of [{id:'"><b>'},{opening:0.01},{start:'2026-06'},{entries:[b.entries[0],b.entries[0]]},{entries:[{...b.entries[0],amount:-1}]},{rent:Infinity},{day:32},{month:'2025-00'}])
   assert.throws(()=>L.validate({...b,...override}))
});

