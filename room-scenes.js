'use strict';
// Visual previews during a walk. The daylight rig, exported BIM geometry and
// design photographs remain the reference state for plans and documents.
window.RoomScenes=(()=>{
 const T=THREE;
 const roomIndex=new Map(roomTable.map(([name],index)=>[name,index]));
 const roomOf=record=>roomIndex.get(record.room);
 const inWalk=()=>state.view==='walk'&&state.systems.has('interior')&&!state.xray;
 const style=document.createElement('style');
 style.textContent=[
  '#roomPanel{position:absolute;z-index:5;left:12px;top:auto;bottom:calc(20px + var(--walk-controls-height,34px));width:min(306px,calc(100% - 24px));padding:10px;border-radius:12px;max-height:calc(100% - var(--walk-controls-height,34px) - 36px);overflow:auto}',
  '#roomPanel header,#roomPanel .sceneRow{display:flex;align-items:center;gap:4px}',
  '#roomPanel header{justify-content:space-between;font-size:14px;padding-left:4px}',
  '#roomPanel header button{width:auto;border:0;background:transparent;font-size:20px;line-height:1;padding:3px 8px}',
  '#roomPanel button{margin-top:0}',
  '#roomPanel .sceneRow{margin-top:7px}',
  '#roomPanel .sceneRow button{flex:1;padding:5px 6px;min-height:34px;font-size:12px;white-space:nowrap}',
  '#roomPanel .sceneRow button[aria-pressed=true],#roomSceneAction[aria-expanded=true]{background:#294f3b;border-color:#294f3b;color:white}',
  '#roomPanel #roomLightAction{flex:1.75}',
  '#roomPanel #roomTvAction{width:100%;margin-top:7px;font-size:13px;min-height:34px}',
  '#roomPanel #sceneHint{display:block;color:#546459;font-size:11px;line-height:1.3;margin:8px 3px 2px}',
  '#sceneObjectAction{margin:4px 0 8px}',
  '@media(max-height:520px){#roomPanel{bottom:6px;right:6px;left:auto;max-height:calc(100% - 12px)}}'
 ].join('\n');
 document.head.append(style);
 const panel=document.createElement('section');panel.id='roomPanel';panel.className='floatingBox';
 panel.hidden=true;panel.setAttribute('aria-labelledby','sceneRoomName');
 panel.innerHTML='<header><b id="sceneRoomName"></b><button type="button" aria-label="Закрыть управление">×</button></header>'+
  '<div class="sceneRow" id="roomLighting" role="group" aria-label="Освещение"></div>'+
  '<div class="sceneRow" id="roomFabric" role="group" aria-label="Шторы"></div>'+
  '<small id="sceneHint"></small>';
 viewport.append(panel);
 const main=button('Свет и предметы',()=>showPanel(panel.hidden));
 main.id='roomSceneAction';main.className='floating';main.hidden=true;
 main.setAttribute('aria-controls',panel.id);main.setAttribute('aria-expanded','false');
 viewport.querySelector('.quick').append(main);
 const day=button('День',()=>setTime(false)),dusk=button('Вечер',()=>setTime(true));
 const light=button('',toggleLight);light.id='roomLightAction';
 day.title=dusk.title='Переключить время суток · N';
 light.title='Выключатель этой комнаты · L';
 el('roomLighting').append(day,dusk,light);
 const choices=['Раздвинуть','Тюль','Портьеры'].map((name,i)=>button(name,()=>drawCurtains(i)));
 el('roomFabric').append(...choices);
 const tv=button('Проект на ТВ',toggleTv);tv.id='roomTvAction';
 el('sceneHint').before(tv);
 const objectAction=button('',()=>{const id=state.selected;selectRecord(null);useObject(id)});
 objectAction.id='sceneObjectAction';objectAction.hidden=true;el('objApproach').after(objectAction);
 function showPanel(open){
  if(open){
   selectRecord(null);el('layerMenu').hidden=true;el('layersBtn').setAttribute('aria-expanded','false')
  }
  panel.hidden=!open;main.setAttribute('aria-expanded',String(open))
 }
 panel.querySelector('header button').onclick=()=>{showPanel(false);main.focus()};
 viewport.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&!main.contains(e.target))showPanel(false)
 });
 window.addEventListener('keydown',e=>{
  if(e.code==='Escape')showPanel(false);
  if(!inWalk()||state.tab!=='model'||state.room<0||document.querySelector('dialog[open]')||
     e.repeat||e.altKey||e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(e.code==='KeyL')toggleLight();
  if(e.code==='KeyN')setTime(!evening)
 });

 // Only fittings with a luminous surface use the room switch. Each dimmed
 // material is isolated from other rooms using the same shade or LED strip.
 const lighting=new Map(),dimmers=new Map(),environment=new Map();
 environment.set(paintedMaterial,paintedMaterial.envMapIntensity);
 for(const record of BIM.records){
  const room=roomOf(record);
  record.object.traverse(mesh=>{
   const mat=mesh.material;if(!mat||!mesh.isMesh)return;
   if(mat.envMapIntensity!==undefined)environment.set(mat,mat.envMapIntensity);
   if(room===undefined||!record.id.startsWith('fit-'))return;
   const glow=mat.blending===T.AdditiveBlending;
   if(!glow&&(!mat.emissive?.getHex()||mat.emissiveMap))return;
   if(!lighting.has(room))lighting.set(room,[]);
   if(!glow&&!dimmers.has(mat)){
    const dark=mat.clone();dark.emissiveIntensity=0;dark.color.multiplyScalar(.47);
    dimmers.set(mat,dark);environment.set(dark,dark.envMapIntensity)
   }
   lighting.get(room).push({record,mesh,mat,glow})
  })
 }
 const daylight={sky:scene.background.clone(),top:hemi.color.clone(),bottom:hemi.groundColor.clone(),
  sun:sun.intensity,hemi:hemi.intensity};
 const nightSky=new T.Color(0x293d5b),cool=new T.Color(0x96b2d8),nightFloor=new T.Color(0x72604b);
 const off=new Set();
 let evening=false,active=false;
 // A bounded number of indirect fills keeps the walking shader usable on phones.
 // Use the registered electrical plan for the centres, including the loggia.
 // The pantry has outlets only, so its switch is a preview of the possible light.
 const fills=[new T.PointLight(0xffd5a3,0,4.4,2),new T.PointLight(0xffddb4,0,3.8,2)];
 const sourcePoints=[
  ['L-T09'],['L-T10'],['L-P02'],['E-PANTRY1','E-PANTRY2'],['L-T06','L-P01'],['L-T03','L-T02'],
  ['L-T12'],['L-T14'],['fit-sauna-benches'],['L-T13','L-P06'],['L-P08'],['L-P07'],['L-P04'],['L-T11','L-P05']
 ].map(ids=>ids.map(id=>BIM.byId.get(id).center.clone()));
 function setDaylight(){
  const night=active&&evening,shade=active?Math.max(fabrics.get(state.room)?.amount||0,0):0;
  hemi.intensity=night?.29:daylight.hemi*(1-shade*.36);
  sun.intensity=night?.075:daylight.sun*(1-shade*.78)
 }
 function applyLighting(){
  const night=active&&evening;
  scene.background.copy(night?nightSky:daylight.sky);
  hemi.color.copy(night?cool:daylight.top);hemi.groundColor.copy(night?nightFloor:daylight.bottom);
  setDaylight();
  for(const [mat,intensity] of environment)mat.envMapIntensity=night?intensity*.15:intensity;
  for(const [room,lamps] of lighting){
   const on=!active||!off.has(room);
   for(const {mesh,mat,glow} of lamps){
    if(glow)mesh.visible=on;
    else mesh.material=on?mat:dimmers.get(mat)
   }
  }
  const sources=[];
  if(active)for(const [room,points] of sourcePoints.entries()){
   if(roomTable[room][1]!==state.floor||off.has(room))continue;
   for(const {x,z} of points){
    const distance=Math.hypot(x-(player.x-450)*unit,z-(player.z-550)*unit);
    sources.push({room,x,z,rank:distance+(state.room===room?0:6)})
   }
  }
  sources.sort((a,b)=>a.rank-b.rank);
  fills.forEach((lamp,i)=>{
   const source=sources[i];
   if(!active){lamp.removeFromParent();return}
   if(!lamp.parent)scene.add(lamp);
   lamp.intensity=source?(night?6.6:1.85):0;
   if(source){
    lamp.position.set(source.x,state.floor*upper+2.28,source.z);
    lamp.distance=roomTable[source.room][2]>10?4.7:3.05
   }
  });
  needsFrame=true
 }
 function setTime(dark){evening=dark;applyLighting();syncPanel()}
 function toggleLight(){
  if(!active||state.room<0)return;
  if(off.has(state.room))off.delete(state.room);else off.add(state.room);
  applyLighting();syncPanel()
 }

 // Curtain panels are batched by fabric. Keep the outside edges fixed to
 // their track and extend the two pleated leaves independently to the centre.
 const fabrics=new Map(),curtains=new Map();
 for(const id of ['fit-dining-window','fit-dining-corner','fit-living-window','fit-living-south-window','fit-child-window']){
  const record=BIM.byId.get(id);if(!record)continue;
  const veil=record.object.children.find(m=>m.material?.transparent);
  const cloth=record.object.children.find(m=>m.geometry?.attributes.position.count>400&&!m.material?.transparent);
  if(!veil||!cloth)continue;
  const room=roomOf(record);
  if(!fabrics.has(room))fabrics.set(room,{panels:[],mode:1,amount:0,target:0});
  const group=fabrics.get(room);
  const pos=cloth.geometry.attributes.position,rest=pos.array.slice();
  const sides=[[],[]];
  for(let i=0;i<pos.count;i++)sides[Number(pos.getX(i)>0)].push(Math.abs(pos.getX(i)));
  const edges=sides.map(side=>[Math.min(...side),Math.max(...side)]);
  veil.geometry.computeBoundingBox();
  group.panels.push({record,veil,cloth,rest,edges,veilEdge:veil.geometry.boundingBox.max.x});
  curtains.set(id,group)
 }
 function poseCurtains(group,value){
  for(const {veil,cloth,rest,edges,veilEdge} of group.panels){
   veil.scale.x=1+.88*Math.min(value,0);veil.position.x=veilEdge*(1-veil.scale.x);
   const pos=cloth.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const x=rest[i*3],[inner,outer]=edges[Number(x>0)];
    const extension=(outer-Math.abs(x))/(outer-inner);
    const reach=value<0?(outer-inner)*.58:inner+.012;
    pos.setX(i,x-Math.sign(x)*value*extension*reach)
   }
   pos.needsUpdate=true;cloth.geometry.computeVertexNormals();cloth.geometry.computeBoundingSphere()
  }
  needsFrame=true
 }
 function drawCurtains(mode){
  const group=fabrics.get(state.room);if(!group)return;
  const here=new T.Vector3((player.x-450)*unit,player.feet+player.eye,(player.z-550)*unit);
  const points=group.panels.map(p=>p.record.center);
  const closest=points.sort((a,b)=>a.distanceToSquared(here)-b.distanceToSquared(here))[0];
  if(!points.some(point=>Math.cos(yawTo(point)-player.yaw)>.76))lookAt(closest);
  group.mode=mode;group.target=mode-1;syncPanel();needsFrame=true
 }
 function tick(dt){
  if(!active)return;
  for(const group of fabrics.values()){
   if(group.amount===group.target)continue;
   const delta=group.target-group.amount,step=dt*1.65;
   group.amount=matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(delta)<=step?
    group.target:group.amount+Math.sign(delta)*step;
   poseCurtains(group,group.amount);setDaylight()
  }
 }

 // The display is a temporary plane immediately in front of the black glass.
 // Its image comes from the owner's actual design album, including each layout.
 const televisions=new Map(),tvOn=new Set(),pictures=new Map();
 for(const id of ['fit-media','fit-media-divided','fit-master-tv','fit-child-screen']){
  const record=BIM.byId.get(id);if(!record)continue;
  const screen=record.object.children.find(m=>m.material?.color?.getHex()===0x222420);
  if(!screen)continue;
  screen.geometry.computeBoundingBox();
  const box=screen.geometry.boundingBox,centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
  centre.z=box.max.z+.0005;
  televisions.set(id,{record,screen,centre,size,display:null,page:0})
 }
 function currentTv(){
  return [...televisions.values()].find(item=>roomOf(item.record)===state.room&&item.record.object.visible)
 }
 function pageFor(room){
  if(room===9)return 98;
  if(room===13)return 116;
  return {open:67,guest:69,nursery:72}[state.layout]
 }
 function tvMaterial(page){
  if(pictures.has(page))return pictures.get(page);
  const image=new Image(),surface=document.createElement('canvas');
  surface.width=960;surface.height=540;
  const ctx=surface.getContext('2d');ctx.fillStyle='#151a1a';ctx.fillRect(0,0,960,540);
  const texture=new T.CanvasTexture(surface);texture.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map:texture});
  pictures.set(page,material);
  image.onload=()=>{
   const [x,y,w,h]=page===116?[.194,.061,.648,.687]:[0,0,1,1];
   const sx=x*image.width,sy=y*image.height,sw=w*image.width,sh=h*image.height;
   const scale=Math.min(960/sw,540/sh),dw=sw*scale,dh=sh*scale;
   ctx.drawImage(image,sx,sy,sw,sh,(960-dw)/2,(540-dh)/2,dw,dh);
   texture.needsUpdate=true;needsFrame=true
  };
  image.onerror=()=>{
   pictures.delete(page);notify('Не удалось загрузить вид из альбома. Попробуйте ещё раз.');
   for(const set of televisions.values())if(set.page===page){
    tvOn.delete(roomOf(set.record));set.page=0;if(set.display)set.display.visible=false
   }
   syncPanel()
  };
  image.src=window.ASSETS[page===116?'assets/sheets/116.webp':'assets/references/'+page+'.jpg'];
  return material
 }
 function updateTv(){
  for(const set of televisions.values()){
   const room=roomOf(set.record),page=pageFor(room);
   if(!active||!set.record.object.visible||!tvOn.has(room)){
    if(set.display)set.display.visible=false;
    continue
   }
   if(!set.display){
    const plane=new T.PlaneGeometry(set.size.x-.006,set.size.y-.006);
    set.display=new T.Mesh(plane,tvMaterial(page));set.display.position.copy(set.centre);
    set.display.userData.noPhysicalRender=true;set.screen.add(set.display)
   }
   if(set.page!==page)set.display.material=tvMaterial(page);
   set.display.visible=true;set.page=page
  }
  needsFrame=true
 }
 function yawTo(point){return Math.atan2((player.x-450)*unit-point.x,(player.z-550)*unit-point.z)}
 function lookAt(point){
  const dx=(player.x-450)*unit-point.x,dz=(player.z-550)*unit-point.z;
  player.yaw=yawTo(point);
  player.pitch=T.MathUtils.clamp(Math.atan2(point.y-player.feet-player.eye,Math.hypot(dx,dz)),-1.28,1.28)
 }
 function toggleTv(){
  const current=currentTv();if(!current)return;
  if(tvOn.has(state.room))tvOn.delete(state.room);
  else{
   tvOn.add(state.room);showPanel(false);
   lookAt(current.screen.localToWorld(current.centre.clone()));
   notify('На ТВ — вид из альбома, страница '+pageFor(state.room)+'.')
  }
  updateTv();syncPanel()
 }
 function syncInspector(){
  const id=state.selected,record=BIM.byId.get(id);
  objectAction.hidden=true;
  if(!inWalk()||!record||roomOf(record)!==state.room)return;
  if(televisions.has(id))objectAction.textContent=tvOn.has(state.room)?'Выключить ТВ':'Показать проект на ТВ';
  else if(curtains.has(id))objectAction.textContent='Управлять шторами';
  else if(lighting.get(state.room)?.some(l=>l.record===record))objectAction.textContent=off.has(state.room)?'Включить свет':'Выключить свет';
  else return;
  objectAction.hidden=false
 }
 function useObject(id){
  if(televisions.has(id))toggleTv();
  else if(curtains.has(id))showPanel(true);
  else toggleLight()
 }
 function syncPanel(){
  const room=state.room;
  main.hidden=!active||room<0;
  if(main.hidden)showPanel(false);
  el('sceneRoomName').textContent=roomTable[room]?.[0]||'Лестница';
  day.setAttribute('aria-pressed',String(!evening));dusk.setAttribute('aria-pressed',String(evening));
  light.textContent=off.has(room)?'Включить свет':'Выключить свет';
  el('sceneHint').textContent=room===3?'Свет в кладовой показан условно по двум электровыводам.':
   'Яркость показана условно. Расстановка приборов — на страницах 35–36 PDF.';
  const group=fabrics.get(room);
  el('roomFabric').hidden=!group;
  choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(group?.mode===i)));
  tv.hidden=!currentTv();tv.textContent=tvOn.has(room)?'Выключить ТВ':'Показать проект на ТВ';
  syncInspector()
 }
 function sync(){
  const walk=inWalk();
  if(active&&!walk)for(const group of fabrics.values())if(group.amount!==0)poseCurtains(group,0);
  if(!active&&walk)for(const group of fabrics.values())if(group.amount!==0)poseCurtains(group,group.amount);
  active=walk;applyLighting();updateTv();syncPanel()
 }
 return {sync,syncInspector,tick}
})();
