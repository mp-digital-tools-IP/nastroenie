// Optional argument: URL of the published viewer or the local source index.
const assert = require('node:assert/strict');
const { start } = require('./browser.cjs');

function checkDestinationsAndStairs() {
  const check = (condition, message) => { if (!condition) throw Error(message); };
  function walkTo(x,z) {
    const ax=player.x, az=player.z, steps=Math.ceil(Math.hypot(x-ax,z-az)/2);
    for(let i=1;i<=steps;i++){
      const nx=ax+(x-ax)*i/steps, nz=az+(z-az)*i/steps;
      move(nx, player.z); move(player.x, nz);
      check(Math.hypot(player.x-nx,player.z-nz)<.001, 'Walk stopped at '+[nx,nz]);
    }
  }
  const fitted = [5,6,8,9,10,11].map(n => BIM.byId.get('AR-DOOR-PR'+n));
  for (const phase of ['partitions','finishes']) {
    applyPhase(phase,false);
    check(fitted.every(r => r?.object.visible === (phase==='finishes')), 'Door installation phase: ' + phase);
    const leaf = bounds.find(b => b.id==='AR-DOOR-PR6');
    check(positionBlocked(1,(leaf.a+leaf.c)/2,(leaf.b+leaf.d)/2) === (phase==='finishes'), 'Door collision phase: '+phase);
  }
  goToRoom(5); player.x=625;player.z=230;RoomActions.sync();
  check(!positionBlocked(0,625,230) && el('pantryDoorAction').hidden, 'Door handle through a solid wall');
  applyPhase('interior'); setView('walk');
  for (let room = 0; room < roomTable.length; room++) {
    goToRoom(room);
    move(player.x, player.z);
    check(state.room === room && el('roomSelect').value === String(room), 'Room menu: ' + room);
    check(!positionBlocked(state.floor, player.x, player.z), 'Blocked room camera: ' + room);
  }
  // Both sides of the actual doorway, including the shower and sauna sills.
  const portals = [[2,0,1],[3,0,2],[4,5,3],[5,13,13],[6,13,6],[7,12,9],[8,9,6],[9,6,7],[10,9,11],[11,9,10],[12,8,7]];
  for (const [number, before, after] of portals) {
    const [x,z,X,Z] = openings.flat().find(row => row[4] === number);
    // PR-2 parks its glass leaf on the east side; approach the free western gap.
    const mx = number===2 ? 678 : (x+X)/2, mz = (z+Z)/2, dx = x===X ? 4 : 0, dz = z===Z ? 4 : 0;
    goToRoom(before); player.x = mx - dx; player.z = mz - dz;
    for (const [side, room] of [[-1,before],[1,after],[-1,before]]) {
      const px = mx + side * dx, pz = mz + side * dz;
      move(px, pz);
      check(Math.hypot(player.x-px, player.z-pz) < .001 && state.room === room, 'PR-' + number + ': ' + room);
    }
  }
  goToRoom(5);
  // Along the album flight: lower straight, both winder turns, upper landing.
  const route = [[530,549],[578,565.7],[651,565.7],[669,565],[686,556],[697,541.5],
    [698.5,525],[698.5,465],[697,446],[687,429],[669,418],[658,417],[635,417],[600,417]];
  for (const stops of [route, route.slice().reverse()]) {
    let midFlight = false;
    for (const [x,z] of stops) {
      walkTo(x,z);
      if (!midFlight && player.feet>.32 && player.feet<upper-.32) {
        const feet = player.feet;
        check(el('roomSelect').selectedOptions[0].text.includes('Лестница'), 'Stair label');
        setView('plan'); setView('walk');
        check(player.x===x && player.z===z && player.feet===feet, 'Camera returned to a different step');
        midFlight = true;
      }
    }
    check(midFlight && state.room === (stops===route ? 6 : 5), 'Room after the stair flight');
  }
  // The door at 90 degrees and the east shelving leave no route behind it.
  // Enter from the living room, stand outside the swing, close, visit the
  // back shelves, then open from inside and walk all the way back out.
  const approach=[[530,549],[530,550],[600,550],[600,515],[605,515],[605,195],[655,195],[655,190],[704,190]];
  const alcove=[[710,190],[710,170],[712,169]], shelves=[[710,170],[710,260],[705,260],[704,261]];
  const door=BIM.byId.get('AR-DOOR-PR4').object.children[0], control=el('pantryDoorAction');
  const follow=points=>{for(const p of points)walkTo(...p);RoomActions.sync()};
  const finishSwing=()=>{for(let i=0;i<14;i++)RoomActions.tick(.05)};
  goToRoom(5);follow(approach);control.click();finishSwing();
  check(door.rotation.y===0 && el('viewnote').textContent.includes('на пути створки'), 'Door moved through the player');
  follow(alcove);renderer.domElement.focus();
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));finishSwing();
  check(door.rotation.y===Math.PI/2 && positionBlocked(0,662,175), 'E did not close the door in its opening');
  follow(shelves);check(state.room===3 && control.hidden,'Pantry back shelves');
  follow([...shelves].reverse());follow([alcove.at(-1)]);control.click();finishSwing();
  check(door.rotation.y===0 && !positionBlocked(0,662,175), 'Door did not release its opening');
  follow([...alcove].reverse());follow([...approach].reverse());check(state.room===5,'Pantry to living room');
  return {rooms:roomTable.length, doorways:portals.length, stairs:'up and down', pantry:'reachable both ways'};
}

async function main() {
  const url = process.argv[2], app = await start(url ? {url} : {});
  async function arrive(room) {
    for (let i=0; i<120; i++) {
      if (await app.ev(`el('roomSelect').value=== '${room}'`)) return;
      await new Promise(resolve => setTimeout(resolve, 125));
    }
    throw Error('Held control did not reach room ' + room);
  }
  try {
    const result = await app.ev('(' + checkDestinationsAndStairs.toString() + ')()');
    // Face PR-2. Drive once with a real W key, then reverse on the phone pad.
    await app.ev(`goToRoom(0); for(let i=1;i<=33;i++)move(711-i,707+i); player.yaw=Math.PI; renderer.domElement.focus();
      window.walkAnnouncements=[];new MutationObserver(()=>walkAnnouncements.push(el('viewnote').textContent))
        .observe(el('viewnote'),{childList:true})`);
    await app.send('Input.dispatchKeyEvent', {type:'keyDown', key:'w', code:'KeyW', windowsVirtualKeyCode:87});
    await arrive(1);
    await app.send('Input.dispatchKeyEvent', {type:'keyUp', key:'w', code:'KeyW', windowsVirtualKeyCode:87});
    assert.ok(await app.ev("walkAnnouncements.some(s=>s.includes('Гардеробная у входа'))"));
    await app.send('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
    await app.send('Emulation.setTouchEmulationEnabled', {enabled:true});
    const point = await app.ev(`new Promise(resolve=>requestAnimationFrame(()=>{
      const b=document.querySelector('[data-key="KeyS"]'), r=b.getBoundingClientRect();
      const x=r.x+r.width/2, y=r.y+r.height/2;
      resolve(document.elementFromPoint(x,y)===b ? {x,y} : null);
    }))`);
    assert.ok(point, 'Back button is reachable on the phone');
    await app.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point]});
    await arrive(0);
    await app.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
    assert.equal(await app.ev('movementKey.size'), 0);
    assert.ok(await app.ev("walkAnnouncements.some(s=>s.includes('Прихожая'))"));
    assert.deepEqual(app.errors, []);
    console.log(JSON.stringify({...result, desktop:'W key', mobile:'touch'}));
  } finally { app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
