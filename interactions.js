'use strict';
// Positions use the same registered plan coordinates as the walking collision model.
window.RoomActions=(()=>{
 const seats=[
  {id:'fit-terrace-planter',label:'Сесть в кокон',room:12,seat:[322,395],look:[302,519],exit:[316,456],eye:1.22},
  {id:'fit-study',label:'Сесть за стол',room:6,seat:[472,503],look:[439,529],exit:[504,497],eye:1.19,pitch:-.38},
  {id:'fit-hall-chair',label:'Сесть в кресло',room:6,seat:[609.5,539.3],look:[570,452],exit:[565,513],eye:1.16},
  {id:'fit-child-desk-chair',label:'Сесть за стол',room:13,seat:[693,326],look:[731,326],exit:[658,339],eye:1.17,pitch:-.14},
  {id:'fit-living-sofa',label:'Сесть на диван',room:5,seat:[450,347],look:[614,316],exit:[502,347],eye:1.19},
  {id:'fit-living-sofa-short',label:'Сесть на диван',room:5,seat:[450,437],look:[625,439],exit:[505,437],eye:1.19},
  {id:'fit-guest-sofabed',label:'Сесть на гостевой диван',room:5,seat:[440,244],look:[592,233],exit:[482,266],eye:1.18}
 ];
 const desk=seats[1],laptop='fit-study-laptop';
 const seatButton=el('seatAction'),laptopButton=el('laptopAction'),approachButton=el('objApproach');
 let seated=null,available=null,previousPose=null,lastKey='',canUseLaptop=false;
 let lidOpen=true,animating=false;
 const normalEye=1.60;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const safe=(f,x,z)=>onSlab(f,x,z)&&!positionBlocked(f,x,z);
 const visible=id=>!!BIM.byId.get(id)?.object.visible;
 const part=()=>BIM.byId.get(laptop)?.object.getObjectByName('laptop-lid');
 // Test the path to the free standing space in front of a chair. This keeps
 // actions on their side of the glass, furniture and the open stairwell.
 function canApproach(s){
  if(!visible(s.id)||roomTable[s.room][1]!==state.floor||Math.abs(player.feet-state.floor*upper)>.08)return false;
  const [ex,ez]=s.exit,here=[player.x,player.z],d=distance(here,s.exit);
  if(d*unit>1.55||distance(here,s.seat)*unit>2.05||!safe(state.floor,ex,ez))return false;
  const n=Math.max(1,Math.ceil(d/4));
  for(let i=1;i<=n;i++){
   const x=player.x+(ex-player.x)*i/n,z=player.z+(ez-player.z)*i/n;
   if(!onSlab(state.floor,x,z)||positionBlocked(state.floor,x,z,2))return false
  }
  return true
 }
 function face(x,z){player.yaw=Math.atan2(player.x-x,player.z-z)}
 function show(b,label){
  b.hidden=!label;
  if(label&&b.textContent!==label)b.textContent=label
 }
 function sync(){
  const walk=state.tab==='model'&&state.view==='walk'&&state.systems.has('interior');
  if(seated&&(!walk||!visible(seated.id))){leave();return}
  const near=walk&&!seated?seats.filter(canApproach):[];
  const rank=s=>state.selected===s.id?-1:distance([player.x,player.z],s.seat);
  near.sort((a,b)=>rank(a)-rank(b));available=near[0]||null;
  canUseLaptop=walk&&visible(laptop)&&!!part()&&(seated?seated===desk:near.includes(desk));
  show(seatButton,seated?'Встать':available?.label);
  show(laptopButton,canUseLaptop?(lidOpen?'Закрыть ноутбук':'Открыть ноутбук'):null);
  const selectedSeat=state.selected===laptop?desk:seats.find(s=>s.id===state.selected);
  approachButton.hidden=!(selectedSeat&&state.tab==='model'&&visible(state.selected)&&!seated&&!near.includes(selectedSeat));
  el('walkpad').hidden=state.view!=='walk'||!!seated;
  lastKey=poseKey()
 }
 function sit(){
  sync();if(!available)return;
  const s=available;
  previousPose={x:player.x,z:player.z};
  seated=s;movementKey.clear();selectRecord(null);
  state.room=s.room;player.x=s.seat[0];player.z=s.seat[1];player.eye=s.eye;face(...s.look);player.pitch=s.pitch??-.035;
  player.feet=state.floor*upper;syncUI();sync();needsFrame=true
 }
 function leave(){
  if(!seated)return false;
  const s=seated,f=roomTable[s.room][1],was=previousPose;seated=null;previousPose=null;
  let where=s.exit;
  if(!safe(f,...where))where=[was.x,was.z];
  if(!safe(f,...where))where=roomTable[s.room].slice(3,5);
  [player.x,player.z]=where;player.feet=f*upper;player.eye=normalEye;face(...s.seat);player.pitch=-.10;
  movementKey.clear();needsFrame=true;sync();return true
 }
 function device(){
  sync();if(!canUseLaptop)return false;
  lidOpen=!lidOpen;animating=true;sync();needsFrame=true;return true
 }
 function primary(){
  sync();
  if(seated)return leave();
  if(state.selected===laptop&&canUseLaptop)return device();
  if(available){sit();return true}
  return false
 }
 function approach(id){
  const s=id===laptop?desk:seats.find(item=>item.id===id);
  if(!s||!state.systems.has('interior')||!layoutVisible(BIM.byId.get(s.id)))return false;
  leave();jumpRoom(s.room);setView('walk',false);updateVisibility();
  if(!visible(s.id)||!safe(state.floor,...s.exit))return false;
  if(!canApproach(s))[player.x,player.z]=s.exit;
  const target=id===laptop?s.look:s.seat;face(...target);
  player.pitch=Math.atan2(1.05-player.eye,distance([player.x,player.z],target)*unit);
  selectRecord(null);sync();needsFrame=true;return true
 }
 function poseKey(){return [player.x,player.z,player.feet,state.floor,state.selected,state.tab,state.view].join('/')}
 function tick(dt){
  if(lastKey!==poseKey())sync();
  if(!animating)return;
  const lid=part();if(!lid){animating=false;return}
  const target=lidOpen?-1.87:0;
  const delta=target-lid.rotation.x,step=dt*5.2;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(delta)<=step){lid.rotation.x=target;animating=false}
  else lid.rotation.x+=Math.sign(delta)*step;
  if(state.selected===laptop)selectedBox.box.setFromObject(BIM.byId.get(laptop).object);
  needsFrame=true
 }
 seatButton.onclick=()=>seated?leave():sit();laptopButton.onclick=device;
 approachButton.onclick=()=>approach(state.selected);
 const controls=el('walkControls');
 new ResizeObserver(()=>viewport.style.setProperty('--walk-controls-height',controls.offsetHeight+'px')).observe(controls);
 return {get seated(){return seated?.id||null},sync,tick,leave,primary,approach}
})();
