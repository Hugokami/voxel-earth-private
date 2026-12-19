// Verification only. Use a disposable profile and append to byte-checked loopback main.js.
function inspectRetirement(){
  const el=id=>document.getElementById(id);
  const ids=['btn-start-courier','btn-start-hunt','neighborhood-routes','neighborhood-hud','neighborhood-result','courier-work-orders'];
  window.veRetiredModes=()=>{
    const stored=JSON.parse(localStorage.getItem('ve_challenges_v1')||'{}'),wallet=el('career');
    return {retiredNodes:ids.filter(el),retiredMode:document.body.classList.contains('mode-neighborhood')||
      Boolean(document.body.dataset.neighborhood),ready:state.started&&!state.loading,
      world:state.gameMode,creative:Boolean(creativeSandbox?.active),started:state.started,loading:state.loading,
      selected:document.querySelector('.world-strip .mode-card.chosen')?.id,
      cards:[...document.querySelectorAll('.world-strip .mode-card')].map(node=>{
        const r=node.getBoundingClientRect();
        return {id:node.id,x:r.x,y:r.y,width:r.width,height:r.height};
      }),
      credit:stored.credits,claims:stored.career?.routeClaims,owned:stored.career?.walletOwned,
      equipped:stored.career?.walletStyles,grandPrix:stored.career?.records?.['PINE CANYON RALLY · Grand Prix'],
      old:[localStorage.getItem('ve_neighborhood_courier'),localStorage.getItem('ve_neighborhood_hunt'),
        localStorage.getItem('ve_neighborhood_courier_avenue_fragile_assisted')],
      compassPresent:[...wallet.querySelectorAll('strong')].some(n=>n.textContent==='Meridian Compass'),
      compassSellable:!!el('wallet-item-meridian'),retiredWalletNote:wallet.textContent.includes('Retired route gear'),
      earning:[...wallet.querySelectorAll('.wallet-earn-row')].map(n=>n.textContent),
      workshop:!!el('ch-dialog')&&!!el('ch-ui'),viewport:[innerWidth,innerHeight]};
  };
}
export const retiredModesProofSource='\n('+inspectRetirement.toString()+')();\n';

const snap='window.veRetiredModes()';
const el=id=>'document.getElementById('+JSON.stringify(id)+')';
const open=id=>'('+el(id)+'?.open===true||'+el(id)+'?.classList.contains("open"))';
const need=(ok,label,value)=>{if(!ok)throw Error(label+' '+JSON.stringify(value));};

export async function proveRetiredModes({call,evaluate,waitFor,press,shot,touch,base}){
  if(!base||new URL(base).hostname!=='127.0.0.1')throw Error('Exclusive verified loopback launcher required');
  const origin=new URL(base).origin;
  const seededValues={
    ve_last_mode:'courier',
    ve_neighborhood_courier:'24',
    ve_neighborhood_hunt:'3',
    ve_neighborhood_courier_avenue_fragile_assisted:'83',
    ve_challenges_v1:JSON.stringify({credits:7321,career:{migrated:true,
      routeClaims:{courier:115,hunt:85},walletOwned:['meridian','prism'],
      walletStyles:{courier:'meridian',trail:'prism'},records:{'PINE CANYON RALLY · Grand Prix':105.25}}})
  };
  const alreadyOpen='location.origin==='+JSON.stringify(origin)+'&&typeof window.veRetiredModes==="function"';
  await waitFor(alreadyOpen);
  const saved=await evaluate('(()=>{if(!('+alreadyOpen+'))throw Error("Wrong fixture origin");const values='+
    JSON.stringify(seededValues)+';for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);'+
    'return Object.fromEntries(Object.keys(values).map(key=>[key,localStorage.getItem(key)]));})()');
  need(Object.entries(seededValues).every(([key,value])=>saved[key]===value),
    'Loopback historical saves failed immediate write/read verification',saved);
  async function tap(selector,id){
    const n='document.querySelector('+JSON.stringify(selector)+')';
    await waitFor('!!'+n);
    await evaluate(n+'.scrollIntoView({block:"nearest",inline:"nearest"})');
    const ready='(()=>{const e='+n+',r=e.getBoundingClientRect();return r.width>0&&r.height>0&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()';
    await waitFor(ready,30);
    if(id){await press(id);return;}
    const pt=await evaluate('(()=>{const r='+n+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount:1});
  }
  const button=id=>tap('#'+id,id);
  const expected='btn-start,btn-start-racing,btn-start-creative,car-arena-launch';
  const aliasCases=[
    '?launch=Courier%20Van&audit=keep-courier#retained',
    '?event=landmark-haunt&world=landmark_hunt&audit=keep-hunt#retained'
  ];
  {
    for(const [i,query] of aliasCases.entries()){
      const url=new URL(query,base),audit=url.searchParams.get('audit');
      await call('Page.navigate',{url:url.href});
      await waitFor('new URL(location.href).searchParams.get("audit")==='+JSON.stringify(audit)+
        '&&typeof window.veRetiredModes==="function"&&!!document.querySelector(".mode-card.chosen")',300);
      const address=new URL(await evaluate('location.href')),boot=await evaluate(snap);
      need(address.search==='?audit='+audit&&address.hash==='#retained','Retired link did not preserve unrelated URL data',address.href);
      need(!boot.started&&!boot.loading&&!boot.retiredMode&&!boot.retiredNodes.length&&boot.selected==='btn-start'&&
        boot.cards.map(c=>c.id).join()===expected&&boot.cards.every(c=>c.width>0&&c.height>0),
      'Launcher still contains an old mode or opens one from a saved URL',boot);
      if(touch&&boot.viewport[0]<boot.viewport[1]){
        need(Math.abs(boot.cards[0].y-boot.cards[1].y)<1&&Math.abs(boot.cards[2].y-boot.cards[3].y)<1&&
          boot.cards[2].y>boot.cards[0].y+5,'Expected a two-row portrait launcher',boot.cards);
      }
      need(boot.credit===7321&&boot.claims?.courier===115&&boot.claims?.hunt===85&&
        boot.old.join()==='24,3,83','Historical save did not persist through retired alias navigation',boot);
      if(i===0)await shot?.('retired-modes-launcher');
    }
    await button('ch-workshop');await waitFor(open('career'));
    const wallet=await evaluate(snap);
    need(wallet.credit===7321&&wallet.claims?.courier===115&&wallet.claims?.hunt===85&&
      wallet.owned.join()==='meridian,prism'&&wallet.equipped.courier==='meridian'&&wallet.equipped.trail==='prism'&&
      wallet.grandPrix===105.25&&wallet.old.join()==='24,3,83'&&wallet.compassPresent&&wallet.retiredWalletNote&&
      !wallet.compassSellable&&wallet.earning.some(t=>t.startsWith('Racing:'))&&
      wallet.earning.some(t=>t.startsWith('Battle Royale:'))&&!wallet.earning.some(t=>/courier|hunt|neighborhood/i.test(t)),
    'Historical ownership/records, exact balance, or active earning disclosure changed',wallet);
    await shot?.('retired-compass-read-only');
    await button('career-close');
    for(const [entry,modal,back] of [
      ['btn-start','br-map-modal','br-map-close'],
      ['btn-start-racing','race-select-modal','race-select-close'],
      ['car-arena-launch','car-arena-picker','car-arena-back']
    ]){
      await button(entry);await waitFor(open(modal));
      await button(back);await waitFor('!'+open(modal));
    }
    await button('worlds-open');await waitFor(open('world-library'));
    need(await evaluate('Array.from('+el('slot-template')+'.options,o=>o.value).includes("Survival")&&!!'+el('slot-play')),
      'My Worlds lost the Survival template or saved inventory entry');
    await tap('#world-library form button');await waitFor('!'+open('world-library'));
    await button('btn-start-creative');await waitFor(open('creative-map-modal'));
    need(await evaluate(el('creative-map-list')+'.querySelectorAll("button").length')===4,'Creative lost a map');
    await button('creative-map-open_world');
    await waitFor(snap+'.ready&&'+snap+'.creative',350);
    need((await evaluate(el('sb-map-name')+'.textContent')).includes('METROPOLIS'),'Creative landed on the wrong map');
    await button('sandbox-toggle-btn');
    await tap('#sandbox-dock-panel [data-sbtab=world]');
    await waitFor('/FAST TRAVEL LANDMARKS/.test('+el('sandbox-dock-body')+'.textContent)');
    const creative=await evaluate(snap);
    need(creative.workshop&&creative.world==='creative'&&!creative.retiredNodes.length&&!creative.retiredMode&&
      creative.credit===7321&&creative.old.join()==='24,3,83',
      'Creative lost its landmark tools or wrote old route data',creative);
    await shot?.('retired-modes-creative-landmarks-remain');
    return {touch,physicalPhone:false,legacyLinks:aliasCases.length,activeCards:expected.split(','),
      retainedCR:creative.credit,readOnlyOwnedCompass:true,oldRouteSaves:true,survivalPicker:true,
      creativeMetropolisAndFastTravel:true,workshopMarkup:true};
  }
}
