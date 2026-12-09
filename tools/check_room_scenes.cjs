// Run against the self-contained file or pass the exact URL of a hosted build.
const assert=require('node:assert/strict');
const {start}=require('./browser.cjs');

async function main(){
 const app=await start(process.argv[2]?{url:process.argv[2]}:{});
 const run=fn=>app.ev('('+fn.toString()+')()');
 async function tap(selector){
  const pt=await app.ev(`(()=>{
   const button=document.querySelector(${JSON.stringify(selector)});
   const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   return document.elementFromPoint(x,y)===button?{x,y}:null
  })()`);
  assert.ok(pt,'Tap target not reachable: '+selector);
  await app.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
  await app.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 try{
  const result=await run(()=>{
   const check=(value,msg)=>{if(!value)throw Error(msg)};
   const roomSwitch=el('roomLightAction');
   const daylight=sun.intensity;
   for(let room=0;room<roomTable.length;room++){
    goToRoom(room);
    check(state.room===room&&!el('roomSceneAction').hidden,'Room action missing '+room);
    check(roomSwitch.textContent==='Выключить свет','Light leaking from another room '+room);
    roomSwitch.click();
    check(roomSwitch.textContent==='Включить свет','Light off '+room)
   }
   for(let room=0;room<roomTable.length;room++){
    goToRoom(room);check(roomSwitch.textContent==='Включить свет','Light memory '+room);roomSwitch.click()
   }
   const sets=[[4,'fit-dining-window','fit-dining-corner'],[5,'fit-living-window','fit-living-south-window'],[13,'fit-child-window']];
   const finish=()=>{for(let k=0;k<30;k++)RoomScenes.tick(.05)};
   for(const [room,...ids] of sets){
    goToRoom(room);
    const veils=ids.map(id=>BIM.byId.get(id).object.children.find(m=>m.material?.transparent));
    const controls=el('roomFabric').children;
    controls[0].click();finish();check(veils.every(veil=>veil.scale.x<.2),'Curtain opening '+room);
    controls[2].click();finish();check(sun.intensity<daylight*.5,'Blackout daylight '+room);
    setView('plan');
    check(el('roomSceneAction').hidden&&sun.intensity===daylight&&!scene.children.some(o=>o.isPointLight),'Plan must use its own lighting');
    setView('walk');goToRoom(room);check(sun.intensity<daylight*.5,'Shade memory '+room);
    controls[1].click();finish();check(sun.intensity===daylight&&veils.every(veil=>veil.scale.x===1),'Curtain reset '+room)
   }
   goToRoom(5);
   selectRecord(BIM.byId.get('fit-media'));
   check(!el('sceneObjectAction').hidden,'Inspect TV action');
   selectRecord(null);
   return {rooms:roomTable.length,curtains:sets.flatMap(s=>s.slice(1)).length}
  });
  const displays=await run(async()=>{
   let count=0;
   for(const [room,layout,id] of [[5,'open','fit-media'],[5,'guest','fit-media-divided'],[5,'nursery','fit-media-divided'],[9,'open','fit-master-tv'],[13,'open','fit-child-screen']]){
    setLayout(layout);goToRoom(room);
    const control=el('roomTvAction');
    if(control.hidden)throw Error('Missing TV '+room);
    control.click();
    const screen=BIM.byId.get(id).object.children.flatMap(m=>m.children).find(child=>child.userData.noPhysicalRender);
    if(!screen?.visible)throw Error('No visible display '+id);
    const ctx=screen.material.map.image.getContext('2d');
    for(let i=0;i<120;i++){
     if(ctx.getImageData(470,250,20,20).data.some((n,k)=>k%4<3&&n>40))break;
     if(i===119)throw Error('No album texture '+id);
     await new Promise(resolve=>setTimeout(resolve,80))
    }
    control.click();if(screen.visible)throw Error('TV still on '+id);
    count++
   }
   setLayout('open');goToRoom(5);
   return count
  });
  await app.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await app.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  await tap('#roomSceneAction');await tap('#roomLighting button:nth-child(2)');
  assert.ok(await app.ev("sun.intensity<.1&&el('roomPanel').getBoundingClientRect().bottom<=el('walkControls').getBoundingClientRect().top"));
  await tap('#roomLightAction');await tap('#roomFabric button:nth-child(3)');
  await tap('#roomTvAction');
  assert.ok(await app.ev("el('roomPanel').hidden&&el('roomTvAction').textContent==='Выключить ТВ'"));
  await app.ev("applyPhase('existing');setView('walk')");
  assert.ok(await app.ev("el('roomSceneAction').hidden&&el('roomPanel').hidden&&sun.intensity>1"));
  assert.deepEqual(app.errors,[]);
  console.log(JSON.stringify({...result,displays,mobile:'390x844',errors:app.errors}))
 }finally{app.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
