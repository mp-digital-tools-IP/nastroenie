// Fit-out model for the Nastryenie apartment. Input coordinates on furniture sheets
// 14 and 16 are expressed at a rendered page width of 1200 px. BIM objects are
// registered separately from the visual meshes batched within each assembly.
(() => {
  'use strict';
  const T = THREE;
  const root = 'assets/interior/';
  const toModel = (x, z) => [156 + (x - 132) * 334 / 227, 990 + (z - 681) * 334 / 227];
  const stationScale = unit * 334 / 227;
  const levelHeight = [upper - .105, height - upper];
  const textureLoader = new T.TextureLoader();
  const textures = {};
  const materialsLocal = new Map();
  let seed = 93726;
  function random() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }
  function map(name) {
    if (textures[name]) return textures[name];
    const path = root + name + '.jpg';
    const image = textureLoader.load(window.ASSETS?.[path] || path);
    image.colorSpace = T.SRGBColorSpace;
    image.wrapS = image.wrapT = T.RepeatWrapping;
    image.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    textures[name] = image;
    return image;
  }
  const specifications = {
    lacquer:[0xe3ddd2,.44,0], ink:[0x272623,.38,.32], bronze:[0x92704f,.31,.78],
    brass:[0xbba780,.32,.79], chrome:[0xb4b5b4,.18,.9], porcelain:[0xf2eee4,.23,.01],
    paint:[0xe3ddd2,.84,0], shadowGap:[0x413a33,.94,0], white:[0xf7f1e4,.62,0],
    oak:[0xf3e5ce,.61,0,'oak',.88,.018], walnut:[0x9c856a,.49,0,'oak',.88,.012],
    darkOak:[0x706556,.55,0,'oak',.88,.012],
    splash:[0xffffff,.41,.035,'splash',.38,.006], marble:[0xffffff,.38,.04,'emperador',.44,.009], ivory:[0xffffff,.34,.04,'ivory',.55,.018],
    cliff:[0xfff9e7,.92,0,'cliff',.82,.052], greige:[0xfffaf1,.91,0,'greige',.72,.025],
    ripple:[0xd0d2d3,.19,.73,'ripple',.61,.004],
    entryPlaster:[0x57524b,.92,0,'greige',2.2,.007], entryLacquer:[0x353432,.42,.04],
    washStone:[0xfffaf0,.54,.015,'wash-limestone',.85,.004],
    suiteStone:[0xfdf9ee,.52,.025,'suite-stone',.70,.006],
    graphite:[0xd1c6b9,.78,.06,'slate',.88,.027], onyx:[0xffffff,.27,.07,'onyx',.59,.015],
    beige:[0xc3b5a2,.94,0,'weave',7.4,.006], ivoryFabric:[0xddd3c1,.96,0,'weave',7.6,.006],
    taupe:[0x988976,.92,0,'weave',7.8,.006], charcoal:[0x625b52,.95,0,'weave',8,.005],
    duvet:[0xb5a693,.98,0,'weave',6.2,.005], rug:[0xe8ded4,.99,0,'rug',.54,.016],
    soil:[0x37382b,1,0], blackGlass:[0x222420,.13,.38],
    mirror:[0xdeeff2,.075,.98], smoked:[0x494641,.19,.60],
    lamp:[0xfff3cf,.23,0], strip:[0xffe2b6,.18,0], trim:[0xbab2a1,.34,.54]
  };
  function mat(name) {
    if (typeof name !== 'string') return name;
    if (materialsLocal.has(name)) return materialsLocal.get(name);
    const [color, roughness, metalness, image, frequency, relief] = specifications[name];
    const m = new T.MeshStandardMaterial({color,roughness,metalness});
    if (image) {
      m.map = map(image); m.bumpMap = m.map; m.bumpScale = relief;
      m.userData.frequency = frequency;
    }
    if (name === 'strip' || name === 'lamp') { m.emissive.set(color); m.emissiveIntensity = name === 'strip'?1.25:.9; }
    m.envMapIntensity = name === 'mirror'?1.2:.65;
    materialsLocal.set(name,m);
    return m;
  }
  function equirectEnvironment() {
    if (scene.environment || !renderer.getContext) return;
    // A small photographic-studio lighting environment gives polished surfaces
    // a broad window and narrow highlights. It never enters the visible background.
    const w=256,h=128,data=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const u=i/w,v=j/h;
      const pane=(u>.045&&u<.19&&v>.32&&v<.68) || (u>.52&&u<.60&&v>.36&&v<.74);
      const rail=(v>.73&&v<.76&&u>.25&&u<.63);
      const scalar=pane?2.7:rail?2.05:.075+.22*Math.max(0,v);
      const k=(j*w+i)*4;
      data[k]=half(scalar*(pane?.95:1.07));data[k+1]=half(scalar);
      data[k+2]=half(scalar*(pane?1.07:.86));data[k+3]=half(1);
    }
    const src = new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
    src.mapping=T.EquirectangularReflectionMapping;src.needsUpdate=true;
    const generator=new T.PMREMGenerator(renderer);
    const rt=generator.fromEquirectangular(src);scene.environment=rt.texture;
    src.dispose();generator.dispose();
  }
  equirectEnvironment();
  function object(parent,geo,material,x=0,y=0,z=0) {
    const mesh=new T.Mesh(geo,mat(material));mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const boxes=new Map();
  function rounded(w,h,d,r) {
    r=Math.min(r,.495*Math.min(w,h,d));
    const key=[w,h,d,r].map(n=>n.toFixed(4)).join(':');
    if (boxes.has(key)) return boxes.get(key);
    // Subdivide within the fillet rather than the face. Wide seat cushions keep
    // both a full flat seating surface and a round edge.
    let geo;
    if (!r) geo=new T.BoxGeometry(w,h,d);
    else {
      const K=3, vertex=[],norm=[],uv=[],idx=[];
      function knots(size) {
        const a=[];
        for(let i=0;i<=K;i++) a.push(-size/2+r*i/K);
        for(let i=0;i<=K;i++) a.push(size/2-r+r*i/K);
        return a;
      }
      const dim=[w,h,d],core=dim.map(s=>s/2-r);
      const v=new T.Vector3(), nearest=new T.Vector3(),normal=new T.Vector3();
      for (const [a,b,c,sgn] of [[0,1,2,1],[0,1,2,-1],[1,2,0,1],[1,2,0,-1],[2,0,1,1],[2,0,1,-1]]){
        const xs=knots(dim[a]),ys=knots(dim[b]),origin=vertex.length/3;
        for(const yy of ys)for(const xx of xs){
          v.setComponent(a,xx);v.setComponent(b,yy);v.setComponent(c,sgn*dim[c]/2);
          nearest.set(T.MathUtils.clamp(v.x,-core[0],core[0]),T.MathUtils.clamp(v.y,-core[1],core[1]),T.MathUtils.clamp(v.z,-core[2],core[2]));
          normal.copy(v).sub(nearest).normalize();v.copy(nearest).addScaledVector(normal,r);
          vertex.push(v.x,v.y,v.z);norm.push(normal.x,normal.y,normal.z);
          uv.push(xx,yy);
        }
        for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){
          const a0=origin+j*xs.length+i,b0=a0+1,c0=b0+xs.length,d0=a0+xs.length;
          if(sgn>0)idx.push(a0,b0,d0,b0,c0,d0);else idx.push(a0,d0,b0,b0,d0,c0);
        }
      }
      geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertex,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
    }
    boxes.set(key,geo);return geo;
  }
  function boxAt(p,x,y,z,w,h,d,m,r=0){return object(p,rounded(w,h,d,r),m,x,y,z)}
  function cylinder(p,x,y,z,rt,rb,h,m,sides=24){
    return object(p,new T.CylinderGeometry(rt,rb,h,sides,1,false),m,x,y,z);
  }
  function ball(p,x,y,z,rx,ry,rz,m){
    const v=object(p,new T.SphereGeometry(1,20,12),m,x,y,z);v.scale.set(rx,ry,rz);return v;
  }
  function bar(p,a,b,r,m,rb=r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
    const o=cylinder(p,0,0,0,r,rb,delta.length(),m,10);
    o.position.copy(start).lerp(end,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
  }
  function arc(p,points,r,m,detail=24){
    const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
    return object(p,new T.TubeGeometry(curve,detail,r,8,false),m);
  }
  function vessel(p,x,y,z,profile,m){
    return object(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),36),m,x,y,z)
  }
  function nested(p,x,y,z,rot=0){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=rot;p.add(g);return g}
  function item(id,name,room,f,px,pz,rot,source,note,stage='interior'){
    const g=new T.Group();g.position.set((px-450)*unit,f*upper+.021,(pz-550)*unit);g.rotation.y=rot;
    g.userData.record={id:'fit-'+id,name,room,level:f,source,status:'Интерпретация',note,stage,system:stage==='interior'?'interior':'finishes'};
    assembled.push(g);return g;
  }
  function at(id,name,room,f,x,z,rot,source,note,stage){
    const [px,pz]=toModel(x,z);return item(id,name,room,f,px,pz,rot,source,note,stage);
  }
  const assembled=[],obstacles=[];
  function obstacle(p,w,d){
    const x=p.position.x/unit+450,z=p.position.z/unit+550,q=p.rotation.y;
    const W=(Math.abs(Math.cos(q))*w+Math.abs(Math.sin(q))*d)/unit/2;
    const D=(Math.abs(Math.cos(q))*d+Math.abs(Math.sin(q))*w)/unit/2;
    obstacles.push({a:x-W,b:z-D,c:x+W,d:z+D,f:p.userData.record.level,g:2,id:p.userData.record.id});
  }
  // Use one contact decal per object, with enough falloff for irregular upholstery.
  const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=128;
  const ctx=shadeCanvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,10,64,64,63);
  grad.addColorStop(0,'rgba(38,30,25,0.46)');grad.addColorStop(.6,'rgba(38,30,25,0.27)');grad.addColorStop(1,'rgba(38,30,25,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  function shadow(p,w,d,x=0,z=0){
    const v=object(p,new T.PlaneGeometry(w,d),shadowMat,x,.003,z);v.rotation.x=-Math.PI/2;v.renderOrder=2;
  }
  const glowCanvas=document.createElement('canvas');glowCanvas.width=1;glowCanvas.height=128;
  const gc=glowCanvas.getContext('2d'),gg=gc.createLinearGradient(0,0,0,128);
  gg.addColorStop(0,'rgba(255,217,162,.54)');gg.addColorStop(.16,'rgba(255,214,155,.26)');gg.addColorStop(.55,'rgba(255,213,154,.08)');gg.addColorStop(1,'rgba(255,213,154,0)');
  gc.fillStyle=gg;gc.fillRect(0,0,1,128);
  const glowTex=new T.CanvasTexture(glowCanvas);
  const glow=new T.MeshBasicMaterial({map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  function wash(p,x,y,z,w,h){object(p,new T.PlaneGeometry(w,h),glow,x,y-h/2,z)}
  function uvInMetres(geom,freq,anchor){
    const pos=geom.attributes.position,n=geom.attributes.normal,uv=geom.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)+anchor.x,y=pos.getY(i)+anchor.y,z=pos.getZ(i)+anchor.z;
      let u=x,v=y;
      if(Math.abs(n.getY(i))>.65){u=x;v=z}
      else if(Math.abs(n.getX(i))>.68){u=z;v=y}
      uv.setXY(i,u*freq,v*freq);
    }
  }
  // Static geometry is merged per material per BIM record, preserving room-level picking.
  function register(p){
    // Keep an articulated part in its own local frame while static fittings
    // are batched by material. Picking and exports still use the same record.
    const moving=p.children.filter(child=>child.userData.articulated);
    for(const child of moving)p.remove(child);
    p.updateMatrixWorld(true);
    const inverse=p.matrixWorld.clone().invert(),bins=new Map();
    p.traverse(m=>{
      if(!m.isMesh)return;
      const geom=m.geometry.clone(),material=m.material,local=new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld);
      geom.applyMatrix4(local);
      if(material.userData.frequency&&!m.userData.keepUV)uvInMetres(geom,material.userData.frequency,p.position);
      if(!geom.attributes.uv)geom.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count*2),2));
      const k=material.uuid+(m.renderOrder||0);
      if(!bins.has(k))bins.set(k,{mat:material,order:m.renderOrder||0,pos:[],norm:[],uv:[],idx:[]});
      const dst=bins.get(k),start=dst.pos.length/3;
      for(const [out,att] of [[dst.pos,'position'],[dst.norm,'normal'],[dst.uv,'uv']]){
        const arr=geom.getAttribute(att).array;for(let i=0;i<arr.length;i++)out.push(arr[i]);
      }
      if(geom.index)for(let i=0;i<geom.index.count;i++)dst.idx.push(start+geom.index.getX(i));
      else for(let i=0;i<geom.attributes.position.count;i++)dst.idx.push(start+i);
      geom.dispose();
    });
    p.clear();
    for(const b of bins.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.norm,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setIndex(b.idx);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,b.mat);mesh.renderOrder=b.order;if(b.mat.isMeshBasicMaterial&&b.mat.transparent)mesh.userData.noPhysicalRender=true;mesh.receiveShadow=true;mesh.castShadow=!b.mat.transparent&&p.userData.record.stage==='interior';p.add(mesh);
    }
    for(const child of moving){
      p.add(child);child.traverse(m=>{if(m.isMesh){m.receiveShadow=true;m.castShadow=!m.material.transparent}});
    }
    const record=p.userData.record;
    const pages=record.pages || (record.source.startsWith('Планы полов')?[27,28]:[...new Set((record.source.split('·')[0].match(/[0-9]+/g)||[]).map(Number))].filter(n=>n>=1&&n<=118));
    const ifcClass=record.ifcClass || (record.id.startsWith('fit-ceiling')?'IfcLightFixture':record.stage==='finishes'?'IfcCovering':
      /fit-(vanity|wc-|bathtub)/.test(record.id)?'IfcSanitaryTerminal':'IfcFurniture');
    BIM.add({...record,pages,ifcClass,object:p});
  }
  function deskFeet(p,w,d,h){
    for(const a of [-1,1])for(const b of [-1,1]){
      bar(p,[a*(w/2-.085),h-.04,b*(d/2-.11)],[a*(w/2-.045),.012,b*(d/2-.035)],.025,'walnut',.016);
    }
  }
  function chair(p,seat=.45,fabric='taupe',wide=.54){
    shadow(p,wide+.18,.66);
    const W=wide/2;
    for(const xx of [-1,1])for(const zz of [-1,1])
      bar(p,[xx*(W-.075),seat-.045,zz*.135],[xx*(W-.035),.012,zz*.215],.018,'darkOak',.012);
    // The dining chair in sheet 63 has an upholstered wraparound horseshoe back.
    boxAt(p,0,seat,0,wide-.06,.115,.45,fabric,.052);
    const path=[];
    for(let i=0;i<=22;i++){
      const a=-1.31+i*2.62/22;
      path.push(new T.Vector3(Math.sin(a)*(W-.018),seat+.20+.07*Math.cos(a),Math.cos(a)*.225-.006));
    }
    const vs=[],indices=[],uv=[];
    for(let i=0;i<path.length;i++){
      const a=-1.31+i*2.62/22,cr=path[i];
      for(let j=0;j<=10;j++){
        const b=j/10*Math.PI*2;
        const thick=.037+.009*Math.cos(a);
        vs.push(cr.x+Math.sin(a)*Math.cos(b)*thick,cr.y+Math.sin(b)*(.078+.035*Math.cos(a)),cr.z+Math.cos(a)*Math.cos(b)*thick);
        uv.push(i/22,j/10);
        if(i<22&&j<10){const t=i*11+j;indices.push(t,t+1,t+11,t+1,t+12,t+11)}
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const back=object(p,geo,fabric);back.material.side=T.DoubleSide;
    for(const a of [-1,1])bar(p,[a*(W-.065),seat-.025,.15],[a*(W-.045),seat+.25,.16],.014,'walnut');
    if(seat>.58)for(const a of [-1,1])bar(p,[-(W-.045),.24,a*.18],[W-.045,.24,a*.18],.008,'chrome');
  }
  function cup(p,x,z,y){
    vessel(p,x,y,z,[[.0001,.002],[.041,.003],[.048,.066],[.045,.069],[.039,.065],[.035,.006],[.001,.006]],'porcelain');
    arc(p,[[x+.042,y+.052,z],[x+.075,y+.050,z],[x+.076,y+.026,z],[x+.046,y+.018,z]],.005,'porcelain',12);
  }
  function books(p,x,y,z,count,flat=false){
    for(let i=0;i<count;i++){
      const H=.145+random()*.11,D=.13+random()*.07,W=.021+random()*.018;
      const color=['darkOak','taupe','white','walnut','graphite'][i%5];
      const b=nested(p,x,y,z);
      if(flat){b.rotation.z=Math.PI/2;b.position.x=x+H/2;b.position.y=y+W/2;y+=W}
      else x+=W+.005;
      boxAt(b,0,H/2,0,W*.82,H-.006,D-.008,'white');
      boxAt(b,0,H/2,D/2,W,H,.009,color);
      boxAt(b,-W/2,H/2,0,.004,H,D,color);
      boxAt(b,0,H*.7,D/2+.006,W*.5,.002,.001,'brass');
    }
  }
  function pottery(p,x,y,z,s=1,kind='greige'){
    const v=nested(p,x,y,z);v.scale.setScalar(s);
    vessel(v,0,0,0,[[.001,0],[.069,0],[.108,.027],[.133,.095],[.13,.14],[.106,.18],[.062,.22],[.05,.25],[.048,.278],[.04,.278],[.035,.249]],kind);
  }
  function fruitBowl(p,x,y,z){
    vessel(p,x,y,z,[[.001,.001],[.082,.002],[.17,.018],[.178,.024],[.176,.031],[.161,.027],[.077,.014],[.002,.009]],'bronze');
    const red=new T.MeshStandardMaterial({color:0x8c3022,roughness:.39}),gold=new T.MeshStandardMaterial({color:0x91943e,roughness:.46});
    for(let i=0;i<5;i++){const a=i*2.35;const xx=x+Math.sin(a)*.079,zz=z+Math.cos(a)*.073;
      ball(p,xx,y+.072+(i===4?.046:0),zz,.052,.046,.05,i%3?red:gold);
      bar(p,[xx,y+.108+(i===4?.046:0),zz],[xx+.008,y+.130+(i===4?.046:0),zz-.002],.0022,'darkOak');}
  }
  function counter(p,w,h,d,n,face='lacquer',cavity=0) {
    boxAt(p,0,.051,0,w-.09,.102,d-.07,'shadowGap');
    boxAt(p,0,(h+.10-cavity)/2,0,w,h-.10-cavity,d,'shadowGap',.003);
    for(let i=0;i<n;i++)boxAt(p,-w/2+(i+.5)*w/n,(h+.12)/2,-d/2-.006,w/n-.006,h-.126,.025,face,.002);
  }
  function screen(p,x,y,z,w,h) {
    boxAt(p,x,y,z,w,h,.044,'ink',.015);boxAt(p,x,y,z+.027,w-.016,h-.016,.008,'blackGlass',.004);
  }
  function faucet(p,x,y,z) {
    cylinder(p,x,y+.017,z,.032,.032,.033,'ink');
    arc(p,[[x,y+.02,z],[x,y+.16,z],[x,y+.315,z+.01],[x,y+.334,z+.092],[x,y+.322,z+.192],[x,y+.269,z+.204]],.011,'ink');
    const lever=boxAt(p,x+.037,y+.097,z,.011,.093,.011,'ink',.004);lever.rotation.z=-.23;
  }
  function basin(p,x,y,z,w,d,h,m) {
    // Horizontal ceramic rim and sloping internal faces form an actual open bowl.
    const thick=.044, side=.012;
    boxAt(p,x-w/2+thick/2,y,z,thick,side,d,m,.004);
    boxAt(p,x+w/2-thick/2,y,z,thick,side,d,m,.004);
    boxAt(p,x,y,z-d/2+thick/2,w-2*thick,side,thick,m,.003);
    boxAt(p,x,y,z+d/2-thick/2,w-2*thick,side,thick,m,.003);
    const verts=[],ind=[],coordinates=[];
    for(const [ww,dd,dy] of [[w-2*thick,d-2*thick,0],[w-2*thick-.014,d-2*thick-.014,-.022],[w-2*thick-.08,d-2*thick-.08,-h+.026],[w-2*thick-.13,d-2*thick-.13,-h]]){
      for(const [ax,az] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        verts.push(x+ax*ww/2,y+dy,z+az*dd/2);coordinates.push(ax*.5+.5,az*.5+.5);
      }
    }
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){const a=j*4+i,b=j*4+(i+1)%4;ind.push(a,b,a+4,b,b+4,a+4)}
    ind.push(12,14,13,12,15,14);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(coordinates,2));g.setIndex(ind);g.computeVertexNormals();
    const o=object(p,g,m);o.material.side=T.DoubleSide;cylinder(p,x,y-h+.005,z,.018,.018,.006,'chrome');
  }
  const kitchenSource='Стр. PDF 14, 15, 55–63';
  const upperSource='Стр. PDF 16, 94–101',childSource='Стр. PDF 16, 112–118';
  {
    const p=at('kitchen-counter','Рабочая столешница, мойка и посудомоечная машина','Кухня-столовая',0,180.7,661.2,0,kitchenSource,'По листам 14 и 54 рабочая часть занимает три секции поперечной стены. Мойка в средней секции, встроенная посудомоечная машина справа от неё на плане.');
    const x=-.012,W=1.80,D=.60,w=.50,d=.405,y=.892;
    counter(p,W,y-.015,D-.034,3,'lacquer',.17);
    boxAt(p,(-W/2+x-w/2)/2,y,0,W/2+x-w/2,.027,D,'marble',.006);
    boxAt(p,(W/2+x+w/2)/2,y,0,W/2-x-w/2,.027,D,'marble',.006);
    for(const sign of [-1,1])boxAt(p,x,y,sign*(D+d)/4,w,.027,(D-d)/2,'marble');
    basin(p,x,y+.014,0,w,d,.155,'graphite');faucet(nested(p,x,y+.014,D/2-.043,Math.PI),0,0,0);
    const apron=boxAt(p,0,1.196,.303,W,.616,.028,'splash');apron.userData.keepUV=true;
    for(let i=0;i<3;i++){const xx=-W/2+(i+.5)*W/3;
      boxAt(p,xx,2.035,.10,W/3-.007,.97,.37,'lacquer',.003);}
    boxAt(p,0,1.55,-.075,W,.014,.012,'strip');
    const splash=nested(p,0,0,.279,Math.PI);wash(splash,0,1.51,.011,W,.53);
    for(let i=0;i<2;i++)vessel(p,.60+i*.142,.906,.14,[[.003,0],[.043,0],[.045,.109],[.048,.119],[.044,.124],[.033,.12]],'ink');
    cup(p,-.62,.025,.906);obstacle(p,W,D);
  }
  {
    const p=at('kitchen-columns','Холодильник, пеналы, духовка и СВЧ','Кухня-столовая',0,274.4,661.2,0,kitchenSource,'Три высокие секции примыкают к рабочей столешнице на поперечной стене кухни. Духовка и СВЧ находятся на оси крайних розеток K10–K12. Размеры ниш зависят от техники.');
    counter(p,1.80,2.56,.597,3);
    for(const [y,h] of [[1.16,.565],[1.68,.37]]){
      boxAt(p,.60,y,-.320,.573,h,.044,'ink',.008);
      boxAt(p,.60,y-.035,-.346,.499,h-.14,.012,'blackGlass',.006);
      boxAt(p,.60,y+h/2-.090,-.37,.414,.019,.029,'chrome',.006);
      boxAt(p,.60,y+h/2-.043,-.348,.095,.023,.003,'blackGlass');
    }
    boxAt(p,-.60,.91,-.317,.587,.005,.003,'shadowGap');
    obstacle(p,1.80,.60);
  }
  {
    const pages=[14,23,25,26,55,58],source='Страницы PDF '+pages.join(', ');
    const attach=(id,name,z,note)=>{
      const p=at(id,name,'Кухня-столовая',0,342.5,z,-Math.PI/2,source,note);
      Object.assign(p.userData.record,{pages,status:'Положение по чертежам'});
      return p;
    };
    for(const [id,title,z] of [['washer','Стиральная машина',522.4],['dryer','Сушильная машина',584.3]]){
      const p=attach(id,title,z,'Отдельное напольное место в хозяйственном ряду. На развёртке машины стоят по сторонам хозяйственной мойки. Перед техникой оставлен обзор для проверки размещения.');
      p.userData.record.ifcClass='IfcElectricAppliance';
      boxAt(p,0,.435,0,.583,.852,.555,'lacquer',.026);
      boxAt(p,0,.764,.279,.564,.153,.015,'white',.006);
      const dial=cylinder(p,.144,.768,.294,.035,.035,.020,'chrome');dial.rotation.x=Math.PI/2;
      boxAt(p,-.069,.774,.291,.143,.037,.008,'blackGlass',.004);
      for(const [rad,depth,finish] of [[.205,.284,'trim'],[.179,.293,'ink'],[.148,.300,'blackGlass']]){
        const disc=cylinder(p,0,.409,depth,rad,rad,.016,finish,40);disc.rotation.x=Math.PI/2;
      }
      boxAt(p,0,1.75,-.015,.592,1.62,.53,'lacquer',.004);
      obstacle(p,.59,.56);
    }
    const sink=attach('laundry-basin','Хозяйственная мойка между машинами',553.5,'Умывальный узел в продольном ряду, отдельный от кухонной мойки. Положение по плану 14 и развёртке 54; вентиляцию и доступ к соединениям согласовать с мебельщиком.');
    sink.userData.record.ifcClass='IfcSanitaryTerminal';
    boxAt(sink,0,.374,0,.59,.718,.54,'lacquer',.004);
    boxAt(sink,0,.813,.256,.588,.16,.022,'lacquer',.003);
    for (const sign of [-1,1]){
      boxAt(sink,sign*.253,.877,0,.082,.018,.56,'marble',.002);
      boxAt(sink,0,.877,sign*.235,.428,.018,.090,'marble',.002);
    }
    basin(sink,0,.887,.011,.425,.365,.13,'graphite');
    faucet(sink,0,.889,-.204);
    boxAt(sink,0,2.12,-.043,.595,.84,.47,'lacquer',.004);obstacle(sink,.59,.56);
    const chute=attach('laundry-chute','Приёмник бельепровода и выкатная корзина',616.7,'План и развёртка связывают мастер-душевую с хозяйственным шкафом кухни. Проходка перекрытия и её противопожарное решение требуют отдельного проекта и согласования.');
    boxAt(chute,0,1.84,-.010,.42,1.39,.38,'lacquer',.004);
    for(const sx of [-.269,.269])boxAt(chute,sx,.49,-.006,.032,.93,.49,'walnut',.003);
    boxAt(chute,0,.29,.035,.465,.50,.40,'beige',.023);
    boxAt(chute,0,.469,.245,.125,.02,.014,'bronze',.004);
    obstacle(chute,.57,.53);
    for(const z of [490.3,642.8]){
      const side=attach(z<500?'laundry-store':'laundry-end','Секция хозяйственного шкафа',z,'Шкаф в ряду с постирочной техникой. Распашные фасады показаны в закрытом положении.');
      const width=z<500?.60:.38;
      boxAt(side,0,1.285,0,width,2.55,.56,'lacquer',.005);obstacle(side,width,.56);
    }
  }
  {
    const p=at('waterfall','Кухонный остров с варочной панелью','Кухня-столовая',0,226,569,0,'Страницы PDF 14, 60, 61, 62','Остров 2100 × 1100 × 860 мм и столешница 20 мм по заказной позиции. Панель и вытяжка смещены к рабочему краю по плану. Рисунок камня взят с визуализации.');
    const W=2.10,D=1.10,Y=.86;
    boxAt(p,0,Y/2,.10,W-.11,Y-.04,D-.34,'darkOak',.007);
    for(let i=0;i<3;i++)boxAt(p,-W/2+(i+.5)*W/3,.456,.47,W/3-.009,.78,.029,'lacquer',.004);
    for(let i=0;i<56;i++)boxAt(p,-W/2+.059+i*(W-.118)/55,.43,-.271,.012,.79,.014,'darkOak',.003);
    for(let s of [-1,1])boxAt(p,s*(W/2-.023),Y/2,0,.046,Y,D,'marble',.003);
    boxAt(p,0,Y-.010,0,W,.020,D,'marble',.004);
    boxAt(p,0,Y+.006,.289,.594,.012,.483,'blackGlass',.005);
    for(const xx of [-.148,.148])for(const zz of [.175,.403]){
      const ring=object(p,new T.TorusGeometry(.084,.0015,5,40),'trim',xx,Y+.014,zz);ring.rotation.x=Math.PI/2;
    }
    fruitBowl(p,-.67,Y,-.21);
    cylinder(p,0,2.22,.289,.155,.155,.95,'ink',40);
    cylinder(p,0,1.738,.289,.150,.150,.014,'shadowGap',40);
    const halo=object(p,new T.TorusGeometry(.13,.005,8,40),'strip',0,1.726,.289);halo.rotation.x=Math.PI/2;
    shadow(p,W+.40,D+.53);obstacle(p,W,D);
  }
  {
    const p=at('bar-seating','Три полубарных стула','Кухня-столовая',0,226,539,0,'Страницы PDF 14, 60, 62','Центры сидений по плану, стулья задвинуты под свес. При столешнице 860 мм в модели принят верх сиденья около 650 мм, фактическое изделие выбирается после примерки посадки.');
    for(const xx of [-.58,0,.58])chair(nested(p,xx,0,0,Math.PI),.593,'taupe',.47);
  }
  {
    const p=at('hearth','Консоль камина · заказная позиция кухни','Кухня-столовая',0,226,491,0,'Страницы PDF 14, 60, 61','По деталировке габарит 2100 × 300 × 860 мм, указана паровая модель Airtone Vepo 2100; на плане мебели подписан биокамин. До заказа согласовать тип, паспорт, питание и обслуживание.');
    boxAt(p,0,.430,0,2.10,.860,.300,'marble',.008);boxAt(p,0,.866,0,2.04,.013,.097,'ink',.003);
    for(const v of [-1,1])boxAt(p,0,.938,v*.058,2.04,.135,.004,new T.MeshStandardMaterial({color:0xcecec5,transparent:true,opacity:.22,roughness:.12,depthWrite:false}));
    shadow(p,2.35,.67);obstacle(p,2.10,.30);
  }
  {
    const p=at('dining','Столовая группа на восемь мест','Кухня-столовая',0,203,393,0,kitchenSource,'Стол с деревянным верхом, мягкие стулья с обхватывающей спинкой и светильник над столом по стр. 63.');
    const W=.84,D=1.79,H=.748;
    boxAt(p,0,H,0,W,.043,D,'oak',.018);
    boxAt(p,0,H-.06,0,W-.14,.067,D-.20,'walnut',.012);deskFeet(p,W,D,H);
    for(const zz of [-.615,0,.615]){chair(nested(p,-.574,0,zz,-Math.PI/2));chair(nested(p,.574,0,zz,Math.PI/2))}
    chair(nested(p,0,0,-1.018,Math.PI));chair(nested(p,0,0,1.018));
    fruitBowl(p,0,H+.025,-.14);cup(p,.23,.30,H+.025);
    // A suspended constellation, modelled as small physical rods and light tips.
    const centres=[];
    for(let i=0;i<24;i++){
      const a=i*2.39996,yy=1.78+.71*(i/23),rr=.18+.10*Math.sin(i/23*Math.PI);
      centres.push([Math.cos(a)*rr,yy,Math.sin(a)*rr]);
      ball(p,Math.cos(a)*rr,yy,Math.sin(a)*rr,.010,.010,.010,'lamp');
      if(i>1)bar(p,centres[i-2],centres[i],.0026,'brass');
      if(i>3)bar(p,centres[i-4],centres[i],.0022,'bronze');
    }
    for(const k of [20,22])bar(p,centres[k],[centres[k][0],2.72,centres[k][2]],.0023,'bronze');
    shadow(p,1.18,2.28);obstacle(p,W,D);
  }
  // Furniture upholstery consists of a shaped carcass, separately seamed cushions,
  // and wrinkled covers. Shapes are in metres in the local furniture coordinate system.
  function pillow(p,x,y,z,w,h,d,fabric,lean=0,twist=0) {
    const group=nested(p,x,y,z);group.rotation.set(lean,twist,0);
    const upright=h>d,W=w/2,H=(upright?h:d)/2,thick=(upright?d:h)/2;
    const n=44,rings=9,ps=[],uv=[],ix=[],rim=[];
    const xy=a=>[Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.57),
                  Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.57)];
    for(let side=0;side<2;side++){
      const sign=side?1:-1;
      for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){
        const a=i/n*Math.PI*2,r=j/rings,[ax,ay]=xy(a);
        const wrinkles=Math.sin(a*14+2*Math.sin(a*5)+r*13)*.032*Math.pow(r,3);
        const xx=ax*r*W,yy=ay*r*H;
        const belly=thick*sign*(.045+.955*Math.sqrt(Math.max(0,1-Math.pow(r,3.8)))+wrinkles)+.013*Math.sin(2*a+.55)*r*r;
        ps.push(xx,upright?yy:belly,upright?belly:yy);uv.push(i/n,r);
        if(j<rings&&i<n){const k=side*(rings+1)*(n+1)+j*(n+1)+i;
          if(side)ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);else ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}
        if(side&&j===rings&&i<n){const t=.013*Math.sin(2*a+.55);rim.push(new T.Vector3(xx,upright?yy:t,upright?t:yy))}
      }
    }
    const offset=(rings+1)*(n+1),end=rings*(n+1);
    for(let i=0;i<n;i++){const k=end+i;ix.push(k,k+offset,k+1,k+1,k+offset,k+offset+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    const o=object(group,g,fabric);o.material.side=T.DoubleSide;
    object(group,new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),60,.0028,6,true),fabric==='ivoryFabric'?'beige':fabric);
    return group;
  }
  function leafPlant(p,h=1.35,radius=.40,potRadius=.20,form='palm'){
    const potTop=form==='grass'?h*.42:h*.28;
    vessel(p,0,0,0,[[.001,0],[potRadius*.68,0],[potRadius*.86,potTop*.13],[potRadius,potTop*.67],
      [potRadius*.99,potTop-.012],[potRadius*.96,potTop],[potRadius*.90,potTop],[potRadius*.88,potTop-.026]],'graphite');
    cylinder(p,0,potTop-.018,0,potRadius*.90,potRadius*.87,.018,'soil');
    const foliage=new T.Group(),foliageParts=Array.from({length:3},()=>({positions:[],uv:[],inds:[]}));
    let leafNumber=0,reach=.01;
    function leaflet(a,b,c,w){
      const {positions,uv,inds}=foliageParts[leafNumber++%3],start=positions.length/3;
      const dx=c[0]-a[0],dz=c[2]-a[2],L=Math.hypot(dx,dz)||1;
      const steps=form==='broadleaf'?8:5;
      for(let j=0;j<=steps;j++){
        const t=j/steps,v=1-t;
        const x=v*v*a[0]+2*v*t*b[0]+t*t*c[0],y=v*v*a[1]+2*v*t*b[1]+t*t*c[1],z=v*v*a[2]+2*v*t*b[2]+t*t*c[2];
        const width=w*Math.pow(Math.sin(t*Math.PI),.78)*(.76+.30*t);
        for(const lane of [-1,0,1]){
          const xx=x-lane*width*dz/L,zz=z+lane*width*dx/L;
          positions.push(xx,y-Math.abs(lane)*width*.36,zz);uv.push(t,(lane+1)/2);
          reach=Math.max(reach,Math.hypot(xx,zz));
        }
        if(j<steps){
          const k=start+j*3;inds.push(k,k+1,k+3,k+3,k+1,k+4,k+1,k+2,k+4,k+4,k+2,k+5);
        }
      }
    }
    if(form==='grass'){
      for(let i=0;i<48;i++){
        const a=i*2.40,dist=radius*(.29+.70*random()),rise=(h-potTop)*(.47+.53*random());
        const x=Math.cos(a),z=Math.sin(a);
        leaflet([x*.03,potTop-.014,z*.03],[x*dist*.48,potTop+rise*.78,z*dist*.48],
          [x*dist,potTop+rise,z*dist],.010+.006*random());
      }
    }else{
      const broad=form==='broadleaf',branches=broad?9:13;
      for(let i=0;i<branches;i++){
        const a=i*2.40,tall=(h-potTop)*(.53+.45*random()),len=radius*(.43+.58*random()),ax=Math.cos(a),az=Math.sin(a);
        const pos=t=>[ax*(.025+len*t*t),potTop+tall*Math.sin(t*1.72),az*(.025+len*t*t)];
        arc(foliage,[pos(0),pos(.33),pos(.7),pos(1)],broad?.006:.0038,'darkOak',10);
        for(let j=2;j<=(broad?7:12);j++){
          const t=j/(broad?8:13),m=pos(t),k=(.13+.14*Math.sin(t*3.0))*(1-.43*t)*h;
          for(const sign of [-1,1]){
            const tip=[m[0]-sign*az*k+ax*.055,m[1]+.019+(.40-t)*.085,m[2]+sign*ax*k+az*.055];
            leaflet(m,[(m[0]+tip[0])/2,m[1]+(broad?.054:.032),(m[2]+tip[2])/2],tip,broad?.032+.022*random():.010+.005*random());
          }
        }
      }
    }
    // Fit the real crown as well as the pot to the clear space on the plan.
    const palette={grass:[0x657740,0x76864b,0x506736],broadleaf:[0x415e38,0x527043,0x354e31],palm:[0x51683c,0x627749,0x455b35]}[form];
    foliageParts.forEach(({positions,uv,inds},i)=>{
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(inds);g.computeVertexNormals();
      const leaves=new T.MeshStandardMaterial({name:'Листва · '+(i+1),color:palette[i],roughness:.74,side:T.DoubleSide});object(foliage,g,leaves);
    });
    const shrink=Math.min(1,radius/reach);
    foliage.scale.set(shrink,1,shrink);p.add(foliage);shadow(p,potRadius*2.45,potRadius*2.45);
  }
  function lampPendant(p,x,z,last=1.05){
    cylinder(p,x,2.638,z,.054,.054,.024,'bronze');bar(p,[x,2.63,z],[x,last+.19,z],.0026,'ink');
    cylinder(p,x,last+.095,z,.028,.028,.19,'brass');cylinder(p,x,last+.012,z,.024,.025,.052,'lamp');
    for(let i=0;i<8;i++){const a=i*Math.PI/4;
      bar(p,[x+.034*Math.cos(a),last+.035,z+.034*Math.sin(a)],[x+.034*Math.cos(a),last+.174,z+.034*Math.sin(a)],.0024,'brass')}
  }
  window.LivingLayouts.build({at,item,object,boxAt,bar,arc,ball,cylinder,vessel,nested,pillow,shadow,pottery,cup,
    books,leafPlant,screen,obstacle,obstacles,track,drapes});
  function bedding(p,w,master){
    shadow(p,w+.61,2.65);
    const col=master?'ivoryFabric':'taupe';
    for(const xx of [-1,1])for(const zz of [-1,1])cylinder(p,xx*(w/2-.065),.052,zz*.915,.022,.019,.104,'ink');
    boxAt(p,0,.211,0,w+.13,.288,2.066,col,.088);
    boxAt(p,0,.413,0,w,.242,2.017,'ivoryFabric',.106);
    boxAt(p,0,.593,-.995,w+.13,.88,.16,col,.072);
    if(master)boxAt(p,0,.75,-.909,.006,.47,.005,'taupe');
    const xs=64,zs=72,ps=[],uv=[],idx=[];
    for(let j=0;j<=zs;j++)for(let i=0;i<=xs;i++){
      const u=i/xs,v=j/zs;const sn=2*u-1,edge=Math.max(0,(Math.abs(sn)-.90)/.10),foot=Math.max(0,(v-.94)/.06);
      const sag=.126*edge*edge+.118*foot*foot;
      const wave=master?.028:.012,roll=Math.exp(-Math.pow((v-.13-.024*Math.sin(6*u))/.074,2))*(master?.096:.033);
      const crease=wave*Math.sin(u*26+v*8+.76*Math.sin(v*21))*Math.exp(-v*.67)+.012*Math.cos(u*12-v*23);
      const X=Math.sign(sn)*(Math.min(Math.abs(sn)/.90,1)*(w/2+.009)+.029*edge)+.006*Math.sin(v*18)*edge;
      const Z=-.64+1.648*Math.min(v/.94,1)+.039*foot+.040*(1-v)*Math.sin(u*19);
      ps.push(X,.595+crease+roll-sag,Z);uv.push(u,v);
      if(i<xs&&j<zs){const a=j*(xs+1)+i;idx.push(a,a+xs+1,a+1,a+1,a+xs+1,a+xs+2)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const o=object(p,g,master?'duvet':'charcoal');o.material.side=T.DoubleSide;
    for(const s of [-1,1]){
      const k=nested(p,s*w*.241,.608,-.734,s*.072);
      const pillowMesh=pillow(k,0,.012,0,w*.449,.217,.436,master?'ivoryFabric':'taupe',-.21);pillowMesh.rotation.z=s*.036;
      const x=s*(master?w/2+.325:.85+.29);
      if(master){
        boxAt(p,x,.354,-.796,.467,.247,.378,'lacquer',.04);
        for(const k of [-1,1])bar(p,[x+k*.151,.240,-.823],[x+k*.176,.014,-.782],.016,'darkOak');
        boxAt(p,x,.478,-.792,.398,.008,.316,'darkOak',.003);
      }else{
        boxAt(p,x,.40,-.865,.58,.40,.40,'white',.006);
        for(const y of [.30,.50]){
          boxAt(p,x,y,-.663,.575,.195,.009,'lacquer',.002);
          boxAt(p,x,y+.085,-.656,.134,.009,.009,'ink',.002);
        }
        wetObstacle(p,x,-.865,.58,.40);
      }
      lampPendant(p,x,-.807,.99+s*.077);if(master&&s<0){books(p,x-.11,.485,-.815,2,true);cup(p,x+.078,-.782,.488);}
    }
  }
  {
    const p=at('master-bed','Мастер-спальня · кровать и подвесы','Мастер-спальня',1,191,506,Math.PI/2,upperSource,'Двуспальная кровать развёрнута изголовьем к боковой стене по плану. Текстиль со складками и разновысотные подвесы по стр. 99.');
    bedding(p,1.81,true);obstacle(p,1.89,2.08);
  }
  {
    const p=at('child-bed','Детская · кровать с подвесными тумбами','Детская спальня',1,383,151,0,'Стр. PDF 16, 18, 20, 112, 116–118','Поз. 31–32. По обе стороны изголовья подвесные белые тумбы по 580 × 400 мм с двумя ящиками. Низ тумб на 200 мм от чистого пола по развёртке.');
    p.userData.record.pages=[16,18,20,112,116,117,118];
    bedding(p,1.53,false);obstacle(p,1.64,2.05);
  }
  function headwall(p,w,master){
    boxAt(p,0,.648,0,w,1.24,.078,master?'cliff':'greige');
    boxAt(p,0,1.967,-.034,w,1.355,.064,'greige');
    boxAt(p,0,1.289,.016,w-.032,.018,.016,'strip');
    wash(p,0,1.291,.046,w-.012,.46);
  }
  {
    const p=at('master-headwall','Панели и подсветка изголовья','Мастер-спальня',1,139,506,Math.PI/2,'Стр. PDF 94–101','Виды 99–100 задают рельефный нижний пояс, тёплую подсветку и серо-бежевую верхнюю панель.','finishes');
    headwall(p,3.14,true);
    const child=at('child-headwall','Серые фактурные панели','Детская спальня',1,382,96,0,'Стр. PDF 112–118','Матовая фактура воспроизведена из фрагмента стены на стр. 117.','finishes');
    headwall(child,3.26,false);
  }
  {
    const p=item('master-tv','Мастер-спальня · комод и ТВ 60″','Мастер-спальня',1,489.5,761,-Math.PI/2,'Стр. PDF 16, 18, 20, 95, 97–101','Поз. 28. Подвесной комод 2300 × 400 × 556 мм с девятью ящиками. На развёртке под комодом оставлено 250 мм.');
    p.userData.record.pages=[16,18,20,95,97,98,99,100,101];
    screen(p,0,1.50,.042,1.328,.747);
    boxAt(p,0,.528,.201,2.30,.556,.40,'lacquer',.006);
    for(let i=0;i<3;i++)for(let row=0;row<3;row++)
      boxAt(p,(i-1)*2.30/3,.25+(row+.5)*.556/3,.403,2.30/3-.004,.556/3-.004,.006,'lacquer',.002);
    wetObstacle(p,0,.20,2.30,.40);
    const tv=item('child-screen','Детская · телевизор 60″','Детская спальня',1,495,365,Math.PI,'Стр. PDF 16, 18, 113, 116–118','Экран на южной стене над подвесной тумбой, рядом с дверью в холл.');
    tv.userData.record.pages=[16,18,113,116,117,118];screen(tv,0,1.20,.038,1.328,.747);
    const media=item('child-media-console','Детская · подвесная ТВ-тумба','Детская спальня',1,495,365,Math.PI,'Стр. PDF 18, 20, 113, 116–118','Поз. 33. Подвесная тумба 2000 × 430 мм вдоль стены у входа; фасады по развёртке и ведомости.');
    media.userData.record.pages=[18,20,113,116,117,118];
    boxAt(media,0,.394,.216,2.0,.366,.43,'lacquer',.012);
    for(let i=0;i<4;i++)boxAt(media,(i-1.5)*.50,.394,.43,.496,.36,.009,'lacquer',.003);
    wetObstacle(media,0,.215,2.0,.43);
    const desk=item('child-desk','Детская · консоль SAKARI','Детская спальня',1,731,326,-Math.PI/2,'Стр. PDF 16, 18, 20, 112, 118','Поз. 35. Два выдвижных ящика, 1000 × 350 × 150 мм. Верх консоли на 850 мм от чистого пола по развёртке.');
    desk.userData.record.pages=[16,18,20,112,118];
    boxAt(desk,0,.775,.176,1.0,.150,.35,'lacquer',.006);
    for(const x of [-.25,.25]){
      boxAt(desk,x,.775,.352,.494,.144,.009,'lacquer',.003);
      cylinder(desk,x,.775,.362,.008,.008,.014,'bronze').rotation.x=Math.PI/2;
    }
    wetObstacle(desk,0,.175,1,.35);
    const seat=item('child-desk-chair','Детская · стул у консоли','Детская спальня',1,693,326,-Math.PI/2,'Стр. PDF 16, 18, 20, 118','Поз. 34. У рабочего места нарисован один стул; ведомость указывает два. Количество для заказа нужно согласовать.');
    seat.userData.record.pages=[16,18,20,118];chair(seat,.445,'taupe',.47);obstacle(seat,.47,.48);
  }
  // Finish each plan cell only once. Clipping the combined orthogonal footprint
  // to the actual slab rectangles preserves the stair opening on the upper level.
  function roomAt(f,x,z) {
    if(!f){
      if(z<596&&x>650)return 'Кладовая';
      if(x>655&&z>766)return 'Гардеробная у входа';
      if(x>=490&&x<=655&&z>=686&&z<=850)return 'Санузел';
      if(x>=490&&z>=645)return 'Прихожая';
      if(x>392&&z<538)return 'Гостиная';
      return 'Кухня-столовая';
    }
    if(z<372&&x>=392)return 'Детская спальня';
    if(x<392&&z<593)return 'Лоджия';
    if(z<592||(x>=495&&x<632&&z<680))return 'Холл';
    if(x<495&&z<860)return 'Мастер-спальня';
    if(x<345)return 'Гардеробная спальни';
    if(x<495)return 'Душевая';
    if(x<632&&z>=680&&z<849)return 'Парная';
    return 'Ванная';
  }
  function fitFloors(f) {
    const rects=floors[f],cover=new Map();
    const xs=[...new Set(rects.flatMap(([a,b,c,d])=>[a,c]).concat([345,392,490,495,632,650,655]))].sort((a,b)=>a-b);
    const zs=[...new Set(rects.flatMap(([a,b,c,d])=>[b,d]).concat([372,538,592,593,645,680,686,766,849,850,860]))].sort((a,b)=>a-b);
    for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++) {
      const a=xs[i],b=zs[j],c=xs[i+1],d=zs[j+1],x=(a+c)/2,z=(b+d)/2;
      if(!rects.some(([l,t,r,u])=>x>l&&x<r&&z>t&&z<u))continue;
      const room=roomAt(f,x,z);
      if(!cover.has(room))cover.set(room,[]);
      cover.get(room).push([a,b,c,d]);
    }
    for(const [room,cells] of cover){
      const bath=['Санузел','Душевая','Ванная'].includes(room);
      const tile={
        'Санузел':['ROCERSA Stonehenge White RC 60 × 120 см','washStone',1.20,.60],
        'Ванная':['Cersanit Combination · бежевый','ivory',.44,.20],
        'Душевая':['Atlas Concorde Empire Lasa 60 × 60 см','ivory',.60,.60],
        'Парная':['Italon Loft Honey · под дерево','walnut',.20,1.60]
      }[room];
      const description=tile?tile[0]:'Виниловое покрытие · дуб';
      const p=item('floor-'+f+'-'+String(cover.size)+'-'+cells[0][0]+'-'+cells[0][1],description,room,f,450,550,0,'Планы полов, листы 26–27 (стр. PDF 27–28).','Материал по легенде плана. Раскладка швов схематична. До заказа сверить формат производителя, направление, подрезку и количество по этому помещению.','finishes');
      const cutouts=f?[[495,849,661,891],[499,797,528,849],[350,966,412,990],[738,646,765,745.6]]:[[496,758,544,848],[490,848,655,891]];
      // Keep original element IDs (and notes) when rectangular shaft and
      // installation footprints clip the visible finish into smaller polygons.
      const surfaces=[];
      for(const [a,b,c,d] of cells){
        if(!tile){surfaces.push([a,b,c,d]);continue}
        const xs=[a,...new Set(cutouts.flatMap(r=>[r[0],r[2]]).filter(x=>x>a&&x<c)),c].sort((v,w)=>v-w);
        const zs=[b,...new Set(cutouts.flatMap(r=>[r[1],r[3]]).filter(z=>z>b&&z<d)),d].sort((v,w)=>v-w);
        for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
          const x=(xs[i-1]+xs[i])/2,z=(zs[j-1]+zs[j])/2;
          if(!cutouts.some(([left,top,right,bottom])=>x>left&&x<right&&z>top&&z<bottom))surfaces.push([xs[i-1],zs[j-1],xs[i],zs[j]]);
        }
      }
      const pos=[],uv=[],idx=[];
      for(const [a,b,c,d] of surfaces){
        const start=pos.length/3;
        for(const [px,pz] of [[a,b],[c,b],[c,d],[a,d]]){
          const x=(px-450)*unit,z=(pz-550)*unit;
          pos.push(x,-.002,z);uv.push(x/(bath?1.6:3.26),z/(bath?1.6:3.26));
        }
        idx.push(start,start+2,start+1,start,start+3,start+2);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
      const mesh=object(p,geo,tile?tile[1]:'oak');mesh.userData.keepUV=true;
      if(tile)wallJoints(p,surfaces,tile[2],tile[3]);
    }
  }
  function wallJoints(p,cells,stepX,stepZ){
    for(const [a,b,c,d] of cells){
      const l=(a-450)*unit,r=(c-450)*unit,t=(b-550)*unit,u=(d-550)*unit;
      for(let x=Math.ceil(l/stepX)*stepX;x<r;x+=stepX)boxAt(p,x,-.0007,(t+u)/2,.0016,.0007,u-t,'taupe');
      for(let z=Math.ceil(t/stepZ)*stepZ;z<u;z+=stepZ)boxAt(p,(l+r)/2,-.0007,z,r-l,.0007,.0017,'taupe');
    }
  }
  fitFloors(0); fitFloors(1);
  function curtain(p,w,h,mode='linen'){
    const seg=Math.max(48,Math.ceil(w/.018)),n=7,vert=[],uv=[],ind=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=seg;i++){
      const u=i/seg,v=j/n;
      const wave=Math.sin(u*(mode==='linen'?Math.ceil(w/.095):Math.ceil(w/.064))*Math.PI*2+.24*v);
      const fullness=(.7+.27*v),d=wave*fullness*(mode==='linen'?.044:.018)+.006*Math.cos(v*3+u*9);
      vert.push((u-.5)*w*(.99+.017*v),.009+(h-.018)*v+.006*Math.sin(u*19)*(1-v),d);uv.push(u,v);
      if(j<n&&i<seg){const a=j*(seg+1)+i;ind.push(a,a+1,a+seg+1,a+1,a+seg+2,a+seg+1)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vert,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();
    const curtainMat=mode==='linen'?mat('taupe'):new T.MeshStandardMaterial({color:0xfaf5e7,map:map('weave'),transparent:true,opacity:.63,side:T.DoubleSide,depthWrite:false,roughness:1});
    curtainMat.side=T.DoubleSide;object(p,g,curtainMat);
  }
  function drapes(id,room,f,px,pz,rotation,w,source){
    const p=item(id,'Тюль и боковые портьеры',room,f,px,pz,rotation,source,'Текстиль повторяет складки и палитру визуализации. Размещён вдоль оконных проёмов. Свободная часть сохраняет видимость остекления.');
    const h=levelHeight[f]-.122;
    curtain(nested(p,0,0,.023),w-.016,h,'voile');
    const edge=Math.min(.36,w*.238);
    curtain(nested(p,-w/2+edge*.48,0,.089),edge,h);
    curtain(nested(p,w/2-edge*.48,0,.089),edge,h);
    boxAt(p,0,h+.012,.028,w+.036,.026,.076,'trim',.007);
  }
  drapes('living-window','Гостиная',0,396,221,Math.PI/2,1.88,'Стр. PDF 67–72');
  drapes('child-window','Детская спальня',1,396,221,Math.PI/2,1.88,'Стр. PDF 116–118');
  drapes('dining-window','Кухня-столовая',0,212,456,0,.98,'Стр. PDF 63');
  drapes('dining-corner','Кухня-столовая',0,282,401,Math.PI/2,1.34,'Стр. PDF 63');
  // Elevation 3–4 is read from the sink corner towards the dining room.
  {
    const p=item('kitchen-rock','Кухня · рельефная стена напротив острова','Кухня-столовая',0,162.06,793,Math.PI/2,
      'Страницы PDF 21, 43, 56, 61','Стена 3–4 длиной 5148 мм. От острова видно, как скала начинается у потолка в 899 мм от угла у мойки и спускается вправо до пола за 871 мм до торца у столовой. В легенде указан Laparet Diona Карвинг 600 × 1200 мм, на виде — объёмный рельеф. Радиатор у скалы показан на развёртке и визуализации, план отопления указывает другой простенок. Согласовать прибор, образец отделки, вес, крепление и чистовую высоту до заказа.','finishes');
    Object.assign(p.userData.record,{pages:[21,43,56,61],status:'Контур по развёртке, фактура по визуализации'});
    const W=5.148,H=levelHeight[0]-.034,vertices=[],uv=[],indices=[],columns=34,stride=columns+2;
    // Digitised bends of the exposed rock edge in metres from the left corner.
    // Sampling by height preserves the two overhanging notches in the drawing.
    const edge=[[0,W-.871],[.1556,3.776],[.2653,3.829],[.4796,3.417],[.6378,2.369],
      [.7347,2.135],[.8316,1.461],[.8571,1.805],[.8980,1.341],[1,.899]];
    const rows=[];
    for(let j=1;j<edge.length;j++){
      const [a,x0]=edge[j-1],[b,x1]=edge[j],steps=Math.ceil((b-a)*H/.076);
      for(let k=0;k<steps;k++){
        const t=k/steps,y=H*(a+(b-a)*t);
        const grain=.012*Math.sin(Math.PI*t)*Math.sin(43*y+.6*Math.sin(24*y));
        rows.push([y,x0+(x1-x0)*t+grain]);
      }
    }
    rows.push([H,edge[edge.length-1][1]]);
    // The projected wall footprint lies inside the uninterrupted stone in
    // the album photograph, clear of the hood, radiator and furniture.
    for(const [j,[y,left]] of rows.entries()){
      const imageY=475-271*y/H;
      vertices.push(left-W/2,y,0);uv.push((239+86*left)/800,1-imageY/800);
      for(let i=0;i<=columns;i++){
        const x=left+(W-left)*i/columns;
        const depth=.031+.010*Math.sin(13*x+8*y+1.4*Math.sin(5*x-3*y))+.007*Math.cos(23*x-4*y)*Math.sin(17*y+8*x);
        vertices.push(x-W/2,y,depth);uv.push((239+86*x)/800,1-imageY/800);
      }
      if(j===0)continue;
      for(let i=0;i<stride-1;i++){
        const a=(j-1)*stride+i;indices.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const photograph='assets/references/61.jpg',texture=textureLoader.load(window.ASSETS?.[photograph]||photograph);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const reliefMat=new T.MeshStandardMaterial({color:0xfffdf7,map:texture,bumpMap:texture,bumpScale:.013,roughness:.92});
    object(p,g,reliefMat).userData.keepUV=true;
    boxAt(p,0,H-.008,.057,W-.13,.008,.007,'strip');wash(p,0,H-.015,.060,W-.13,.44);
  }
  function track(p,a,b,y,positions){
    bar(p,[a[0],y,a[1]],[b[0],y,b[1]],.010,'ink');
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    for(const t of positions){
      const x=a[0]+dx*t,z=a[1]+dz*t;
      cylinder(p,x,y-.047,z,.030,.034,.09,'ink',20);
      cylinder(p,x,y-.094,z,.025,.025,.005,'lamp',20);
      const rail=boxAt(p,x+dx/len*.17,y-.012,z+dz/len*.17,.012,.012,.19,'strip');rail.rotation.y=Math.atan2(dx,dz);
    }
  }
  for(const [id,name,f,px,pz,w,d,ref] of [
    ['k','Кухня-столовая',0,321,819,2.87,2.75,61],
    ['m','Мастер-спальня',1,329,722,2.95,2.25,99],['d','Детская спальня',1,519,244,2.40,2.52,117],
    ['h','Холл',1,508,482,1.96,1.80,83],['v','Ванная',1,686,716,.79,2.06,91],['e','Прихожая',0,706,714,.66,.83,47]
  ]){
    const p=item('ceiling-'+id,'Встроенный свет · трековая композиция',name,f,px,pz,0,'Стр. PDF 35–37, '+ref,'Визуальное исполнение светильников по рендерам. Точки подключения, группы и высоты смотреть на слое электрики.','finishes');
    const y=levelHeight[f]-.055;
    track(p,[-w/2,-d/2],[-w/2,d/2],y,[.14,.57,.86]);track(p,[w/2,-d/2],[w/2,d/2],y,[.24,.66]);
    track(p,[-w/2,-d/2],[w/2,-d/2],y,[]);track(p,[-w/2,d/2],[w/2,d/2],y,[]);
  }
  {
    const p=item('entry-cladding','Прихожая · отделка входной двери и уступа','Прихожая',0,759,714,-Math.PI/2,
      'Страницы PDF 8, 14, 43, 45, 47','Проём ПР-1 показан закрытым со стороны квартиры. Тёмная декоративная штукатурка типа 1 огибает уступ слева, если смотреть из прихожей на входную дверь. Длина его граней по развёртке 497 и 355 мм. Расположение светильника и отделка полотна — по интерьерному виду.','finishes');
    p.userData.record.pages=[8,14,43,45,47];
    const h=levelHeight[0]-.034, doorW=76*unit, left=(652-714)*unit, right=(761.5-714)*unit;
    const reentrant=(759-732)*unit, panelDepth=.012;
    boxAt(p,0,1.015,-.004,doorW-.074,2.03,.026,'graphite',.003);
    for(const s of [-1,1])boxAt(p,s*(doorW/2-.022),1.037,.018,.044,2.074,.039,'ink');
    boxAt(p,0,2.052,.018,doorW,.044,.039,'ink');
    boxAt(p,-.265,1.045,.013,.028,1.49,.010,'trim',.003);
    for(const y of [.91,1.05]){const lock=cylinder(p,-.343,y,.027,.014,.014,.014,'chrome');lock.rotation.x=Math.PI/2}
    for(const [a,b] of [[left,-doorW/2],[doorW/2,right]])boxAt(p,(a+b)/2,h/2,panelDepth/2,b-a,h,panelDepth,'entryPlaster');
    boxAt(p,0,(h+2.074)/2,panelDepth/2,doorW,h-2.074,panelDepth,'entryPlaster');
    boxAt(p,left+panelDepth/2,h/2,reentrant/2,panelDepth,h,reentrant,'entryPlaster');
    boxAt(p,left-.497/2,h/2,reentrant+panelDepth/2,.497,h,panelDepth,'entryPlaster');
    boxAt(p,(left+right)/2,h-.010,.024,right-left,.010,.008,'strip');
    wash(p,(left+right)/2,h-.017,.026,right-left,.38);
    const lampZ=reentrant*.51;
    boxAt(p,left+.024,2.330,lampZ,.024,.094,.069,'ink',.006);
    bar(p,[left+.027,2.330,lampZ],[left+.150,2.330,lampZ],.008,'ink');
    bar(p,[left+.150,2.330,lampZ],[left+.150,2.170,lampZ],.0035,'ink');
    cylinder(p,left+.150,2.160,lampZ,.021,.023,.035,'brass');
    ball(p,left+.150,2.127,lampZ,.021,.025,.021,'lamp');
    const shade=new T.MeshStandardMaterial({color:0xe4ddca,roughness:.075,metalness:.19,transparent:true,opacity:.15,depthWrite:false});
    ball(p,left+.150,2.086,lampZ,.093,.092,.093,shade);
    // The drawer front faces the room. Its back bears on the entrance wall,
    // and its left side meets the 355 mm return shown in elevation 2–3.
    const cabinet=item('entry-console','Прихожая · подвесная тумба у входной двери','Прихожая',0,759-panelDepth/unit,652+(panelDepth+.150)/unit,-Math.PI/2,
      'Страницы PDF 14, 43, 45, 46, 47','300 × 355 × 300 мм. Низ на 650 мм, столешница на 950 мм от чистого пола. Два выдвижных фасада по 142 мм, столешница 16 мм под дуб Сакраменто коричневый H1142 ST36, фасады NCS S 8500-N. На листе 45 предусмотрены металлические закладные. Высоту зафиксировать от чистого пола, узел закладной согласовать с мебельщиком до отделки.');
    Object.assign(cabinet.userData.record,{pages:[14,43,45,46,47],status:'Габариты и установка по развёртке и заказной позиции'});
    boxAt(cabinet,0,.792,.174,.300,.284,.348,'entryLacquer');
    for(const y of [.721,.863])boxAt(cabinet,0,y,.348,.298,.140,.014,'entryLacquer');
    boxAt(cabinet,0,.942,.1775,.300,.016,.355,'darkOak',.0018);
    cylinder(cabinet,.033,.974,.187,.021,.023,.047,'smoked');
    for(let i=0;i<5;i++)bar(cabinet,[.033,.994,.187],[.033+Math.cos(i*2.39)*.043,1.116+.012*Math.sin(i),.187+Math.sin(i*2.39)*.026],.0016,'walnut');
    wetObstacle(cabinet,0,.1775,.300,.355);
    const hall=item('entry-seat','Прихожая · мягкий пуф у уступа','Прихожая',0,714,632,0,'Страницы PDF 14, 47, 48','Пуф стоит на полу перед наружным углом уступа. Положение по мебельному плану, округлая форма обивки и короткие тёмные опоры — по визуализации.');
    hall.userData.record.pages=[14,47,48];
    shadow(hall,.56,.55);vessel(hall,0,0,0,[[.001,.057],[.156,.059],[.204,.090],[.222,.177],[.216,.304],[.178,.366],[.088,.388],[.001,.390]],'beige');
    for(const a of [-.25,1.84,3.94])bar(hall,[Math.cos(a)*.190,.007,Math.sin(a)*.190],[Math.cos(a)*.206,.143,Math.sin(a)*.206],.011,'ink');
    obstacle(hall,.44,.44);
  }
  function wallPanel(p,w,h,material,light){
    boxAt(p,0,h/2,0,w,h,.022,material,.003);
    const spacing=material==='ivory'||material==='washStone'||material==='suiteStone'?.60:.48;
    for(let xx=-w/2+spacing;xx<w/2-.02;xx+=spacing)boxAt(p,xx,h/2,.013,.0016,h,.003,'taupe');
    if(light){boxAt(p,0,h-.008,.022,w-.018,.011,.012,'strip');wash(p,0,h-.019,.025,w-.015,.54)}
  }
  // Centres and wall faces are digitised in the furniture plans' 1200 px frame.
  // Local +Z points into a room when an assembly is attached to a wall.
  const wetSheets = {
    lower: [14,23,25,26,52,53,54],
    bath: [16,24,25,26,88,89,90,91,92,93],
    suite: [16,24,25,26,102,103,104,105],
    sauna: [9,16,24,33,89,92,93]
  };
  function wetItem(id,name,room,f,x,z,rotation,sheets,note,ifcClass='IfcFurniture',stage='interior'){
    const source='Страницы PDF '+sheets.join(', ');
    const p=at(id,name,room,f,x,z,rotation,source,note,stage);
    Object.assign(p.userData.record,{pages:sheets,ifcClass,status:'Положение по чертежам'});
    return p;
  }
  function wetObstacle(p,x,z,w,d){
    const center=new T.Vector3(x,0,z).applyAxisAngle(new T.Vector3(0,1,0),p.rotation.y).add(p.position);
    const c=Math.abs(Math.cos(p.rotation.y)),s=Math.abs(Math.sin(p.rotation.y));
    const dx=(c*w+s*d)/unit/2,dz=(s*w+c*d)/unit/2;
    const px=center.x/unit+450,pz=center.z/unit+550;
    obstacles.push({a:px-dx,b:pz-dz,c:px+dx,d:pz+dz,f:p.userData.record.level,g:2,id:p.userData.record.id});
  }
  const wetGlass=new T.MeshStandardMaterial({name:'Душевое стекло',color:0xb8d3ce,metalness:.08,roughness:.105,transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide});
  const saunaGlass=new T.MeshStandardMaterial({name:'Тонированное стекло парной',color:0x59423d,metalness:.10,roughness:.13,transparent:true,opacity:.37,depthWrite:false,side:T.DoubleSide});
  function framedPane(p,x,z,w,h,angle,glass,frame,start=.023,handle=false){
    const panel=nested(p,x,start,z,angle),edge=.014;
    boxAt(panel,0,h/2,0,w-.016,h-.014,.008,glass);
    for(const k of [-1,1]){
      boxAt(panel,k*(w/2-edge/2),h/2,0,edge,h,.021,frame);
      boxAt(panel,0,(k+1)/2*(h-edge)+edge/2,0,w-edge*2,edge,.021,frame);
    }
    if(handle){
      const offset=w/2-.063;
      for(const y of [.89,1.10])bar(panel,[offset,y,-.009],[offset,y,-.055],.007,frame);
      bar(panel,[offset,.88,-.055],[offset,1.11,-.055],.009,frame);
    }
    // Narrow strips follow an angled leaf instead of blocking the usable
    // triangular space on either side of one large axis-aligned box.
    const c=Math.cos(angle),s=Math.sin(angle);
    const pieces=Math.abs(c*s)>.02?Math.ceil(w/.08):1;
    const width=Math.abs(c)*w/pieces+Math.abs(s)*.012;
    const depth=Math.abs(s)*w/pieces+Math.abs(c)*.012;
    for(let i=0;i<pieces;i++){
      const offset=((i+.5)/pieces-.5)*w;
      wetObstacle(p,x+c*offset,z-s*offset,width,depth);
    }
  }
  // Deck and bowl share the same open rim. Superellipse rings reproduce the
  // broad flat ledge of the bathtub and the softer radius of the basin's well.
  function openBowl(p,x,z,y,w,d,h,material){
    const segments=48,vertices=[],uv=[],indices=[];
    const rim=Math.min(.063,w*.095,d*.12);
    const rings=[[w,d,y,15],[w-rim*2,d-rim*2,y,4.0],
      [w-rim*2-.014,d-rim*2-.014,y-.024,4],
      [(w-rim*2)*.80,(d-rim*2)*.87,y-h+.023,3.8],
      [(w-rim*2)*.69,(d-rim*2)*.76,y-h,3.4]];
    for(const [width,depth,yy,power] of rings){
      for(let j=0;j<segments;j++){
        const a=j*2*Math.PI/segments,c=Math.cos(a),s=Math.sin(a);
        const xx=x+Math.sign(c)*Math.pow(Math.abs(c),2/power)*width/2;
        const zz=z+Math.sign(s)*Math.pow(Math.abs(s),2/power)*depth/2;
        vertices.push(xx,yy,zz);uv.push(xx,zz);
      }
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<segments;j++){
      const a=i*segments+j,b=i*segments+(j+1)%segments;
      indices.push(a,a+segments,b,b,a+segments,b+segments);
    }
    const center=vertices.length/3,base=(rings.length-1)*segments;
    vertices.push(x,y-h,z);uv.push(x,z);
    for(let j=0;j<segments;j++)indices.push(base+j,center,base+(j+1)%segments);
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    mesh.setIndex(indices);mesh.computeVertexNormals();object(p,mesh,material);
  }
  function sanitaryTap(p,x,y,z){
    boxAt(p,x,y,z+.006,.16,.065,.016,'ink',.014);
    bar(p,[x-.037,y,z+.002],[x-.037,y,z+.162],.010,'ink');
    bar(p,[x-.037,y,z+.16],[x-.037,y-.036,z+.16],.010,'ink');
    bar(p,[x+.041,y,z+.012],[x+.041,y,z+.054],.015,'ink');
    bar(p,[x+.041,y,z+.052],[x+.041,y-.045,z+.052],.006,'ink');
  }
  function mixerAndHose(p,x,y,z,orientation,wide=true){
    const m=nested(p,x,y,z,orientation);
    boxAt(m,0,0,.009,wide?.24:.061,.073,.018,'ink',.009);
    const positions=wide?[-.060,.064]:[0];
    for(const xx of positions)bar(m,[xx,0,.015],[xx,0,.054],.019,'ink');
    const hx=wide?.167:.052;
    bar(m,[hx,.078,.01],[hx,.078,.054],.013,'ink');
    arc(m,[[hx,.027,.063],[hx+.048,-.21,.102],[hx+.035,-.44,.115],
      [hx-.028,-.47,.112],[hx-.084,-.28,.085],[hx-.075,-.020,.054]],.006,'ink',19);
    bar(m,[hx,.039,.060],[hx,.205,.083],.012,'ink');
  }
  function rainHead(p,x,z,y){
    cylinder(p,x,y+.048,z,.019,.019,.074,'ink');
    boxAt(p,x,y,z,.265,.022,.265,'ink',.007);
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++)
      cylinder(p,x+i*.039,y-.012,z+j*.039,.003,.003,.003,'trim',6);
  }
  const enclosedShowers=[
    {id:'entry',name:'Душевая зона первого этажа',room:'Санузел',floor:0,x:393,z:501.7,w:.97,d:.782,side:1,sheets:wetSheets.lower,control:1.05},
    {id:'suite',name:'Душевая зона при мастер-спальне',room:'Душевая',floor:1,x:330.3,z:654.5,w:.955,d:.871,side:-1,sheets:wetSheets.suite,control:1.00}
  ];
  for(const a of enclosedShowers){
    const p=wetItem('shower-'+a.id,a.name,a.room,a.floor,a.x,a.z,0,a.sheets,
      'Площадка, линейный лоток, потолочный и ручной душ. Контур по плану. Поз. 7–9 повторены в двух помещениях; комплектность и высоту трапа сверить до разводки.','IfcSanitaryTerminal');
    const wall=-a.side*a.w/2;
    const surface=a.floor?'suiteStone':'washStone';
    boxAt(p,0,.014,0,a.w,.022,a.d,surface,.004);
    boxAt(p,wall+a.side*.088,.027,0,.055,.006,a.d*.71,'ink');
    boxAt(p,wall+a.side*.088,.031,0,.041,.002,a.d*.71-.011,surface);
    const lining=wetItem('tile-'+a.id,'Облицовка душевой зоны',a.room,a.floor,a.x,a.z,0,a.sheets,
      'Две поверхности душа по развёрткам. Рисунок плитки оцифрован с соответствующего вида из альбома.','IfcCovering','finishes');
    wallPanel(nested(lining,wall+a.side*.015,0,0,a.side*Math.PI/2),a.d,levelHeight[a.floor]-.052,surface,false);
    wallPanel(nested(lining,0,0,-a.side*(a.d/2-.019),a.side===1?0:Math.PI),a.w,levelHeight[a.floor]-.052,surface,false);
    rainHead(p,0,0,levelHeight[a.floor]-.122);
    mixerAndHose(p,wall+a.side*.027,a.control,0,a.side*Math.PI/2);
    const screen=wetItem('screen-'+a.id,'Стеклянное ограждение душа',a.room,a.floor,a.x,a.z,0,a.sheets,
      'Чёрный профиль по визуализациям. Для виртуального прохода створка показана открытой вдоль боковой стенки. Исполнение, ход и ширину в свету согласовать после облицовки.','IfcDoor');
    // Free long side is east of the lower tray and west of the suite tray.
    // The corner return faces the central part of the room in each case.
    const sx=a.side*a.w/2,returnZ=a.side*a.d/2,doorW=a.d-.16;
    framedPane(screen,0,returnZ,a.w,2.01,0,wetGlass,'ink');
    framedPane(screen,sx,returnZ-a.side*.075,.15,2.01,Math.PI/2,wetGlass,'ink');
    framedPane(screen,sx-a.side*doorW/2,-returnZ+a.side*.018,doorW,2.01,0,wetGlass,'ink',.023,true);
  }
  {
    const p=wetItem('shower-bath','Открытый душ рядом с ванной','Ванная',1,491.5,600.2,0,wetSheets.bath,
      'Отдельное место для душа на общем полу, дальше по ванной за входом в парную. Поз. 13, 19, 20. Смеситель на торцевой стене, квадратный трап на оси перед ванной. Отметку выпуска и уклоны уточнить в рабочем проекте.','IfcSanitaryTerminal');
    const drainZ=(558.9-600.2)*stationScale;
    boxAt(p,0,.010,drainZ,.137,.010,.137,'ink',.002);
    boxAt(p,0,.016,drainZ,.121,.005,.121,'ivory',.002);
    rainHead(p,0,0,levelHeight[1]-.122);
    mixerAndHose(p,0,1.10,.146,Math.PI);
  }
  {
    const p=wetItem('bath-end','Мраморная облицовка ванной','Ванная',1,510.5,608.2,Math.PI,wetSheets.bath,
      'Торцевая стена образует нишу рядом с ванной. Тёплая подсветка и рисунок плит по визуализации.','IfcCovering','finishes');
    wallPanel(p,1.30,2.65,'ivory',true);
    const side=wetItem('bath-side','Боковая облицовка у ванны','Ванная',1,541.5,564.7,-Math.PI/2,wetSheets.bath,
      'Облицовка вдоль длинного борта ванны. Раскладку уточнить по обмеру.','IfcCovering','finishes');
    wallPanel(side,1.73,2.65,'ivory',true);
    const other=wetItem('bath-vanitywall','Облицовка у умывальника и инсталляции','Ванная',1,522.5,469.5,-Math.PI/2,wetSheets.bath,
      'На участке до уступа — круг зеркала, на участке над инсталляцией — скрытый ревизионный люк.','IfcCovering','finishes');
    wallPanel(other,1.81,2.65,'ivory',true);
    const tub=wetItem('bathtub','Прямоугольная ванна NTBagno Trieste 180 × 76 см','Ванная',1,522.5,562.5,0,wetSheets.bath,
      'Поз. 11, 12. Ванна вдоль правой на плане стены, наполнение с короткого торца. Длину 1800 и ширину 760 мм даёт ведомость. Перед заказом сверить нишу, занос, ревизионный экран и нагрузку наполненной ванны.','IfcSanitaryTerminal');
    const W=.76,D=1.8,H=.60;
    for(const s of [-1,1]){
      boxAt(tub,s*(W/2-.010),H/2,0,.020,H,D,'lacquer',.005);
      boxAt(tub,0,H/2,s*(D/2-.010),W-.034,H,.020,'lacquer',.005);
    }
    openBowl(tub,0,0,H,W,D,.383,'porcelain');
    cylinder(tub,0,H-.378,-.48,.027,.027,.006,'chrome');
    const mixer=nested(tub,.08,H+.02,-D/2+.065,0);
    bar(mixer,[0,0,0],[0,.12,0],.014,'ink');bar(mixer,[0,.12,0],[0,.12,.17],.013,'ink');
    boxAt(mixer,.078,.022,0,.056,.046,.048,'ink',.006);
    shadow(tub,W+.07,D+.09);obstacle(tub,W,D);
  }
  function vanity(id,suite,x,z){
    const room=suite?'Душевая':'Ванная',pages=suite?wetSheets.suite:wetSheets.bath;
    const width=suite?.675:1.005,depth=suite?.515:.51;
    const p=wetItem(id,'Умывальник и зеркало · '+(suite?'мастер-душевая':'большая ванная'),room,1,x,z,-Math.PI/2,pages,
      (suite?'Корпус 675 × 800 мм, вытянутое зеркало 600 × 1650 мм.':'Ширина тумбы 1005 мм, круглое зеркало 900 мм. ')+
      ' Размеры по развёрткам. До заказа согласовать с дизайнером разночтение поз. 16 и 21 на плане и в ведомости.','IfcSanitaryTerminal');
    const bottom=suite?.095:.21,top=.80;
    boxAt(p,0,(bottom+top-.10)/2,depth*.5,width,top-bottom-.10,depth,'lacquer',.010);
    for(const s of [-1,1])boxAt(p,s*(width/2-.010),top-.072,depth/2,.020,.133,depth,'porcelain',.004);
    boxAt(p,0,top-.071,depth-.008,width,.135,.020,'porcelain',.005);
    openBowl(p,0,depth/2,top,width,depth,.132,'porcelain');
    cylinder(p,0,top-.128,depth/2-.08,.018,.018,.007,'chrome');
    if(suite){
      boxAt(p,0,.045,depth*.53,width-.060,.09,depth-.045,'shadowGap');
      boxAt(p,0,.37,depth+.003,.003,.54,.002,'taupe');
      function roundedBottomMirror(w,h,bottom,offset,m){
        const shape=new T.Shape(),r=w/2,cy=bottom+r;
        shape.moveTo(-r,bottom+h);shape.lineTo(-r,cy);shape.absarc(0,cy,r,Math.PI,2*Math.PI,false);
        shape.lineTo(r,bottom+h);shape.closePath();
        object(p,new T.ShapeGeometry(shape,26),m,0,0,offset);
      }
      roundedBottomMirror(.60,1.65,1.05,.041,'ink');
      roundedBottomMirror(.574,1.623,1.064,.044,'mirror');
    }else{
      boxAt(p,0,.432,depth+.003,width-.013,.003,.003,'taupe');
      const surface=cylinder(p,0,1.56,.040,.438,.438,.009,'mirror',64);surface.rotation.x=Math.PI/2;
      object(p,new T.TorusGeometry(.446,.008,8,72),'ink',0,1.56,.042);
      object(p,new T.TorusGeometry(.456,.005,8,72),'strip',0,1.56,.025);
    }
    sanitaryTap(p,0,suite?1.00:.98,.016);
    wetObstacle(p,0,depth/2,width,depth);
  }
  vanity('vanity-upper',false,522.1,446.0);
  vanity('vanity-suite',true,354.7,613.6);
  {
    const p=wetItem('vanity-entry','Угловой напольный умывальник SHATTER A','Санузел',0,467.0,580.7,Math.PI,wetSheets.lower,
      'Поз. 5, 6. Умывальник стоит на полу в правом нижнем углу плана. В углу сходятся две зеркальные плоскости. Подвод и размер изделия сверить по технической карте.','IfcSanitaryTerminal');
    // A quadrant-shaped pedestal follows the corner symbol on sheet 14.
    const r=.39,top=.84,outer=new T.Shape();
    outer.moveTo(0,0);outer.lineTo(r,0);
    for(let j=1;j<=24;j++){const a=j*Math.PI/48;outer.lineTo(r*Math.cos(a),-r*Math.sin(a))}
    outer.closePath();
    const hole=new T.Path();hole.absellipse(.146,-.147,.111,.103,0,2*Math.PI,false,0);outer.holes.push(hole);
    const pedestal=new T.ExtrudeGeometry(outer,{depth:top,bevelEnabled:false,curveSegments:26});
    pedestal.rotateX(-Math.PI/2);object(p,pedestal,'ivory');
    const cup=vessel(p,.146,top-.117,.147,[[.001,0],[.062,.003],[.094,.045],[.111,.117]],'porcelain');
    cup.scale.z=.93;cup.material.side=T.DoubleSide;
    cylinder(p,.146,top-.112,.147,.014,.014,.005,'chrome');
    const tap=nested(p,.068,top,.061,.55);faucet(tap,0,0,0);
    boxAt(p,.41,1.325,-.002,.82,2.65,.010,'mirror');
    boxAt(p,-.002,1.325,.41,.010,2.65,.82,'mirror');
    wetObstacle(p,.166,.166,.332,.332);
  }
  function wc(id,room,f,x,z,angle,ref,whitePlate=false){
    const p=wetItem(id,'Подвесной унитаз и кнопка смыва',room,f,x,z,angle,ref,
      'Крепление привязано к стене инсталляции. Чаша показана по типу Ceramica Nova Mia, проектная поз. 2. Монтажные размеры проверить по паспорту.','IfcSanitaryTerminal');
    boxAt(p,0,.32,.115,.333,.176,.232,'porcelain',.060);
    ball(p,0,.30,.275,.178,.128,.255,'porcelain');
    const lid=ball(p,0,.411,.263,.173,.027,.245,'porcelain');lid.rotation.x=-.028;
    const plate=whitePlate?'porcelain':'ink';
    boxAt(p,0,.981,.010,.205,.113,.016,plate,.005);
    for(const xx of [-.041,.046])boxAt(p,xx,.981,.021,.065,.044,.004,whitePlate?'trim':'smoked',.003);
    shadow(p,.48,.65,0,.247);
    wetObstacle(p,0,.257,.35,.515);
  }
  wc('wc-lower','Санузел',0,396.6,552.8,Math.PI/2,wetSheets.lower);
  wc('wc-upper','Ванная',1,522.2,495.1,-Math.PI/2,wetSheets.bath,true);
  wc('wc-suite','Душевая',1,284.5,664.3,Math.PI,wetSheets.suite);
  for(const [id,room,f,x,z,angle,sheets] of [
    ['entry','Санузел',0,417.8,580.8,Math.PI,wetSheets.lower],
    ['bath','Ванная',1,522.2,476.5,-Math.PI/2,wetSheets.bath],
    ['suite','Душевая',1,265.4,643.6,Math.PI/2,wetSheets.suite]
  ]){
    const p=wetItem('bidet-'+id,'Гигиенический душ у унитаза',room,f,x,z,angle,sheets,
      'Позиция 15, настенный гарнитур рядом с унитазом. Проверить встроенную часть, сторону пользования и высоту держателя.','IfcSanitaryTerminal');
    mixerAndHose(p,0,.69,0,0,false);
  }
  for(const [id,room,f,x,z,angle,pages] of [
    ['lower','Санузел',0,466.5,508.8,-Math.PI/2,wetSheets.lower],
    ['upper','Ванная',1,483,423.3,0,wetSheets.bath]
  ]){
    const p=wetItem('towel-'+id,'Вертикальный полотенцесушитель',room,f,x,z,angle,pages,
      'Электрический прибор на стене по развёртке. Место вывода, модель, мощность и способ подключения уточняют до облицовки.');
    for(let i=0;i<4;i++)boxAt(p,(i-1.5)*.032,1.50,.048,.019,1.20,.026,'ink',.005);
    for(const y of [1.01,1.88])boxAt(p,0,y,.028,.125,.018,.056,'ink');
  }
  for(const [id,room,f,x,z,angle,pages] of [
    ['lower','Санузел',0,466.4,512.4,-Math.PI/2,wetSheets.lower],
    ['suite','Душевая',1,355.1,612.8,-Math.PI/2,wetSheets.suite]
  ]){
    const p=wetItem('tile-wall-'+id,'Облицовка стены у входа и приборов',room,f,x,z,angle,pages,
      'Расположение по развёрткам. Мокрую облицовку и расположение закладных уточнить по фактической высоте помещения.','IfcCovering','finishes');
    wallPanel(p,id==='lower'?1.16:.66,levelHeight[f]-.055,id==='lower'?'washStone':'suiteStone',false);
  }
  for(const [id,room,f,centres,pages] of [
    ['lower','Санузел',0,[[443,501.5],[443,527.5],[443,554]], [35,52,53,54]],
    ['suite','Душевая',1,[[284,614],[307,614],[331,614],[284,641]], [36,102,104,105]]
  ]){
    const p=wetItem('wet-light-'+id,'Потолочные светильники',room,f,centres[0][0],centres[0][1],0,pages,
      'Центры потолочных приборов перенесены с плана освещения. Корпус по рендерам, исполнение и подключение согласовать с электриком.','IfcLightFixture','finishes');
    for(const [cx,cz] of centres){
      const x=(cx-centres[0][0])*stationScale,z=(cz-centres[0][1])*stationScale;
      cylinder(p,x,levelHeight[f]-.085,z,.038,.038,.105,'ink');
      cylinder(p,x,levelHeight[f]-.14,z,.031,.031,.007,'lamp');
    }
  }
  {
    const p=wetItem('sauna-benches','Полки и деревянная обшивка','Парная',1,411,527,0,wetSheets.sauna,
      'Г-образные полки вдоль верхней и левой стен на плане, нижняя площадка у печи. Высоты полков и конструкцию нужно разработать со специалистом по парным.');
    const slats=(cx,cz,w,d,h,count,alongX)=>{
      for(let i=0;i<count;i++){
        const offset=(i+.5)/count-.5;
        boxAt(p,cx+(alongX?0:w*offset),h,cz+(alongX?d*offset:0),alongX?w:w/count-.006,.042,alongX?d/count-.006:d,'oak',.006);
      }
    };
    slats(0,-.725,1.57,.394,.852,6,true);
    slats(-.61,.045,.36,1.14,.852,5,false);
    slats(.09,-.42,1.39,.212,.48,3,true);
    slats(-.332,.115,.195,.85,.48,3,false);
    slats(.38,.763,.76,.32,.365,5,true);
    wetObstacle(p,0,-.69,1.57,.51);wetObstacle(p,-.58,.04,.48,1.1);wetObstacle(p,.39,.763,.76,.32);
    for(let i=0;i<23;i++){
      const y=.078+i*.118;
      boxAt(p,0,y,-.946,1.57,.113,.021,'darkOak',.006);
      boxAt(p,-.788,y,-.187,.021,.113,1.54,'darkOak',.006);
    }
    boxAt(p,0,1.06,-.929,1.51,.009,.012,'strip');
    boxAt(p,-.771,1.06,-.183,.010,.009,1.49,'strip');
    const heater=wetItem('sauna-heater','Место каменки','Парная',1,398.3,562.4,0,wetSheets.sauna,
      'Положение прямоугольного оборудования по плану мебели. Корпус и камни показаны условно. Модель, отступы, мощность, вентиляцию и допустимость установки подтвердить до заказа.');
    boxAt(heater,0,.300,0,.362,.52,.496,'ink',.023);
    for(let i=0;i<6;i++)boxAt(heater,0,.115+i*.075,0,.378,.014,.512,'chrome',.005);
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)ball(heater,(i-1)*.106,.565+((i+j)%3)*.008,(j-1.5)*.117,.063,.043,.071,'graphite');
    wetObstacle(heater,0,0,.39,.52);
    const front=item('sauna-glass','Трёхсекционный стеклянный фасад парной','Парная',1,632,763.5,0,'Страницы PDF 16, 89, 92, 93',
      'Три секции по развёртке. Створка в туре приоткрыта в сторону ванной. Полное раскрывание приближает кромку к унитазу; фактический зазор, петли и проход проверить на разметке до заказа. Высота по развёртке 2125 мм над порогом 40 мм.');
    Object.assign(front.userData.record,{ifcClass:'IfcDoor',pages:[16,89,92,93],status:'Геометрия по плану и развёртке'});
    front.position.y=upper;
    const halfGap=26*unit,halfSpan=2.045/2,sideWidth=halfSpan-halfGap;
    for(const sign of [-1,1])framedPane(front,0,sign*(halfGap+sideWidth/2),sideWidth,2.125,Math.PI/2,saunaGlass,'bronze',.04);
    // Door swing into the bathroom is drawn on the floor plan (hinge at north jamb).
    const swing=3*Math.PI/8;
    framedPane(front,halfGap*Math.sin(swing),-halfGap+halfGap*Math.cos(swing),halfGap*2,2.125,swing-Math.PI/2,saunaGlass,'bronze',.04,true);
  }
  {
    const p=at('study','Кабинет в холле · стол и кресло','Холл',1,325.8,365.5,.50,'Стр. PDF 16, 18, 20, 83–85','Поз. 23–24. Стол Newton 1400 × 600 мм по размерному плану. Стул с восточной стороны обращён к столу и остеклению лоджии.');
    p.userData.record.pages=[16,18,20,83,84,85];
    boxAt(p,0,.753,0,.60,.054,1.40,'walnut',.024);
    deskFeet(p,.60,1.40,.73);chair(nested(p,.498,0,-.07,Math.PI/2),.45,'ivoryFabric');
    for(let i=0;i<8;i++)wetObstacle(p,0,-.70+(i+.5)*.175,.60,.175);
    wetObstacle(p,.498,-.07,.46,.50);
    books(p,-.12,.784,-.41,2,true);cup(p,.131,.32,.783);
    shadow(p,1.13,1.67);
    const panel=item('upper-art','Холл · зеркальная сталь на стене и потолке лестницы','Холл',1,731.8,486.8,-Math.PI/2,
      'Страницы PDF 33, 44, 80, 85, 86, 87','Стена 2–3. Вертикальная часть WATER RIPPLE 003 SILVER MIRROR 1670 × 2040 мм, отступы по 515 мм. Визуализации показывают непрерывный поворот по внутреннему углу на потолок над лестницей и подсвеченные кромки. В модели потолочная часть доходит до границы проёма, около 950 мм. Вылет отдельно не подписан. Фактическую высоту потолка, развёртку листа, стык и способ установки согласовать перед заказом.','finishes');
    Object.assign(panel.userData.record,{pages:[33,44,80,85,86,87],status:'Стена по размерам, потолочное продолжение по видам'});
    const sheetW=1.670,sheetH=2.040,returnD=(731.8-659)*unit,face=.018;
    const top=levelHeight[1]-.034-.014,base=top-sheetH;
    const wallSteps=34,soffitSteps=15,columns=27,vertices=[],texcoords=[],faces=[];
    for(let row=0;row<=wallSteps+soffitSteps;row++){
      const soffit=row>wallSteps,path=soffit?(row-wallSteps)*returnD/soffitSteps:row*sheetH/wallSteps;
      const terminalDistance=soffit?returnD:sheetH;
      const bendFade=Math.min(1,path/.065,(terminalDistance-path)/.065);
      for(let col=0;col<=columns;col++){
        const u=col/columns,x=(u-.5)*sheetW,s=soffit?sheetH+path:path;
        const edgeFade=Math.min(1,Math.min(u,1-u)*sheetW/.045)*bendFade;
        const relief=edgeFade*(.0028*Math.sin(16*x+2.6*Math.sin(5.1*s))+.0021*Math.sin(18*s+3.1*Math.cos(4*x-1.6*s)));
        vertices.push(x,soffit?top-relief:base+path,soffit?face+path:face+relief);
        const v=soffit?.72+.275*path/returnD:.092+.628*path/sheetH;
        texcoords.push(.005+.99*u,v);
        if(row>0&&col>0){
          const a=(row-1)*(columns+1)+col-1;faces.push(a,a+1,a+columns+1,a+1,a+columns+2,a+columns+1);
        }
      }
    }
    const skin=new T.BufferGeometry();skin.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    skin.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));skin.setIndex(faces);skin.computeVertexNormals();
    object(panel,skin,'ripple').userData.keepUV=true;
    boxAt(panel,0,top-sheetH/2,.006,sheetW-.006,sheetH,.012,'trim');
    boxAt(panel,0,top+.012,face+returnD/2,sheetW-.006,.010,returnD,'trim');
    boxAt(panel,0,base+.002,.011,sheetW-.008,.005,.005,'strip');
    wash(panel,0,base,.010,sheetW,.13);
    for(const side of [-1,1]){
      boxAt(panel,side*(sheetW/2-.0005),base+sheetH/2,.011,.003,sheetH,.005,'strip');
      boxAt(panel,side*(sheetW/2-.0005),top+.003,face+returnD/2,.003,.006,returnD,'strip');
      const spill=object(panel,new T.PlaneGeometry(sheetH,.094),glow,side*(sheetW/2+.047),base+sheetH/2,.009);
      spill.rotation.z=side*Math.PI/2;
    }
    const seat=at('hall-chair','Кресло у лестничного холла','Холл',1,440.2,374.7,.43,'Страницы PDF 16, 81, 85, 87','Кресло стоит у длинной стороны лестничного проёма по плану второго этажа.');
    chair(seat,.391,'ivoryFabric',.661);
    boxAt(seat,0,.424,.010,.592,.109,.539,'beige',.05);
    for(const s of [-1,1])boxAt(seat,s*.31,.533,.013,.067,.175,.42,'ivoryFabric',.025);
    obstacle(seat,.68,.56);
    const tables=at('hall-tables','Два приставных столика в холле','Холл',1,441,337.4,0,'Страницы PDF 16, 81, 85, 87','Пара круглых столиков по плану расположена между креслом и верхней площадкой.');
    for(const [x,z,r,h] of [[0,0,.21,.418],[.329,.087,.113,.335]]){
      cylinder(tables,x,h,z,r,r,.021,'walnut');cylinder(tables,x,h/2,z,.020,.023,h,'bronze');
      cylinder(tables,x,.015,z,r*.57,r*.62,.018,'darkOak');
      wetObstacle(tables,x,z,r*1.9,r*1.9);
    }
  }
  {
    const p=item('study-laptop','Ноутбук на рабочем столе','Холл',1,438.5,528.1,.50+Math.PI/2,'Стр. PDF 16, 83, 85','Предмет на визуализациях рабочего места. Экран обращён к стулу. Габариты корпуса и угол открытия в модели ориентировочные.');
    Object.assign(p.userData.record,{pages:[16,83,85],ifcClass:'IfcElectricAppliance'});
    p.position.y+=.781;
    boxAt(p,0,.006,0,.311,.012,.213,'chrome',.005);
    boxAt(p,0,.0126,.055,.107,.002,.058,'trim',.004);
    for(let row=0;row<5;row++){
      const count=row===4?8:14;
      const widths=row===4?[.021,.020,.019,.082,.021,.020,.020,.019]:Array(count).fill(.0168);
      const total=widths.reduce((a,b)=>a+b,0)+(count-1)*.0024;
      let x=-total/2;
      for(const width of widths){
        boxAt(p,x+width/2,.014,-.073+row*.019,width,.0035,.0146,'ink',.0018);
        x+=width+.0024;
      }
    }
    for(const x of [-.092,.092])bar(p,[x-.029,.017,-.097],[x+.029,.017,-.097],.008,'ink');
    const lid=nested(p,0,.020,-.097);lid.name='laptop-lid';
    Object.assign(lid.userData,{articulated:true,axis:'x',closedAngle:0,openAngle:-1.87});
    lid.rotation.x=lid.userData.openAngle;
    boxAt(lid,0,0,.100,.310,.007,.202,'chrome',.003);
    boxAt(lid,0,-.0039,.100,.305,.0018,.197,'ink',.001);
    const canvas=document.createElement('canvas');canvas.width=400;canvas.height=240;
    const c=canvas.getContext('2d'),sky=c.createLinearGradient(0,0,0,204);
    sky.addColorStop(0,'#618dba');sky.addColorStop(.52,'#d7e2dc');sky.addColorStop(1,'#eed08a');
    c.fillStyle=sky;c.fillRect(0,0,400,240);
    for(const [color,y,amp,phase] of [['#8a9e85',119,18,.5],['#788858',142,23,2.4],['#aab25d',158,16,.3],['#d5af58',181,21,3.8],['#746f43',206,14,1.3]]){
      c.beginPath();c.moveTo(0,240);
      for(let x=0;x<=400;x+=4)c.lineTo(x,y+amp*Math.sin(x/76+phase)+amp*.31*Math.sin(x/25+phase));
      c.lineTo(400,240);c.closePath();c.fillStyle=color;c.fill();
    }
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const picture=new T.MeshStandardMaterial({name:'Дисплей ноутбука',map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.39,roughness:.36});
    const screenFace=object(lid,new T.PlaneGeometry(.293,.178),picture,0,-.0052,.105);
    screenFace.rotation.x=Math.PI/2;
    ball(lid,0,-.0054,.197,.0018,.001,.0018,'blackGlass');
  }
  {
    const chair=item('terrace-planter','Лоджия · подвесное кресло «Капля»','Лоджия',1,322,393,-.16,'Стр. PDF 16, 18, 20, 111','Поз. 29. Белая плетёная корзина открывается на юг, в свободную часть лоджии. Визуализация показывает потолочную цепь, а ведомость — кресло на отдельной стойке. Исполнение, место опоры и допустимую нагрузку проверить до заказа.');
    chair.userData.record.pages=[16,18,20,111];
    const wicker=new T.MeshStandardMaterial({name:'Светлое плетение',color:0xe9e3d5,roughness:.72});
    // At every height the missing arc faces the aisle. The front rim has no
    // horizontal or diagonal strand across the opening at a sitter's head or chest.
    function shell(t,v){
      const s=Math.max(.001,Math.sin(Math.PI*t));
      const radius=Math.pow(s,.54)*(1.18-.48*t);
      const gap=.09+1.25*Math.pow(s,.48);
      const a=gap+(Math.PI*2-2*gap)*v;
      return [.445*radius*Math.sin(a),.30+1.22*t,.356*radius*Math.cos(a)-.018];
    }
    for(let i=0;i<=16;i++){
      const pts=[];for(let j=0;j<=16;j++)pts.push(shell(j/16,i/16));
      arc(chair,pts,i===0||i===16?.0135:.0049,wicker,22);
    }
    for(const direction of [-1,1])for(let row=-5;row<=16;row++){
      const points=[];
      for(let j=0;j<=36;j++){
        const t=.015+.970*j/36;
        const v=direction===1?row/13+t*.37:1-row/13-t*.37;
        if(v>=.012&&v<=.988)points.push(shell(t,v));
      }
      if(points.length>=3)arc(chair,points,.0025,wicker,Math.max(4,points.length-1));
    }
    for(const t of [.09,.17,.79,.90]){
      const pts=[];for(let i=0;i<=28;i++)pts.push(shell(t,i/28));
      arc(chair,pts,.0037,wicker,30);
    }
    pillow(chair,0,.435,.008,.615,.141,.503,'ivoryFabric',-.065);
    pillow(chair,0,.753,-.145,.555,.585,.134,'ivoryFabric',-.19);
    for(const x of [-.128,.128])for(const y of [.65,.84])
      ball(chair,x,y,-.079-(y-.65)*.20,.012,.012,.005,'beige');
    cylinder(chair,0,1.535,-.018,.017,.024,.038,'chrome',16);
    const ceiling=levelHeight[1]-.035;
    cylinder(chair,0,ceiling-.013,-.018,.045,.045,.018,'trim',20);
    const linkGeo=new T.TorusGeometry(.012,.0031,6,12),count=38;
    for(let i=0;i<count;i++){
      const link=object(chair,linkGeo,'chrome',0,1.566+i*(ceiling-.048-1.566)/(count-1),-.018);
      link.scale.y=1.58;link.rotation.y=i%2?Math.PI/2:.04;
    }
    shadow(chair,.84,.73);wetObstacle(chair,0,-.018,.78,.62);
    const side=item('terrace-table','Лоджия · фигурный журнальный столик','Лоджия',1,333,531,0,'Стр. PDF 16, 18, 20, 111','Поз. 30. Низкий тёмный столик с трёхлопастной столешницей у внутреннего остекления. Форма по плану и виду, габариты ориентировочные.');
    side.userData.record.pages=[16,18,20,111];
    const outline=new T.Shape();outline.moveTo(-.30,.09);
    outline.bezierCurveTo(-.37,.23,-.27,.345,-.15,.307);outline.bezierCurveTo(-.04,.28,.007,.21,.110,.275);
    outline.bezierCurveTo(.29,.384,.36,.19,.256,.094);outline.bezierCurveTo(.14,-.028,.168,-.088,.179,-.19);
    outline.bezierCurveTo(.213,-.36,.018,-.401,-.043,-.256);outline.bezierCurveTo(-.112,-.066,-.15,-.039,-.235,-.005);
    outline.bezierCurveTo(-.283,.017,-.299,.052,-.30,.09);
    const top=new T.ExtrudeGeometry(outline,{depth:.365,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.006,curveSegments:8});
    top.rotateX(-Math.PI/2);object(side,top,'smoked',0,.012,0);wetObstacle(side,0,0,.57,.60);
    const pots=item('terrace-greenery','Лоджия · растения у торцевого окна','Лоджия',1,207,484,0,'Стр. PDF 16, 44, 109, 111','Три кашпо в широкой части лоджии по интерьерному виду. Положение выбрано по внутренним граням стен и ходу двери ПР-7. Кроны показаны в ограниченных габаритах.');
    pots.userData.record.pages=[16,44,109,111];
    for(const [x,z,height,radius,pot,form] of [[207,484,1.32,.314,.161,'broadleaf'],[183,479,.66,.132,.096,'grass'],[241,480,.46,.184,.146,'grass']]){
      const dx=(x-207)*unit,dz=(z-484)*unit;
      leafPlant(nested(pots,dx,0,dz),height,radius,pot,form);wetObstacle(pots,dx,dz,pot*2,pot*2);
    }
  }
  // Nearby depth discontinuities approximate the occlusion that joins cabinetry,
  // textiles and walls visually. The BIM data and geometry stay independent.
  let screenPass=null;
  function makeScreenPass() {
    if(!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture'))return null;
    const target=new T.WebGLRenderTarget(1,1,{type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
    target.depthTexture=new T.DepthTexture(1,1,renderer.capabilities.isWebGL2?T.UnsignedIntType:T.UnsignedShortType);
    const uniforms={inputColor:{value:target.texture},inputDepth:{value:target.depthTexture},size:{value:new T.Vector2()},
      projection:{value:new T.Matrix4()},inverseProjection:{value:new T.Matrix4()}};
    const post=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,uniforms,
      vertexShader:'varying vec2 screenUV;void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        uniform sampler2D inputColor,inputDepth;
        uniform vec2 size;
        uniform mat4 projection,inverseProjection;
        varying vec2 screenUV;
        vec3 pointAt(vec2 uv,float d){
          vec4 p=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);
          return p.xyz/p.w;
        }
        bool finiteHDR(vec3 value){return all(lessThanEqual(abs(value),vec3(65504.)));}
        vec3 recoverColor(vec2 uv,float depth){
          // A half-float scene sample can be NaN on mobile/ANGLE. Linear
          // filtering spreads it to adjacent pixels. Recover only invalid
          // samples, preferring nearby colors on the same depth surface.
          vec3 sum=vec3(0.);float weights=0.;
          for(int i=0;i<4;i++){
            vec2 dir=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);
            vec2 q=uv+2.*dir/size;vec3 sampleColor=texture2D(inputColor,q).rgb;
            if(finiteHDR(sampleColor)){
              float w=1./(1.+2400.*abs(texture2D(inputDepth,q).r-depth));
              sum+=sampleColor*w;weights+=w;
            }
          }
          return sum/max(weights,.0001);
        }
        void main(){
          float depth=texture2D(inputDepth,screenUV).r;
          vec3 color=texture2D(inputColor,screenUV).rgb;
          // Depth derivatives at the rejected sample can also be singular.
          // Carry its neighbours' surface radiance through the finishing pass.
          if(!finiteHDR(color))color=recoverColor(screenUV,depth);
          else if(depth<.9999){
            vec3 pos=pointAt(screenUV,depth);
            vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
            vec2 pixel=1./size;
            float radius=min(78.,size.y*projection[1][1]*.23/max(.26,-pos.z));
            float angle=6.28318*fract(.06711056*mod(gl_FragCoord.x,8.)+.1927541*mod(gl_FragCoord.y,8.));
            float sum=0.;
            for(int i=0;i<16;i++){
              float fi=float(i)+.55,scale=fi/16.;
              vec2 q=screenUV+vec2(cos(angle+fi*2.399963),sin(angle+fi*2.399963))*pixel*max(1.25,radius*scale);
              q=(floor(q*size)+.5)/size;float sd=texture2D(inputDepth,q).r;
              vec3 delta=pointAt(q,sd)-pos;float l=length(delta);
              float influence=(1.-smoothstep(.025,.49,l))*smoothstep(.005,.027,l);
              float facing=max(0.,(dot(normal,delta)-.004)/max(l,.0001)-.10);
              sum+=influence*facing;
            }
            float ao=clamp(1.-sum*.145,.58,1.);
            color*=vec3(ao,mix(ao*ao,ao,.86),mix(ao*ao,ao,.73));
          }
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const screen=new T.Scene(),quadCamera=new T.Camera();
    screen.add(new T.Mesh(new T.PlaneGeometry(2,2),post));
    return {target,uniforms,screen,quadCamera,width:0,height:0};
  }
  window.renderInteriorView=(world,eye)=>{
    if(!eye.isPerspectiveCamera){renderer.render(world,eye);return}
    if(screenPass===null)screenPass=makeScreenPass()||false;
    if(!screenPass){renderer.render(world,eye);return}
    const pass=screenPass,draw=renderer.getDrawingBufferSize(pass.uniforms.size.value);
    if(pass.width!==draw.x||pass.height!==draw.y){
      pass.target.setSize(draw.x,draw.y);pass.width=draw.x;pass.height=draw.y;
    }
    pass.uniforms.projection.value.copy(eye.projectionMatrix);
    pass.uniforms.inverseProjection.value.copy(eye.projectionMatrixInverse);
    const old=renderer.getRenderTarget();
    renderer.setRenderTarget(pass.target);renderer.render(world,eye);
    renderer.setRenderTarget(old);renderer.render(pass.screen,pass.quadCamera);
  };
  const plafond=new T.MeshStandardMaterial({color:0xf0ebe1,roughness:.87,emissive:0xbab09e,emissiveIntensity:.16});
  for(let f=0;f<2;f++){
    const p=item('ceiling-face-'+f,'Светлая поверхность потолка','',f,450,550,0,'Планы потолков, стр. PDF 32–34','Плоскость по контуру перекрытия, форма ниш и монтажные отметки проверяются по согласованным потолочным узлам.','finishes');
    p.userData.record.kind='ceiling';
    const rects=f?floors[0]:floors[1],xs=[...new Set(rects.flatMap(c=>[c[0],c[2]]))].sort((a,b)=>a-b),zs=[...new Set(rects.flatMap(c=>[c[1],c[3]]))].sort((a,b)=>a-b);
    const ps=[],uv=[],ix=[],Y=levelHeight[f]-.034;
    for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
      const x0=xs[i],x1=xs[i+1],z0=zs[j],z1=zs[j+1],x=(x0+x1)/2,z=(z0+z1)/2;
      if(!rects.some(([a,b,c,d])=>x>a&&x<c&&z>b&&z<d))continue;
      const base=ps.length/3;
      for(const [px,pz] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]){ps.push((px-450)*unit,Y,(pz-550)*unit);uv.push(px*unit,pz*unit)}
      ix.push(base,base+1,base+2,base,base+2,base+3);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();object(p,g,plafond);
  }
  {
    const p=item('living-end','Торцевая композиция гостиной','Гостиная',0,519,129,0,'Стр. PDF 67, 69, 72','Непрозрачная торцевая стена с двумя рельефными вставками и верхней подсветкой.','finishes');
    for(const xx of [-1,1])boxAt(p,xx*1.11,1.307,0,.71,2.61,.039,'cliff');
    boxAt(p,0,2.637,.023,2.85,.009,.013,'strip');wash(p,0,2.629,.052,2.85,.52);
    const panel=item('living-artwork','Рельефное панно на торцевой стене','Гостиная',0,519,129,0,'Стр. PDF 67, 69–70, 72','Чёрный ступенчатый силуэт и рифлёная вставка в открытой гостиной и зоне с гостевым диваном. В детской расстановке на этой оси расположен балдахин.');
    panel.userData.record.layouts=['open','guest'];
    const plaster=new T.MeshStandardMaterial({color:0xc7b99f,roughness:.78});
    boxAt(panel,0,1.56,.030,1.15,1.15,.03,plaster);
    boxAt(panel,-.474,1.47,.051,.20,.958,.015,'ink');
    boxAt(panel,-.285,1.408,.051,.18,.834,.015,'ink');
    boxAt(panel,.385,1.168,.052,.377,.363,.016,'walnut');
    for(let i=0;i<21;i++)boxAt(panel,.205+i*.017,1.168,.065,.005,.36,.008,'darkOak');
  }
  {
    const p=item('library','Книжный стеллаж холла','Холл',1,481,382,0,'Стр. PDF 16, 81–85','Открытые полки и закрытый нижний ярус по интерьерным видам. Закрывает глухую часть стены рядом с дверью детской.');
    const W=2.03;
    boxAt(p,0,1.272,-.008,W,2.51,.027,'lacquer');
    for(const v of [-.999,-.34,.32,.999])boxAt(p,v*(W/2-.012),1.28,.108,.028,2.51,.238,'lacquer');
    for(let k=0;k<5;k++){
      const y=.65+k*.398;boxAt(p,0,y,.115,W,.021,.255,'lacquer');
      if(k<4)for(let i=0;i<3;i++){
        const xx=(i-1)*.667-.205;
        if((k+i)%3)books(p,xx,y+.013,.094,5+(k+i)%4);
        else if(k%2)pottery(p,xx+.24,y+.017,.125,.77,'greige');
        else books(p,xx,y+.016,.122,3,true);
      }
    }
    const base=nested(p,0,.037,.12,Math.PI);counter(base,W,.53,.245,5,'taupe');
  }
  // Each leg has its own footprint so a walk-in closet retains its central aisle.
  function storageLeg(parent,px,pz,rotation,w,d){
    const x=(px-450)*unit-parent.position.x,z=(pz-550)*unit-parent.position.z;
    const corner=Math.abs(Math.sin(rotation))>.5;
    wetObstacle(parent,x,z,corner?d:w,corner?w:d);
    return nested(parent,x,0,z,rotation);
  }
  function garments(p,width,depth,rod){
    bar(p,[-width/2+.028,rod,0],[width/2-.028,rod,0],.012,'bronze');
    const count=Math.min(8,Math.max(3,Math.floor((width-.16)/.14)));
    for(let i=0;i<count;i++){
      const x=-width/2+.13+i*(width-.26)/(count-1);
      const o=nested(p,x,rod-1.786,0,Math.PI/2+.08*Math.sin(i));
      arc(o,[[0,1.784,-.027],[0,1.81,.002],[0,1.794,.023],[0,1.73,.011]],.0025,'chrome',10);
      bar(o,[0,1.726,0],[-.164,1.642,0],.008,'walnut');bar(o,[0,1.726,0],[.164,1.642,0],.008,'walnut');
      const ps=[],ix=[],uv=[],n=22,lo=.54+random()*.32,fabric=['taupe','charcoal','greige','beige'][i%4];
      for(let j=0;j<=5;j++)for(let a=0;a<=n;a++){
        const ang=2*Math.PI*a/n,v=j/5,w=Math.min(depth*.47,.18+.10*(1-v)-.124*Math.pow(v,8)),h=lo+(1.67-lo)*v;
        const deep=.040+.010*Math.sin(ang*9+i+v*2);
        ps.push(Math.sin(ang)*w,h+.015*Math.cos(ang*4)*(1-v),Math.cos(ang)*deep);
        uv.push(a/n,v);
        if(j<5&&a<n){const k=j*(n+1)+a;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
      const coat=object(o,g,fabric);coat.material.side=T.DoubleSide;
    }
  }
  function wardrobeLeg(parent,px,pz,rotation,w,d,arrangement,wood='darkOak'){
    const p=storageLeg(parent,px,pz,rotation,w,d);
    const shelves=arrangement==='shelves'?[.080,.86,1.18,1.47,1.72,1.96,2.21,2.51]:[.080,.345,2.21,2.51];
    for(const y of shelves)boxAt(p,0,y,0,w,.021,d,wood,.002);
    for(const y of arrangement==='shelves'?[.86,2.21]:[2.21])
      boxAt(p,0,y-.014,d*.34,w-.035,.007,.010,'strip');
    if(arrangement==='shelves'){
      const drawers=4,height=.135;
      boxAt(p,0,.532,0,w-.014,.55,d-.025,wood);
      for(let j=0;j<drawers;j++)for(const side of [-1,1])
        boxAt(p,side*w*.25,.26+(j+.5)*height,d*.495,w*.5-.006,height-.003,.012,wood,.002);
    }else{
      garments(p,w,d,2.13);
      if(arrangement==='drawers'){
        for(let j=0;j<2;j++)for(const side of [-1,1])
          boxAt(p,side*w*.25,.64+j*.143,0,w*.5-.005,.14,d-.008,wood,.002);
      }
    }
  }
  {
    const p=item('wardrobe-entry','Прихожая · угловая гардеробная','Гардеробная у входа',0,709,824,0,'Стр. PDF 14, 17, 20, 43, 49–51','Поз. 36. Вешало на восточной стене 2–3, полки и ящики на южной стене 3–4. На плане показаны стороны 1355 и 1015 мм и глубина 500 мм. Длины секций в модели ограничены внутренними гранями стен.');
    p.userData.record.pages=[14,17,20,43,49,50,51];
    wardrobeLeg(p,709.2,865.1,Math.PI,1.28,.50,'shelves');
    wardrobeLeg(p,739.5,807.7,-Math.PI/2,.960,.50,'hang');
  }
  {
    const p=item('wardrobe-suite','Мастер-спальня · П-образная гардеробная','Гардеробная спальни',1,251,920,0,'Стр. PDF 16, 18, 20, 44, 106–108','Поз. 42. Полки с ящиками на восточной стене 2–3, вешала вдоль южной и западной. План задаёт глубину боковых секций 600 мм и проход 1202 мм. По внутренним граням модели проход около 1,12 м. Перед заказом нужен обмер.');
    p.userData.record.pages=[16,18,20,44,106,107,108];
    wardrobeLeg(p,251.25,960.6,Math.PI,1.11,.60,'hang');
    wardrobeLeg(p,185.3,924.2,Math.PI/2,1.535,.60,'drawers');
    wardrobeLeg(p,317.2,924.2,-Math.PI/2,1.535,.60,'shelves');
  }
  {
    const p=item('wardrobe-child','Детская · две секции гардеробной','Детская спальня',1,714,205,0,'Стр. PDF 16, 18, 20, 44, 114–115','Поз. 43. Напротив входа оставлен проход. Слева полки и ящики, справа вешало. В альбоме секции по 1200 × 500 мм и проход 1100 мм. В стенах модели помещаются ширина 1115 мм и проход около 0,97 м. Размеры для изготовления требуют обмера.');
    p.userData.record.pages=[16,18,20,44,114,115];
    wardrobeLeg(p,713.7,147.45,0,1.115,.50,'shelves','lacquer');
    wardrobeLeg(p,713.7,259.85,Math.PI,1.115,.50,'drawers','lacquer');
  }
  function pantryLeg(parent,x,z,rotation,width,depth,section){
    const p=storageLeg(parent,x,z,rotation,width,depth);
    for(const edge of [-1,1])boxAt(p,edge*(width/2-.012),.96,0,.024,1.90,depth,'walnut');
    boxAt(p,0,.96,0,.024,1.90,depth,'walnut');
    for(const y of [.04,.49,.95,1.41,1.89])boxAt(p,0,y,0,width,.032,depth,'walnut');
    boxAt(p,0,2.29,0,width,.80,depth,'lacquer');
    for(let j=0;j<4;j++)boxAt(p,-width/2+(j+.5)*width/4,2.29,depth/2,width/4-.004,.793,.012,'lacquer',.002);
    if(section==='drawers'){
      for(let j=0;j<4;j++){
        const x=-width/2+(j+.5)*width/4;
        boxAt(p,x,.866,.008,width/4-.035,.118,depth-.02,'taupe',.007);
        boxAt(p,x,.876,depth*.495,width*.037,.025,.007,'ink',.002);
      }
    }
  }
  {
    const p=item('store','Кладовая · угловая система хранения','Кладовая',0,708,201,0,'Стр. PDF 14, 17, 20, 75–79','Поз. 38. У входа показаны два примыкающих стеллажа и антресоли. По PDF 77 фасады 1355 и 1747 мм, верхний ярус 800 мм. Третий фасад 1502 мм у лестницы требует сверки с фактическим каркасом и габаритом под маршем.');
    p.userData.record.pages=[14,17,20,75,76,77,78,79];
    pantryLeg(p,705.8,141.9,0,1.315,.350,'open');
    pantryLeg(p,739.5,216.9,-Math.PI/2,1.59,.450,'drawers');
  }
  // register-assemblies
  for (const p of assembled) register(p);
  window.interiorObstacles=obstacles;
})();







