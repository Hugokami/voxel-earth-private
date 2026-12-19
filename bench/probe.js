// Appended only by the loopback server in run.mjs, never part of js/main.js.
window.veProbe=async (route,seconds,warm)=>{
  if(route==='gateStart'){
    if(!ruralWorld)throw Error('Wrong mode');
    startExp('foot');
    return true;
  }
  if(route==='gateReady')return state.started&&!state.loading&&!crossing&&!preparingGate;
  if(route==='gateEnter'){
    if(!safeGround([state.px,state.py,state.pz]))throw Error('Unsafe spawn '+[state.px,state.py,state.pz]);
    travel.track({name:'Home marker',x:41,z:45});
    survivalData.completed=['cache','relay','watch','ruins'];
    needs.difficulty='Peaceful';
    if(!survivalData.realms.length){
      applyEdits([['8,37,40',B.BRICK]],false);
      saveBlocked=true;
      const allowed=await crossRealm('ember');saveBlocked=false;
      if(allowed||activeRealm)throw Error('Unsafe save bypass');
    }
    document.getElementById('journal-open').click();
    const button=document.getElementById('realm-'+seconds);
    if(!button)throw Error('Missing gate '+seconds);
    button.click();
    return true;
  }
  if(route==='gateVisit'){
    const r=activeRealm;
    if(!r||r.id!==seconds||survivalData.realm!==r.id||!survivalData.anchor)throw Error('Lost destination '+seconds);
    if(getBlock(r.x,r.y,r.z)!==r.base)throw Error('Worker terrain mismatch '+r.id);
    const k=[r.x+5,r.y+1,r.z].join(',');
    applyEdits([[k,B.BRICK]],false);
    const pos={x:r.x+.5,y:r.y+1.02,z:r.z-69.5};
    survivalWorld.update(pos,.2,2,true,true);
    if(!survivalWorld.interact())throw Error('Missing shrine');
    survivalWorld.update(pos,.2,2,true,true);survivalWorld.interact();
    const paths={ember:[0,2,1],aether:[2,3,0,1],hollow:[3,2,0,3],ocean:[1,3,0,2],void:[0,1,3,2,0]};
    for(const i of paths[r.id]){
      const [x,z]=[[-4,2],[4,2],[0,5],[-5,-1]][i];
      survivalWorld.update({x:r.x+.5+x,y:r.y+1.02,z:r.z-71.5+z},.2,3,true,true);
    }
    if(!survivalData.guardians.includes(r.id)||r.id==='void'&&!survivalData.finale)throw Error('Guardian trial failed '+r.id);
    if(craftSys.bag[r.material]!==3)throw Error('Reward duplicated');
    if(!await saveWorldNow(true))throw Error('Cannot save inside');
    return true;
  }
  if(route==='gateExit'){
    const r=activeRealm;
    if(!r||getBlock(r.x+5,r.y+1,r.z)!==B.BRICK||!survivalData.attuned.includes(r.id))throw Error('Lost realm edits');
    const anchor=survivalData.anchor;
    if(!await crossRealm(null))throw Error('Exit failed');
    return anchor;
  }
  if(route==='gateCheck'){
    if(activeRealm||survivalData.anchor||getBlock(8,37,40)!==B.BRICK||Math.hypot(state.px-seconds[0],state.pz-seconds[2])>1)
      throw Error('Return anchor or original edits lost');
    if(savedNavigation.pin?.name!=='Home marker'||!survivalData.guardians.includes(survivalData.attuned.at(-1)))throw Error('Lost map or trial progress');
    if(!await saveWorldNow(true))throw Error('Return save failed');
    return survivalData.attuned;
  }
  if(route==='photo'){
    const el=id=>document.getElementById(id);
    const original=JSON.stringify([camera.position,camera.quaternion,camera.fov,state.timeOfDay,state.raining,handGroup.visible,selBox.visible]);
    el('btn-photo').click();
    if(!el('photo-mode').open||el('free').hidden!==ruralWorld)throw Error('Wrong photography access');
    if(!ruralWorld){
      el('hour').value=1110;el('wet').checked=true;
      el('keyframe').click();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));photoTick(.04);
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
      el('keyframe').click();el('path').click();
    }
    el('blur').value=4;el('grade').selectedIndex=2;
    el('focal').dispatchEvent(new Event('input',{bubbles:true}));
    photoTick(.04);
    const click=HTMLAnchorElement.prototype.click;
    let ready;
    try{
      const capture=new Promise(resolve=>ready=resolve);
      HTMLAnchorElement.prototype.click=function(){ready(this.href);};
      el('capture').click();
      const url=await Promise.race([capture,new Promise((_,reject)=>setTimeout(()=>reject(Error('Capture timeout')),8000))]);
      const blob=await (await fetch(url)).blob();
      const bmp=await createImageBitmap(blob);
      const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;
      const ctx=canvas.getContext('2d');ctx.drawImage(bmp,0,0,32,18);
      const pixels=ctx.getImageData(0,0,32,18).data.filter((_,i)=>i%4!==3);
      if(new Set(pixels).size<12||bmp.width*bmp.height>4000000||blob.type!=='image/png')throw Error('Invalid image');
      bmp.close();
    }finally{HTMLAnchorElement.prototype.click=click;el('photo-close').click();}
    if(original!==JSON.stringify([camera.position,camera.quaternion,camera.fov,state.timeOfDay,state.raining,handGroup.visible,selBox.visible]))throw Error('Photo mode changed world state');
    return true;
  }
  if(route==='map'){
    const el=id=>document.getElementById(id);
    el('open-map').click();
    if(!el('travel-map').open||el('pin-warp').hidden!==ruralWorld)throw Error('Map access');
    el('map-clear').click();
    el('pin-name').value='Base';
    el('pin-save').click();
    el('map-in').click();el('map-fog').click();
    if(savedNavigation.pins[0]?.name!=='Base'||savedNavigation.pin.name!=='Base'||!savedNavigation.fog)throw Error('Map records missing');
    const buttons=Array.from(el('travel-map').querySelectorAll('button:not(.map-marker),input,select')).filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());
    for(const [i,a] of buttons.entries())for(const b of buttons.slice(i+1)){
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)throw Error('Map controls overlap');
    }
    el('close-map').click();return true;
  }
  if(route==='market'){
    if(!villageSystem)throw Error('No market');
    const pos={x:1,y:26,z:4};
    state.timeOfDay=.4;
    villageSystem.update(pos,1);
    if(!villageSystem.context()||!villageSystem.open())throw Error('Market missing');
    const panel=document.getElementById('village-panel');
    const button=prefix=>Array.from(panel.querySelectorAll('section button')).find(b=>b.textContent.startsWith(prefix));
    const use=prefix=>{
      const b=button(prefix);
      if(!b||b.disabled)throw Error('Unavailable '+prefix+' '+panel.textContent);
      b.click();
    };
    if(!button('Build').disabled)throw Error('Free project');
    panel.close();
    craftSys.bag.wood=19;craftSys.bag.cobble=6;craftSys.bag.iron=2;
    applyEdits([['0,25,-10',B.BRICK]],false);
    villageSystem.open();
    if(!button('Build').disabled||craftSys.bag.wood!==19)throw Error('Occupied project');
    panel.close();applyEdits([['0,25,-10',null]],false);
    villageSystem.open();use('Build');use('Build');
    if(!button('Build').disabled)throw Error('Reputation bypass');
    use('3 wood');use('Build');
    const record=survivalData.towns['0,0'];
    if(record.level!==3||record.rep!==7||craftSys.bag.wood!==0||craftSys.bag.copper!==2)throw Error('Wrong exchange');
    panel.close();
    climate.seconds+=61;villageSystem.open();use('Harvest');
    if(survivalData.apples!==2||!button('Harvest').disabled)throw Error('Duplicate harvest');
    panel.close();
    craftSys.bag.cobble=8;craftSys.bag.wood=4;
    openCraftingTable(3);
    document.getElementById('craft-mode-btn').click();
    const kit=document.getElementById('station-panel');
    const first=()=>kit.querySelector('section button');
    first().click();first().click();
    if(craftSys.bag.wood||craftSys.bag.cobble||!first().disabled||!survivalData.stations.kiln?.job)throw Error('Furnace order failed');
    kit.close();document.getElementById('craft-close').click();
    openCraftingTable();
    document.getElementById('open-pack').click();
    const pack=document.getElementById('field-pack');
    if(pack.scrollWidth>pack.clientWidth+1)throw Error('Pack overflow');
    const pick=i=>pack.querySelectorAll('section button')[i].click();
    pick(0);
    pack.querySelectorAll('.pack-tools button')[1].click();
    pack.querySelectorAll('.pack-tools button')[2].click();
    pick(26);
    if(packLayout.slots[26]?.qty!==1)throw Error('Pack split failed');
    pack.close();document.getElementById('craft-close').click();
    const plot=[7,25,6];
    applyEdits([['7,25,6',B.DIRT],['7,26,6',B.AIR],['7,27,6',B.AIR]],false);
    craftSys.bag.stick=2;gardenSystem.open(plot,pos);
    const farm=document.getElementById('garden-panel');
    farm.querySelector('section button').click();
    if(!survivalData.fields['7,25,6']||craftSys.bag.stick!==0)throw Error('Bed creation failed');
    farm.close();
    survivalWorld.update(pos,.01,1,true,true);
    document.getElementById('journal-open').click();
    const note=document.querySelector('#journal-log textarea');
    note.value='Rye at 7, 6 <test>';note.oninput();
    [...document.querySelectorAll('#journal-log details button')].find(b=>b.textContent.startsWith('Dismiss first-day')).click();
    document.getElementById('journal-close').click();
    if(villageGeneration!==3||getBlock(-90,20,85)!==B.CHEST)throw Error('Mine chest missing');
    survivalWorld.update({x:-90,y:28,z:104},1.1,2,true,true);
    if(!survivalData.log.structures.includes('-90,93'))throw Error('Undiscovered mine');
    document.getElementById('journal-open').click();
    const entrance=Array.from(document.querySelectorAll('#journal-log button')).find(b=>b.textContent.includes('Lantern Drift'));
    if(!entrance)throw Error('No mine entrance');
    entrance.click();
    if(savedNavigation.pin.x!==-90||savedNavigation.pin.z!==104)throw Error('Wrong mine marker');
    openLootChest(-90,20,85);document.getElementById('chest-loot-all').click();
    if(craftSys.bag.diamond!==1)throw Error('Missing mine reward');
    if(!await saveWorldNow(true))throw Error('Settlement commit failed');
    return true;
  }
  if(route==='revisit'){
    const record=survivalData.towns['0,0'];
    if(!record||record.level!==3||record.harvestAt<=climate.seconds||getBlock(19,30,11)!==B.GLASS||
      survivalData.apples!==2||craftSys.bag.copper!==2||getBlock(0,25,-10)!==B.OAK_PLANK)throw Error('Lost village state');
    if(packLayout?.slots[26]?.qty!==1||!packLayout.favorites.includes('copper'))throw Error('Pack reload failed');
    if(!survivalData.log.structures.includes('-90,93')||craftSys.bag.diamond!==1||craftSys.takeChestItem(-90,20,85,0))throw Error('Repeated mine reward');
    if(!survivalData.log.hidden||survivalData.log.notes!=='Rye at 7, 6 <test>')throw Error('Journal state lost');
    const job=survivalData.stations.kiln?.job;
    if(!job||job.end<=climate.seconds)throw Error('Lost furnace timer');
    climate.seconds+=17;
    openCraftingTable(2);
    document.getElementById('craft-mode-btn').click();
    const kit=document.getElementById('station-panel');
    const collect=kit.querySelector('section button');
    collect.click();collect.click();
    if(craftSys.bag.coal!==6||survivalData.stations.kiln.job)throw Error('Furnace output mismatch');
    kit.close();document.getElementById('craft-close').click();
    craftSys.bag.wood=6;openCraftingTable();
    const search=document.getElementById('craft-search');
    search.value='Cut Sticks';search.oninput();
    document.querySelector('#craft-recipes button').click();
    const batch=document.getElementById('craft-all');
    if(batch.hidden)throw Error('Batch unavailable');
    batch.click();batch.click();
    if(craftSys.bag.stick!==12||craftSys.bag.wood!==0)throw Error('Batch mismatch');
    search.value='Cedar Bed';search.oninput();
    document.querySelector('#craft-recipes button').click();
    if(!document.getElementById('craft-do-btn').disabled)throw Error('Station bypass');
    document.getElementById('craft-close').click();
    climate.seconds+=92;
    gardenSystem.open([7,25,6],{x:8,z:6});
    const farm=document.getElementById('garden-panel');
    const harvest=farm.querySelector('section button');
    harvest.click();harvest.click();
    if(craftSys.bag.grain!==2||survivalData.fields['7,25,6'].cycles!==1)throw Error('Harvest mismatch '+farm.textContent);
    farm.close();
    villageSystem.update({x:272,y:30,z:0},1);
    document.getElementById('open-map').click();
    if(!Array.from(document.getElementById('map-dest').options).some(o=>o.textContent.includes('(272, 0)')))throw Error('Village not on map');
    document.getElementById('close-map').click();
    return {mine:true,journal:true,garden:true,batch:true,pack:true,destination:true,projects:record.level,rep:record.rep,apples:survivalData.apples,coal:craftSys.bag.coal};
  }
  if(route==='keyboard'){
    const press=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
    if(state.gameMode==='survival'){
      press('keydown','KeyG');press('keyup','KeyG');
      if(state.flyMode||mappedCode('KeyA','creative')!=='KeyW')throw Error('Flight bypass or lost key binding');
    }else{
      document.getElementById('btn-preferences').click();
      const panel=document.getElementById('preferences-panel');
      panel.querySelector('details').open=true;
      panel.querySelector('details button').click();
      press('keydown','KeyA');press('keyup','KeyA');
      panel.close();
      press('keydown','KeyA');
      if(!keys.KeyW||keys.KeyA)throw Error('Movement binding failed');
      press('keyup','KeyA');
      if(keys.KeyW)throw Error('Movement stuck');
    }
    return true;
  }
  if(route==='large'){
    const hash=async()=>{
      const data=JSON.stringify([...modifiedBlocks].sort());
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data)))).join('.');
    };
    const before=await hash(),el=id=>document.getElementById(id);
    el('btn-builder').click();
    el('corner-a').value='-50,270,-50';
    el('corner-b').value='49,279,49';
    el('build-block').value=String(B.COBBLE);
    await el('build-preview').onclick();
    if(el('build-apply').disabled)throw Error(el('build-count').textContent);
    let frames=0;
    const watch=()=>{
      if(!el('build-panel').open)return;
      frames++;
      if(buildPending&&modifiedBlocks.size>0){el('build-close').click();return;}
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    await el('build-apply').onclick();
    if(await hash()!==before||!el('build-count').textContent.includes('cancelled'))throw Error('Cancellation failed '+el('build-count').textContent);
    const start=performance.now();
    await el('build-apply').onclick();
    const duration=performance.now()-start;
    if(modifiedBlocks.size!==100000)throw Error('Wrong fill size '+modifiedBlocks.size+' '+el('build-count').textContent);
    const filled=await hash();
    await undoLastBlock();
    if(await hash()!==before)throw Error('Undo hash mismatch');
    await undoLastBlock(true);
    if(await hash()!==filled)throw Error('Redo hash mismatch');
    return {count:modifiedBlocks.size,frames,duration,cancel:true,undo:true,redo:true};
  }
  if(route==='custom'){
    const el=id=>document.getElementById(id);
    await el('worlds-open').onclick();
    el('slot-template').value='Custom';el('slot-template').oninput();
    el('slot-spawnX').value=-15;el('slot-spawnZ').value=16;
    el('slot-cities').value=100;el('slot-density').value=0;
    el('slot-weather').value='Rain';el('slot-name').value='Rain town';
    await el('slot-new').onclick();
    if(el('slot-name').value!=='Rain town'||!el('slots').selectedOptions[0].text.includes('Rain town'))throw Error(el('slot-message').textContent);
    return true;
  }
  if(route==='town'){
    if(terrainOptions?.cities!==100||!state.raining||mobSys.maxMobs||Math.floor(state.px)!==-15||getBiome(-15,16)!=='CITY')throw Error('Wrong world settings');
    state.px=16.5;state.py=21.02;state.pz=20.5;
    const lift=nearestLift();
    if(!lift||!openLift())throw Error('Lobby unavailable');
    const dialog=document.getElementById('city-lift');
    const roof=dialog.lastElementChild;
    const key='16,'+(21+lift.top*4)+',20';
    applyEdits([[key,B.COBBLE]]);
    roof.click();
    if(!dialog.open||state.py>22)throw Error('Elevator ignored an obstruction');
    applyEdits([[key,null]]);
    roof.click();
    if(dialog.open||nearestLift()?.floor!==lift.top)throw Error('Roof access failed');
    await new Promise(requestAnimationFrame);
    for(const sky of ['Thunder','Fog','Snow','Sandstorm','Clear','Natural']){
      runSlashCommand('/weather '+sky.toLowerCase());
      if(climate.mode!==sky)throw Error('Weather command '+sky);
      await new Promise(requestAnimationFrame);
    }
    return true;
  }
  if(route==='events'){
    const p=survivalData;
    p.discovered.push('cache');p.offerIn=.001;
    survivalWorld.update({x:0,y:30,z:0},.02,1,true,true);
    survivalWorld.update({x:1,y:30,z:1},.02,2,true,true);
    if(!p.event)throw Error('No regional offer');
    document.getElementById('journal-open').click();
    const first=document.querySelector('#survival-sites article');
    first.querySelector('button').click();
    if(!p.event.dismissed||survivalWorld.eventPoint())throw Error('Dismiss failed');
    document.querySelector('#survival-sites article button').click();
    if(!survivalWorld.eventPoint())throw Error('Event could not be recovered');
    document.getElementById('journal-close').click();
    return true;
  }
  if(route==='slots'){
    const byId=id=>document.getElementById(id);
    await byId('worlds-open').onclick();
    byId('slot-template').value='Superflat';
    byId('slot-template').oninput();
    byId('slot-name').value='Test garden';
    await byId('slot-new').onclick();
    if(byId('slots').length!==3)throw Error('Creation failed '+byId('slot-message').textContent);
    byId('slot-name').value='Orchard';
    await byId('slot-rename').onclick();
    await byId('slot-copy').onclick();
    if(byId('slots').length!==4||byId('slot-name').value!=='Orchard copy')throw Error('Clone failed');
    return true;
  }
  if(route==='flat'){
    if(!landscape||worldTemplate!=='Superflat'||getBlock(0,20,0)!==B.GRASS||getBlock(0,21,0)!==B.AIR)
      throw Error('Missing flat terrain');
    const el=id=>document.getElementById(id);
    el('btn-builder').click();
    el('blueprints').open=true;
    for(let i=0;i<100&&!el('bp-list').value;i++)await new Promise(resolve=>setTimeout(resolve,30));
    await el('bp-load').onclick();
    el('corner-to').value='-17,31,15';
    el('build-turn').selectedIndex=1;
    el('build-mirror').checked=true;
    await el('build-preview').onclick();
    if(el('build-apply').disabled)throw Error(el('build-count').textContent);
    await el('build-apply').onclick();
    const linked=()=>archiveState.windows.length===2&&getBlock(-17,31,16)===B.TRANSIT&&getBlock(-17,31,15)===B.TRANSIT&&archiveState.windows[0].angle===3*Math.PI/2;
    if(!linked())throw Error('Paired paste failed');
    undoLastBlock();
    if(archiveState.windows.length||getBlock(-17,31,16)!==B.AIR)throw Error('Link undo failed');
    undoLastBlock(true);
    if(!linked())throw Error('Link redo failed');
    return true;
  }
  if(route==='build'){
    document.getElementById('btn-builder').click();
    const panel=document.getElementById('build-panel');
    document.getElementById('corner-a').value='-2,280,15';
    document.getElementById('corner-b').value='1,281,16';
    document.getElementById('build-block').value=String(B.COBBLE);
    await document.getElementById('build-preview').onclick();
    if(!panel.open||document.getElementById('build-apply').disabled)throw Error('Preview failed');
    await document.getElementById('build-apply').onclick();
    if(getBlock(-2,280,15)!==B.COBBLE||getBlock(1,281,16)!==B.COBBLE)throw Error('Fill failed');
    undoLastBlock();
    if(getBlock(-2,280,15)!==B.COBBLE&&getBlock(1,281,16)!==B.COBBLE)undoLastBlock(true);
    else throw Error('Undo failed');
    if(getBlock(1,281,16)!==B.COBBLE)throw Error('Redo failed');
    undoLastBlock();
    const el=id=>document.getElementById(id);
    archiveState.windows=[{x:-2,y:280,z:15,angle:0},{x:-1,y:280,z:15,angle:Math.PI/2}];
    applyEdits([['-2,280,15',B.TRANSIT],['-1,280,15',B.TRANSIT]]);
    el('btn-builder').click();el('build-op').value='Copy';
    el('corner-b').value='-1,280,15';
    await el('build-preview').onclick();
    await el('build-apply').onclick();
    el('btn-builder').click();el('bp-name').value='Linked pair';
    await el('bp-save').onclick();
    if(el('bp-list').value!=='Linked pair')throw Error(el('bp-info').textContent);
    panel.close();
    return true;
  }
  if(route==='death'){
    if(needs.keep||survivalItems.size||Object.values(craftSys.bag).some(Boolean))throw Error('Unexpected starting supplies');
    if(worldSeed===null||state.pz<80)throw Error('Missing seeded spawn');
    const z=Math.floor(state.pz);
    const bed=[2,34,z],camp=[-2,34,z];
    applyEdits([[bed.join(','),B.BED],[camp.join(','),B.BEDROLL]]);
    state.timeOfDay=.9;
    restAt(bed,B.BED);
    if(state.timeOfDay!==.29||state.homeX!==3.5)throw Error('Bed failed');
    restAt(camp,B.BEDROLL);
    if(respawnSpot(true)[0]!==-0.5||respawnSpot(true)[0]!==3.5)throw Error('Camp consumed incorrectly');
    applyEdits([['3,34,'+z,B.COBBLE]]);
    if(respawnSpot()[0]===3.5)throw Error('Blocked bed exit selected');
    awardXp(40);
    needsButton.click();
    document.getElementById('skill-tree').open=true;
    document.querySelector('[aria-label="Increase exploration"]').click();
    document.getElementById('needs-panel').close();
    if(survivalStats.speed!==1.03)throw Error('Skill not applied');
    craftSys.bag.wood=18;craftSys.bag.copper=5;
    openCraftingTable(3);
    document.getElementById('open-equipment').click();
    const panel=document.getElementById('equipment');
    if(panel.scrollWidth>panel.clientWidth+1)throw Error('Equipment overflow');
    for(const label of ['Smithing table','Make','Equip']){
      const b=Array.from(panel.querySelectorAll('section button')).find(b=>b.textContent.startsWith(label));
      if(!b||b.disabled)throw Error('Unavailable '+label);
      b.click();
    }
    panel.close();document.getElementById('craft-close').click();
    if(survivalStats.kit.guard!==3||craftSys.bag.wood!==13)throw Error('Armor failed');
    state.lastHitTime=-Infinity;
    triggerPlayerHit(0,0,'ZOMBIE',10);
    if(survivalData.outfit[0].life!==23)throw Error('Wrong wear');
    survivalData.dressings=2;
    receiveItem(1,3);
    state.lastHitTime=-Infinity;
    triggerPlayerHit(0,0,'FALL',200);
    if(survivalStats.kit.guard||survivalData.outfit.length||needs.graves.length!==1||craftSys.bag.wood||survivalItems.size||survivalData.dressings)throw Error('Death transfer failed');
    if(!await saveWorldNow(true))throw Error('Death save failed');
  }
  if(route==='recover'){
    if(!needs.bed||getBlock(...needs.bed)!==B.BED||needs.bed[2]!==Math.floor(survivalSpawn.z))throw Error('Terrain or bed changed');
    if(needs.graves.length!==1||craftSys.bag.wood||survivalItems.size)throw Error('Grave did not persist');
    [state.px,state.py,state.pz]=needs.graves[0].at;
    updateNeedsHud();
    graveAction.click();graveAction.click();
    if(!await saveWorldNow(true))throw Error('Pack save failed');
  }
  if(route==='checkPack'){
    if(survivalStats.speed!==1.03||survivalStats.kit.guard!==3||survivalData.outfit.length!==1||survivalData.outfit[0].life!==23)throw Error('Equipment recovery failed');
    if(needs.graves.length||craftSys.bag.wood!==13||survivalItems.get(1)!==3||survivalData.dressings!==2)
      throw Error('Pack contents changed');
    return true;
  }
  if(route==='difficulty'){
    difficulty.value='Peaceful';difficulty.onchange();
    if(mobSys.spawnMob('zombie',0,0,26))throw Error('Peaceful hostile');
    difficulty.value='Hardcore';difficulty.onchange();
    if(needs.difficulty!=='Peaceful')throw Error('Hardcore requires explicit lock');
    hardcore.click();
    state.lastHitTime=-Infinity;
    triggerPlayerHit(0,0,'FALL',200);
    if(!needs.ended||!await saveWorldNow(true))throw Error('Hardcore final death failed');
    return true;
  }
  if(route==='death'||route==='recover')return true;
  if(route==='graphics'){
    const original=graphics;
    document.getElementById('btn-qual').click();
    const panel=document.getElementById('graphics-panel');
    const select=panel.querySelector('select');
    select.selectedIndex=0;select.onchange();
    panel.querySelectorAll('button')[1].click();
    if(composer||renderer.shadowMap.enabled||qualityLevel!==0)throw Error('Graphics preview failed');
    const closed=new Promise(resolve=>panel.addEventListener('close',resolve,{once:true}));
    panel.querySelectorAll('button')[2].click();
    await closed;
    if(graphics!==original||qualityLevel!==original.level)throw Error('Cancel did not restore graphics');
    return levels.length;
  }
  if(route==='rigs'){
    const system=new MobSystem({scene:new THREE.Scene(),isMobile:IS_MOBILE});
    const types=['villager','golem','zombie','creeper','skeleton','hare','frostling','slime'];
    for(const type of types){
      const old=system.spawnMob(type,41,-8,22);
      old.root.scale.setScalar(1.5);
      old.visual.scale.setScalar(.2);
      old.visual.rotation.z=1.2;
      old.hp=1;
      old.hpBar.sp.visible=true;
      old.mats[0].emissive.setHex(0xffffff);
      system.despawn(old);
      system.mobs.length=0;
      const fresh=system.spawnMob(type,-6,10,22);
      const other=system.spawnMob(type,20,10,22);
      if(old.pos.x!==41||fresh.rig!==old.rig||fresh===old||fresh.root===other.root||
        fresh.hp!==fresh.maxHp||!fresh.alive||fresh.hpBar.sp.visible||fresh.mats[0].emissive.getHex()||
        fresh.visual.rotation.z!==0||fresh.root.scale.x!==1||fresh.visual.scale.y!==1||
        fresh.pos.x!==-6||fresh.root.parent!==system.ctx.scene)throw Error('Rig reset failed: '+type);
      system.clearAll();
      if(system.spareRigs.size||system.ctx.scene.children.length)throw Error('Rig cleanup failed');
    }
    return types.length;
  }
  if(route==='write'){
    const legacyKey='test-migration';
    const old=JSON.stringify({hp:49,edits:[['-1,32,4',B.GRASS]]});
    localStorage.setItem(legacyKey,old);
    const imported=await worldStore(legacyKey,CHUNK);
    if(imported.data.hp!==49)throw Error('Legacy migration failed');
    for(let hp=50;hp<56;hp++)await imported.save({hp},1);
    const again=await worldStore(legacyKey,CHUNK);
    if(again.data.hp!==55||again.data.edits[0][1]!==B.GRASS||localStorage.getItem(legacyKey)!==old)
      throw Error('Legacy data or shared section lost');
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('voxel-earth-worlds');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('worlds','readwrite'),store=tx.objectStore('worlds');
      const req=store.get(legacyKey);
      req.onsuccess=()=>{
        const revisions=req.result;
        if(revisions.length!==4){tx.abort();return;}
        revisions[0].count=2;
        store.put(revisions,legacyKey);
      };
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(Error('Revision retention failed'));
    });
    db.close();
    const recovered=await worldStore(legacyKey,CHUNK);
    if(!recovered.recovered||recovered.data.hp!==54)throw Error('Backup recovery failed');
    const stale=await worldStore(SAVE_KEY,CHUNK);
    const edits=[['-17,90,17',B.STONE],['22,92,2',B.GLASS]];
    applyEdits(edits);
    if(!await saveWorldNow(true))throw Error('First write failed');
    let conflict=false;
    try{await stale.save({},0)}catch(e){conflict=e.message.includes('another tab')}
    if(!conflict)throw Error('Stale write accepted');
    applyEdits([['-17,90,17',null]]);
    state.hp=37;
    if(!await saveWorldNow(true))throw Error('Second write failed');
    const versions=await repository.versions();
    const backup=await versions[0].load();
    await repository.restore(JSON.parse(JSON.stringify(backup)),'survival');
    saveBlocked=true;
    const reopened=await worldStore(SAVE_KEY,CHUNK);
    const earlier=await (await reopened.versions())[2].load();
    if(earlier.edits.length!==2||reopened.data.hp!==37)throw Error('Restore lost history');
    return;
  }
  if(route==='read'){
    if(modifiedBlocks.has('-17,90,17')||modifiedBlocks.get('22,92,2')!==B.GLASS)throw Error('Lost edits');
    toggleMute();
    const muted=customAudio.muted;
    toggleMute();
    return {hp:state.hp,muted,afterMute:customAudio.muted};
  }
  const car=route==='car',v=vehicles[route];
  if(car)await equipCarSpec(CAR_FLEET.findIndex(c=>c.id==='conceptx'));
  else await equipPlaneSpec(4);
  if(!v.modelNode||v.fallback?.visible&&car)throw Error('Model failed to load');
  applyQuality(2);
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown';
  const profile={};
  let meshBytes=0,meshCount=0,vertexCount=0,legacyBytes=0;
  const originalApply=applyBuiltChunk;
  applyBuiltChunk=function(cx,cz,local,g,...flags){
    if(recording){
      meshCount++;
      const solids=g.pos.length/3,lights=g.lPos.length/3;
      vertexCount+=solids+lights+g.panes.length/3;
      for(const value of Object.values(g))if(ArrayBuffer.isView(value))meshBytes+=value.byteLength;
      legacyBytes+=solids*48+lights*35+g.ind.byteLength+g.lInd.byteLength+g.panes.byteLength+g.paneNormals.byteLength;
    }
    return originalApply(cx,cz,local,g,...flags);
  };
  const stalls=[];
  const originalDraw=renderer.renderBufferDirect;
  renderer.renderBufferDirect=function(camera,scene,geometry,material,...args){
    const before=performance.now();
    originalDraw.call(this,camera,scene,geometry,material,...args);
    const duration=performance.now()-before;
    if(recording&&duration>15)stalls.push({ms:Math.round(duration),z:Math.round(v.pos.z),
      material:material===voxelMat?'voxel':material.name||material.type,map:material.map?.image?.width,
      color:material.color?.getHexString(),vertices:geometry.attributes.position?.count});
  };
  let recording=false;
  const record=(label,value)=>{
    if(recording)(profile[label]??=[]).push(value);
  };
  function timed(label,fn){
    return function(...args){
      if(!recording)return fn.apply(this,args);
      const start=performance.now();
      const value=fn.apply(this,args);
      record(label,performance.now()-start);
      return value;
    };
  }
  animate=timed('mainMs',animate);
  updateInfiniteChunks=timed('streamMs',updateInfiniteChunks);
  flushPendingMeshUploads=timed('applyMs',flushPendingMeshUploads);
  renderer.shadowMap.render=timed('shadowSubmitMs',renderer.shadowMap.render);
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const queries=[];
  for(const [i,pass] of composer.passes.entries()){
    const label=['scene','bloom','output'][i];
    const render=timed(label+'SubmitMs',pass.render);
    pass.render=function(...args){
      if(!recording||!timer||queries.length>=45)return render.apply(this,args);
      const q=gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
      try{return render.apply(this,args)}finally{
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        queries.push({q,label});
      }
    };
  }
  function pollQueries(){
    if(!queries.length)return;
    const invalid=gl.getParameter(timer.GPU_DISJOINT_EXT);
    while(queries.length&&(invalid||gl.getQueryParameter(queries[0].q,gl.QUERY_RESULT_AVAILABLE))){
      const {q,label}=queries.shift();
      if(!invalid)record(label+'GpuMs',gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
      gl.deleteQuery(q);
    }
  }
  function summary(){
    const result={};
    for(const [key,values] of Object.entries(profile)){
      values.sort((a,b)=>a-b);
      result[key]=[.5,.95,1].map(p=>+values[Math.ceil(p*values.length)-1].toFixed(2));
    }
    return result;
  }
  // The imported corridor at x=1280 rises to y=142. Stay above the roofs.
  v.pos.set(car?4:1280,car?21.1:155,car?384:2640);
  v.yaw=0;v.travelYaw=0;v.pitch=0;v.roll=0;
  const speed=v.spec.topSpeed*(car?1:v.spec.afterburner);
  renderer.info.autoReset=false;
  startExp(route,()=>{
    const frames=[],zones=new Map();
    let begin,prev,startZ,missing=0,under=0,peakQueue=0,peakDraws=0,peakTriangles=0;
    const warmStart=performance.now();
    function sample(now){
      if(window.veResult)return;
      v.speed=speed;v.throttle=1;v.nitro=2;
      keys.KeyW=true;keys.ShiftLeft=car;
      if(now-warmStart>=warm*1000){
        if(begin===undefined){begin=prev=now;startZ=v.pos.z;recording=true;}
        else{
          pollQueries();
          record('draws',renderer.info.render.calls);
          record('triangles',renderer.info.render.triangles);
          record('pendingUploads',pendingMeshUploads.size);
          const zone=Math.floor(v.pos.z/512)*512;
          if(!zones.has(zone))zones.set(zone,{z:zone,frames:0,ms:0,stalls:0});
          const section=zones.get(zone);
          section.frames++;section.ms+=now-prev;if(now-prev>50)section.stalls++;
          frames.push(now-prev);prev=now;
          const cx=Math.floor(v.pos.x/CHUNK),cz=Math.floor(v.pos.z/CHUNK);
          if(!loadedChunks.has(cx+','+cz))under++;
          for(let i=1;i<=6;i++)if(!loadedChunks.has(cx+','+(cz-i))){missing++;break}
          peakQueue=Math.max(peakQueue,chunkBuildQueue.length);
          peakDraws=Math.max(peakDraws,renderer.info.render.calls);
          peakTriangles=Math.max(peakTriangles,renderer.info.render.triangles);
        }
        if(now-begin>=seconds*1000){
          recording=false;
          frames.sort((a,b)=>a-b);
          const n=frames.length,worst=frames.slice(-Math.ceil(n*.01));
          window.veResult={gpu,browser:navigator.userAgent,mobile:IS_MOBILE,renderPreset,qualityLevel,profileP50P95Max:summary(),
            meshCount,vertexCount,meshBytes,legacyBytes,
            zones:[...zones.values()].map(s=>[s.z,+(1000*s.frames/s.ms).toFixed(1),s.stalls]),
            slowDraws:stalls.sort((a,b)=>b.ms-a.ms).slice(0,5),
            vehicle:v.spec.id,seconds:(now-begin)/1000,warm,frames:n,speed,startZ,endZ:v.pos.z,
            fps:1000*n/(now-begin),onePercentLow:1000*worst.length/worst.reduce((a,b)=>a+b,0),
            p95:frames[Math.ceil(.95*n)-1],p99:frames[Math.ceil(.99*n)-1],over50:frames.filter(t=>t>50).length,
            missingUnder:under,missingAhead:missing,peakQueue,peakDraws,peakTriangles,firstPlayableMs:metrics.firstPlayableMs};
          if(startZ-v.pos.z<Math.max(CHUNK,speed*seconds*.35))window.veResult.error='Insufficient travel '+startZ+' to '+v.pos.z;
          if(bloomPass.compositeOnly){
            const capture=()=>{
              composer.render();
              const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
              gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
              return pixels;
            };
            const fused=capture();
            if(car&&renderer.reuseVehiclePass){
              renderer.reuseVehiclePass=false;
              const full=capture();
              renderer.reuseVehiclePass=true;
              let changed=0,peak=0,x=0,y=0;
              for(let i=0;i<full.length;i++){
                const d=Math.abs(fused[i]-full[i]);
                if(d)changed++;
                if(d>peak){peak=d;x=(i>>2)%gl.drawingBufferWidth;y=Math.floor((i>>2)/gl.drawingBufferWidth)}
              }
              window.veResult.glass={reuses:renderer.vehiclePassReuses||0,changed,peak};
              if(peak>1)window.veResult.error='Glass mismatch '+JSON.stringify({x,y,...window.veResult.glass});
            }
            bloomPass.compositeOnly=false;
            const saved=composer.passes[2];
            composer.passes[2]=new OutputPass();
            const original=capture();
            composer.passes[2].dispose();
            composer.passes[2]=saved;
            bloomPass.compositeOnly=true;
            let delta=0,peak=0;
            for(let i=0;i<fused.length;i++){
              const d=Math.abs(fused[i]-original[i]);
              delta+=d;peak=Math.max(peak,d);
            }
            window.veResult.pixelDelta={mean:delta/fused.length,peak};
            if(delta/fused.length>0.5||peak>8)window.veResult.error??='Bloom image mismatch';
          }
          return;
        }
      }
      renderer.info.reset();
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
};
