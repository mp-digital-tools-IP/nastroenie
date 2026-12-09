const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {start}=require('./browser.cjs');
const file=pathToFileURL(path.resolve(__dirname,'../../06 Смета и запуск ремонта/Ремонт по этапам.html')).href;
(async()=>{const a=await start({url:process.argv[2]||file,ready:"!!document.querySelector('#nav-start')"}),v=a.ev;try{
 const before=await v("({n:D.rows.length,active:total().active.length,no:total().no.length,base:total().sum,final:total().final,cat:total().cat,basis:total().basis,variants:Object.fromEntries(Object.keys(layouts).map(k=>[k,total(k).sum])),window:Object.fromEntries(Object.keys(windowsList).map(k=>[k,total('open',k).sum-total().sum])),checks:checksN})");console.log(JSON.stringify(before));assert.equal(before.n,205);assert.equal(before.no,4);assert.equal(Math.round(before.window.a),579596);assert.equal(Math.round(before.window.i),857849);
 await a.shot('plan_desktop');
 await v("document.getElementById('c00-0').click();setMode('layout','guest');setMode('windows','a')");
 assert.equal(await v("progress('00')===1 && total().active.some(r=>r.id==='Ф06') && !total().active.some(r=>r.id==='Ф07')"),true);
 for(const width of [320,390,768,1280]){
 await a.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<600});
 for(const page of ['start','cost','plan','crew','data']){const w=await v("go('"+page+"');document.documentElement.scrollWidth");assert.ok(w<=width+1,page+' overflow '+w+' at '+width);if(width===390)await a.shot('plan_'+page)}
 }
 await v("setMode('layout','open');setMode('windows','d');go('cost');filterBy('q','М48');editRow('М48');$('ev').value='0';$('rf').requestSubmit()");
 assert.ok(Math.abs((await v("total().sum"))-before.base+392000)<.02);
 await v("editRow('М48');$('ev').value='8000';$('eq').value='10';$('rf').requestSubmit()");
 assert.equal(await v("total().active.find(r=>r.id==='М48').sum"),40000);
 await v("fromCrew('01');bidUpdate('01-0','name','Бригада № 1');bidUpdate('01-0','mat','300');bidUpdate('01-0','work','200');bidUpdate('01-0','extra','0');assign(0)");
 assert.ok(await v("$('bid0').textContent.includes('500') && S.tasks['01'].who==='Бригада № 1'"));
 await v("go('plan');$('c01-0').click();go('cost');editRow('М02');$('ev').value='9999';$('rf').requestSubmit()");
 assert.equal(await v("total().no.length"),3);
 await a.send('Page.reload'); await new Promise(r=>setTimeout(r,1400));
 assert.ok(await v("S.tasks['01'].who==='Бригада № 1' && S.checks['00-0'] && S.checks['01-0'] && S.rows['М02'].v===9999 && total().no.length===3"));
 assert.ok(await v("JSON.parse(JSON.stringify(readState(S))).rows['М48'].v===8000"));
 await v("go('cost');editRow('М48');$('undo').click()");assert.equal(await v("total().active.find(r=>r.id==='М48').sum"),392000);
 assert.equal(a.errors.length,0);console.log('PASS 5 pages × 4 viewports, glazing, layouts, price/volume, missing price, reset, acceptance, bids, persistence, backup.');
 }finally{a.close()}})().catch(e=>{console.error(e);process.exit(1)})
