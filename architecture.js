// Coordinates use the mounting plans 08–09 at a drawing width of 1600 pixels.
const unit=4.36/334, upper=2.88, height=5.70;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(64,1,.04,80);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.domElement.id='world';renderer.domElement.tabIndex=0;
document.getElementById('viewport').prepend(renderer.domElement);
const hemi=new THREE.HemisphereLight(0xfff7eb,0xa89686,1.27);
const sun=new THREE.DirectionalLight(0xfff2de,1.13);
sun.position.set(-6,7,-4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-8,right:8,top:9,bottom:-9,near:.1,far:28});sun.shadow.normalBias=.015;
scene.add(hemi,sun);scene.background=new THREE.Color(0xe4e5dc);
const groups=[0,1,2].map(()=>{const g=new THREE.Group();scene.add(g);return g});
const materials=new Map(),bounds=[],floors=[[],[]];
const BIM=window.BIM={
 records:[],byId:new Map(),
 add(record){
  if(!record.id||!record.object||this.byId.has(record.id))throw new Error('Повтор или неполная карточка: '+record.id);
  record.level=Number(record.level);record.object.name=record.id;
  record.object.userData.bimId=record.id;
  if(!record.object.parent)scene.add(record.object);
  this.records.push(record);this.byId.set(record.id,record);return record;
 }
};
function box(x,z,X,Z,y,h,color,g=0){
 const key=String(color);
 if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.87}));
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.012,(X-x)*unit),h,Math.max(.012,(Z-z)*unit)),materials.get(key));
 mesh.position.set(((x+X)/2-450)*unit,y+h/2,((z+Z)/2-550)*unit);
 mesh.receiveShadow=true;groups[g].add(mesh);return mesh;
}
const roomTable=[
 ['Прихожая',0,3.56,711,707,600,620],['Гардеробная у входа',0,2.19,713,803,710,880],
 ['Санузел',0,3.11,635,778,521,750],['Кладовая',0,4.79,704,261,709,128],
 ['Кухня-столовая',0,27.03,422,719,270,965],['Гостиная',0,22.85,530,549,515,180],
 ['Холл',1,10.71,548,481,648,380],['Ванная',1,5.85,656,631,701,839],
 ['Парная',1,3.20,605,778,525,708],['Мастер-спальня',1,14.75,431,695,210,728],
 ['Душевая',1,2.54,372,884,463,958],['Гардеробная спальни',1,3.91,246,927,172,960],
 ['Лоджия',1,5.18,289,507,308,370],['Детская спальня',1,15.23,550,315,478,172]
];
let elementCounter=0;
function archRecord(parts, data){
 const group=new THREE.Group();parts.forEach(m=>group.add(m));
 return BIM.add({id:'AR-'+String(++elementCounter).padStart(3,'0'),room:'',...data,object:group});
}
function segment(x,z,X,Z,f,g=0,t=12,type='wall',spec={}){
 const base=f*upper,H=f?height-upper:upper;
 const a=Math.min(x,X)-(x===X?t/2:0),b=Math.min(z,Z)-(z===Z?t/2:0),c=Math.max(x,X)+(x===X?t/2:0),d=Math.max(z,Z)+(z===Z?t/2:0);
 const parts=[], part=(...args)=>{const m=box(...args);parts.push(m);return m};
 if(type==='window'){
  const sill=spec.sill??(f?.88:.04),top=spec.top??(f?2.48:2.49);
  if(sill>.001)part(a,b,c,d,base,sill,0xbab8ad);
  part(a,b,c,d,base+top,H-top,0xbab8ad);
  for(const k of [0,.5,1]){
   const px=x+(X-x)*k,pz=z+(Z-z)*k;part(px-1.7,pz-1.7,px+1.7,pz+1.7,base+sill,top-sill,0x443f39)
  }
  const v=part(a,b,c,d,base+sill,top-sill,0xbad0d3);
  v.material=new THREE.MeshPhysicalMaterial({color:0xc7dde0,roughness:.12,transparent:true,opacity:.13,depthWrite:false,metalness:.02});
 }else{
  const cells=spec.existingPier?
   [[a,b,c,spec.existingPier.b],[a,spec.existingPier.d,c,d],
    [a,spec.existingPier.b,spec.existingPier.a,spec.existingPier.d],[spec.existingPier.c,spec.existingPier.b,c,spec.existingPier.d]]:[[a,b,c,d]];
  for(const cell of cells){const m=part(...cell,base,H,g?0xcdc5b6:0xb3afa5,g);m.userData.wall=true}
 }
 const r=archRecord(parts,{name:type==='window'?'Оконный блок':g?'Проектная перегородка':'Стена по контуру',system:g?'partition':'structure',stage:g?'partitions':'existing',level:f,
  ifcClass:type==='window'?'IfcWindow':'IfcWall',
  source:g?'Монтажные планы, листы 08–09':'Обмеры 04–05, монтажные планы 08–09, уточнение собственника',
  pages:g?[f?9:8]:[f?5:4,f?9:8], status:g?'Чертёж':'По плану и описанию',
  note:type==='window'?'Положение по планам. Высоты подоконника и верха требуют обмера.':g?'Координаты по плану. Толщину и закладные уточнить до заказа перегородок.':'Непрозрачная стена. Тип конструкции, отделка и толщина требуют сверки на месте.',
  lengthModel:(Math.hypot(X-x,Z-z)*unit).toFixed(2),...spec.record});
 bounds.push({a,b,c,d,f,g,id:r.id});
}
const rectangles=[[156,596,490,990],[490,646,765,891],[490,596,738,646],[392,122,738,596],[738,122,763,284],[164,452,365,570],[278,346,365,452],[175,570,349,596],[349,570,392,596],[365,346,392,570]];
const slabParts=[[],[]];
function slab(x,z,X,Z,f){
 floors[f].push([x,z,X,Z]);slabParts[f].push(box(x,z,X,Z,f*upper-.105,.105,0xb4b1a8));
}
for(const f of [0,1]){
 for(const [x,z,X,Z] of rectangles){
 if(f&&x===392){slab(x,z,X,376,f);slab(x,376,659,Z,f)}else slab(x,z,X,Z,f)
 }
 const perimeter=[[156,596,175,596],[156,596,156,990],[156,990,490,990],[490,990,490,891],[490,891,765,891],[765,646,765,676],[765,752,765,891],[738,646,765,646],[738,284,738,646],[738,284,763,284],[763,122,763,284],[392,122,763,122],[392,122,392,151],[392,292,392,402],[392,541,392,596],[349,596,392,596],[365,346,365,402],[365,541,365,570],[349,570,365,570],[164,570,175,570],[175,570,175,596],[349,570,349,596],[164,452,164,570],[164,452,173,452],[248,452,278,452],[278,346,278,350]];
 for(const p of perimeter)segment(...p,f);
 const glazing=[[392,151,392,292],[392,402,392,541],[278,346,365,346],[278,350,278,452],[173,452,248,452]];
 glazing.forEach((p,i)=>{
  const spec={};
  if(i===0){
   spec.sill=f?.885:.875;spec.top=spec.sill+(f?1.53:1.51);
   spec.record={source:'Обмерный план '+(f?'05':'04'),pages:[f?5:4,f?9:8],
    note:'По обмерному листу подоконник '+(f?'885':'875')+' мм, высота окна '+(f?'1530':'1510')+' мм. Привязка относительно чистого пола требует уточнения.'};
  }
  // The full-height two-part glazing between the hall and the loggia is shown
  // on the finish elevation (PDF 81); the loggia has its own entrance PR-7.
  if(i===1&&f){
   spec.sill=.025;spec.top=2.445;
   spec.record={name:'Остекление между холлом и лоджией',source:'Монтажный план 09, развёртка 80 (стр. PDF 81), вид 82 (стр. PDF 83)',pages:[9,81,83],status:'Проектная замена по альбому',
    note:'В проектном виде остекление до пола, на развёртке габарит 1780 × 2445 мм. Путь на лоджию показан через ПР-7 из мастер-спальни. Исходные и чистовые высоты требуют обмера.'};
  }
  segment(...p,f,0,5,'window',spec);
 });
 if(f)segment(765,676,765,752,f);
 else {
  // PR-1 opens out into the common corridor. Model its closed apartment face.
  const wallCount=groups[0].children.length;
  box(760,677,762,751,0,2.1,0x6e6358);
  box(757,686,760,696,.99,.026,0x403d39);
  box(760,676,766,752,2.09,.79,0xb3afa5);
  bounds.push({a:759,b:676,c:768,d:752,f:0,g:0});
  archRecord(groups[0].children.slice(wallCount),{name:'Входная дверь ПР-1',system:'structure',stage:'existing',level:0,ifcClass:'IfcDoor',source:'Листы 08, 11',pages:[8,11],status:'Чертёж',note:'Закрытое положение. Вход со стороны общего коридора.'});
 }
}
const partitions=[
 [[650,122,650,151],[650,203,650,532],[490,686,586,686],[640,686,655,686],[490,686,490,891],[655,686,655,891],[490,848,655,848],[655,766,680,766],[737,766,765,766]],
 [[392,371,578,371],[638,371,738,371],[666,122,666,180],[666,235,666,284],[666,284,763,284],[392,591,500,591],[495,591,495,608],[495,665,495,891],[495,680,632,680],[632,599,738,599],[632,599,632,611],[632,666,632,685],[632,842,632,849],[495,849,632,849],[156,860,207,860],[267,860,375,860],[425,860,490,860],[345,860,345,990],[175,577,181,577],[250,577,349,577]]
];
// The measured concrete pier (sheet 04, 205 × 945 mm) is present before the
// proposed 275 mm enclosure (sheet 08). Keep it out of the new-work volume.
const stairPier={a:650-.205/(2*unit),b:376,c:650+.205/(2*unit),d:376+.945/unit};
partitions.forEach((lines,f)=>lines.forEach(p=>{
 const stairWall=f===0&&p[0]===650&&p[2]===650;
 const containsPier=stairWall&&p[1]===203;
 const spec=containsPier?{existingPier:stairPier,record:{name:'Проектная перегородка у лестницы с существующим простенком',
   source:'Обмер 04, монтажный план 08',pages:[4,8],note:'Ширина по плану 275 мм. Существующий железобетонный простенок внутри выделен отдельной карточкой. Примыкания, обшивку и закладные сверить с конструктором.'}}:{};
 segment(...p,f,1,stairWall?.275/unit:9,'wall',spec);
}));
 // Headers give interior doors their actual function as bounded openings.
 const openings=[
  [[650,151,650,203,4,2.69],[586,686,640,686,3,2.69],[680,766,737,766,2,2.69]],
  [[578,371,638,371,6,2.90],[666,180,666,235,5,2.90],[495,608,495,665,8,2.90],[632,611,632,666,9,2.90],[632,685,632,842,12,2.165],[207,860,267,860,10,2.90],[375,860,425,860,11,2.90],[181,577,250,577,7,2.445]]
 ];
 openings.forEach((items,f)=>items.forEach(([x,z,X,Z,num,specified])=>{
  const top=f?height:upper,clear=top-f*upper,clipped=specified>=clear;
  // Where the nominal opening exceeds the provisional storey height, draw the
  // outline at the ceiling without inventing a 720 mm downstand over this door.
  const modelHead=Math.min(specified,clear-.003),y=f*upper+modelHead;
  const header=box(x-(x===X?4.5:0),z-(z===Z?4.5:0),X+(x===X?4.5:0),Z+(z===Z?4.5:0),y,Math.max(.003,top-y),0xdcd8d0,1);
  const note=num===12?'Стеклянный фронт на всю ширину парной. Проём по спецификации 2045 × 2125 мм. На развёртке низ на +40 мм и высота 2125 мм, верхняя кромка в модели на +2165 мм. Сверить порог и узел с изготовителем.':
   clipped?'Высота проёма по ведомости 2900 мм. В условном сечении модели имеется 2820 мм. Верх обозначен на потолке. Монтажную отметку необходимо получить по факту полов и перекрытий.':
   'Высота проёма по спецификации '+Math.round(specified*1000)+' мм. Чистовую отметку и установочный зазор сверить с изготовителем.';
  archRecord([header],{name:'Участок стены над дверью ПР-'+num,system:'partition',stage:'partitions',level:f,ifcClass:'IfcWall',
   source:'Монтажный план '+(f?'09':'08')+', спецификация дверных проёмов '+(num>5?'12':'11')+(num===12?', развёртки ванной и парной':''),
   pages:num===12?[9,12,88,89,94]:[f?9:8,num>5?12:11],status:clipped||num===12?'Уточнить высоту':'Чертёж',note});
 }));
for(let f=0;f<2;f++)archRecord(slabParts[f],{name:f?'Межэтажное перекрытие с лестничным проёмом':'Основание первого этажа',system:'structure',stage:'existing',level:f,ifcClass:'IfcSlab',kind:'slab',source:'Листы 04–05, 08–09, 13 и сведения собственника',pages:[f?9:8,13],status:'По описанию владельца',note:f?'Добавленный участок уже выполнен. Контур и толщина показаны схематически. Границы исходной плиты и достройки, армирование и узлы опирания требуют обследования.':'Толщина в модели условная. Состав существующих слоёв и отметки уточнить на объекте.'});
const roof=rectangles.map(([x,z,X,Z])=>box(x,z,X,Z,height,.09,0xe1dcd0));
archRecord(roof,{name:'Верхнее перекрытие',system:'structure',stage:'existing',level:1,kind:'roof',ifcClass:'IfcSlab',source:'Обмерные планы 04–05',pages:[4,5],status:'Чертёж',note:'Габарит по обмерной высоте 5,70 м. В плане и аксонометрии скрывается для обзора.'});
const bathNotchZ=885-1.82/unit; // Clear length of the bath niche on PDF page 88.
// The two perpendicular strips on sheet 08 share a corner. The 3310 mm
// dimension stops at the 680 mm band, so these two areas are disjoint.
const kitchenMembraneRight=490,kitchenMembraneBottom=990;
const kitchenMembraneLeft=kitchenMembraneRight-4.36/unit,kitchenMembraneCorner=kitchenMembraneRight-.60/unit;
const kitchenMembraneInner=kitchenMembraneBottom-.68/unit,kitchenMembraneTop=kitchenMembraneInner-3.31/unit;
const wetZones=[
 ['Санузел',0,[[496,697],[646,697],[646,842],[544,842],[544,758],[496,758]]],
 ['Ванная',1,[[638,606],[731,606],[731,bathNotchZ],[758,bathNotchZ],[758,884],[662,884],[662,845],[638,845]]],
 ['Парная',1,[[503,688],[625,688],[625,840],[526,840],[526,797],[503,797]]],
 ['Душевая',1,[[353,868],[484,868],[484,984],[414,984],[414,961],[353,961]]],
 ['Кухня-столовая',0,[[kitchenMembraneCorner,kitchenMembraneTop],[kitchenMembraneRight,kitchenMembraneTop],
  [kitchenMembraneRight,kitchenMembraneBottom],[kitchenMembraneLeft,kitchenMembraneBottom],
  [kitchenMembraneLeft,kitchenMembraneInner],[kitchenMembraneCorner,kitchenMembraneInner]],{
   id:'AR-KITCHEN-MEMBRANE',name:'Гидроизоляция под кухней и постирочной',areaM2:4.9508,pages:[8,14,29],
   source:'Голубая заливка и размерные цепи на монтажном плане первого этажа, лист 08',status:'Расчёт по размерам листа',
   note:'Вдоль кухонного ряда предусмотрена полоса 4,360 × 0,680 м, у хозяйственных шкафов — 0,600 × 3,310 м. Сумма 4,9508 м² включает угол один раз. До закупки учесть примыкания, заходы, манжеты и расход выбранной системы.'}]];
for(const [room,f,points,spec] of wetZones){
 const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2((x-450)*unit,(550-z)*unit)));
 const geo=new THREE.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
 const film=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x47a8ac,roughness:.70,side:THREE.DoubleSide,transparent:true,opacity:.85}));
 film.position.y=f*upper+.035;
 archRecord([film],{name:'Зона гидроизоляции · '+room,room,system:'waterproof',stage:'bases',level:f,ifcClass:'IfcCovering',source:'Монтажные планы 08–09, составы полов, лист 28',pages:[f?9:8,29],status:'Схема проекта',note:'Цветом отмечен пол мокрой зоны. Завод на стены, манжеты, узлы проходок, порог и толщины уточнить до устройства. Закрывать после приёмки скрытых работ.',...spec});
}

// Keep the initial AR identifiers intact for saved owner notes. These boxes
// represent the finished enclosure only; they do not imply a cut in the slab.
const serviceEnclosures=[
 ['WC-1','Короб инсталляции и стояков','Санузел',0,[496,758,544,845],[8,14,23,52]],
 ['WC-2','Короб за инсталляцией','Душевая',1,[350,966,412,985],[9,16,24,102]],
 ['WC-BATH','Выступ стены за унитазом','Ванная',1,[732,646,763,bathNotchZ],[9,16,88]],
 ['SHAFT-1','Обшивка общей шахты у санузла','Санузел',0,[496,849,652,889],[4,8,23]],
 ['SHAFT-2','Обшивка общей шахты у ванной','Ванная',1,[496,849,661,887],[5,9,24]],
 ['SAUNA-CHASE','Короб в углу парной','Парная',1,[499,797,528,845],[9,16,94]]
];
for(const [key,name,room,f,[a,b,c,d],pages] of serviceEnclosures){
 const mesh=box(a,b,c,d,f*upper,f?height-upper:upper,0xcbc6bc,1);mesh.userData.wall=true;
 const group=new THREE.Group();group.add(mesh);
 const r=BIM.add({id:'AR-'+key,name,room,level:f,stage:'partitions',system:'partition',ifcClass:'IfcWall',object:group,
   pages,source:'Контур по плану и развёрткам. Страницы PDF '+pages.join(', '),status:'Проектная оболочка',
   note:'Обозначает занятый объём за чистовой плоскостью. Внутренние каналы, ревизионный доступ, каркас и способ опирания уточнить до зашивки.'});
 bounds.push({a,b,c,d,f,g:1,id:r.id});
}
const originalSill=box(389.5,402,394.5,541,upper,.945,0xbab8ad);
const originalSillGroup=new THREE.Group();originalSillGroup.add(originalSill);
BIM.add({id:'AR-LOGGIA-SILL',name:'Исходный подоконный участок между холлом и лоджией',kind:'retiredSill',room:'Холл',level:1,
 system:'structure',stage:'existing',ifcClass:'IfcWall',object:originalSillGroup,pages:[5,7,9,81],
 source:'Обмерный план 05, демонтажный план 07 и проектная развёртка на стр. PDF 81',status:'Исходный обмер',
 note:'На обмерном плане указано 945 мм. Проектная замена остекления показана от пола. Факт работ в этом проёме уточнить на месте.'});
const pierBody=box(stairPier.a,stairPier.b,stairPier.c,stairPier.d,0,upper,0xb3afa5);
pierBody.userData.wall=true;const pierGroup=new THREE.Group();pierGroup.add(pierBody);
BIM.add({id:'AR-STAIR-PIER',name:'Железобетонный простенок у лестницы',room:'Межэтажная лестница',level:0,
 system:'structure',stage:'existing',ifcClass:'IfcWall',object:pierGroup,pages:[4,8,13],status:'По исходному обмеру',
 source:'Штриховка железобетона и размеры на листе 04, положение в перегородке на листе 08',
 note:'В плане 205 × 945 мм. Высота условно до межэтажного перекрытия. Связь с плитой, фактическое состояние и возможность опирания лестницы устанавливает конструктор.'});
bounds.push({...stairPier,f:0,g:0,id:'AR-STAIR-PIER'});
