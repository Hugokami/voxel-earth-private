import {grade,modes,readRecord} from './neighborhood-rules.js';

const key='ve_challenges_v1';
const neighborhoodCredits={courier:{Bronze:40,Silver:75,Gold:115},hunt:85};
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const day=86400000;
export const finishes=[
  ['Carbon',0,'#ffda57'],['Ice',150,'#55ecff'],['Orchid',275,'#d3a0ff'],['Sunset',400,'#ff7853'],['Season champion',0,'#62ffac'],
  ['Harbor Jade',120,'#78e4b7'],['Lantern Coral',225,'#ff9c89'],['Rainlight',400,'#adbbff']
];

export const tunePrices=[100,200,350];
export const walletItems={
  dockrunner:{name:'Dock Runner',slot:'car',price:185,detail:'A spoiler and marker lamps for your car. Same handling.'},
  survey:{name:'Survey Wing',slot:'plane',price:220,detail:'Adds survey pods and bright wing markings to the Viper. Same flight stats.'},
  prism:{name:'Prism Wake',slot:'trail',price:135,detail:'Ice-blue Pixel Shift trail. No extra speed or charge.',color:'#8fe8ff'},
  blossom:{name:'Blossom Wake',slot:'trail',price:170,detail:'Pink Pixel Shift trail. No extra speed or charge.',color:'#f8adcc'},
  meridian:{name:'Meridian Compass',slot:'courier',price:95,detail:'Cardinal direction and upcoming turn in Courier Run. Separate assisted record.'}
};
export function tuneFleet(fleet,c){
  for(const spec of fleet){
    const n=c?.tunes?.[spec.id]||0;
    spec.baseTune??={speed:spec.topSpeed,acc:spec.accel,stat:spec.statAcc};
    spec.topSpeed=spec.baseTune.speed*(1+.02*n);
    spec.accel=spec.baseTune.acc*(1+.05*n);
    spec.statAcc=Math.round(spec.baseTune.stat*(1+.05*n));
  }
}
export function savedKit(){
  try{return career(localStorage).load().career;}catch{return {};}
}
export function career(storage,now=()=>Date.now()){
  function read(){
    const raw=JSON.parse(storage.getItem(key)||'{}')||{};
    if(typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid save');
    if(!raw.career||typeof raw.career!=='object'||Array.isArray(raw.career))raw.career={};
    const c=raw.career;
    for(const k of ['records','tunes','fleet','kits'])if(!c[k]||typeof c[k]!=='object'||Array.isArray(c[k]))c[k]={};
    for(const k of ['cars','owned','highlights'])if(!Array.isArray(c[k]))c[k]=[];
    if(!c.owned.includes(0))c.owned.push(0);
    for(const id of Object.keys(c.tunes))c.tunes[id]=Math.min(3,count(c.tunes[id]));
    if(!c.routeClaims||typeof c.routeClaims!=='object'||Array.isArray(c.routeClaims))c.routeClaims={};
    c.walletOwned=Array.isArray(c.walletOwned)?c.walletOwned.filter(id=>Object.hasOwn(walletItems,id)):[];
    const savedStyles=c.walletStyles;
    c.walletStyles={};
    for(const [id,{slot}] of Object.entries(walletItems))
      if(savedStyles?.[slot]===id&&c.walletOwned.includes(id))c.walletStyles[slot]=id;
    for(const k of ['daily','weekly','seasonXP'])c[k]=count(c[k]);
    raw.credits=count(raw.credits);
    if(!c.migrated){
      let old;try{old=JSON.parse(storage.getItem('ve_challenge_workshop')||'{}');}catch{}
      raw.credits+=count(old?.credits);
      c.migrated=true;
    }
    for(const k of ['xp','races','matches','wins','podiums','kills','cups','skin'])c[k]=count(c[k]);
    c.records??={};c.cars??=[];c.owned??=[0];c.highlights??=[];
    const today=Math.floor(now()/day),week=Math.floor((today+3)/7);
    if(c.day!==today)Object.assign(c,{day:today,daily:0});
    if(c.week!==week)Object.assign(c,{week,weekly:0});
    const season=Math.floor(today/90);
    if(c.season!==season)Object.assign(c,{season,seasonXP:0});
    return raw;
  }
  function commit(data){storage.setItem(key,JSON.stringify(data));return data;}
  return {
    load:()=>commit(read()),
    order(kind,id,expected,attachments={}){
      const data=read(),c=data.career;
      if(!/^[a-z0-9_-]+$/i.test(id)||id in Object.prototype)return false;
      if(kind==='tune'){
        const level=c.tunes[id]||0,price=tunePrices[level];
        if(level!==expected||!price||price>data.credits)return false;
        data.credits-=price;c.tunes[id]=level+1;
      }else if(kind==='weapon'){
        const price=c.kits[id]?0:150;
        if(price!==expected||price>data.credits)return false;
        data.credits-=price;c.kits[id]={...attachments};c.starter=id;
      }else if(kind==='car'||kind==='plane')c.fleet[kind]=id;
      else return false;
      return commit(data);
    },
    equip(index){
      const data=read(),c=data.career;
      if(!finishes[index])return false;
      if(!c.owned.includes(index)){
        const price=finishes[index][1];
        if(index===4||data.credits<price)return false;
        data.credits-=price;c.owned.push(index);
      }
      c.skin=index;
      return commit(data);
    },
    orderWalletItem(id,expectedPrice){
      if(!Object.hasOwn(walletItems,id))return false;
      const item=walletItems[id],data=read(),c=data.career;
      const owned=c.walletOwned.includes(id),price=owned?0:item.price;
      if(price!==expectedPrice||data.credits<price)return false;
      if(!owned){data.credits-=price;c.walletOwned.push(id);}
      if(c.walletStyles[item.slot]===id)delete c.walletStyles[item.slot];
      else c.walletStyles[item.slot]=id;
      return commit(data);
    },
    creditNeighborhood(mode,score){
      const cap=mode==='courier'&&Number.isFinite(score)&&score>=0&&score<=modes.courier.seconds
        ? neighborhoodCredits.courier[grade(score)]
        : mode==='hunt'&&score===modes.hunt.stops.length?neighborhoodCredits.hunt:0;
      if(!cap)return null;
      const data=read(),claims=data.career.routeClaims;
      const total=Math.max(0,cap-count(claims[mode]));
      if(total){
        claims[mode]=cap;
        data.credits+=total;
        commit(data);
      }
      return {data,total};
    },
    award(amount,event){
      const data=read(),c=data.career;
      const race=event.mode==='race',won=event.rank===1;
      const xp=40+(won?80:0)+count(event.kills)*5;
      c.xp+=xp;c.seasonXP+=xp;
      if(c.seasonXP>=1200&&!c.owned.includes(4))c.owned.push(4);
      if(won)c.wins++;
      if(race){
        c.races++;
        if(event.rank<=3)c.podiums++;
        if(!c.cars.includes(event.car))c.cars.push(event.car);
        const id=event.track+' · '+event.discipline+(event.recordRevision?' · '+event.recordRevision:'');
        const old=c.records[id];
        if(event.complete&&(!old||event.time<old))c.records[id]=event.time;
        if(event.cup)c.cups++;
      }else{
        c.matches++;c.kills+=count(event.kills);
        c.bestRank=Math.min(c.bestRank||30,event.rank);
      }
      const bonus=(++c.daily===2?75:0)+(++c.weekly===10?350:0)+(event.cup?250:0);
      const total=count(amount)+bonus;
      data.credits+=total;
      c.highlights.unshift((race?event.track+' · '+event.discipline:'Island')+' · #'+event.rank+' · +'+total+' CR');
      c.highlights.length=Math.min(5,c.highlights.length);
      commit(data);
      return {data,total,xp,bonus};
    }
  };
}
export const signalColor = () => document.body.style.getPropertyValue('--trim') || finishes[0][2];
export function syncWalletBalance(credits){
  const balance=credits.toLocaleString();
  document.getElementById('credits').textContent=balance;
  for(const label of document.querySelectorAll('[data-wallet-balance]'))label.textContent=balance;
}
function syncWallet(data){
  syncWalletBalance(data.credits);
  const color=finishes[data.career.skin]?.[2]||finishes[0][2];
  if(signalColor()!==color)document.dispatchEvent(new CustomEvent('voxel-wallet-finish',{detail:color}));
  document.body.style.setProperty('--trim',color);
  const styles=data.career.walletStyles;
  document.body.style.setProperty('--pixel-trail',walletItems[styles.trail]?.color||'#ffca89');
  document.dispatchEvent(new CustomEvent('voxel-wallet-styles',{detail:styles}));
}
export function awardNeighborhoodCredits(mode,score){
  try{
    const result=career(localStorage).creditNeighborhood(mode,score);
    if(result)syncWallet(result.data);
    return result?.total||0;
  }catch{return null;}
}
export function installCareer(){
  const $=id=>document.getElementById(id);
  const panel=$('career');
  let service;
  function walletHeader(){
    const header=document.createElement('header');header.className='wallet-head';
    const title=document.createElement('h2');title.textContent='World wallet';title.id='wallet-heading';title.tabIndex=-1;
    const close=document.createElement('button');close.id='career-close';close.textContent='Close';close.onclick=()=>panel.close();
    header.append(title,close);panel.append(header);
  }
  function render(data){
    const c=data.career;
    syncWallet(data);
    panel.replaceChildren();
    const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;panel.append(el);return el;};
    walletHeader();
    const balance=add('p',data.credits.toLocaleString()+' CR');balance.id='wallet-total';
    add('p','One balance across modes on this browser. Earn credits in Racing, Battle Royale and Neighborhood routes.');
    const message=add('p','');message.role='status';message.id='wallet-receipt';
    add('h3','Signal finishes');
    add('p','Change your dash, route beacon and pause badge. Finishes don’t affect performance.');
    const swatches=add('div','');swatches.className='wallet-finishes';
    finishes.forEach(([name,price,color],i)=>{
      const owned=c.owned.includes(i);
      const b=document.createElement('button');b.type='button';
      const chip=document.createElement('i');chip.setAttribute('aria-hidden','true');
      chip.style.setProperty('--signal-color',color);
      const label=document.createElement('span');label.textContent=name;
      const priceTag=document.createElement('small');
      priceTag.textContent=i===c.skin?'Equipped':owned?'Equip':i===4?'Season reward':price+' CR';
      b.append(chip,label,priceTag);swatches.append(b);
      b.disabled=i===c.skin||(!owned&&(i===4||data.credits<price));
      b.onclick=()=>{try{
        const next=service.equip(i);
        if(!next){message.textContent='The balance changed. Reopen the wallet to refresh.';return;}
        render(next);
        $('wallet-heading').focus();
        $('wallet-receipt').textContent=owned?name+' equipped.':name+' unlocked and equipped for '+price+' CR.';
      }catch{message.textContent='Could not save this finish.';}};
    });
    add('h3','Garage styles & gear');
    const gear=add('div','');gear.className='wallet-gear';
    for(const [id,item] of Object.entries(walletItems)){
      const owned=c.walletOwned.includes(id),equipped=c.walletStyles[item.slot]===id,price=owned?0:item.price;
      const card=document.createElement('div'), name=document.createElement('strong'), detail=document.createElement('span');
      const b=document.createElement('button');b.type='button';b.dataset.walletItem=id;b.id='wallet-item-'+id;
      name.textContent=item.name;detail.textContent=item.detail;
      b.textContent=equipped?'Remove':owned?'Equip':price+' CR';
      b.setAttribute('aria-label',item.name+': '+(equipped?'Remove':owned?'Equip':'Unlock for '+price+' credits'));
      b.disabled=price>data.credits;
      b.onclick=()=>{try{
        const next=service.orderWalletItem(id,price);
        if(!next){message.textContent='The balance changed. Reopen the wallet to refresh.';return;}
        render(next);
        panel.querySelector('[data-wallet-item="'+id+'"]').focus();
        $('wallet-receipt').textContent=equipped?item.name+' removed.':owned?item.name+' equipped.':item.name+' unlocked for '+price+' CR.';
      }catch{message.textContent='Could not save this purchase.';}};
      card.append(name,b,detail);gear.append(card);
    }
    add('h3','Career  /  Level '+(1+Math.floor(c.xp/500)));
    add('p',c.xp%500+' / 500 XP   ·   '+c.wins+' wins');
    add('p',c.matches+' drops · '+c.kills+' eliminations · Best '+(c.bestRank?'#'+c.bestRank:'—'));
    add('p',c.races+' races · '+c.podiums+' podiums · '+c.cups+' cups');
    add('h3','Finish events  /  UTC');
    add('p','Today '+Math.min(2,c.daily)+'/2 (+75 CR) · This week '+Math.min(10,c.weekly)+'/10 (+350 CR)');
    add('p','Season '+Math.min(1200,c.seasonXP)+'/1200 XP · Champion finish');
    add('h3','Garage & armory');
    add('p',Object.values(c.tunes).reduce((a,b)=>a+b,0)+' upgrades · '+Object.keys(c.kits).length+' weapon kits');
    add('h3','Badges');
    add('p',[c.matches&&'First drop',c.podiums&&'Podium',c.wins&&'Winner',c.cups&&'Champion',c.cars.length>=3&&'Collector'].filter(Boolean).join('  /  ')||'Finish your first event');
    if(c.cars.length)add('p','Driven · '+c.cars.join(', '));
    for(const [id,t] of Object.entries(c.records))add('p',id+' · '+Number(t).toFixed(2)+' s');
    if(c.highlights.length)add('h3','Recent results');
    c.highlights.forEach(line=>add('p',line));
  }
  const unavailable=()=>{
    panel.replaceChildren();
    walletHeader();
    const status=document.createElement('p');status.textContent='Wallet storage unavailable. Progress could not be saved.';panel.append(status);
  };
  try{
    service=career(localStorage);
    // Existing personal bests already represent completed routes.
    for(const mode of ['courier','hunt'])service.creditNeighborhood(mode,readRecord(localStorage,mode));
    render(service.load());
  }catch{unavailable();}
  panel.addEventListener('keydown',event=>event.stopPropagation());
  const open=()=>{
    if(panel.open)return;
    try{render(service.load());}catch{unavailable();}
    panel.showModal();panel.scrollTop=0;
  };
  $('ch-workshop').onclick=open;
  for(const button of document.querySelectorAll('[data-open-wallet]'))button.addEventListener('click',open);
  return (amount,event)=>{
    try{
      const result=service.award(amount,event);
      render(result.data);
      const bonus=result.bonus?' ('+amount+' + '+result.bonus+' bonus)':'';
      return '+'+result.total+' CR'+bonus+' · +'+result.xp+' XP';
    }catch{return 'Progress could not be saved';}
  };
}
