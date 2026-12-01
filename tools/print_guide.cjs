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
  const {data}=await app.send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
  fs.writeFileSync(path.join(folder,'Порядок ремонта.pdf'),Buffer.from(data,'base64'));
  console.log(await app.ev("({chapters:document.querySelectorAll('section.sheet').length,stages:document.querySelectorAll('.stage').length,figures:document.images.length})"));
 }finally{app.close()}
})().catch(err=>{console.error(err);process.exit(1)});
