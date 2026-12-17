(() => {
'use strict';
const L=Ledger, $=id=>document.getElementById(id), pop=$('popup');
const icons={
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18L18 6',
 edit:'M14 5l5 5M4 20l4-1L20 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 15z',
 house:'M2 10l10-8 10 8M5 8v13h14V8M10 21v-7h4v7',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
 folder:'M3 6V4h7l2 3h9v13H3zM3 10h18',
 sheet:'M4 3h16v18H4zM4 9h16M4 15h16M10 9v12',
 paper:'M5 3h9l5 5v13H5zM13 3v6h6M9 13h6M9 17h4',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 open:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',check:'M4 12l5 5L20 6',
 cash:'M2 5h20v14H2zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 12h.1M19 12h.1',
 calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 14h2m3 0h1m-6 3h2'
};
const icon=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,c='')=>'<button type="button" class="'+c+'" data-a="'+a+'">'+t+'</button>';
const name=b=>(b.property||b.tenant||'Untitled ledger')+(b.unit?' · Unit '+b.unit:'');
const key='acb.ledger.v1', current=L.now().slice(0,7);
let books=[L.blank()], idx=0, all=false, remember=false, dirty=false, demo=null, timer, snapshot=null, conflict=false;
const active=()=>demo||books[idx];
const used=b=>Boolean(b.property||b.tenant||b.unit||b.opening||b.rent||b.entries.length);
const hasRent=b=>b.entries.some(e=>e.date.startsWith(b.month)&&e.kind==='Rent');
function readStore(){
  snapshot=localStorage.getItem(key);
  if(!snapshot)return;
  const data=JSON.parse(snapshot);
  if(!Array.isArray(data.books)||!data.books.length||data.books.length>200||!Number.isInteger(data.idx)||!data.books[data.idx]) throw Error();
  books=data.books.map(L.validate);idx=data.idx;remember=true;
}
try{readStore()}catch{conflict=snapshot!==null}
function toast(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4200)}
function store(){
  if(demo)return;
  dirty=true;
  if(!remember)return;
  try{
    if(localStorage.getItem(key)!==snapshot){conflict=true;throw Error()}
    const raw=JSON.stringify({books,idx});
    localStorage.setItem(key,raw);snapshot=raw;dirty=false;
  }catch{remember=false;toast('Device save paused. Save a copy before leaving.')}
}
addEventListener('storage',e=>{if((e.key===key||!e.key)&&e.newValue!==snapshot){conflict=true;remember=false;paint();toast('Another tab changed this ledger. Save a copy and reload.')}});
addEventListener('beforeunload',e=>{if(dirty&&books.some(used)){e.preventDefault();e.returnValue=''}});
function paint(change=false){
 if(change)store();
 const b=active(), r=L.report(b,all), started=used(b), has=hasRent(b);
 $('demo').hidden=!demo;
 $('files').disabled=$('memory').disabled=!!demo;
 $('memory').innerHTML=icon(remember?'check':'lock')+(remember?'Saved on device':conflict?'Saving paused':'Session only');
 $('memory').classList.toggle('on',remember);
 $('memory').title='Manage saving on this device';
 $('property').textContent=started?name(b):'Lease details';
 $('lease').textContent=[b.property&&b.tenant,b.rent?L.money(b.rent)+' monthly':'',started?'Since '+L.monthName(b.start):'Add a property and rent amount to reuse each month.'].filter(Boolean).join('  ·  ');
 $('settings').innerHTML=icon(started?'edit':'plus')+(started?'Edit lease':'Add lease');
 $('opening').textContent=L.money(r.open);
 $('charges').textContent=L.money(r.charges);
 $('received').textContent=L.money(r.credits+r.payments);
 $('closing').textContent=L.money(Math.abs(r.close));
 $('status').textContent=r.close<0?'Credit balance':r.close?'Balance due':r.rows.length?'Paid in full':'Balance due';
 $('closing').parentElement.classList.toggle('paid',r.close<=0&&!!(r.rows.length||r.close));
 document.querySelectorAll('.numbers strong').forEach(e=>e.classList.toggle('long',e.textContent.length>10));
 $('range').innerHTML=(all?'All entries':L.monthName(b.month))+icon('down');
 document.querySelector('[data-a="prev"]').disabled=all||b.month<=b.start;
 document.querySelector('[data-a="next"]').disabled=all||b.month>='2100-12';
 $('quick').hidden=!started||!r.rows.length;
 $('add').innerHTML=icon('plus')+'Add entry';
 $('quick').innerHTML=has||all?icon('cash')+'Record payment':icon('calendar')+'Post rent';
 $('quick').title=all||has?'Record a payment':'Review rent for '+L.monthName(b.month);
 $('entries').innerHTML='<table aria-label="Rent ledger"><thead><tr><th>Date</th><th>Entry</th><th class="num">Charge</th><th class="num">Payment / credit</th><th class="num">Balance</th><th aria-label="Edit"></th></tr></thead><tbody>'+r.rows.map(e=>{
  const charge=L.sign(e.kind)>0;
  return '<tr><td>'+L.displayDate(e.date)+'</td><td><span class="kind">'+e.kind+'</span>'+(e.note?'<small>'+esc(e.note)+'</small>':'')+(e.duplicate?'<small class="warn">Check possible duplicate</small>':'')+'</td><td class="num '+(!charge?'none':'')+'">'+(charge?L.money(e.amount):'')+'</td><td class="num '+(charge?'none':'credit')+'">'+(!charge?L.money(e.amount):'')+'</td><td class="num"><strong>'+L.money(e.balance)+'</strong></td><td><button class="plain icon" data-a="edit" data-key="'+e.id+'" aria-label="Edit '+e.kind+' '+L.displayDate(e.date)+' '+L.money(e.amount)+'">'+icon('edit')+'</button></td></tr>'
 }).join('')+'</tbody></table>';
 $('empty').hidden=!!r.rows.length;
 $('empty').innerHTML='<div class="emptyicon">'+icon('sheet')+'</div><h3>'+(started?'No entries for '+r.title:'Ready for your first entry?')+'</h3><p>'+(started?'The opening balance includes any earlier activity.':'Start with monthly rent or see how a partial payment and a credit affect the balance.')+'</p><div class="actions">'+(started?btn('rentEntry','Post rent'+(b.rent?' · '+L.money(b.rent):''),'primary')+btn('payment','Record payment','plain'):btn('rentEntry','Post rent','primary')+btn('sample','Try an example '+icon('right'),'plain'))+'</div>';
 $('showAll').textContent=all?'Back to month':'View all entries';
 $('details').textContent=r.rows.length+' entr'+(r.rows.length===1?'y':'ies')+(r.rows.length?'  ·  '+L.money(r.payments)+' paid  ·  '+L.money(r.credits)+' credits':'');
 $('privacy').innerHTML=icon('lock')+(demo?'Example changes are temporary.':remember?'Saved in this browser. Keep a backup.':conflict?'Saving paused. Export your work and reload.':'Private to this tab. Save a copy before leaving.');
 $('excel').title=$('pdf').title=started?'Download '+r.title:'Download a blank template';
}
function modal(title,html,submit){
 pop.innerHTML='<div class="modalhead"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="icon plain" data-a="cancel" aria-label="Close">'+icon('close')+'</button></div><div class="modalbody">'+(submit?'<form autocomplete="off">'+html+'<div id="error" class="error" role="alert"></div></form>':html)+'</div>';
 if(submit)pop.querySelector('form').onsubmit=e=>{e.preventDefault();try{submit()}catch(error){$('error').textContent=error.message}};
 if(!pop.open)pop.showModal();pop.scrollTop=0;
 pop.querySelector('[autofocus]')?.focus();
}
function finish(msg,changed=true){pop.close();paint(changed);if(msg)toast(msg)}
const foot=(label,other=btn('cancel','Cancel','plain'))=>'<div class="formfoot">'+other+'<button class="primary" type="submit">'+label+'</button></div>';
const field=(id,label,value,attrs='')=>'<label>'+label+'<input id="'+id+'" value="'+esc(value)+'" '+attrs+'></label>';
const dollars=(id,label,n,large=false)=>'<label>'+label+'<span class="money '+(large?'big':'')+'">$<input data-money id="'+id+'" inputmode="'+(id==='openAmt'?'text':'decimal')+'" placeholder="0.00" value="'+L.input(n)+'" maxlength="19" '+(large?'autofocus required':'')+'></span></label>';
const amount=(id,negative=false)=>{const n=L.cents($(id).value||'0',negative);if(n===null) throw Error('Enter an amount up to $9,999,999.99 with at most two decimal places.');return n};
pop.addEventListener('input',ev=>{
 const el=ev.target;
 if(el.id==='filter')pop.querySelectorAll('.library-item').forEach(item=>{item.hidden=!item.textContent.toLowerCase().includes(el.value.toLowerCase().trim())});
 if(el.hasAttribute('data-money')){
  const pos=el.selectionStart, s=el.value.replace(/^\$/,'').replaceAll(',','');
  if(/^-?\d{1,7}(\.\d{0,2})?$/.test(s)&&!ev.inputType?.startsWith('delete')&&!ev.inputType?.includes('Paste')){
    const n=el.value.slice(0,pos).replace(/[,$]/g,'').length;
    el.value=s.replace(/\d+/,w=>w.replace(/\B(?=(\d{3})+(?!\d))/g,','));
    let i=0,j=0;while(i<el.value.length&&j<n){if(el.value[i++]!==',')j++}el.setSelectionRange(i,i)
  }
 }
 if($('duplicate'))duplicate();
});
function settings(){
 const b=active(), fresh=!used(b);
 modal(fresh?'Set up a lease':'Lease details','<div class="fields">'+
 '<div class="row">'+field('prop','Property or address',b.property,'maxlength="90" autofocus placeholder="123 Elm Street"')+'<div class="narrow">'+field('unit','Unit',b.unit,'maxlength="20" placeholder="4B"')+'</div></div>'+
 field('tenant','Tenant or reference',b.tenant,'maxlength="80" placeholder="Name or account ID"')+
 '<div class="row">'+dollars('rent','Monthly rent',b.rent)+field('day','Due day',b.day,'type="number" min="1" max="31" required')+'</div>'+
 '<div class="row">'+field('start','First month',b.start,'type="month" min="1910-01" max="2100-12" required')+dollars('openAmt','Opening balance',b.opening)+'</div>'+
 '<span class="quiet">Use a minus sign for a credit. Short months use the last available day. Rent is posted only when you confirm it.</span>'+
 (fresh?'<label class="tick"><input id="first" type="checkbox" checked>Post the first month’s rent if entered</label>':'<span class="notice">Rent changes apply to future entries. Earlier charges stay as entered.</span>')+'</div>'+foot(fresh?'Start ledger':'Save changes'),()=>{
  const start=$('start').value,rent=amount('rent'),day=Number($('day').value);
  if(!L.validMonth(start)||b.entries.some(e=>e.date.slice(0,7)<start))throw Error('Start on or before the first entry.');
  const next={...b,start,day,rent,opening:amount('openAmt',true),tenant:$('tenant').value.trim(),property:$('prop').value.trim(),unit:$('unit').value.trim(),month:fresh||b.month<start?start:b.month};
  if(fresh&&$('first').checked&&rent)next.entries=[{kind:'Rent',id:L.id(),date:L.due(start,day),amount:rent,note:''}];
  if(!used(next))throw Error('Enter a property, tenant, amount or unit to begin.');
  Object.assign(b,L.validate(next));if(fresh)all=false;finish(fresh?'Ledger started':'Lease updated')
 })
}
let editId='', type, lastDefault;
function duplicate(){
 const b=active(),n=L.cents($('amount').value),d=$('date').value;
 const due=L.validDate(d)?b.entries.reduce((balance,e)=>e.id!==editId&&e.date<=d?balance+L.sign(e.kind)*e.amount:balance,b.opening):0;
 $('reuseBox').hidden=type!=='Rent'||!!editId;
 $('payDue').hidden=!!editId||type!=='Payment'||due<=0||due>999999999;
 $('payDue').textContent='Use balance as of this date · '+L.money(due);$('payDue').dataset.key=String(due);
 const hit=b.entries.find(e=>e.id!==editId && e.kind===type && (type==='Rent'?e.date.slice(0,7)===d.slice(0,7):e.amount===n&&e.date===d));
 const token=hit?type+d+n:'';
 if($('duplicate').dataset.token!==token){$('allow').checked=false;$('duplicate').dataset.token=token}
 $('duplicate').hidden=!hit;
 $('warning').textContent=type==='Rent'?'This month already has a rent charge.':'An entry with the same type, date and amount exists.';
}
function setKind(k,reset=true){
 type=k;const b=active(),month=$('date').value.slice(0,7)||b.month;
 pop.querySelectorAll('[data-kind]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.kind===k));
 if(reset&&!editId){
  const def=k==='Rent'?b.rent:0;
  if(!$('amount').value||L.cents($('amount').value)===lastDefault)$('amount').value=L.input(def);
  lastDefault=def;
  if(k==='Rent')$('date').value=L.due(month,b.day);
  else if($('date').value===L.due(month,b.day))$('date').value=month===current?L.now():month+'-01';
 }
 $('kindHint').textContent=({Rent:'Adds rent to the amount owed.',Payment:'Records cash received and reduces the balance.',Charge:'Adds a charge other than rent.',Credit:'Reduces the balance without recording a payment.'})[k];
 $('note').placeholder=({Rent:'Monthly rent',Payment:'Transfer or check reference',Charge:'What was charged?',Credit:'Reason for credit'})[k];
 duplicate();
}
function entry(kind='Payment',e=null){
 const b=active();editId=e?.id||'';type=e?.kind||kind;
 const date=e?.date||(type==='Rent'?L.due(b.month,b.day):b.month===current?L.now():b.month+'-01');
 lastDefault=e?.amount||(type==='Rent'?b.rent:0);
 modal(e?'Edit entry':'Add an entry','<div class="fields"><div class="entrytabs">'+L.kinds.map(k=>'<button type="button" data-kind="'+k+'">'+k+'</button>').join('')+'</div><span class="quiet" id="kindHint"></span>'+
 dollars('amount','Amount',lastDefault,true)+'<button type="button" data-a="settle" id="payDue" class="small plain" hidden></button>'+field('date','Date',date,'type="date" min="1910-01-01" max="2100-12-31" required')+
 field('note','Note (optional)',e?.note||'','maxlength="120"')+
 '<label class="tick" id="reuseBox" hidden><input id="reuse" type="checkbox" '+(!b.rent?'checked':'')+'>Use this rent and due day for future months</label>'+
 '<div id="duplicate" class="error" hidden><span id="warning"></span><label class="tick"><input type="checkbox" id="allow">Add this entry anyway</label></div></div>'+
 foot(e?'Save changes':'Save entry',e?btn('removeEntry','Delete entry','danger plain'):btn('cancel','Cancel','plain')),()=>{
  const n=amount('amount'),d=$('date').value;
  if(!n||!L.validDate(d))throw Error('Enter a valid date and an amount above zero.');
  if(d.slice(0,7)<b.start&&used(b))throw Error('Choose a date on or after '+L.monthName(b.start)+' or edit the first month in Lease details.');
  duplicate();if(!$('duplicate').hidden&&!$('allow').checked)throw Error('Check the existing entry before saving.');
  const item={id:editId||L.id(),kind:type,date:d,amount:n,note:$('note').value.trim()};
  const updated={...b,month:d.slice(0,7),entries:editId?b.entries.map(x=>x.id===editId?item:x):[...b.entries,item]};
  if(!used(b))updated.start=updated.month;
  if(!editId&&type==='Rent'&&$('reuse').checked){updated.rent=n;updated.day=Number(d.slice(8,10))}
  Object.assign(b,L.validate(updated));finish(e?'Entry updated':type+' recorded')
 });
 setKind(type,false);$('amount').select()
}
function confirmBox(title,desc,action,fn,danger=false){
 modal(title,'<p>'+esc(desc)+'</p>'+foot(action),fn);
 if(danger)pop.querySelector('[type="submit"]').className='danger'
}
function setMonth(m){
 const b=active();if(!L.validMonth(m)||m<b.start)return;
 b.month=m;all=false;finish('',remember)
}
function range(){
 const b=active();
 modal('Choose a period',field('month','Statement month',b.month,'type="month" min="'+b.start+'" max="2100-12" required')+
 '<p style="margin-top:10px">Opening balances include earlier entries. Downloads follow this view.</p>'+foot('View month',btn('full','All entries','plain')),()=>{
  if(!L.validMonth($('month').value)||$('month').value<b.start)throw Error('Choose a month within this ledger.');
  setMonth($('month').value)
 })
}
function library(){
 modal('My ledgers','<p>'+(remember?'Saved in this browser on this device.':'These ledgers last until you close or refresh this tab.')+'</p><div class="actions">'+btn('new','+ New ledger','primary')+btn('load','Open file')+btn('sample','Try example')+'</div><h3>Ledgers in this browser</h3>'+(books.length>3?'<input type="search" id="filter" placeholder="Find a property, tenant or unit" aria-label="Filter ledgers">':'')+
 books.map((b,i)=>'<button class="library-item" data-a="switch" data-key="'+i+'"><span>'+esc(name(b))+'<small>'+esc([b.tenant,L.monthName(b.month),b.entries.length+' entries'].filter(Boolean).join(' · '))+'</small></span>'+icon(i===idx?'check':'right')+'</button>').join('')+
 '<div class="actions">'+btn('saveAll','Back up all','plain small')+btn('store','Device settings','plain small')+btn('drop','Delete current','plain small danger')+'</div><h3>Blank templates</h3><div class="actions">'+btn('blankExcel',icon('sheet')+'Excel')+btn('blankPdf',icon('paper')+'PDF')+'</div>')
}
function device(){
 if(conflict)return modal('Device save paused','<p>Browser storage has changed or can’t be read. Back up this tab, then reload to see the latest saved ledgers.</p>'+btn('saveAll','Back up all','primary'));
 confirmBox(remember?'Turn off device saving?':'Remember my ledgers',remember?'This removes the saved ledgers from this browser. Your open ledgers will stay in this tab until you close it. Save a copy first.':'Only enable on a private device. Anyone with access to this browser profile could read saved names and balances. Clearing site data can erase them. Keep a separate backup.',remember?'Remove saved data':'Enable saving',()=>{
   if(remember){
    if(localStorage.getItem(key)!==snapshot)throw Error('Storage has changed. Back up this tab first.');
    localStorage.removeItem(key);snapshot=null;remember=false;dirty=true;finish('Device saving off',false)
   }else{
    remember=true;store();if(!remember)throw Error('Saving is unavailable. Use Save a copy instead.');
    finish('Device saving enabled',false)
   }
 },remember)
}
const actions={
 settle:n=>{$('amount').value=L.input(Number(n));duplicate();$('amount').focus()},
 cancel:()=>pop.close(),settings,range,store:device,library,
 sample(){demo=L.sample(current);all=false;finish('',false)},
 exitDemo(){demo=null;all=false;paint()},
 prev:()=>setMonth(L.shift(active().month,-1)),next:()=>setMonth(L.shift(active().month,1)),
 full(){all=true;finish('',false)},showAll(){all=!all;paint()},
 quick(){entry(!all&&!hasRent(active())?'Rent':'Payment')},payment:()=>entry(),rentEntry:()=>entry('Rent'),add:()=>entry(hasRent(active())||all?'Charge':'Payment'),
 edit:k=>entry(null,active().entries.find(e=>e.id===k)),
 removeEntry(){const b=active(),id=editId,e=b.entries.find(x=>x.id===id);confirmBox('Delete entry?',e.kind+' for '+L.money(e.amount)+' on '+L.displayDate(e.date)+'. Later balances will be recalculated.','Delete',()=>{b.entries=b.entries.filter(y=>y.id!==id);finish('Entry deleted')},true)},
 new(){if(books.length>=200)return toast('Back up and remove an unused ledger first.');if(used(books[idx])){books.push(L.blank());idx=books.length-1}all=false;finish('',remember);settings()},
 switch:k=>{idx=Number(k);all=false;finish('',remember)},
 drop(){confirmBox('Delete this ledger?',name(books[idx])+' and all its entries will be removed. Keep a backup if you might need them again.','Delete ledger',()=>{books.splice(idx,1);if(!books.length)books.push(L.blank());idx=0;all=false;finish('Ledger removed')},true)},
 save:()=>backup(false),saveAll:()=>backup(true),load(){pop.close();$('openfile').click()},
 excel:()=>exportFile('excel'),pdf:()=>exportFile('pdf'),blankExcel:()=>exportFile('excel',true),blankPdf:()=>exportFile('pdf',true)
};
function download(blob,file){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function backup(every){
 const raw=JSON.stringify({format:'acb-rent-ledger',version:1,books:every?books:[active()]});
 download(new Blob([raw],{type:'application/json'}),'Rent-ledger-'+(every?'backup-':'')+L.now()+'.json');
 if(!demo&&(every||books.length===1))dirty=false;
 pop.close();toast('Keep this file private. Use Open file to resume.')
}
$('openfile').onchange=async ev=>{
 const file=ev.target.files[0];ev.target.value='';if(!file)return;
 try{
  if(file.size>25000000)throw Error();
  const f=JSON.parse(await file.text());
  if(f.format!=='acb-rent-ledger'||f.version!==1||!Array.isArray(f.books)||!f.books.length||f.books.length>200)throw Error();
  const items=f.books.map(L.validate);
  const kept=books.filter(used);
  if(kept.length+items.length>200)throw Error();
  const clashed=items.some(b=>kept.some(x=>x.id===b.id));
  const add=()=>{demo=null;for(const b of items){if(kept.some(x=>x.id===b.id))b.id=L.id()}idx=kept.length;books=kept.concat(items);all=false;finish('File opened')};
  if(clashed)confirmBox('Open a separate copy?','This backup includes a ledger already open here. Your current entries will be preserved.','Open copy',add);else add()
 }catch{toast('Could not open this backup. Select a valid ACB ledger JSON file.')}
};
let pending=false;
async function exportFile(type,blank=false){
 if(pending)return;
 pending=true;pop.close();
 const b=blank?L.blank():active(),empty=blank||!used(b),r=L.report(b,all);
 const base='Rent-ledger-'+(empty?'template':all?'all-entries':b.month);
 try{
  toast('Preparing your file…');
  const data=await LedgerExports[type](b,r,empty);
  download(data,base+(type==='excel'?'.xlsx':'.pdf'));
  toast(empty?'Blank template downloaded':'Downloaded '+r.title)
 }catch(e){console.error(e);toast('Download failed. Save a ledger copy before trying again.')}
 finally{pending=false}
}
document.addEventListener('click',e=>{
 const act=e.target.closest('[data-a]'), kind=e.target.closest('[data-kind]');
 if(act&&!act.disabled)actions[act.dataset.a]?.(act.dataset.key);
 if(kind)setKind(kind.dataset.kind)
});
paint();
if(self!==top){
 const post=()=>parent.postMessage({type:'acb-rent-ledger-height',height:document.body.scrollHeight},'*');
 new ResizeObserver(post).observe(document.body);post()
}
})();

