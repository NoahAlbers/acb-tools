/* All arithmetic uses integer cents. Calendar dates never cross a time zone. */
const Ledger = (() => {
  const kinds = ['Rent','Charge','Payment','Credit'];
  const sign = kind => ['Payment','Credit'].includes(kind) ? -1 : 1;
  const id = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n=>n.toString(36)).join('');
  const pad = n=>String(n).padStart(2,'0');
  const local = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const now = () => local(new Date());
  function cents(raw, negative=false) {
    const s = String(raw).trim().replace(/^\$/,'');
    if(!/^-?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
    const [whole,frac=''] = s.replace(/^-|,/g,'').split('.');
    const n = (Number(whole)*100 + Number(frac.padEnd(2,'0'))) * (s[0]==='-'?-1:1);
    if (!Number.isSafeInteger(n) || Math.abs(n)>999999999 || (!negative && n<0)) return null;
    return n;
  }
  const money = n => (n<0?'−':'')+'$'+(Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const input = n => n===0?'':(n/100).toLocaleString('en-US',{maximumFractionDigits:2});
  const validMonth = m => typeof m==='string' && /^(19[1-9]\d|20\d\d|2100)-(0[1-9]|1[012])$/.test(m);
  const validDate = d => typeof d==='string' && validMonth(d.slice(0,7)) && /^\d{4}-\d\d-\d\d$/.test(d) && local(new Date(d+'T12:00:00'))===d;
  const displayDate = d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'});
  const monthName = m=>new Date(m+'-01T12:00:00').toLocaleDateString('en-US',{year:'numeric',month:'long'});
  const shift = (m,n)=>{const d=new Date(m+'-01T12:00:00');d.setMonth(d.getMonth()+n);return local(d).slice(0,7)};
  const due = (m,day)=>{const d=new Date(m+'-01T12:00:00');d.setMonth(d.getMonth()+1,0);return m+'-'+pad(Math.min(day,d.getDate()))};
  const blank = (month=now().slice(0,7))=>({id:id(),property:'',tenant:'',unit:'',rent:0,day:1,opening:0,start:month,month,entries:[]});
  const sample = month => ({...blank(month),property:'Willow Park Apartments',unit:'204',tenant:'Jordan Ellis',rent:140000,entries:[
    {id:id(),date:month+'-01',kind:'Rent',amount:140000,note:'Monthly rent'},
    {id:id(),date:month+'-03',kind:'Payment',amount:90000,note:'Online transfer'},
    {id:id(),date:month+'-06',kind:'Credit',amount:7500,note:'Maintenance credit'}
  ]});
  function report(b,all=false) {
    let open=b.opening,charges=0,payments=0,credits=0;
    const selected=[], seen=new Set();
    const list=b.entries.slice().sort((a,z)=>a.date.localeCompare(z.date));
    for (const e of list) {
      const month=e.date.slice(0,7);
      if(!all && month<b.month) {open+=sign(e.kind)*e.amount; continue}
      if(!all && month>b.month) break;
      if(e.kind==='Payment') payments+=e.amount;
      else if(e.kind==='Credit') credits+=e.amount;
      else charges+=e.amount;
      const fingerprint=e.date+'|'+e.kind+'|'+e.amount;
      selected.push({...e,duplicate:seen.has(fingerprint),balance:open+charges-payments-credits});
      seen.add(fingerprint);
    }
    const last=list.at(-1)?.date.slice(0,7)||b.start;
    return {open,charges,payments,credits,close:open+charges-payments-credits,rows:selected,
      title:all?monthName(b.start)+(last===b.start?'':' – '+monthName(last)):monthName(b.month),all};
  }
  function validate(b) {
    const text=(s,n)=>typeof s==='string' && s.length<=n && !/[\u0000-\u001f]/.test(s);
    const amt=x=>Number.isSafeInteger(x)&&Math.abs(x)<=999999999;
    const key=k=>typeof k==='string'&&/^[a-z0-9]{3,45}$/.test(k);
    if(!b || !key(b.id)|| !text(b.property,90)|| !text(b.unit,20)|| !text(b.tenant,80)|| !amt(b.opening)|| !amt(b.rent)|| b.rent<0||
       !Number.isInteger(b.day)||b.day<1||b.day>31||!validMonth(b.start)||!validMonth(b.month)||b.month<b.start||
       !Array.isArray(b.entries)||b.entries.length>5000 || b.entries.some(e=>!e||!key(e.id)|| !validDate(e.date)||e.date.slice(0,7)<b.start||
        !kinds.includes(e.kind)||!amt(e.amount)||e.amount<=0||!text(e.note,120)) ||
       new Set(b.entries.map(e=>e.id)).size!==b.entries.length) throw Error('Please use an unmodified ACB ledger file with up to 5,000 entries.');
    const {id,property,unit,tenant,opening,rent,day,start,month}=b;
    return {id,property,unit,tenant,opening,rent,day,start,month,entries:b.entries.map(({id,date,kind,amount,note})=>({id,date,kind,amount,note}))};
  }
  return {kinds,id,pad,now,cents,money,input,validMonth,validDate,monthName,displayDate,shift,due,blank,sample,report,sign,validate};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Ledger;

