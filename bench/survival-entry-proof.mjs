// Local only: serve the observer after the unchanged production entry module.
// Positions/aim are staged on existing terrain; all progression uses native input.
export const survivalEntryFixtureSource=`
window.veSurvivalEntry=(()=>{
  const owned=id=>survivalItems.get(BUILD_CATALOG.findIndex(item=>item.id===id))??0;
  const cell=([x,y,z])=>getBlock(x,y,z);
  function snap(point){return {ready:sandboxSession&&ruralWorld&&state.started&&!state.loading,mode:state.gameMode,
    slot:slotId,wood:craftSys.bag.wood,sticks:craftSys.bag.stick,table:owned(B.CRAFT_TABLE),bed:owned(B.BEDROLL),
    camp:needs.camp,point:point?cell(point):null,air:B.AIR,craftTable:B.CRAFT_TABLE,bedroll:B.BEDROLL};}
  const eq=(a,b)=>a&&b&&a.every((n,i)=>n===b[i]);
  function view(target,accept){
    const [x,y,z]=target,tx=x+.5,ty=y+.48,tz=z+.5;
    for(const distance of [2.3,3.4,1.65])for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,px=tx+Math.sin(angle)*distance,pz=tz+Math.cos(angle)*distance;
      const ground=getFloorUnder(px,pz,y+1.5);
      if(Math.abs(ground-y)>3||!safeGround([px,ground+.04,pz]))continue;
      releaseControls();footAim.reset();
      const py=ground+.04,dx=tx-px,dz=tz-pz;
      Object.assign(state,{px,py,pz,vx:0,vy:0,vz:0,yaw:Math.atan2(-dx,-dz),
        pitch:Math.atan2(ty-py-1.62,Math.hypot(dx,dz)),camFirstPerson:true,onGround:true,flyMode:false,
        sneaking:false,eyeOffset:0,slideTimer:0});
      stairOffset=0;updateCamera(0);
      const hit=authoringHit();
      if(eq(hit?.hit,target)&&accept(hit))return hit;
    }
    return null;
  }
  function scan(radius,visit){
    const x=Math.floor(state.px),y=Math.floor(state.py),z=Math.floor(state.pz);
    for(let r=1;r<=radius;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r||!loadedChunks.has(Math.floor((x+dx)/CHUNK)+","+Math.floor((z+dz)/CHUNK)))continue;
      for(let h=-2;h<=7;h++){
        const point=[x+dx,y+h,z+dz],found=visit(point,cell(point));if(found)return found;
      }
    }
    return null;
  }
  function log(){
    if(!canEditWorld())throw Error("Survival authoring is not available");
    const point=scan(36,(at,id)=>[B.OAK_LOG,B.BIRCH_LOG].includes(id)&&!protectedAuthoring(at)&&view(at,()=>true)&&at);
    if(!point)throw Error("No visible authored log in the currently loaded ring");
    return point;
  }
  function pad(){
    const hit=scan(12,(at,id)=>[B.GRASS,B.DIRT,B.STONE].includes(id)&&view(at,hit=>{
      const p=hit.place;return p&&p[1]===at[1]+1&&cell(p)===B.AIR&&cell([p[0],p[1]+1,p[2]])===B.AIR&&
        !protectedAuthoring(p)&&Math.hypot(p[0]+.5-state.px,p[2]+.5-state.pz)>1.1;
    }));
    if(!hit)throw Error("No quiet top face for native placement in the loaded ring");
    return hit.place;
  }
  function aim(at){if(!view(at,()=>true))throw Error("No line of sight to placed block");return at;}
  return {snap,log,pad,aim};
})();
`;

const el=id=>'document.getElementById('+JSON.stringify(id)+')';
const open=id=>el(id)+'.classList.contains("open")';
const proof=method=>'window.veSurvivalEntry.'+method;
const named='Survival native proof';

export async function proveSurvivalEntry({call,evaluate,wait,waitFor,press,shot,touch}){
  const visible=id=>`(()=>{const e=${el(id)},r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility==="visible"})()`;
  const snapshot=at=>evaluate(proof('snap('+(at?JSON.stringify(at):'')+')'));
  const ready=`window.veSurvivalEntry?.snap().ready===true&&document.getElementById("intro-overlay").classList.contains("hidden")`;
  const slotList=`Array.from(${el('slots')}.options)`;
  async function clearLook(){
    if(await evaluate('Boolean(document.pointerLockElement)')){
      await evaluate('document.exitPointerLock()');
      await waitFor('!document.pointerLockElement');
    }
  }
  async function click(id){await clearLook();await evaluate(`${el(id)}.scrollIntoView({block:"nearest",inline:"nearest"})`);await press(id);}
  async function nativeCanvas(button){
    const page=await evaluate(`({x:innerWidth/2,y:innerHeight*.5})`);
    await call('Input.dispatchMouseEvent',{type:'mousePressed',button,clickCount:1,...page});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',button,clickCount:1,...page});
  }
  async function chooseRecipe(name){
    const found=await evaluate(`(()=>{const b=[...document.querySelectorAll("#craft-recipes .craft-rec")].find(row=>row.children[1]?.textContent===${JSON.stringify(name)});if(b)b.id="survival-proof-recipe";return Boolean(b)})()`);
    if(!found)throw Error('Could not find recipe '+name);
    await click('survival-proof-recipe');await waitFor('!'+el('craft-do-btn')+'.disabled');await click('craft-do-btn');
  }
  async function selectSavedItem(name){
    const found=await evaluate(`(()=>{const accessory=[...document.querySelectorAll("#craft-items button")].find(b=>b.textContent.includes(${JSON.stringify(name)}));if(accessory)accessory.id="survival-proof-equip";return Boolean(accessory)})()`);
    if(!found)throw Error('Cannot equip crafted '+name);await click('survival-proof-equip');
  }
  if(!await evaluate(visible('worlds-open')))throw Error('Survival is not discoverable through the launcher');
  await press('worlds-open');await waitFor(el('world-library')+'.open&&!'+el('slot-play')+'.disabled');
  if(!await evaluate(el('slots')+'.selectedOptions[0]?.textContent.includes("Willowbrook")'))throw Error('Willowbrook is not the clear default');
  await shot('survival-world-picker');
  await evaluate(`(()=>{const type=${el('slot-template')};type.value="Survival";type.dispatchEvent(new Event("input"));${el('slot-name')}.value=${JSON.stringify(named)};${el('slot-seed')}.value="9417";})()`);
  await click('slot-new');await waitFor(el('slots')+'.selectedOptions[0]?.textContent.includes('+JSON.stringify(named)+')');
  await click('slot-play');await waitFor(ready,350);
  const initial=await snapshot();
  if(!initial.slot||initial.wood!==0||initial.table||initial.bed)throw Error('This is not a fresh named Survival world');
  if(touch&&!await evaluate(visible('t-mine')+'&&'+visible('t-build')))throw Error('Native touch Mine / Place is hidden');
  await shot('survival-fresh-world');
  for(let i=0;i<4;i++){
    const point=await evaluate(proof('log()'));
    if(touch)await press('t-mine');else await nativeCanvas('left');
    await waitFor(proof('snap('+JSON.stringify(point)+').wood==='+((i+1)*2)));
    const mined=await snapshot(point);if(mined.point!==mined.air)throw Error('Native Mine did not remove the authored log');
  }
  await click('hotbar-more');await waitFor(open('craft-modal'));
  await chooseRecipe('CRAFTING TABLE');await selectSavedItem('CRAFTING TABLE');
  await press('craft-close');await waitFor('!'+open('craft-modal'));
  const tableAt=await evaluate(proof('pad()'));
  if(touch)await press('t-build');else await nativeCanvas('right');
  await waitFor(proof('snap('+JSON.stringify(tableAt)+').table===0'));
  const table=await snapshot(tableAt);if(table.point!==table.craftTable)throw Error('Native Place did not create the crafted table');
  await evaluate(proof('aim('+JSON.stringify(tableAt)+')'));
  if(touch)await press('t-act');else await nativeCanvas('right');
  await waitFor(open('craft-modal')+'&&'+el('craft-grid-label')+'.textContent.includes("Workbench")');
  await chooseRecipe('Cut Sticks');await chooseRecipe('Sleeping Bag');await selectSavedItem('SLEEPING BAG');
  await press('craft-close');await waitFor('!'+open('craft-modal'));
  const bedAt=await evaluate(proof('pad()'));
  if(touch)await press('t-build');else await nativeCanvas('right');
  await waitFor(proof('snap('+JSON.stringify(bedAt)+').bed===0'));
  const bed=await snapshot(bedAt);if(bed.point!==bed.bedroll)throw Error('Native Place did not set the sleeping bag');
  await evaluate(proof('aim('+JSON.stringify(bedAt)+')'));
  if(touch)await press('t-act');else await nativeCanvas('right');
  await waitFor('JSON.stringify('+proof('snap().camp')+')==='+JSON.stringify(JSON.stringify(bedAt)));
  await shot('survival-sleeping-bag');
  const pausedDocument=await evaluate('performance.timeOrigin');
  await click('btn-quick-pause');await waitFor(open('quick-pause-modal'));await click('qp-menu');
  await waitFor(`performance.timeOrigin!==${pausedDocument}&&location.search===""&&typeof window.veSurvivalEntry?.snap==="function"&&!!document.querySelector(".mode-card.chosen")&&${el('worlds-open')}!==null&&${visible('worlds-open')}`,250);
  await press('worlds-open');await waitFor(el('world-library')+'.open&&!'+el('slot-play')+'.disabled');
  await evaluate(`(()=>{const s=${el('slots')};s.value=${slotList}.find(b=>b.textContent.includes(${JSON.stringify(named)})).value;s.dispatchEvent(new Event("change"))})()`);
  await click('slot-play');await waitFor(ready,350);
  const reopened=await snapshot(bedAt);
  if(reopened.slot!==initial.slot||reopened.point!==reopened.bedroll||JSON.stringify(reopened.camp)!==JSON.stringify(bedAt))throw Error('Named Survival save did not persist the campsite');
  return {namedSlot:true,nativeMine:4,nativePlacement:2,workbenchUsed:true,campSaved:true,fixtureAim:true,touch};
}
