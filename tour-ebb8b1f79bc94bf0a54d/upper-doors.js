// Upper-floor infills. Axes use the mounting drawing, PDF 09. The door
// schedules (11–12) give the ordered leaf dimensions; 16 shows the swings.
(()=>{
 'use strict';
 const levelHeight=height-upper,op=number=>openings[1].find(row=>row[4]===number);
 const paint=new THREE.MeshStandardMaterial({name:'Дверь под покраску',color:0xe5dfd4,roughness:.65});
 const frame=new THREE.MeshStandardMaterial({name:'Профиль ПР-5 · RAL 9003',color:0xe3e1d9,roughness:.42,metalness:.26});
 const metal=new THREE.MeshStandardMaterial({name:'Тёмная дверная фурнитура',color:0x413b36,roughness:.34,metalness:.64});
 const glass=new THREE.MeshPhysicalMaterial({name:'Рифлёное стекло гардеробной',color:0xbcbeba,roughness:.47,transparent:true,opacity:.50,depthWrite:false,side:THREE.DoubleSide});
 const ribs=document.createElement('canvas');ribs.width=128;ribs.height=2;
 const ink=ribs.getContext('2d');
 for(let x=0;x<ribs.width;x++){
  const grey=Math.round(218+31*Math.cos(x*Math.PI/4));ink.fillStyle=`rgb(${grey},${grey},${grey})`;ink.fillRect(x,0,1,2);
 }
 glass.map=new THREE.CanvasTexture(ribs);glass.map.colorSpace=THREE.SRGBColorSpace;
 glass.map.wrapS=THREE.RepeatWrapping;glass.map.repeat.set(3,1);

 function part(group,x,y,z,w,h,d,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;group.add(mesh);
 }
 // Local +X follows the open leaf from the hinge or the parked leading edge.
 function panel(x,z,rotation,w,h,type,bottom=.012){
  const group=new THREE.Group();group.position.set((x-450)*unit,upper,(z-550)*unit);group.rotation.y=rotation;
  if(type==='glass'||type==='fixed'){
   const rim=.025;
   part(group,w/2,bottom+h/2,0,w-rim*2,h-rim*2,.011,glass);
   for(const px of [rim/2,w-rim/2])part(group,px,bottom+h/2,0,rim,h,.025,frame);
   for(const y of [bottom+rim/2,bottom+h-.50,bottom+h-rim/2])part(group,w/2,y,0,w-rim*2,rim,.026,frame);
  }else part(group,w/2,bottom+h/2,0,w,h,.040,paint);
  if(type==='fixed')return group;
  for(const sign of [-1,1]){
   const px=w-.065;
   if(type==='swing'){
    part(group,px,1.02,sign*.022,.043,.043,.006,metal);
    part(group,px,1.02,sign*.041,.016,.018,.039,metal);
    part(group,px-.043,1.02,sign*.063,.104,.017,.016,metal);
   }else part(group,px,1.03,sign*(type==='glass'?.016:.021),.020,.14,.006,metal);
  }
  return group;
 }
 // Keep the existing BIM IDs and owner notes when refining the lengths of
 // an early traced jamb or lintel. Collision bounds use the same end points.
 function setSpan(record,axis,a,b){
  const mesh=record.object.children[0],sizes=mesh.geometry.parameters,length=(b-a)*unit;
  mesh.geometry.dispose();mesh.geometry=new THREE.BoxGeometry(axis==='x'?length:sizes.width,sizes.height,axis==='z'?length:sizes.depth);
  mesh.position[axis]=((a+b)/2-(axis==='x'?450:550))*unit;
 }
 function jamb(id,axis,a,b){
  const r=BIM.byId.get(id),w=bounds.find(item=>item.id===id);
  if(axis==='x'){w.a=a;w.c=b}else{w.b=a;w.d=b}
  setSpan(r,axis,a,b);r.lengthModel=((b-a)*unit).toFixed(2);
 }
 function aperture(number,header,axis,a,b){
  const row=op(number),i=axis==='x'?0:1;row[i]=a;row[i+2]=b;setSpan(BIM.byId.get(header),axis,a,b);
 }
 const wardrobeStart=122+.680/unit,wardrobeEnd=wardrobeStart+.750/unit;
 aperture(5,'AR-098','z',wardrobeStart,wardrobeEnd);
 const masterDoorEnd=665,masterDoorStart=masterDoorEnd-.800/unit;
 jamb('AR-080','z',591,masterDoorStart);aperture(8,'AR-099','z',masterDoorStart,masterDoorEnd);
 // 905 mm from the west wall to the 750 mm opening on sheet 09.
 const dressingStart=156+.905/unit,dressingEnd=dressingStart+.750/unit;
 jamb('AR-088','x',156,dressingStart);jamb('AR-089','x',dressingEnd,375);aperture(10,'AR-102','x',dressingStart,dressingEnd);

 for(const [id,a,b] of [['AR-076',128,wardrobeStart],['AR-077',wardrobeEnd,284]]){
  const record=BIM.byId.get(id),w=bounds.find(item=>item.id===id);
  record.object.children[0].geometry.dispose();record.object.clear();
  record.object.add(panel(666,a,-Math.PI/2,(b-a)*unit,levelHeight-.010,'fixed',.005));
  w.a=666-.013/unit;w.c=666+.013/unit;w.b=a;w.d=b;
  Object.assign(record,{name:'Неподвижная секция у ПР-5',room:'Детская спальня',ifcClass:'IfcWindow',
   pages:[9,11,16,118],source:'Монтажный узел ПР-5 на PDF 09, ведомость 11, план 16, вид 118',lengthModel:((b-a)*unit).toFixed(2),
   note:'Тонкая секция фронта гардеробной. На визуализации видно рифлёное стекло. Направление рифления, профиль и образец цвета согласовать с изготовителем.'});
 }
 function install(number,room,leaf,track,pages,note){
  const group=new THREE.Group();group.add(leaf);if(track)group.add(track);
  const sliding=!!track,type=sliding?'раздвижная':'распашная',id='AR-DOOR-PR'+number;
  BIM.add({id,name:'ПР-'+number+' · '+type+' дверь',room,level:1,system:'finishes',stage:'finishes',ifcClass:'IfcDoor',object:group,pages,
   source:'Монтажный план 09, ведомость '+(number===5?'11':'12')+', план мебели 16',status:'Размеры по альбому, высоту уточнить',note});
  // The overhead track does not obstruct a walking camera below it.
  const extent=new THREE.Box3().setFromObject(leaf);
  bounds.push({a:450+extent.min.x/unit,c:450+extent.max.x/unit,b:550+extent.min.z/unit,d:550+extent.max.z/unit,f:1,g:0,id});
 }
 const swingHeight=Math.min(2.820,levelHeight-.025);
 const spanNote=' Номинальная высота полотна 2820 мм, проёма 2900 мм. В модели чистая высота этажа 2820 мм, зазоры условны.';
 for(const door of [
  {n:6,room:'Детская спальня',x:638-.032/unit,z:371-4.5-.022/unit,rot:Math.PI/2,w:.720,pages:[9,12,16,112,118],
   text:'Проём 800 мм, полотно 720 мм. Петли у восточного откоса, дверь открыта в детскую.'},
  {n:8,room:'Мастер-спальня',x:495-4.5-.022/unit,z:masterDoorStart+.028/unit,rot:Math.PI,w:.820,pages:[9,12,16,95,98],
   text:'Петли у северного откоса, дверь открыта в спальню. На монтаже проём 800 мм, по ведомости 900 мм и полотно 820 мм. Согласовать коробку и ширину до заказа.'},
  {n:9,room:'Ванная',x:632-4.5-.022/unit,z:666-.032/unit,rot:Math.PI,w:.620,pages:[9,12,16,88,91],
   text:'Проём 700 мм, полотно 620 мм. Петли у южного откоса, дверь открывается из ванной в холл.'},
  {n:11,room:'Душевая',x:425-.032/unit,z:860-4.5-.022/unit,rot:Math.PI/2,w:.620,pages:[9,12,16,102,104],
   text:'Проём 700 мм, полотно 620 мм. По дуге на планах 09 и 16 дверь из душевой открыта в мастер-спальню, петли у восточного откоса. В ведомости указано внутреннее открывание; сторону проверить до заказа.'}
 ])install(door.n,door.room,panel(door.x,door.z,door.rot,door.w,swingHeight,'swing'),null,door.pages,door.text+spanNote);

 function rail(x,z,angle,length){
  const r=new THREE.Group();r.position.set((x-450)*unit,upper,(z-550)*unit);r.rotation.y=angle;
  part(r,length/2,levelHeight-.052,0,length,.100,.046,frame);return r;
 }
 const slideHeight=Math.min(2.890,levelHeight-.120);
 const slideNote=' Номинальная высота полотна 2890 мм, проёма 2900 мм. Высота направляющей по примечанию 100 мм. При условной высоте этажа 2820 мм в модели полотно укорочено. Вертикальный узел требует обмера.';
 const childX=666+.034/unit,childZ=128;
 install(5,'Детская спальня',panel(childX,childZ,-Math.PI/2,.850,slideHeight,'glass'),
  rail(childX,childZ,-Math.PI/2,(wardrobeEnd-childZ)*unit),[9,11,16,114,118],
  'Стеклянное полотно 850 мм, проём 750 мм. По плану створка сдвигается к северной стене вдоль неподвижного стекла. С учётом откоса и парковки фактический проход требует проверки. В ведомости указан RAL 9003, вид 118 показывает тёмные вставки.'+slideNote);
 const slideZ=860-4.5-.030/unit,slideX=dressingStart-.700/unit;
 install(10,'Гардеробная спальни',panel(slideX,slideZ,0,.700,slideHeight,'solid'),
  rail(slideX,slideZ,0,(dressingEnd-slideX)*unit),[9,12,16,106,108],
  'Полотно 700 мм в цвет стены. На плане показан откат к западу со стороны спальни. На листе 09 проём 750 мм, в ведомости 12 — 600 мм. Закрытое перекрытие проёма и монтажный узел согласовать до изготовления.'+slideNote);
})();
