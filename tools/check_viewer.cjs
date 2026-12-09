// Smoke-test the delivered tour. Pass the Pages URL to verify the hosted copy.
const assert = require('node:assert/strict');
const { start } = require('./browser.cjs');

async function main() {
  const url = process.argv[2];
  const app = await start(url ? { url } : {});
  const read = app.ev;
  try {
    const inventory = await read(`({
      count: BIM.records.length,
      unique: BIM.byId.size,
      sheets: Object.keys(window.ASSETS).filter(k=>k.startsWith('assets/sheets/')).length,
      rooms: roomTable.length,
      cameras: photoCatalog.length
    })`);
    assert.equal(inventory.count, inventory.unique);
    assert.equal(inventory.sheets, 118);
    assert.equal(inventory.rooms, 14);
    assert.equal(inventory.cameras, 15);
    const assets = await read(`photoCatalog.map(p=>[p.id, !!window.ASSETS[photoPath(p,false)],
      !!window.ASSETS[photoPath(p,true)], !!window.ASSETS['assets/renders/'+p.id+'-360.jpg']])`);
    for (const [id, ...files] of assets) assert.ok(files.every(Boolean), id);

    await app.send('Emulation.setDeviceMetricsOverride', {
      width: 320, height: 640, deviceScaleFactor: 1, mobile: true
    });
    await read("changeTab('model');applyPhase('interior',false);setView('walk')");
    for (const layout of ['guest','nursery','open']) {
      const actual = await read(`(()=>{
        const select=el('layoutSelect');select.value=${JSON.stringify(layout)};
        select.dispatchEvent(new Event('change'));
        const visible=id=>BIM.byId.get(id).object.visible;
        return [state.layout,visible('living-glass'),visible('fit-guest-sofabed'),
          visible('fit-nursery-cot'),visible('fit-living-sofa')];
      })()`);
      assert.deepEqual(actual, [layout, layout!=='open', layout==='guest', layout==='nursery', layout==='open']);
    }
    for (const [room, floor, fixture] of [[2,0,'fit-shower-entry'],[7,1,'fit-shower-bath'],
                                         [8,1,'fit-sauna-glass'],[10,1,'fit-shower-suite']]) {
      const actual = await read(`(()=>{
        setView('orbit');el('roomSelect').value=${room};
        el('roomSelect').dispatchEvent(new Event('change'));
        return [state.floor,state.focusRoom,BIM.byId.get(${JSON.stringify(fixture)}).object.visible];
      })()`);
      assert.deepEqual(actual, [floor, room, true]);
    }
    // A living-room alternative should preserve the owner's position elsewhere,
    // including the azimuth, current construction phase and gallery selection.
    const navigation=await read(`(()=>{
      const choose=id=>{const s=el('layoutSelect');s.value=id;s.dispatchEvent(new Event('change'))};
      const pose=()=>[state.floor,state.room,player.x,player.z,player.feet,player.yaw,player.pitch];
      setView('walk');goToRoom(7);player.yaw+=.3;
      const before=pose();choose('guest');const sameRoom=JSON.stringify(before)===JSON.stringify(pose());
      changeTab('photos');state.photo=photoCatalog.findIndex(p=>p.id==='bath');drawPhotos();choose('nursery');
      const samePhoto=photoCatalog[state.photo].id==='bath';
      state.photo=layoutPhotoIndex();choose('guest');const guestPhoto=photoCatalog[state.photo].id;
      changeTab('model');applyPhase('existing');choose('open');
      return [sameRoom,samePhoto,guestPhoto,state.phase];
    })()`);
    assert.deepEqual(navigation,[true,true,'guest','existing']);
    const sill=await read(`(()=>{
      const id='AR-LOGGIA-BED-ORIGINAL',wall=bounds.find(w=>w.id===id);
      function painted(stage){
        applyPhase(stage,false);setFloor(1);goToRoom(12);setView('plan');state.trace=false;render();
        const canvas=el('planInk'),c=canvas.getContext('2d'),original=c.fillRect,rects=[];
        const px=(x,z)=>{const v=new THREE.Vector3((x-450)*unit,upper,(z-550)*unit).project(ortho);
          return [(v.x+1)*viewport.clientWidth/2,(1-v.y)*viewport.clientHeight/2]};
        const [x,y]=px(wall.a,wall.b),[right,bottom]=px(wall.c,wall.d);
        const expected=[x,y,Math.max(right-x,1),Math.max(bottom-y,1)];
        c.fillRect=(...args)=>{rects.push(args);return original.apply(c,args)};
        try{drawPlanInk()}finally{c.fillRect=original}
        return rects.some(r=>expected.every((v,i)=>Math.abs(r[i]-v)<.001));
      }
      const built=painted('interior'),original=painted('existing');
      el('traceBtn').click();const measuredSheet=el('docSelect').value;el('docs').close();
      return [built,original,measuredSheet];
    })()`);
    assert.deepEqual(sill,[false,true,'5']);
    await read("applyPhase('existing');setView('walk')");
    assert.equal(await read("BIM.records.filter(r=>r.system==='stair'&&r.object.visible).length"), 0);
    await read("applyPhase('interior',false);setView('walk');setStair('album')");
    assert.equal(await read("BIM.records.filter(r=>r.ifcClass==='IfcRailing'&&r.object.visible).length"), 3);
    const overview=await read(`(async()=>{
      changeTab('photos');el('openOverview').click();
      const dialog=el('overview'),img=el('overviewImage');await img.decode();
      const full=window.ASSETS['assets/overview/levels.png'];
      const result=[dialog.open,img.naturalWidth,img.naturalHeight,el('downloadOverview').href===(full?new URL(full,location.href).href:img.src),
        document.documentElement.scrollWidth<=innerWidth];
      dialog.close();return result;
    })()`);
    assert.ok(overview[0]&&overview[1]>=1200&&overview[2]>=650&&overview[3]&&overview[4], 'Mobile two-floor drawing');
    const direct=new URL(await read('location.href'));
    direct.search='?tab=photos&photo=guest-inside';
    await app.send('Page.navigate',{url:direct.href});
    let galleryReady=false;
    for(let i=0;i<120&&!galleryReady;i++){
      await new Promise(resolve=>setTimeout(resolve,200));
      galleryReady=await read("document.getElementById('bootmsg')?.hidden===true&&typeof state!=='undefined'&&state.tab==='photos'&&state.layout==='guest'&&photoCatalog[state.photo].id==='guest-inside'");
    }
    assert.ok(galleryReady, 'Direct link to the guest-room photograph');
    assert.deepEqual(app.errors, []);
    console.log(JSON.stringify({ ...inventory, layouts: 3, checkedWetRooms: 4, errors: app.errors }));
  } finally { app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
