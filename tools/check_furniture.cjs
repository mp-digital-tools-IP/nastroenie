// Exercise the real walking and furniture controls. Optionally pass the hosted viewer URL.
const assert = require('node:assert/strict');
const { start } = require('./browser.cjs');

function exerciseFurniture() {
  function check(condition, message) { if (!condition) throw Error(message); }
  const seatButton = el('seatAction'), laptopButton = el('laptopAction');
  const near = (x, y) => Math.abs(x - y) < .001;

  // Find a route from the ordinary room camera, then follow it with the same
  // movement function as the arrow keys. Crossing the stair void is excluded.
  function walkTo(goalX, goalZ) {
    const floor = state.floor, feet = floor * upper, grid = 5;
    const snap = n => Math.round(n / grid) * grid;
    const startX = snap(player.x), startZ = snap(player.z);
    const queue = [[startX, startZ, -1]], seen = new Set([startX + ',' + startZ]);
    let dest = -1;
    for (let i = 0; i < queue.length; i++) {
      const [x, z] = queue[i];
      if (Math.hypot(x - goalX, z - goalZ) < 6) { dest = i; break; }
      for (const [dx, dz] of [[grid, 0], [0, grid], [-grid, 0], [0, -grid]]) {
        const nx = x + dx, nz = z + dz, key = nx + ',' + nz;
        if (seen.has(key) || !onSlab(floor, nx, nz) || positionBlocked(floor, nx, nz)) continue;
        if (StairStudy.blocksMove(x, z, nx, nz, feet, feet)) continue;
        seen.add(key); queue.push([nx, nz, i]);
      }
    }
    check(dest !== -1, 'No route to ' + [goalX, goalZ]);
    const path = [[goalX, goalZ]];
    for (let i = dest; i !== -1; i = queue[i][2]) path.unshift(queue[i].slice(0, 2));
    for (const [x, z] of path) {
      move(x, z);
      check(near(player.x, x) && near(player.z, z), 'Walk stopped before ' + [x, z]);
    }
  }

  for (const phaseId of ['existing', 'partitions', 'interior']) {
    applyPhase(phaseId); setView('walk'); jumpRoom(12);
    const existing = phaseId === 'existing';
    check(positionBlocked(1, 214, 577) === existing, 'PR-7 passage in ' + phaseId);
    check(positionBlocked(1, 284, 577) && positionBlocked(1, 392, 478), 'Crossed fixed glazing in ' + phaseId);
    check(BIM.byId.get('AR-LOGGIA-BED-ORIGINAL').object.visible === existing, 'Original window in ' + phaseId);
    if (existing) {
      player.x = 316; player.z = 456; RoomActions.sync(); seatButton.click();
      check(seatButton.hidden && !RoomActions.seated && laptopButton.hidden, 'Furniture active before installation');
    }
  }
  // This point in the hall is within the interaction radius of the cocoon,
  // on the other side of a fixed glass panel.
  jumpRoom(6); player.x = 403; player.z = 410;
  selectRecord(BIM.byId.get('fit-terrace-planter')); RoomActions.sync(); seatButton.click();
  check(!RoomActions.seated && seatButton.hidden, 'Sat through the loggia wall');

  const cases = [
    ['fit-terrace-planter', 'open', 9, 316, 456], ['fit-study', 'open', 6, 504, 497],
    ['fit-hall-chair', 'open', 6, 565, 513], ['fit-child-desk-chair', 'open', 13, 658, 339],
    ['fit-living-sofa', 'open', 5, 502, 347], ['fit-living-sofa-short', 'guest', 5, 505, 437],
    ['fit-guest-sofabed', 'guest', 5, 482, 266]
  ];
  for (const [id, layout, room, x, z] of cases) {
    setLayout(layout, false); applyPhase('interior'); setView('walk'); jumpRoom(room);
    walkTo(x, z); selectRecord(BIM.byId.get(id)); RoomActions.sync();
    check(!seatButton.hidden, 'No seat control for ' + id);
    seatButton.click(); check(RoomActions.seated === id, 'Wrong seat for ' + id);
    if (id === 'fit-study') {
      const lid = BIM.byId.get('fit-study-laptop').object.getObjectByName('laptop-lid');
      check(lid && !laptopButton.hidden && near(lid.rotation.x, -1.87), 'Missing open laptop at desk');
      laptopButton.click(); RoomActions.tick(1);
      check(near(lid.rotation.x, 0), 'Laptop did not close');
      laptopButton.click(); RoomActions.tick(1);
      check(near(lid.rotation.x, -1.87), 'Laptop did not reopen');
    } else check(laptopButton.hidden, 'Laptop control outside the desk');
    seatButton.click();
    check(!RoomActions.seated && near(player.x, x) && near(player.z, z) && !positionBlocked(state.floor, x, z),
      'Unsafe exit from ' + id);
  }
  seatButton.click(); check(RoomActions.seated === 'fit-guest-sofabed', 'Could not reseat before phase change');
  applyPhase('existing'); setView('walk'); RoomActions.sync();
  check(!RoomActions.seated && seatButton.hidden && laptopButton.hidden, 'Furniture controls survived phase change');
  return cases.length;
}

async function main() {
  const url = process.argv[2], app = await start(url ? { url } : {});
  try {
    const seats = await app.ev('(' + exerciseFurniture.toString() + ')()');
    assert.deepEqual(app.errors, []);
    console.log(JSON.stringify({ seats, laptop: 'closed and reopened', loggia: 'existing and proposed verified' }));
  } finally { app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
