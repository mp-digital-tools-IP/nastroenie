// Furniture plans 14 / 14.1 share a page registration. Source coordinates in
// this module refer to a complete page rendered at 1400 px, origin top left.
(() => {
  'use strict';
  const entries = [
    {id:'open', name:'Открытая гостиная', pages:[14,17,19,64,65,66,67,68],
      description:'Длинный модульный диван у окон. План — лист 14, виды — страницы PDF 67–68.'},
    {id:'guest', name:'Гостиная с местом для гостей', pages:[8,15,19,69,70,71],
      description:'За раздвижным стеклом — гостевой диван и пара столиков по видам PDF 69–71. Положение перегородки взято с листов 08 и 14.1. Габариты раскрытого дивана требуют проверки.'},
    {id:'nursery', name:'Гостиная с детской зоной', pages:[8,15,19,72,73,74],
      description:'Вариант 2 листа 14.1. За стеклом размещены кроватка с шатром, детский стол со стульями и стеллаж. Виды — страницы PDF 72–74.'}
  ];
  const cameras = {
    approach:{from:[550,544],to:[505,226],eye:1.53},
    fromNook:{from:[594,157],to:[519,337],eye:1.50},
    nook:{from:[570,276],to:[475,160],eye:1.48}
  };
  const includes = (record, layout='open') => !record?.layouts || record.layouts.includes(layout);
  const open = ['open'], divided = ['guest','nursery'], guest = ['guest'], nursery = ['nursery'];
  const openSource = 'PDF 14, 17, 19, 64, 65, 66, 67, 68 · лист 14, открытая гостиная';
  const dividedSource = 'PDF 8, 15, 69, 70, 71, 72, 73, 74 · листы 08 и 14.1, гостиная за стеклом';
  const guestSource = 'PDF 15, 19, 69, 70, 71 · гостевая расстановка по видам';
  const nurserySource = 'PDF 15, 19, 72, 73, 74 · лист 14.1, вариант 2';
  const station = 1200 / 1400;
  const scale = 4.36 / 227 * station;
  const modelX = sx => 156 + (sx*station-132)*334/227;
  const modelZ = sz => 990 + (sz*station-681)*334/227;
  function build(helpers) {
    const {at,item,object,boxAt,bar,arc,ball,cylinder,vessel,nested,pillow,shadow,pottery,cup,
      books,leafPlant,screen,obstacle,obstacles,track,drapes} = helpers;
    const T = THREE;
    function piece(id,name,sx,sz,rotation,layouts,source,note,room='Гостиная',stage='interior') {
      const p=at(id,name,room,0,sx*station,sz*station,rotation,source,note,stage);
      if(layouts) p.userData.record.layouts=layouts;
      return p;
    }
    function blockRect(p,x1,z1,x2,z2) {
      obstacles.push({a:modelX(x1),b:modelZ(z1),c:modelX(x2),d:modelZ(z2),
        f:0,g:2,id:p.userData.record.id,layouts:p.userData.record.layouts});
    }
    function painted(color,roughness=.76) {
      return new T.MeshStandardMaterial({color,roughness});
    }
    function supportTable(p,x,z,r,h) {
      cylinder(p,x,.021,z,r*.55,r*.57,.034,'ink',28);
      cylinder(p,x,h/2,z,.019,.019,h-.04,'ink',16);
      cylinder(p,x,h,z,r,r,.026,'darkOak',40);
    }
    function mainSofa(split) {
      const mask=split?divided:open, src=split?dividedSource:openSource;
      const start=split?272:121, end=split?430:414, length=split?(end-start)*scale:4.8;
      const id=split?'living-sofa-short':'living-sofa';
      const p=piece(id,split?'Укороченный диван с шезлонгом':'Модульный диван Дэвис · 4800 × 1650 мм',
        356,start,0,mask,src,split?'Состав модулей и положение по листу 14.1. Габарит ориентировочный до выбора комплектации.':
        'Поз. 7. На плане маркировки (PDF 17) подписаны полная длина 4800 мм и глубина по шезлонгу 1650 мм.');
      const rate=length/(end-start);
      // The rear rail stops at the last seat. The south ottoman has no back
      // or arm, and the chaise projects towards the TV at the north end.
      const ends=split?[272,281.5,327,393.5,430]:[121,131,177,243.5,310,376.5,414];
      for(let i=1;i<ends.length-1;i++){
        const z0=(ends[i]-start)*rate,z1=(ends[i+1]-start)*rate;
        const foot=i===ends.length-2, chaise=i===1;
        const lo=foot?.30:0, hi=chaise?1.65:.895;
        const w=hi-lo,d=z1-z0,z=(z0+z1)/2;
        boxAt(p,(lo+hi)/2,.072,z,w-.08,.09,d-.03,'darkOak',.035);
        boxAt(p,(lo+hi)/2,.228,z,w,.267,d-.014,'beige',.071);
        boxAt(p,(lo+hi)/2,.366,z,w-.006,.188,d-.018,'beige',.067);
        const front=hi-.008;
        arc(p,[[front-.05,.375,z0+.033],[front-.008,.38,z0+.06],[front,.38,z0+.12],
          [front,.38,z1-.12],[front-.008,.38,z1-.06],[front-.05,.375,z1-.033]],.0026,'taupe',18);
        if(!foot){
          const back=boxAt(p,.135,.567,z,.258,.499,d-.017,'beige',.082);
          back.rotation.z=.07;
          if(chaise||i===2||(!split&&i===4)){
            const cushion=nested(p,.284,.62,z+.085,Math.PI/2+.033*(i-2));
            pillow(cushion,0,0,0,i===2?.73:.62,.473,.155,i===2?'taupe':'ivoryFabric',-.22,(i-2)*.061);
          }
        }
      }
      const armDepth=(ends[1]-start)*rate;
      boxAt(p,.445,.414,armDepth/2,.894,.415,armDepth,'beige',.066);
      shadow(p,1.36,length+.17,.52,length/2);
      blockRect(p,356,start,411,ends[ends.length-2]);
      blockRect(p,411,ends[1],456,ends[2]);
      blockRect(p,375,ends[ends.length-2],411,end);
      const lamp=piece(split?'arc-lamp-divided':'arc-lamp','Дуговой торшер у шезлонга',
        352,split?283:136,0,mask,src,'Положение дуги у северного конца дивана — по видам гостиной.');
      cylinder(lamp,0,.027,0,.138,.143,.05,'ink',32);
      arc(lamp,[[0,.03,0],[.015,.83,.03],[.07,1.55,.18],[.32,1.93,.53],
        [.61,2.01,.71],[.79,1.92,.78],[.82,1.77,.8]],.0125,'ink',35);
      vessel(lamp,.82,1.617,.80,[[.169,0],[.168,.017],[.135,.083],[.064,.146],[.014,.166]],'ink');
      cylinder(lamp,.82,1.62,.80,.159,.159,.004,'lamp',32);
      const rug=piece(split?'living-rug-divided':'living-rug','Ковёр перед диваном',
        429,split?388:264,0,mask,src,split?'Положение по листу 14.1. Формат показан по ведомости мебели.':
        'Поз. 13. Palette PA 15A, размер в спецификации 2000 × 2900 мм.');
      const textile=object(rug,new T.PlaneGeometry(2,2.9),'rug',0,.005,0);
      textile.rotation.x=-Math.PI/2;textile.userData.keepUV=true;
      const table=piece(split?'chati-divided':'chati','Приставной столик Chati C',
        392,split?446:429,0,mask,src,'Поз. 5. Круглый столик рядом с торцом дивана.');
      supportTable(table,0,0,.192,.47);pottery(table,-.04,.486,.015,.32,'ivory');cup(table,.084,-.02,.486);
      obstacle(table,.37,.37);
    }
    mainSofa(false); mainSofa(true);
    function shelfFace(p,x,w,z,h,bottom) {
      const rows=[0,.29,.58,.85,1.12,1.68,h];
      boxAt(p,x,bottom+h/2,z-.109,w,h,.027,'marble');
      for(const sign of [-1,1])boxAt(p,x+sign*(w/2-.012),bottom+h/2,z,.024,h,.235,'ink');
      for(let i=0;i<rows.length;i++){
        const y=bottom+rows[i];
        boxAt(p,x,y,z,w,.018,.235,'darkOak');
        if(i===rows.length-1)continue;
        boxAt(p,x,y+.012,z+.059,w-.05,.007,.010,'strip');
        if(i%2===0)books(p,x-w*.37,y+.013,z-.03,6+(i%3));
        else pottery(p,x+.075,y+.012,z+.006,i===3?.67:.48,i===3?'graphite':'ivory');
      }
      boxAt(p,x-.14,bottom+1.40,z,.016,.54,.22,'ink');
    }
    function hangingConsole(p,w,num,x=0) {
      boxAt(p,x,.433,.168,w,.29,.28,'shadowGap',.003);
      for(let i=0;i<num;i++)boxAt(p,x-w/2+(i+.5)*w/num,.433,.315,w/num-.005,.288,.024,'lacquer',.003);
      boxAt(p,x,.586,.174,w+.006,.021,.313,'marble',.0025);
    }
    function tvWall(split) {
      const src=split?dividedSource:openSource, mask=split?divided:open;
      // In variant 2 the shelves and TV sit on opposite sides of the glass.
      const span=split?(420-253)*scale:4.2, mid=split?(253+420)/2:297.5;
      const p=piece(split?'media-divided':'media',split?'ТВ-тумба со стороны лестницы':'ТВ-панель, стеллаж и подвесная тумба',
        536,mid,-Math.PI/2,mask,src,split?'Разделённая композиция по PDF 15 и 71. Тумба и экран со стороны основного дивана. Перепроверить положение блока питания и ТВ-розеток.':
        'Поз. 37. На листе 65 указаны панель 4200 мм, тумба 4100 мм с пятью секциями по 820 мм, полки высотой 2000 мм и ТВ 60 дюймов.');
      const width=split?span-.035:2.88, offset=split?0:-.265;
      boxAt(p,0,1.347,0,span,2.69,.048,'marble');
      boxAt(p,offset,1.345,.061,width,1.445,.061,'lacquer',.003);
      boxAt(p,offset,2.078,.073,width-.008,.010,.009,'strip');
      const screenZ=split?359:260;
      const screenX=(screenZ-mid)*scale;
      screen(p,screenX,1.388,.109,1.329,.748);
      const consoleWidth=split?span-.062:4.10;
      hangingConsole(p,consoleWidth,split?4:5);
      boxAt(p,screenX,.636,.215,.824,.065,.09,'ink',.013);
      if(!split){
        shelfFace(p,1.64,.82,.165,2,.598);
        pottery(p,-1.56,.60,.21,.53,'ivory');
      }
      const near=mid-span/(2*scale),far=mid+span/(2*scale);
      blockRect(p,518,near,538,far);
    }
    tvWall(false);tvWall(true);
    {
      const p=piece('nook-shelves','Стеллаж за перегородкой',536,208,-Math.PI/2,divided,dividedSource,
        'Место стеллажа подписано на листе 14.1. Открытые полки и подвесной фасад показаны в видах PDF 71, 74. Проём в кладовую остаётся свободным.');
      const w=(244-170)*scale;
      boxAt(p,0,1.325,0,w,2.65,.051,'marble');
      hangingConsole(p,w-.023,2);shelfFace(p,.104,.83,.165,2,.598);
      blockRect(p,517,170,538,244);
    }
    {
      const p=piece('lounge-palms','Напольное растение у дивана',374.43,438.09,0,open,openSource,
        'Кашпо у южного торца дивана по PDF 67–68. Крона и кашпо размещены с отступом от стены и сиденья.');
      leafPlant(p,1.22,.40,.209);obstacle(p,.418,.418);
    }
    function makePartition() {
      const id='living-glass',g=new T.Group();
      const left=398,right=639.5,gapLeft=modelX(419.5),gapRight=modelX(459.5),axis=303.5;
      g.position.set(((left+right)/2-450)*unit,0,(axis-550)*unit);
      const x=px=>(px-(left+right)/2)*unit;
      const glass=new T.MeshPhysicalMaterial({color:0xb8c9c5,transparent:true,opacity:.145,
        roughness:.10,metalness:.055,side:T.DoubleSide,depthWrite:false});
      const base=.021,head=upper-.15,panelTop=head-.044,H=panelTop-base,mid=base+H/2;
      for(const offset of [-.028,.028])boxAt(g,0,head,offset,(right-left)*unit,.055,.027,'ink');
      // Two stacks, each represented by two leaves on separate running lines.
      // The gap in the middle is continuous from the floor to the head track.
      function leaf(a,b,z){
        const w=x(b)-x(a),center=(x(a)+x(b))/2;
        boxAt(g,center,mid,z,w-.035,H-.04,.006,glass);
        for(const tip of [x(a)+.008,x(b)-.008])boxAt(g,tip,mid,z,.016,H,.027,'ink');
        for(const h of [base+.015,base+H*.40,panelTop-.016])boxAt(g,center,h,z,w,.023,.027,'ink');
      }
      for(const [a,b,side] of [[left,gapLeft,-1],[gapRight,right,1]]){
        const offset=(b-a)*.40;
        if(side<0){leaf(a,b-offset,-.025);leaf(a+offset,b,.023)}
        else{leaf(a+offset,b,-.025);leaf(a,b-offset,.023)}
        boxAt(g,side<0?x(b)-.041:x(a)+.041,1.145,.052,.013,.235,.026,'ink');
        bounds.push({a,b:axis-2,c:b,d:axis+2,f:0,g:1,id,layouts:divided});
      }
      BIM.add({id,name:'Раздвижная стеклянная перегородка гостиной',layouts:divided,room:'Гостиная',
        level:0,stage:'partitions',system:'partition',ifcClass:'IfcCurtainWall',kind:'Раздвижная перегородка',
        source:'Листы 08 и 14.1, визуализации гостиной',pages:[8,15,69,70,71,72,73,74],
        status:'Чертёж и визуализации',object:g,
        note:'Показано положение со сдвинутыми створками и центральным проходом по листу 14.1. На листе 08 отмечена потолочная закладная. Рельсы, крепления, толщина/тип стекла, чистая высота и ширина прохода требуют обмера и узла изготовителя.'});
    }
    makePartition();
    {
      const p=piece('guest-sofabed','Гостевой диван-кровать · сложен',376,178,Math.PI/2,guest,guestSource,
        'Диван у окна виден на PDF 69–70. В ведомости (PDF 19, поз. 6) указан вперёд-выкатной Mons Wagon. Привязка артикула и размер в разложенном состоянии требуют подтверждения. Проверить место для перестановки столиков и путь к кладовой.');
      const w=1.68,d=.85;
      boxAt(p,0,.066,.015,w-.11,.084,d-.11,'darkOak',.033);
      boxAt(p,0,.238,0,w,.287,d,'beige',.074);
      for(const s of [-1,1]){
        boxAt(p,s*(w/2-.069),.449,.015,.134,.429,d-.028,'beige',.06);
        boxAt(p,s*.363,.385,.066,.719,.177,.65,'ivoryFabric',.076);
        pillow(p,s*.369,.607,-.254,.715,.464,.167,s<0?'beige':'ivoryFabric',-.135,s*.038);
      }
      boxAt(p,0,.557,-.343,w-.155,.399,.169,'beige',.062);
      shadow(p,w+.21,d+.23);obstacle(p,w,d);
      const coffee=piece('guest-tables','Пара журнальных столиков у гостевого дивана',
        427,179,0,guest,guestSource,'Два круглых столика разной высоты на тёмном основании видны на PDF 70–71. Перед раскладыванием дивана потребуется освободить их место.');
      for(const [x,z,r,h] of [[-.08,.20,.267,.438],[.14,-.143,.234,.355]]){
        cylinder(coffee,x,h,z,r,r,.022,'darkOak',40);
        for(const sign of [-1,1])for(const end of [-1,1])bar(coffee,[x+sign*r*.69,.019,z+end*r*.64],
          [x+sign*r*.69,h-.012,z+end*r*.64],.009,'ink');
      }
      books(coffee,.02,.367,-.16,2,true);pottery(coffee,-.13,.452,.22,.33,'ivory');
      obstacle(coffee,.72,.69);
      const rug=piece('guest-small-rug','Гостевой ковёр у столиков',420,178,0,guest,guestSource,
        'Размещение по визуализациям. Формат 1250 × 1800 мм присутствует в спецификации, артикул проверить с заказчиком.');
      const fabric=object(rug,new T.PlaneGeometry(1.25,1.80),'rug',0,.005,0);
      fabric.rotation.x=-Math.PI/2;fabric.userData.keepUV=true;
      const plant=piece('guest-plant','Кашпо у гостевого дивана',416.06,132.81,0,guest,guestSource,
        'Растение у северного торца гостевого дивана, PDF 70. Между кашпо и изголовьем оставлен зазор, крона помещается перед стеной.');
      leafPlant(plant,1.43,.30,.156);obstacle(plant,.312,.312);
      const lamp=piece('guest-lamp','Светильник у гостевого дивана',358,231,0,guest,guestSource,
        'Высокий светильник рядом со стеклом виден на PDF 70. Исполнение ориентировочное.');
      for(const x of [-.125,.125])bar(lamp,[x,.025,0],[x,1.38,0],.011,'ink');
      boxAt(lamp,0,.019,0,.31,.032,.24,'ink',.009);
      boxAt(lamp,0,1.047,0,.288,.013,.237,'bronze');
      ball(lamp,0,1.165,0,.127,.132,.127,'lamp');
      arc(lamp,[[-.125,1.38,0],[-.10,1.48,0],[.08,1.48,0],[.125,1.38,0]],.011,'ink',18);
    }
    {
      const p=piece('nursery-cot','Кроватка Lilla с матрасом',437,133.5,0,nursery,nurserySource,
        'Лист 14.1 и поз. 15 ведомости (PDF 19). Тёмная кроватка стоит длинной стороной вдоль торцевой стены. Габариты ограждения и изделия проверить по паспорту.');
      const w=1.12,d=.67,rail=painted(0x484944);
      for(const x of [-w/2+.029,w/2-.029])for(const z of [-d/2+.024,d/2-.024]){
        const leg=boxAt(p,x,.40,z,.044,.80,.044,rail,.007);leg.rotation.z=x*.018;
      }
      boxAt(p,0,.285,0,w-.048,.063,d-.04,rail,.008);
      boxAt(p,0,.345,0,w-.064,.095,d-.073,'ivoryFabric',.041);
      for(const s of [-1,1]){
        const z=s*(d/2-.015);
        for(const y of [.34,.773])boxAt(p,0,y,z,w,.034,.028,rail,.007);
        for(let i=1;i<15;i++)boxAt(p,-w/2+i*w/15,.553,z,.019,.415,.019,rail,.006);
        for(const y of [.34,.773])boxAt(p,s*(w/2-.016),y,0,.032,.034,d,rail,.006);
        for(let i=1;i<9;i++)boxAt(p,s*(w/2-.016),.553,-d/2+i*d/9,.019,.415,.019,rail,.005);
      }
      pillow(p,-.365,.424,0,.247,.054,.394,'ivoryFabric',0,-.045);
      shadow(p,w+.15,d+.15);obstacle(p,w,d);
      const tent=piece('nursery-canopy','Горчичный шатёр над кроваткой',437,127,0,nursery,nurserySource,
        'Ведомость PDF 19, поз. 18. Вид и цвет по PDF 72–74. Перед монтажом согласовать безопасный подвес и расстояния до кроватки.');
      const cloth=painted(0xad7950,.96);cloth.side=T.DoubleSide;
      const vs=[],uv=[],faces=[],cols=76,rows=20;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows,opening=.042+v*.85,ang=opening+u*(2*Math.PI-2*opening);
        const spread=(v<.22?.64*v/.22:.64+.36*(v-.22)/.78);
        const fold=1+.062*Math.cos(u*22*Math.PI+.53*v)+.014*Math.sin(v*5.1+u*26);
        vs.push(Math.sin(ang)*spread*.72*fold,2.362-v*2.15-.021*Math.abs(Math.sin(u*19))*v,
          Math.cos(ang)*spread*.43*fold);
        uv.push(u,v);
        if(i<cols&&j<rows){const k=j*(cols+1)+i;faces.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();object(tent,g,cloth);
      bar(tent,[0,2.35,0],[0,2.71,0],.006,'taupe');
      const group=piece('nursery-table','Детский стол и два стула',384,189,0,nursery,nurserySource,
        'Поз. 16, лист 14.1. Столик и два детских стула у окна.');
      cylinder(group,0,.50,0,.31,.307,.034,painted(0xbb7862),40);
      for(const [x,z] of [[-.155,-.12],[.18,-.075],[-.024,.175]])
        bar(group,[x*1.27,.015,z*1.27],[x,.486,z],.021,'oak',.016);
      for(const [sign,color] of [[-1,0x899f93],[1,0xbfa254]]){
        const chair=nested(group,-.066,0,sign*.402,sign>0?0:Math.PI),finish=painted(color);
        cylinder(chair,0,.28,0,.152,.151,.031,finish,28);
        for(const x of [-.089,.089])for(const z of [-.07,.08])bar(chair,[x*1.32,.014,z*1.42],[x,.276,z],.014,'oak',.011);
        for(const x of [-.101,.101])bar(chair,[x,.278,.072],[x,.486,.12],.013,'oak');
        boxAt(chair,0,.448,.11,.228,.095,.023,finish,.010);
      }
      boxAt(group,.044,.541,.041,.046,.048,.045,painted(0xb9a26c),.004);obstacle(group,.59,1.09);
      const rug=piece('nursery-round-rug','Круглый ковёр под кроваткой',434.5,145,0,nursery,nurserySource,
        'Поз. 17 — ковёр Guess, круг 1600 мм. Положение по виду PDF 73.');
      cylinder(rug,0,.004,0,.80,.80,.006,'charcoal',64);
      const edge=object(rug,new T.TorusGeometry(.736,.014,5,72),'ivoryFabric',0,.008,0);edge.rotation.x=-Math.PI/2;
    }
    {
      const p=piece('reading-chair','Кресло Look в оконной нише',285,327,-.50,null,
        'PDF 14, 15, 17, 19 · поз. 20','Кресло в дальнем углу столовой. Разворот соответствует условному знаку листа 16.','Кухня-столовая');
      for(const x of [-.243,.243])for(const z of [-.218,.218])
        bar(p,[x*1.11,.016,z*1.1],[x,.34,z],.02,'ink',.013);
      boxAt(p,0,.37,0,.664,.145,.635,'taupe',.068);
      const back=boxAt(p,0,.633,-.23,.687,.40,.138,'taupe',.066);back.rotation.x=-.14;
      for(const s of [-1,1]){const arm=boxAt(p,s*.305,.523,0,.125,.246,.535,'taupe',.057);arm.rotation.z=s*.12}
      shadow(p,.88,.90);obstacle(p,.70,.70);
    }
    // Both openings on the facade of the living room have drapery in the
    // design. The existing fit-out builder supplies the northern window.
    drapes('living-south-window','Гостиная',0,396,471,Math.PI/2,1.84,'PDF 14, 15, 67, 68, 69, 70, 72, 73');
    const lights=item('ceiling-l','Встроенный свет · четыре продольные секции','Гостиная',0,450,550,0,
      'PDF 35, 38, 67, 69, 72 · листы 34 и 37','Четыре отрезка на плане освещения. Для планировок с перегородкой требуется совместить верхнюю направляющую с нишами светильников.','finishes');
    const mx=x=>(156+(x-98)*334/380-450)*unit, mz=z=>(990+(z-1037)*334/380-550)*unit;
    for(const x of [453,564])for(const [a,b] of [[68,285],[371,588]])
      track(lights,[mx(x),mz(a)],[mx(x),mz(b)],upper-.16,[.112,.87]);
    // These are the locations actually drawn in the electrical plans. The
    // design supplies one layout for them, with no second set of coordinates.
    for(const id of ['E-1-L03','E-1-L04','E-L-TV','E-1-L01','E-L-EDGE','L-T01','L-T02']){
      const r=BIM.byId.get(id);
      if(r)r.note+=' План электрических точек дан для открытой гостиной. Для схемы с перегородкой сверить ТВ, управление светом и пересечения потолочной закладной с треками до монтажа.';
    }
  }
  window.LivingLayouts={entries,cameras,includes,build};
})();
