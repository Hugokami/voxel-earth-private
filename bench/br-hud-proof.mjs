// Loopback-only test overlays. No production source files are changed on disk.
export function brHudLootFixture(source){
  const anchor='    get sky(){return front?.sky;},';
  if(source.split(anchor).length!==2)throw Error('BR HUD proof seam did not match the candidate');
  return source.replace(anchor,()=>`    brHudProof:{
      seed(points){
        if(!active||phase!=='combat'||state.mode!=='foot')throw Error('BR HUD proof needs live combat on foot');
        clearLoot();
        for(const weaponId of ['m416','akm'])pickupItem(loadout,{kind:'weapon',weaponId,rarity:'common'},true);
        const weapons=['scar_l','mp5','vector','m870'];
        for(let i=0;i<weapons.length;i++){
          const [x,y,z]=points[i],weaponId=weapons[i];
          spawnLootItem({kind:'weapon',weaponId,rarity:'rare',label:BR_WEAPONS[weaponId].name},x,z,y);
        }
        hudDelay=0;updateLoot(0);syncUI();
      },
      loot(){return lootItems.slice(0,4).map(({id,taken,item})=>({id,taken,weaponId:item.weaponId,label:item.label}));}
    },
`+anchor);
}

export const brHudFixtureSource=`
window.veBrHud=(()=>{
  let spots,originalZone,lastTap;
  const el=id=>document.getElementById(id);
  const actions=['wuwa-cvs','wuwa-zoom-in','wuwa-zoom-out','touch-joy','t-atk','t-up','t-slide','t-reload','btn-quick-pause','br-zone-val'];
  function box(node){
    const r=node?.getBoundingClientRect(),s=node&&getComputedStyle(node);
    if(!r?.width||!r.height||s.display==='none'||s.visibility!=='visible')return null;
    const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
    return {x:r.x,y:r.y,w:r.width,h:r.height,hit:hit===node||node.contains(hit),px:x,py:y};
  }
  function sample(){
    const loot=el('br-loot-strip'),guide=el('br-ring-guide');
    return {
      viewport:[innerWidth,innerHeight],isCoarse:matchMedia('(pointer:coarse)').matches,
      phase:brMatch?.phase,ready:state.started&&!state.loading&&state.mode==='foot'&&!blocked(),
      controls:Object.fromEntries(actions.map(id=>[id,box(el(id))])),
      chip:{box:box(guide),text:guide.textContent.trim(),label:guide.getAttribute('aria-label'),
        rotate:guide.firstElementChild.style.rotate,pe:getComputedStyle(guide).pointerEvents},
      panel:{box:box(loot),scroll:loot.scrollTop,scrollHeight:loot.scrollHeight,client:loot.clientHeight,
        rows:Array.from(loot.children,n=>({label:n.textContent,box:box(n),aria:n.getAttribute('aria-label')}))},
      seed:brMatch?.brHudProof?.loot(),current:brMatch?.loadout?.slots[brMatch.loadout.activeSlot]?.id,lastTap
    };
  }
  function aim(yaw){
    releaseControls();
    Object.assign(state,{yaw,pitch:0,vx:0,vy:0,vz:0});
  }
  function ring(show){
    if(show){
      const z=brMatch.zone;
      originalZone??={cur:z.cur,next:z.next,shrinking:z.shrinking,waitLeft:z.waitLeft};
      Object.assign(z,{cur:{x:state.px,z:state.pz,r:410},next:{x:state.px+233,z:state.pz,r:36},
        shrinking:false,waitLeft:300});
      aim(0);
    }else if(originalZone){
      Object.assign(brMatch.zone,originalZone);
      originalZone=null;
    }
  }
  function floor(x,z){
    const h=getFloorUnder(x,z,28);
    return Number.isFinite(h)&&Math.abs(h-28)<.9&&!boxCollidesWorld(x,h+.02,z,.28,1.72)?[x,h+.02,z]:null;
  }
  function trace(from,to){
    const eye=new THREE.Vector3(from[0],from[1]+1.2,from[2]);
    const d=new THREE.Vector3(to[0],to[1]+.32,to[2]).sub(eye),len=d.length();
    return len>=.3&&!!raycastDir(eye,d.normalize(),len-.12);
  }
  function distance(a,b){return Math.hypot(a[0]-b[0],a[2]-b[2]);}
  function selectAnchors(){
    for(const x of [147.5,146.5,148.5,149.5,136.5,135.5,134.5])
      for(const z of [-137.15,-137.6,-140.1,-140.6]){
        const near=floor(x,z);
        if(!near)continue;
        const points=[.24,.56,.9,1.21].map(dx=>floor(x+dx,z));
        if(points.some(p=>!p||trace(near,p)))continue;
        const target=points[0],far=[4.1,-4.1,5.2,-5.2].map(dx=>floor(x+dx,z)).find(p=>p&&distance(p,target)>3.4);
        const wall=[-140.25,-139.95,-139.8,-137.6,-137.9,-138.05]
          .flatMap(dz=>[0,.35,-.35].map(dx=>floor(x+dx,dz)))
          .find(p=>p&&distance(p,target)<3.02&&trace(p,target));
        if(far&&wall)return {near,far,wall,points};
      }
    throw Error('Could not find a real Oldvale wall plus clear/remote loot positions at authored depot');
  }
  function place(point){
    releaseControls();
    Object.assign(state,{px:point[0],py:point[1],pz:point[2],onGround:true,vx:0,vy:0,vz:0,flyMode:false});
  }
  function seed(){
    if(!sample().ready||brMatch.phase!=='combat')throw Error('Start normal Oldvale Quick Drop first');
    spots=selectAnchors();place(spots.near);brMatch.brHudProof.seed(spots.points);
    return {near:spots.near,far:distance(spots.far,spots.points[0]),
      wall:distance(spots.wall,spots.points[0]),realWall:trace(spots.wall,spots.points[0])};
  }
  function staleTap(mode){
    const target=el('br-loot-strip').firstElementChild;
    if(!target||!spots?.[mode])throw Error('Missing real BR pickup button or physical anchor');
    window.addEventListener('click',function before(e){
      if(!target.contains(e.target))return;
      window.removeEventListener('click',before,true);
      if(!e.isTrusted)throw Error('Expected trusted native click');
      place(spots[mode]);
      lastTap={kind:mode,trusted:e.isTrusted,range:distance(spots[mode],spots.points[0]),
        rayBlocked:trace(spots[mode],spots.points[0])};
    },true);
  }
  function returnToLoot(){place(spots.near);}
  function handed(isLeft){document.body.classList.toggle('pref-left',isLeft);}
  return {sample,ring,aim,seed,staleTap,returnToLoot,handed};
})();
`;

const state='veBrHud.sample()';
const panel=state+'.panel';
const chip=state+'.chip';
const rows=panel+'.rows';
const overlap=(a,b)=>a&&b&&a.x<b.x+b.w-.5&&a.x+a.w>b.x+.5&&a.y<b.y+b.h-.5&&a.y+a.h>b.y+.5;
function controlsUnmoved(before,after){
  for(const [id,rect] of Object.entries(before)){
    const next=after[id];
    if(!rect||!next){if(rect!==next)throw Error('HUD changed control visibility '+id);continue;}
    // The storm countdown changes glyph widths, but its right anchor must stay put.
    const moved=id==='br-zone-val'?Math.abs(rect.x+rect.w-next.x-next.w)>.5||Math.abs(rect.y-next.y)>.5:
      ['x','y','w','h'].some(key=>Math.abs(rect[key]-next[key])>.5);
    if(rect.hit!==next.hit||moved)
      throw Error('HUD moved or intercepted '+id+' '+JSON.stringify({rect,next}));
  }
}
function checkLayout(sample){
  const {panel,controls,viewport}=sample;
  const b=panel.box;
  if(!b||b.w>165||b.h>100.5||b.x<0||b.y<0||b.x+b.w>viewport[0]||b.y+b.h>viewport[1]||
    panel.rows.length!==4||!panel.rows[0].box.hit||panel.rows.some(r=>r.box.h<43.9)||panel.scrollHeight<=panel.client)
    throw Error('Phone pickup list not compact, reachable, and scrollable '+JSON.stringify(panel));
  for(const [id,rect] of Object.entries(controls))
    if(overlap(b,rect))throw Error('Pickup list overlaps protected control '+id+' '+JSON.stringify({b,rect}));
}
async function tapAt({call,touch},point){
  const {px:x,py:y}=point;
  if(touch){
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else for(const type of ['mousePressed','mouseReleased'])
    await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
}
async function scrollFour(ctx){
  const offsets=[];
  for(let attempt=0;attempt<3;attempt++){
    const before=await ctx.evaluate(panel);
    if(before.scroll>36&&before.rows[3]?.box.hit)return offsets;
    const b=before.box,x=b.px,y=b.y+b.h-8,id=1;
    await ctx.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id}]});
    try{
      for(const dy of [12,29,47,66,84]){
        await ctx.call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-dy,id}]});
        await ctx.wait(42);
      }
    }finally{await ctx.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    await ctx.wait(240);
    const after=await ctx.evaluate(panel);
    offsets.push([before.scroll,after.scroll]);
    if(after.rows.length!==4||after.scroll<=before.scroll+1)
      throw Error('Trusted phone swipe did not advance four-item panel '+JSON.stringify({offsets,after}));
    if(after.scroll>36&&after.rows[3].box.hit)return offsets;
  }
  throw Error('Fourth loot row still clipped after trusted swipe(s) '+JSON.stringify({offsets,panel:await ctx.evaluate(panel)}));
}
export async function verifyBrHudInPlane({waitFor}){
  await waitFor(state+'.phase==="plane"&&!'+chip+'.box');
}
export async function verifyBrMobileHud(ctx){
  const {evaluate,waitFor,wait,shot,press,touch}=ctx;
  if(!touch)throw Error('Use the separate 812×375 and 390×844 clean touch runs');
  await waitFor(state+'.phase==="combat"&&'+state+'.ready',350);
  const before=await evaluate(state);
  if(!before.isCoarse||!['812x375','390x844'].includes(before.viewport.join('x')))
    throw Error('Unexpected phone viewport '+JSON.stringify(before.viewport));
  await evaluate('veBrHud.ring(true)');
  try{
    await waitFor(chip+'.box&&'+chip+'.rotate==="90deg"&&'+chip+'.text.includes("197 m")',35);
    const shown=await evaluate(state);
    controlsUnmoved(before.controls,shown.controls);
    const b=shown.chip.box;
    if(b.h>25||b.y+b.h>shown.viewport[1]||shown.chip.pe!=='none'||b.hit)throw Error('Ring guide obscured map inputs');
    await shot('br-hud-ring-offscreen');
    await evaluate('veBrHud.aim(-Math.PI/2)');
    await waitFor(chip+'.rotate==="0deg"&&'+chip+'.label.endsWith("ahead")',30);
    await press('wuwa-zoom-out');await waitFor('!'+chip+'.box',30);
    await press('wuwa-zoom-in');await waitFor(chip+'.box',30);
    await press('wuwa-cvs');await waitFor('document.getElementById("tactical-map-modal").classList.contains("open")&&!'+chip+'.box');
    await press('tactical-map-close');await waitFor(chip+'.box',30);
  }finally{await evaluate('veBrHud.ring(false)');}

  const anchors=await evaluate('veBrHud.seed()');
  await waitFor(rows+'.length===4&&'+rows+'[0].box.hit',35);
  const right=await evaluate(state);
  checkLayout(right);controlsUnmoved(before.controls,right.controls);
  await shot('br-hud-compact-loot-right');
  await evaluate('veBrHud.handed(true)');
  await wait(180);
  const left=await evaluate(state);
  checkLayout(left);
  if(left.controls['touch-joy'].x<=right.controls['touch-joy'].x||left.panel.box.x>=right.panel.box.x)throw Error('Left-handed HUD did not mirror');
  await shot('br-hud-compact-loot-left');
  await evaluate('veBrHud.handed(false)');

  for(const mode of ['far','wall']){
    const beforeTap=await evaluate(state);
    await evaluate('veBrHud.staleTap('+JSON.stringify(mode)+')');
    await tapAt(ctx,beforeTap.panel.rows[0].box);
    await waitFor(state+'.lastTap?.kind==='+JSON.stringify(mode),22);
    const after=await evaluate(state);
    if(!after.lastTap.trusted||after.current!==beforeTap.current||after.seed[0].taken||
      (mode==='far'?after.lastTap.range<=3.08:after.lastTap.range>3.08||!after.lastTap.rayBlocked))
      throw Error('Stale/blocked trusted tap was not rejected '+JSON.stringify(after.lastTap));
    await evaluate('veBrHud.returnToLoot()');
    await waitFor(rows+'.length===4&&'+rows+'[0].box.hit',25);
  }
  const trustedSwipes=await scrollFour(ctx);
  const scrolled=await evaluate(state);
  await shot('br-hud-compact-loot-scroll');
  await tapAt(ctx,scrolled.panel.rows[3].box);
  await waitFor(state+'.seed[3].taken&&'+state+'.current==='+JSON.stringify(scrolled.seed[3].weaponId));
  return {viewport:right.viewport,ringRotated:true,zoomRemovedAndRestored:true,tacticalMapOpened:true,
    right:right.panel.box,left:left.panel.box,rowHeights:right.panel.rows.map(r=>r.box.h),
    trustedScroll:scrolled.panel.scroll,trustedSwipes,rangeRejected:anchors.far,wallRejected:anchors.wall,positiveFourthPickup:true};
}

export async function proveBrHud(ctx){
  const {press,waitFor}=ctx;
  await press('btn-start');
  await waitFor('document.getElementById("br-map-modal").classList.contains("open")');
  await press('br-map-oldvale');
  await verifyBrHudInPlane(ctx);
  await press('br-quickdrop-btn');
  return verifyBrMobileHud(ctx);
}
