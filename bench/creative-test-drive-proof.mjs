// Bench only: append fixture to the byte-verified disposable loopback JS response.
import {phantomProofSource} from './phantom-proof.mjs';
const ids=['ferrari458','porsche911','mclaren','aventador','conceptx','eclipse','phantom'];
const raw='JSON.parse(localStorage.getItem("ve_challenges_v1"))';
const state='window.vePhantomProof.stateOf()';
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const assert=(ok,label,data)=>{if(!ok)throw new Error(label+': '+JSON.stringify(data));};
function trialArt(){
  if(location.hostname!=='127.0.0.1')throw Error('Creative trial fixture is loopback only');
  window.veCreativeTrialArt=()=>{
    const c=vehicles.car, colors=new Set();
    c.modelNode?.traverse(o=>{
      if(o.isMesh)for(const m of [].concat(o.material??[])){
        if(m.color)colors.add(m.color.getHex());
      }
    });
    return {name:c.name,model:!!c.modelNode?.visible&&!c.fallback?.visible,colors:[...colors].sort()};
  };
}
export const creativeTestDriveProofSource=phantomProofSource+'\n('+trialArt.toString()+')();\n';
export async function proveCreativeTestDrive({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified,phase=true}){
  assert(verified===true&&/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''),'Requires exact verified disposable loopback',base);
  const event=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
  const key=(type,k)=>call('Input.dispatchKeyEvent',{type,code:'Key'+k,key:k.toLowerCase(),windowsVirtualKeyCode:k.charCodeAt(0)});
  const position=s=>'(()=>{const n='+q(s)+';if(!n)return null;const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,h:r.height,hit:n.contains(document.elementFromPoint(x,y))};})()';
  async function tap(s){
    await waitFor('!!'+q(s));
    await evaluate(q(s)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(position(s)+'?.hit');
    const {x,y}=await evaluate(position(s));
    if(touch){await event('touchStart',[{x,y,id:1}]);await event('touchEnd',[]);}
    else for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  const keep='(()=>{const d='+raw+', c=d.career;return {credits:d.credits,owned:c.vehiclesOwned,purchases:c.vehiclePurchaseIds,selected:c.vehicleSelected,fleet:c.fleet,tunes:c.tunes,records:c.records,kits:c.kits};})()';
  await waitFor('typeof window.veCreativeTrialArt==="function"');
  await evaluate('(()=>{if(location.origin!=='+JSON.stringify(base)+')throw Error("Wrong origin");const d='+raw+
    ';if(!d?.career||d.credits!==0||d.career.races||d.career.matches||d.career.walletOwned?.length||d.career.vehiclesOwned?.some(id=>id!=="ferrari458")||sessionStorage.getItem("ve-creative-trial-proof"))throw Error("Refusing to seed a non-disposable profile");'+
    'sessionStorage.setItem("ve-creative-trial-proof","1");d.credits=17103;Object.assign(d.career,{records:{qaCreativeTrial:42},kits:{p18c:{scope:"prior"}}});localStorage.setItem("ve_challenges_v1",JSON.stringify(d));})()');
  await navigate();
  const prior=await evaluate(keep);
  function same(now,label){assert(JSON.stringify(now)===JSON.stringify(prior),label,{prior,now});}
  const tile=id=>'#sandbox-dock-body [data-vehicle-id="'+id+'"]';
  const dock='document.getElementById("sandbox-dock").classList.contains("open")';
  await tap('#btn-start-creative');
  await tap('#creative-map-open_world');
  await waitFor(state+'.creative&&'+state+'.started',350);
  const selected=[];
  let conceptArt=null,eclipseArt=null;
  for(const id of ids){
    if(!await evaluate(dock))await tap('#sandbox-toggle-btn');
    await tap('[data-sbtab="vehicles"]');
    if(!selected.length){
      const entries=await evaluate('[...document.querySelectorAll("#sandbox-dock-body [data-vehicle-id]")].map(b=>[b.dataset.vehicleId,b.disabled])');
      assert(entries.length===ids.length&&ids.every(v=>entries.some(([name,locked])=>name===v&&!locked)),'Creative roster must expose seven distinct enabled test drives',entries);
    }
    await tap(tile(id));
    const expected=id==='eclipse'?'conceptx':id;
    await waitFor(state+'.mode==="car"&&'+state+'.car==='+JSON.stringify(expected)+'&&!'+dock,220);
    if(['conceptx','eclipse','phantom'].includes(id)){
      await waitFor('window.veCreativeTrialArt().model');
      const art=await evaluate('window.veCreativeTrialArt()');
      if(id==='conceptx')conceptArt=art;
      if(id==='eclipse'){
        eclipseArt=art;
        assert(/eclipse/i.test(art.name)&&JSON.stringify(conceptArt.colors)!==JSON.stringify(art.colors),
          'Eclipse does not present a distinct loaded model finish',{conceptArt,eclipseArt});
        await shot?.('creative-trial-eclipse-finish');
      }
    }
    if(id!=='phantom')assert(!(await evaluate(state)).phaseShown,'Phase exposed for '+id);
    same(await evaluate(keep),'Trial persisted changes for '+id);
    selected.push(id);
  }
  await waitFor(state+'.phaseShown&&'+state+'.phase==="ready"');
  const joy=touch?await evaluate(position('#touch-joy')):null;
  assert(!touch||joy?.hit,'Creative steering is obstructed',joy);
  async function drive(){
    if(!touch)return key('keyDown','W');
    const p={x:joy.x,y:joy.y,id:1};
    await event('touchStart',[p]);await event('touchMove',[{...p,y:joy.y-.22*joy.h}]);
  }
  const stop=()=>touch?event('touchEnd',[]):key('keyUp','W');
  let traversed=false;
  if(phase){
    const lane=await evaluate('window.vePhantomProof.prepareWall(1)');
    try{
      await drive();
      try{await waitFor(state+'.x>'+String(lane.wall-2.6),50);await wait(550);}finally{await stop();}
      assert((await evaluate(state)).x<lane.wall+.1,'Unphased Phantom crossed the test wall');
      await evaluate('window.vePhantomProof.startTrace()');
      if(touch)await tap('#car-phase');
      else{await key('keyDown','Q');await key('keyUp','Q');}
      await drive();
      let trace;
      try{await waitFor(state+'.x>'+String(lane.far+1.3)+'&&!'+state+'.hullSolid',36);}
      finally{await stop();trace=await evaluate('window.vePhantomProof.endTrace()');}
      assert(trace.some(f=>f.phase==='active'&&f.hullSolid),'No active Phase hull observed inside the wall',trace.slice(-6));
      if(touch)assert((await evaluate('window.vePhantomProof.events()')).some(e=>e.target==='car-phase'&&e.device==='touch'&&e.trusted),
        'Missing trusted Phase touch evidence');
      traversed=true;await shot?.('creative-unowned-phantom-phase');
    }finally{await evaluate('window.vePhantomProof.removeWall()');}
  }else{
    const p=await evaluate(state);
    await drive();
    try{await waitFor('Math.hypot('+state+'.x-('+p.x+'),'+state+'.z-('+p.z+'))>2',50);}
    finally{await stop();}
  }
  same(await evaluate(keep),'Creative trial persisted progression');
  await navigate();
  same(await evaluate(keep),'Creative trial persisted progression upon reload');
  const locked=[];
  for(const [btn,selector,close] of [['#btn-start-racing','#race-car','#race-select-close'],['#car-arena-launch','#car-arena-car','#car-arena-back']]){
    await tap(btn);
    await waitFor(q(selector)+'?.options.length>1');
    const rows=await evaluate('[...'+q(selector)+'.options].map(o=>({value:o.value,label:o.textContent,disabled:o.disabled}))');
    assert(rows.some(r=>/porsche/i.test(r.label)&&r.disabled)&&rows.some(r=>/phantom/i.test(r.label)&&r.disabled)&&rows.filter(r=>!r.disabled).length===1,
      'Creative trials unlocked a paid competitive car in '+selector,rows);
    locked.push(selector);
    await tap(close);
  }
  same(await evaluate(keep),'Competitive picker modified existing progression');
  return {selected,distinctEclipseFinish:true,traversed,locked,touch:!!touch,
    fixture:phase?'Only an initial Phantom pose and temporary single-block-depth wall were scripted, never activation or traversal.':null};
}
