/* Client-side downloads. Inputs are text or numbers, never Excel formulas. */
const LedgerExports=(()=>{
 const L=Ledger;
 async function excel(b,r,blank){
  const wb=new ExcelJS.Workbook();
  wb.creator='Advanced Collection Bureau';wb.calcProperties.fullCalcOnLoad=true;
  const sh=wb.addWorksheet('Rent ledger',{views:[{state:'frozen',ySplit:10,showGridLines:false}],pageSetup:{fitToPage:true,fitToWidth:1,fitToHeight:0,orientation:'landscape',paperSize:1,printTitlesRow:'1:10'}});
  sh.headerFooter.oddFooter='&LAdvanced Collection Bureau&RPage &P of &N';
  const navy='FF182F53',blue='FF244AC4',white='FFFFFFFF',ink='FF172E4F',mint='FF126F64',light='FFF2F6FD';
  const dollar='"$"#,##0.00;[Red]("$"#,##0.00);"$0.00"';
  sh.columns=[{width:18},{width:17},{width:35},{width:19},{width:19},{width:19},{width:21}];
  const start=11,end=10+Math.max(36,r.rows.length+24);
  function put(address,value,color=ink,bg=white,bold=false,size=11,align='left'){
    if(address.includes(':'))sh.mergeCells(address);
    const c=sh.getCell(address.split(':')[0]);
    c.value=value;c.font={name:'Calibri',size,bold,color:{argb:color}};
    c.fill={type:'pattern',pattern:'solid',fgColor:{argb:bg}};
    c.alignment={vertical:'middle',horizontal:align,indent:1,wrapText:true};
    return c
  }
  function cash(address,value,color=ink,bg=white,bold=false){
   const c=put(address,value,color,bg,bold,11,'right');c.numFmt=dollar;c.alignment={vertical:'middle',horizontal:'right',indent:1,shrinkToFit:true};return c
  }
  const formula=(formula,n)=>({formula,result:n/100});
  [38,26,30,30,9,24,32,8,27,26].forEach((v,i)=>sh.getRow(i+1).height=v);
  put('A1:D1','Rent ledger',white,navy,true,19);
  put('E1:G1','Advanced Collection Bureau',white,navy,true,12,'right');
  put('A2','Period',ink,light,true);put('B2:G2',blank?'':r.title,blue,light);
  put('A3','Property',ink,light,true);put('B3:E3',b.property,blue,light);put('F3','Unit',ink,light,true);put('G3',b.unit,blue,light);
  put('A4','Tenant',ink,light,true);put('B4:G4',b.tenant,blue,light);
  if(b.property.length>55)sh.getRow(3).height=48;
  [['A6:B6','Opening balance'],['C6','Total charges'],['D6','Payments'],['E6','Credits'],['F6:G6','Closing balance']].forEach(([key,label])=>put(key,label,white,navy,true,11,'right'));
  cash('A7:B7',r.open/100,blue,light,true);
  cash('C7',formula('ROUND(SUM(D11:D'+end+'),2)',r.charges),ink,light,true);
  cash('D7',formula('ROUND(SUM(E11:E'+end+'),2)',r.payments),mint,light,true);
  cash('E7',formula('ROUND(SUM(F11:F'+end+'),2)',r.credits),mint,light,true);
  cash('F7:G7',formula('ROUND(A7+C7-D7-E7,2)',r.close),white,blue,true);
  put('A9:G9','Edit blue cells in date order. Enter one positive amount per row. Parentheses indicate a credit balance. Keep the opening balance when adding months.',ink,white,false,10);
  ['Date','Entry','Note','Charge','Payment','Credit','Balance'].forEach((name,i)=>put('ABCDEFG'[i]+'10',name,white,navy,true,11,i>2?'right':'left'));
  for(let n=start;n<=end;n++){
    const v=r.rows[n-start],bg=n%2?white:'FFF4F7FB';
    sh.getRow(n).height=v?Math.max(25,16*Math.ceil(v.note.length/26)+8):25;
    const date=put('A'+n,v?new Date(v.date+'T00:00:00Z'):null,blue,bg);
    date.numFmt='mmm d, yyyy';
    const type=put('B'+n,v?.kind||null,blue,bg);
    type.dataValidation={type:'list',allowBlank:true,formulae:['"Rent,Charge,Payment,Credit"'],showErrorMessage:true,error:'Choose an entry from the list.'};
    put('C'+n,v?.note||null,blue,bg);
    for(const col of 'DEF'){
     const relevant=v&&(col==='D'?L.sign(v.kind)>0:col==='E'?v.kind==='Payment':v.kind==='Credit');
     const c=cash(col+n,relevant?v.amount/100:null,blue,bg);
     c.dataValidation={type:'custom',allowBlank:true,formulae:['AND(ISNUMBER('+col+n+'),'+col+n+'>0,ROUND('+col+n+',2)='+col+n+',COUNT($D'+n+':$F'+n+')=1)'],showErrorMessage:true,error:'Use one positive amount with up to two decimals on this row.'}
    }
    const expr='IF(COUNT(D'+n+':F'+n+')=0,"",ROUND($A$7+SUM($D$11:D'+n+')-SUM($E$11:E'+n+')-SUM($F$11:F'+n+'),2))';
    cash('G'+n,{formula:expr,result:v?v.balance/100:''},ink,bg,true);
  }
  sh.pageSetup.printArea='A1:G'+end;
  const bytes=await wb.xlsx.writeBuffer();
  return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 function pdf(b,r,blank){
  const doc=new jspdf.jsPDF({unit:'pt',format:'letter',compress:true,putOnlyUsedFonts:true});
  ['normal','bold'].forEach((style,n)=>{
    doc.addFileToVFS('Lato'+n+'.ttf',pdfFonts[n]);
    doc.addFont('Lato'+n+'.ttf','Lato',style)
  });
  const ink='#172d4f',muted='#50647d',brand='#2d4cc3',white='#ffffff',mint='#096e5b',line='#d9e3ef',paper='#f1f5fb';
  const box=(x,y,w,h,color)=>doc.setFillColor(color).rect(x,y,w,h,'F');
  const bar=(y,x=36,w=540)=>box(x,y,w,.65,line);
  const font=(size,bold)=>doc.setFont('Lato',bold?'bold':'normal').setFontSize(size);
  function write(t,x,y,size=10,bold=false,color=ink,width=539,align='left'){
   if(!t)return;
   font(size,bold);
   // Draw non-Latin names with the device font if Lato lacks the glyph.
   if(Array.from(t).some(c=>!doc.getFont().metadata.characterToGlyph(c.codePointAt(0)))){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const f=(bold?'bold ':'')+size*4+'px system-ui, sans-serif';
    ctx.font=f;canvas.width=Math.ceil(ctx.measureText(t).width)+8;canvas.height=size*6;ctx.font=f;ctx.fillStyle=color;
    ctx.fillText(t,1,size*4);const w=Math.min(width,canvas.width/4);
    doc.addImage(canvas,'PNG',align==='right'?x-w:x,y-size,w,canvas.height/4);return
   }
   const tw=doc.getTextWidth(t);if(tw>width)doc.setFontSize(size*width/tw);
   doc.setTextColor(color).text(t,x,y,{align})
  }
  const signed=n=>n<0?'('+L.money(-n)+')':L.money(n);
  doc.setProperties({title:'Rent ledger',author:'Advanced Collection Bureau'});
  let y=0;
  function header(first){
   box(36,33,25,4,brand);
   write('Rent ledger',36,68,25,true);write('Advanced Collection Bureau',576,49,11,true,ink,215,'right');
   write(blank?'Blank template':r.title,576,68,11,false,muted,245,'right');
   const info=[['Property',[b.property,b.unit?'Unit '+b.unit:''].filter(Boolean).join('  ·  ')],['Tenant',b.tenant]];
   if(blank)info.push(['Period','']);
   y=92;
   for(const [label,val] of info){
    write(label,36,y,10,true,muted);font(11,false);
    const lines=val?(Array.from(val).some(c=>c.codePointAt(0)>8192)?val.match(/.{1,40}/gu):doc.splitTextToSize(val,467)):[''];
    for(const t of lines){write(t,102,y,11,false,ink,469);y+=14}
    if(!val)bar(y-12,102,474);y+=6
   }
   y+=6;
   if(first&&!blank){
    const cells=[['Opening balance',signed(r.open)],['Charges',L.money(r.charges)],['Payments & credits',L.money(r.payments+r.credits)],[r.close<0?'Credit balance':'Balance due',L.money(Math.abs(r.close))]];
    cells.forEach(([k,v],i)=>{
      const x=36+i*135;box(x,y,135,58,i===3?brand:paper);
      write(k,x+11,y+19,9.5,false,i===3?white:muted,116);write(v,x+11,y+41,15,true,i===3?white:ink,113)
    });y+=80
   }else if(blank){write('Opening balance',36,y+8,10,true,muted);bar(y+10,132,138);y+=31}
   box(36,y,540,24,ink);
   ['Date','Entry and note','Charge','Paid / credit','Balance'].forEach((t,i)=>write(t,[44,117,386,477,568][i],y+16,9.5,true,white,86,i>=2?'right':'left'));
   y+=24
  }
  header(true);
  const list=blank?Array(16).fill(null):r.rows;
  if(!list.length){write('No transactions for this period.',44,y+24,11,false,muted);y+=44}
  for(const [i,e] of list.entries()){
   font(9.5,false);
   const lines=e?.note?(/[^\u0000-\u2000]/.test(e.note)?e.note.match(/.{1,16}/gu):doc.splitTextToSize(e.note,174)):[];
   const height=blank?28:26+12*lines.length;
   if(y+height>688){doc.addPage();header(false)}
   if(i%2)box(36,y,540,height,'#f7f9fc');
   if(e){
    write(L.displayDate(e.date),44,y+17,9.5,false,ink,69);
    write(e.kind,117,y+17,10,true);
    lines.forEach((l,j)=>write(l,117,y+29+12*j,9.5,false,muted,174));
    const ch=L.sign(e.kind)>0;
    write(L.money(e.amount),ch?386:477,y+17,10,false,ch?ink:mint,84,'right');
    write(signed(e.balance),568,y+17,10,true,ink,85,'right')
   }else for(const x of [111,297,393,484])box(x,y,.6,height,line);
   y+=height;bar(y)
  }
  if(y+55>728){doc.addPage();header(false)}
  if(blank){write('Closing balance',364,y+29,11,true);bar(y+31,452,124)}
  else{
   write('Payments  '+L.money(r.payments)+'     Credits  '+L.money(r.credits),36,y+24,10,true,muted,300);
   write(r.close<0?'Credit balance':'Balance due',354,y+24,11,true,ink,98);
   write(L.money(Math.abs(r.close)),572,y+24,13,true,brand,119,'right');
   write('Parentheses indicate a credit balance. Credits reduce the amount due without recording cash received.',36,y+45,9,false,muted)
  }
  const count=doc.getNumberOfPages();
  for(let n=1;n<=count;n++){
   doc.setPage(n);bar(743);
   write('Created with Advanced Collection Bureau   ·   advancedcb.com',36,760,8.5,false,muted);
   write(n+' / '+count,576,760,9,true,muted,70,'right')
  }
  return doc.output('blob')
 }
 return {excel,pdf}
})();

