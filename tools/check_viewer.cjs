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
    assert.equal(inventory.cameras, 11);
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
    await read("applyPhase('existing');setView('walk')");
    assert.equal(await read("BIM.records.filter(r=>r.system==='stair'&&r.object.visible).length"), 0);
    await read("applyPhase('interior',false);setView('walk');setStair('album')");
    assert.equal(await read("BIM.records.filter(r=>r.ifcClass==='IfcRailing'&&r.object.visible).length"), 3);
    assert.deepEqual(app.errors, []);
    console.log(JSON.stringify({ ...inventory, layouts: 3, checkedWetRooms: 4, errors: app.errors }));
  } finally { app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
