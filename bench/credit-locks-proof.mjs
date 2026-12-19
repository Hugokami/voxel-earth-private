// Disposable browser/loopback only. These are QA observations, not runtime hooks.
const WALLET='ve_challenges_v1',PRICE=15000,BALANCE=23107;
const PORSCHE='porsche911',OLD='aventador';
const priced=['porsche911','mclaren','conceptx','eclipse','phantom'];
const stockLocked=priced.filter(id=>id!=='eclipse');
const sel=q=>'document.querySelector('+JSON.stringify(q)+')';
const open=id=>sel('#'+id)+'?.classList.contains("open")';
const tile=id=>'[data-vehicle-id="'+id+'"]';
const requireThat=(ok,label,x)=>{if(!ok)throw Error(label+': '+JSON.stringify(x));};
const same=(a,b,label)=>requireThat(JSON.stringify(a)===JSON.stringify(b),label,{a,b});

function install(){
  if(location.hostname!=='127.0.0.1')throw Error('Credit-locks proof only on loopback');
  const stateOf=()=>{
    const c=vehicles.car;
    return {mode:state.mode,race:!!racingCtrl?.active,raceLocked:!!racingCtrl?.locked,arena:!!carArena?.active,
      creative:!!creativeSandbox?.active,started:state.started&&!state.loading,loading:state.loading,
      id:c.spec?.id,speed:c.speed,x:c.pos.x,z:c.pos.z,joy:touchState.joyY};
  };
  const stock=()=>CAR_FLEET.map((car,i)=>({id:car.id,i}));
  const options=id=>stock().map(({id:car,i})=>{
    const n=document.querySelector('#'+id+' option[value="'+i+'"]');
    return {id:car,i,exists:!!n,disabled:!!n?.disabled,label:n?.textContent};
  });
  const rect=selector=>{
    const n=document.querySelector(selector),r=n?.getBoundingClientRect();
    if(!n||!r)return null;
    const x=r.left+r.width/2,y=r.top+r.height/2;
    return {x,y,w:r.width,h:r.height,hit:n.contains(document.elementFromPoint(x,y)),disabled:n.matches(':disabled,[aria-disabled=true]')};
  };
  const stale=(name,id)=>{
    const el=document.getElementById(name),i=stock().find(x=>x.id===id)?.i;
    if(i==null||!el.querySelector('option[value="'+i+'"]')?.disabled)throw Error('Fixture needs a genuinely disabled row: '+id);
    // No change event: emulate a stale selection path reaching a real trusted submit.
    el.value=String(i);
    if(el.value!==String(i))throw Error('Could not seed stale option');
    return el.value;
  };
  const creativeOrder=async id=>{
    const i=stock().find(x=>x.id===id)?.i;
    if(!creativeSandbox?.active||state.mode!=='foot'||i==null||!creativeSandbox.spawnAndEnterVehicle)
      throw Error('Cannot test readied Creative locked path');
    return await creativeSandbox.spawnAndEnterVehicle('car',i);
  };
  window.veCreditLocks={stateOf,options,rect,stale,creativeOrder};
}
export const creditLocksProofSource='\n('+install.toString()+')();\n';

export async function proveCreditLocks({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified}){
  if(!verified||!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''))throw Error('Credit-locks proof requires verified disposable loopback');
  const observe='window.veCreditLocks';
  const live=observe+'.stateOf()';
  const raw='JSON.parse(localStorage.getItem('+JSON.stringify(WALLET)+'))';
  const read=()=>evaluate(raw);
  const pos=selector=>observe+'.rect('+JSON.stringify(selector)+')';
  async function tap(q){
    const target=sel(q);
    await waitFor('!!'+target);
    await evaluate(target+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(pos(q)+'?.hit');
    const {x,y,disabled}=await evaluate(pos(q));
    requireThat(!disabled,'Trusted target disabled',q);
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,x,y});
  }
  const preserve=`(()=>{const c=${raw}.career;return {styles:c.walletStyles,owned:c.walletOwned,tunes:c.tunes,kits:c.kits,
    records:c.records,arena:localStorage.getItem("ve_car_arena_v1")};})()`;
  await waitFor('typeof '+observe+'?.stateOf==="function"');
  await evaluate(`(()=>{if(location.origin!==${JSON.stringify(base)})throw Error('Wrong origin');
    const d=${raw};
    if(sessionStorage.getItem('ve-credit-locks-disposable')||d.credits||d.career.races||d.career.matches||
      d.career.walletOwned?.length||d.career.vehiclesOwned?.some(id=>id!=='ferrari458')||localStorage.getItem('ve_challenge_workshop'))
      throw Error('Not an empty disposable profile');
    sessionStorage.setItem('ve-credit-locks-disposable','1');
    d.credits=${BALANCE};
    Object.assign(d.career,{vehicleCatalogVersion:1,vehiclesOwned:['ferrari458',${JSON.stringify(OLD)}],
      vehiclePurchaseIds:[${JSON.stringify(OLD)}],vehicleSelected:'ferrari458',fleet:{car:'ferrari458'},
      walletOwned:['dockrunner'],walletStyles:{car:'dockrunner'},tunes:{aventador:1},
      kits:{p18c:{scope:'prior'}},records:{qaSentinel:42}});
    localStorage.setItem(${JSON.stringify(WALLET)},JSON.stringify(d));
    localStorage.setItem('ve_car_arena_v1','{"version":1,"bests":{"pulse":4}}');
  })()`);
  await navigate();
  const first=await read(),sentinel=await evaluate(preserve);
  same(first.credits,BALANCE,'Seeded balance changed on normalization');
  requireThat(first.career.vehiclesOwned.includes(OLD),'Pre-existing owned model lost',first.career.vehiclesOwned);
  const preview=[];
  await tap('#btn-start-garage');await waitFor(open('garage-modal'));
  for(const id of priced){
    await tap(tile(id));
    await waitFor(`document.querySelector(${JSON.stringify(tile(id)+'.active')})?.dataset.owned==="false"&&
      ${sel('#gar-select-btn')}?.disabled&&!!${sel('#gar-buy')}`);
    await waitFor(`(()=>{const n=${sel('#gar-loader')};return !n||getComputedStyle(n).display==='none'})()`,200);
    const p=await evaluate(`(()=>{const c=${sel('#garage-canvas')},r=c.getBoundingClientRect();
      return {title:${sel('#gar-title')}.textContent,canvas:[r.width,r.height],offer:${sel('#gar-buy')}.textContent,
        action:${sel('#gar-select-btn')}.textContent};})()`);
    requireThat(p.title.trim()&&p.canvas.every(n=>n>=96)&&/LOCKED/i.test(p.action),'Locked model did not have visible showroom preview',p);
    if(id===PORSCHE)requireThat(p.offer.includes('15,000 CR'),'Wrong Porsche price',p);
    preview.push({id,...p});
  }
  await shot('credit-locks-garage-previews');await tap('#gar-close');
  const raceCases=[],arenaCases=[];
  async function picker(id){
    const rows=await evaluate(observe+'.options('+JSON.stringify(id)+')');
    for(const car of stockLocked)requireThat(rows.some(o=>o.id===car&&o.exists&&o.disabled&&/unlock/i.test(o.label)),
      'Priced car unexpectedly selectable in '+id,rows);
    requireThat(rows.some(o=>o.id===OLD&&o.exists&&!o.disabled),'Old owned car is locked in '+id,rows);
    return rows;
  }
  await tap('#btn-start-racing');await waitFor(open('race-select-modal'));
  raceCases.push(...await picker('race-car'));
  await evaluate(observe+'.stale("race-car",'+JSON.stringify(PORSCHE)+')');
  await tap('#track-apex_gp');
  await wait(450);
  requireThat(await evaluate(open('race-select-modal')+'&&!'+live+'.race&&!'+live+'.loading'),'Stale locked Racing selection launched',await evaluate(live));
  await tap('#race-select-close');
  await tap('#car-arena-launch');await waitFor(sel('#car-arena-picker')+'.open');
  arenaCases.push(...await picker('car-arena-car'));
  await evaluate(observe+'.stale("car-arena-car",'+JSON.stringify(PORSCHE)+')');
  await tap('#car-arena-start');
  await wait(450);
  requireThat(await evaluate(sel('#car-arena-picker')+'.open&&!'+live+'.arena&&!'+live+'.loading'),'Stale locked Arena selection launched',await evaluate(live));
  await tap('#car-arena-back');
  async function creative(){
    await tap('#btn-start-creative');await waitFor(open('creative-map-modal'));
    await tap('#creative-map-open_world');await waitFor(live+'.creative&&'+live+'.started&&'+live+'.mode==="foot"',320);
    await tap('#sandbox-toggle-btn');await tap('[data-sbtab="vehicles"]');
    await waitFor('!!'+sel('#sandbox-dock-body '+tile(PORSCHE)));
  }
  await creative();
  const creativeCases=await evaluate(`[...${sel('#sandbox-dock-body')}.querySelectorAll('[data-vehicle-id]')].map(n=>({id:n.dataset.vehicleId,disabled:n.matches(':disabled,[aria-disabled=true]')}))`);
  for(const car of stockLocked)requireThat(creativeCases.some(o=>o.id===car&&o.disabled),'Creative exposed locked paid vehicle',creativeCases);
  const denied=await evaluate(observe+'.creativeOrder("porsche911")');
  requireThat(denied===false&&await evaluate(live+'.mode==="foot"&&'+live+'.id!=="porsche911"'),
    'Creative accepted stale public spawn request',await evaluate(live));
  await shot('credit-locks-creative-denied');await navigate();
  same((await read()).credits,BALANCE,'A denied path debited credits');
  same(await evaluate(preserve),sentinel,'A preview or denied path changed existing items/records');
  await tap('#btn-start-garage');await waitFor(open('garage-modal'));await tap(tile(PORSCHE));
  await waitFor('!!'+sel('#gar-buy'));
  await tap('#gar-buy');
  await waitFor(raw+'.credits==='+String(BALANCE-PRICE)+'&&'+raw+'.career.vehiclesOwned.includes("porsche911")');
  const bought=await read();
  same(bought.career.vehiclePurchaseIds.filter(id=>id===PORSCHE).length,1,'Purchase receipt count');
  requireThat(bought.career.vehiclesOwned.includes(OLD),'Old owned model removed by purchase',bought.career.vehiclesOwned);
  same(await evaluate(preserve),sentinel,'Purchase altered other saves');
  await tap('#gar-select-btn');await waitFor(open('race-select-modal'));
  const allowed=await evaluate(observe+'.options("race-car").find(x=>x.id==="porsche911")');
  requireThat(allowed.exists&&!allowed.disabled,'Purchased car remained disabled',allowed);
  await tap('#track-apex_gp');
  await waitFor(live+'.race&&!'+live+'.raceLocked&&'+live+'.mode==="car"&&'+live+'.id==="porsche911"',320);
  const from=await evaluate(live);
  if(touch){
    const j=await evaluate(pos('#touch-joy'));
    requireThat(j?.hit,'Purchased Porsche steering target obstructed',j);
    const p={x:j.x,y:j.y,id:1};
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
    try{
      await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...p,y:p.y-j.h*.32}]});
      await waitFor(`Math.hypot(${live}.x-(${from.x}),${live}.z-(${from.z}))>2`,40);
    }finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  }else{
    const v={code:'KeyW',key:'w',windowsVirtualKeyCode:87};
    await call('Input.dispatchKeyEvent',{type:'keyDown',...v});
    try{await waitFor(`Math.hypot(${live}.x-(${from.x}),${live}.z-(${from.z}))>2`,40);}
    finally{await call('Input.dispatchKeyEvent',{type:'keyUp',...v});}
  }
  await shot('credit-locks-purchased-porsche-driving');
  await navigate();
  const after=await read();
  same(after.credits,BALANCE-PRICE,'Garage purchase or driving double-debited on reload');
  requireThat(after.career.vehiclesOwned.includes(OLD)&&after.career.vehiclesOwned.includes(PORSCHE)&&
    after.career.fleet.car===PORSCHE,'Legacy ownership or paid equip lost after reload',after.career.vehiclesOwned);
  same(await evaluate(preserve),sentinel,'Other Wallet/progression data changed by verified purchase');
  return {preview,raceCases,arenaCases,creativeCases,denied,allowed,driven:true,balanceBefore:BALANCE,balanceAfter:after.credits,
    preservedOwned:OLD,fixtures:'Disposable initial Wallet and two stale disabled DOM selections; all live clicks, purchase and driving trusted.'};
}
