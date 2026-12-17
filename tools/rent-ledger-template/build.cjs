// No network or packages needed. Usage: node build.cjs <portable.html>
const fs=require('node:fs'),path=require('node:path');
const bin=p=>fs.readFileSync(path.join(__dirname,p));
const read=p=>bin(p).toString('utf8');
const data=(type,p)=>'data:'+type+';base64,'+bin(p).toString('base64');
const fonts=['Regular','Bold'].map(w=>bin('vendor/Lato-'+w+'.ttf').toString('base64'));
fs.writeFileSync(path.join(__dirname,'fonts.js'),'const pdfFonts='+JSON.stringify(fonts)+';\n');
if(process.argv[2]){
 const html=read('index.html')
  .replace('<link rel="stylesheet" href="ledger.css">',()=>'<style>'+read('ledger.css').replace('vendor/outfit.woff2',data('font/woff2','vendor/outfit.woff2'))+'</style>')
  .replace('src="mark.webp"','src="'+data('image/webp','mark.webp')+'"')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+read(src).replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL=.*$/gm,'')+'\n</script>')
  .replace('</body>',()=>['Outfit','Lato','ExcelJS','jsPDF'].map(n=>'<!-- '+n+'\n'+read('vendor/'+n+'-LICENSE.txt').replace(/--/g,'- -')+' -->').join('\n')+'\n</body>');
 fs.writeFileSync(process.argv[2],html)
}
