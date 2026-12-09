const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {start,dir}=require('./browser.cjs');
const folder=path.resolve(dir,'..','04 Проверка проекта и организация ремонта');
(async()=>{
 const app=await start({url:pathToFileURL(path.join(folder,'Порядок ремонта.html')).href,
                       ready:"document.readyState==='complete'&&!!document.getElementById('takeover')"});
 try{
  await app.ev('Promise.all([...document.images].map(im=>im.decode()))');
  await app.ev('document.fonts.ready.then(()=>true)');
  if(process.env.NASTROENIE_SITE_URL){
   const base=new URL(process.env.NASTROENIE_SITE_URL).href;
   await app.ev(`(()=>{
    const tour=${JSON.stringify(base)},guide=new URL('guide/',tour);
    for(const a of document.querySelectorAll('a')){
     if(a.id==='tour'||a.hasAttribute('data-tour'))a.href=tour+a.search;
     else if(a.id==='opening'||a.hasAttribute('data-opening'))a.href=new URL('opening/',guide);
     else if(a.protocol==='file:'&&!a.hash)a.href=new URL(a.getAttribute('href'),guide)
    }
   })()`);
  }
  const {data}=await app.send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
  fs.writeFileSync(path.join(folder,'Порядок ремонта.pdf'),Buffer.from(data,'base64'));
  console.log(await app.ev("({chapters:document.querySelectorAll('section.sheet').length,stages:document.querySelectorAll('.stage').length,figures:document.images.length})"));
 }finally{app.close()}
})().catch(err=>{console.error(err);process.exit(1)});
