// Disposable, verified loopback Economy QA. No source patch, remote profile, or real balance.
// Pass the bench/run.mjs CDP helpers from an exclusive clean/touch verified-copy run.
import {setTimeout as wait} from 'node:timers/promises';
const SEED=24250,GARAGE_PRICE=15000,TUNE_PRICE=2250,TRAIL_PRICE=6000,EDITION_PRICE=300000;
const GARAGE_LEFT=SEED-GARAGE_PRICE,AFTER_TUNE=GARAGE_LEFT-TUNE_PRICE,FINAL=AFTER_TUNE-TRAIL_PRICE;
const GARAGE='#garage-modal',WALLET='#career',PORSCHE='[data-vehicle-id="porsche911"]',ECLIPSE='[data-vehicle-id="eclipse"]';
const KEY='ve_challenges_v1',MARKER='ve-economy-mobile-disposable';
const screens=[['portrait',390,844],['landscape',812,375]];
const literal=JSON.stringify;
const find=selector=>'document.querySelector('+literal(selector)+')';
const probe='window.veMobileEconomy';
const need=(ok,what,details)=>{if(!ok)throw Error(what+' '+JSON.stringify(details));};
const includesPrice=(text,price)=>[...String(text||'').matchAll(/([0-9][0-9.,\u00a0\u202f ]*)\s*CR\b/gi)]
  .some(match=>Number(match[1].replace(/\D/g,''))===price);

function install(key){
  const events=[];
  const selectors=['#ch-workshop','#career-close','#btn-start-garage','#gar-close',
    '[data-vehicle-id]','#gar-buy','#gar-order','#wallet-item-prism'];
  for(const type of ['pointerdown','pointerup','pointercancel']){
    document.addEventListener(type,event=>{
      const hit=event.target.closest?.(selectors.join(','));
      if(hit&&events.length<80)events.push({type,id:hit.id||hit.dataset.vehicleId,
        trusted:event.isTrusted,device:event.pointerType,pointer:event.pointerId});
    },true);
  }
  function rect(selector){
    const el=document.querySelector(selector);
    if(!el)return {shown:false};
    const r=el.getBoundingClientRect(),s=getComputedStyle(el);
    const shown=!el.hidden&&r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none';
    const inside=shown&&r.left>=-.5&&r.top>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5;
    const point={x:r.left+r.width/2,y:r.top+r.height/2};
    const hit=inside&&[[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]].every(([x,y])=>
      el.contains(document.elementFromPoint(r.left+r.width*x,r.top+r.height*y)));
    return {shown,inside,hit,point,width:r.width,height:r.height,
      text:el.innerText||el.textContent,aria:el.getAttribute('aria-label'),owned:el.dataset.owned,
      disabled:el.matches(':disabled,[aria-disabled="true"]'),kind:el.dataset.creditKind,
      scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};
  }
  function saved(){
    const row=JSON.parse(localStorage.getItem(key)||'{}'),c=row.career??{};
    return {credits:row.credits,tune:c.tunes?.porsche911||0,styles:c.walletStyles??{},
      walletOwned:c.walletOwned??[],vehiclesOwned:c.vehiclesOwned??[],fleet:c.fleet??{}};
  }
  function frame(asset){
    const canvas=document.querySelector('#garage-canvas'),loader=document.querySelector('#gar-loader');
    const resources=performance.getEntriesByType('resource');
    const requested=resources.filter(r=>new URL(r.name).pathname===asset)
      .map(r=>({bytes:r.decodedBodySize,status:r.responseStatus}));
    return {canvas:rect('#garage-canvas'),pixels:[canvas?.width,canvas?.height],requested,
      loading:!!loader&&getComputedStyle(loader).display!=='none',
      title:rect('#gar-title').text,device:[innerWidth,innerHeight,document.documentElement.scrollWidth]};
  }
  window.veMobileEconomy={rect,saved,frame,events:()=>events.slice(),resetEvents:()=>{events.length=0;}};
}

export async function proveMobileEconomy({call,evaluate,navigate,waitFor,shot,touch,base,verified=false,screen='both'}){
  if(!verified||!touch||!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''))
    throw Error('Economy proof requires an exclusive verified loopback and disposable touch browser');
  const views=screens.filter(([name])=>screen==='both'||screen===name);
  if(!views.length)throw Error('Choose portrait, landscape or both');
  const started=Date.now().toString(36);
  const rect=selector=>probe+'.rect('+literal(selector)+')';
  const saved=probe+'.saved()';
  const frame=asset=>probe+'.frame('+literal('/assets/models/'+asset+'.glb')+')';
  async function showModel(asset,name){
    const itemFrame=frame(asset);
    await waitFor('!'+itemFrame+'.loading&&'+itemFrame+'.requested.some(r=>r.bytes>0&&(r.status??200)<400)&&'
      +itemFrame+'.title.toUpperCase().includes('+literal(name)+')',240);
    const preview=await evaluate(itemFrame);
    need(preview.canvas.shown&&preview.canvas.inside&&preview.canvas.width>=96&&preview.canvas.height>=96&&
      preview.pixels.every(n=>n>=96),'Static vehicle asset did not have a usable preview canvas',preview);
    return preview;
  }
  const waitOpen=async(selector,property='open')=>waitFor(property==='open'?find(selector)+'?.open':
    find(selector)+'?.classList.contains("open")');
  const setView=async(width,height)=>{
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.25,mobile:true});
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  };
  async function prepareTarget(selector,min=44){
    await waitFor('!!'+find(selector));
    await evaluate(find(selector)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(rect(selector)+'.hit');
    const r=await evaluate(rect(selector));
    need(r.shown&&r.inside&&r.hit&&!r.disabled&&r.width>=min-.01&&r.height>=min-.01,
      'Inaccessible touch button '+selector,r);
    return r;
  }
  async function tapPoint(point){
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function tap(selector,id,min=44){
    const target=await prepareTarget(selector,min);
    await evaluate(probe+'.resetEvents()');
    await tapPoint(target.point);
    await waitFor(probe+'.events().some(e=>e.type==="pointerup"&&e.id==='+literal(id)+')');
    const trace=await evaluate(probe+'.events()');
    const start=trace.find(e=>e.id===id&&e.type==='pointerdown');
    need(start?.trusted&&start.device==='touch'&&trace.some(e=>e.type==='pointerup'&&e.id===id&&
      e.pointer===start.pointer&&e.trusted&&e.device==='touch'),'No trusted touch activation '+selector,trace);
    return target;
  }
  async function sheet(selector,width,height){
    const measured=await evaluate('(()=>({panel:'+rect(selector)+',view:[innerWidth,innerHeight,document.documentElement.scrollWidth]}))()');
    const {panel,view}=measured;
    if(panel.shown&&panel.scrollWidth>panel.clientWidth+1){
      measured.overflow=await evaluate(`(()=>{const q=document.querySelector(${literal(selector)}),b=q.getBoundingClientRect();return [...q.querySelectorAll('*')].map(el=>({el,id:el.id||String(el.className).slice(0,75),r:el.getBoundingClientRect(),scroll:el.scrollWidth,client:el.clientWidth})).filter(x=>x.r.width>0&&(x.r.right>b.right+1||x.r.left<b.left-1)).slice(0,30).map(({id,r,scroll,client})=>({id,left:r.left,right:r.right,scroll,client}));})()`);
      await shot('economy-panel-overflow');
    }
    need(panel.shown&&panel.inside&&panel.scrollWidth<=panel.clientWidth+1&&view[0]===width&&
      view[1]===height&&view[2]<=width+1,'Economy panel spills outside its CSS viewport',measured);
    return {width:panel.width,height:panel.height,view};
  }
  const results=[];
  for(const [name,width,height] of views){
    await setView(width,height);
    await navigate();
    // The actual app initializes an empty normalized Wallet even before the first open.
    await evaluate('('+function seed(origin,key,marker,nonce,credits,prior){
      if(location.origin!==origin)throw Error('Not the verified loopback');
      const data=JSON.parse(localStorage.getItem(key)||'{}'),career=data.career??{};
      const old=sessionStorage.getItem(marker);
      if((prior?old!==nonce:old||data.credits>0||career.races||career.matches||
        career.walletOwned?.length||Object.keys(career.tunes??{}).length)||localStorage.getItem('ve_challenge_workshop'))
        throw Error('Refusing to seed a profile that is not disposable');
      sessionStorage.setItem(marker,nonce);
      localStorage.setItem(key,JSON.stringify({credits,career:{migrated:true}}));
      return true;
    }.toString()+')('+[base,KEY,MARKER,started,SEED,results.length].map(literal).join(',')+')');
    await navigate();
    await evaluate('('+install.toString()+')('+literal(KEY)+')');
    await waitFor(saved+'.credits==='+SEED);
    const creditLabel=await evaluate(rect('#ch-workshop #credits'));
    need(creditLabel.shown&&Number(creditLabel.text.replace(/\D/g,''))===SEED,'Launcher wallet seed absent',creditLabel);
    await tap('#btn-start-garage','btn-start-garage',0);
    await waitOpen(GARAGE,'class');
    const garageSize=await sheet(GARAGE,width,height);
    const edition=await tap(ECLIPSE,'eclipse');
    need(edition.owned==='false'&&includesPrice(edition.text,EDITION_PRICE),'Exclusive Garage tile lost its six-digit price',edition);
    const eclipsePreview=await showModel('car_concept','ECLIPSE');
    const editionBuy=await evaluate(rect('#gar-buy'));
    need(editionBuy.disabled&&includesPrice(editionBuy.text,EDITION_PRICE)&&await evaluate(saved+'.credits')===SEED,
      'Premium preview hid its price or can spend unavailable credits',editionBuy);
    await shot?.('economy-'+name+'-eclipse-preview');
    const card=await tap(PORSCHE,'porsche911');
    need(card.owned==='false'&&includesPrice(card.text,GARAGE_PRICE),'Porsche tile did not disclose the locked price',card);
    const preview=await showModel('porsche911','PORSCHE');
    need(await evaluate(find('#gar-select-btn')+'.disabled'),'Locked car can be launched',card);
    const buy=await prepareTarget('#gar-buy');
    need(buy.kind==='fleet'&&includesPrice(buy.text,GARAGE_PRICE),'Garage buy control hid its price',buy);
    await shot?.('economy-'+name+'-garage-locked');
    const confirmed=await tap('#gar-buy','gar-buy');
    await waitFor(saved+'.credits==='+GARAGE_LEFT+'&&'+saved+'.vehiclesOwned.includes("porsche911")&&'+rect(PORSCHE)+'.owned==="true"');
    // Re-use the original screen point. If the rerender puts Tune at that point,
    // the test must catch the unwanted second debit, not silently aim elsewhere.
    await tapPoint(confirmed.point);
    await wait(350);
    const owned=await evaluate(saved);
    need(owned.credits===GARAGE_LEFT&&owned.tune===0,'Repeat Garage tap debited more than one purchase',owned);
    need(await evaluate('!'+find('#gar-select-btn')+'.disabled'),'Owned Porsche still cannot be selected',owned);
    const tune=await prepareTarget('#gar-order');
    need(tune.kind==='tuning'&&includesPrice(tune.text,TUNE_PRICE),'Garage upgrade did not show its new price',tune);
    await wait(400);
    await tap('#gar-order','gar-order');
    await waitFor(saved+'.credits==='+AFTER_TUNE+'&&'+saved+'.tune===1');
    await shot?.('economy-'+name+'-garage-owned');
    const garageClose=await tap('#gar-close','gar-close',0);
    await waitFor('!'+find(GARAGE)+'.classList.contains("open")');

    await tap('#ch-workshop','ch-workshop',0);
    await waitOpen(WALLET);
    const walletSize=await sheet(WALLET,width,height);
    const walletLabel=await evaluate(rect('#wallet-total'));
    need(walletLabel.shown&&includesPrice(walletLabel.text,AFTER_TUNE),'Wallet did not show the Garage balance',walletLabel);
    const trail=await prepareTarget('#wallet-item-prism');
    need(includesPrice(trail.text,TRAIL_PRICE)&&/prism wake/i.test(trail.aria||''),
      'Prism Wake lacks a readable or accessible price',trail);
    await shot?.('economy-'+name+'-wallet-price');
    const purchased=await tap('#wallet-item-prism','wallet-item-prism');
    await waitFor(saved+'.credits==='+FINAL+'&&'+saved+'.styles.trail==="prism"&&'+saved+'.walletOwned.includes("prism")');
    const firstReceipt=await evaluate(rect('#wallet-receipt'));
    need(/prism wake/i.test(firstReceipt.text||'')&&includesPrice(firstReceipt.text,TRAIL_PRICE),
      'Wallet purchase did not give a distinct receipt',firstReceipt);
    // Repeat at the old location. A free Remove/Equip action is not another sale.
    await tapPoint(purchased.point);
    await wait(350);
    const afterRepeat=await evaluate(saved);
    need(afterRepeat.credits===FINAL&&afterRepeat.walletOwned.length===1&&afterRepeat.walletOwned[0]==='prism',
      'Repeat Wallet tap debited more than one item',afterRepeat);
    await shot?.('economy-'+name+'-wallet-owned');
    await tap('#career-close','career-close');
    await waitFor('!'+find(WALLET)+'.open');
    await navigate();
    await evaluate('('+install.toString()+')('+literal(KEY)+')');
    await waitFor(saved+'.credits==='+FINAL+'&&'+saved+'.tune===1&&'+saved+'.walletOwned.includes("prism")&&'+saved+'.vehiclesOwned.includes("porsche911")');
    await tap('#btn-start-garage','btn-start-garage',0);
    await waitOpen(GARAGE,'class');
    await waitFor(rect(PORSCHE)+'.owned==="true"');
    results.push({name,width,height,garageSize,walletSize,preview,eclipsePreview,garageCloseHeight:garageClose.height,
      lockedPrice:GARAGE_PRICE,upgradePrice:TUNE_PRICE,editionPrice:EDITION_PRICE,trailPrice:TRAIL_PRICE,
      finalBalance:FINAL,upgradeBought:true,reloadOwned:true,repeatWasFree:true,physicalPhone:false});
  }
  return {seedCredits:SEED,viewports:results,physicalPhone:false};
}
