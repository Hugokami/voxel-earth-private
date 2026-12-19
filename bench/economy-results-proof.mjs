// Exact verified loopback only. Real launcher/results and storage, scripted laps and combat age.
export const economyResultsFixtureSource='\nwindow.veEconomyResults={get race(){return racingCtrl},get br(){return brMatch},get car(){return vehicles.car}};';

export function economyBrResultsSource(source){
  const re=/^  return \{\r?\n    watch,/gm;
  const hits=[...source.matchAll(re)];
  if(hits.length!==1)throw Error('BR settlement bench expected a unique public-controller return');
  return source.replace(re,`  return {
    __economyBenchCombatAge(seconds){
      if(!active||phase!=='combat'||combatSince===null||![1,76].includes(seconds))
        throw Error('Economy fixture only changes elapsed age of a live battle');
      matchTime=combatSince+seconds;
      return matchTime-combatSince;
    },
    watch,`);
}

const modal=id=>'document.getElementById('+JSON.stringify(id)+')?.classList.contains("open")';
const snap='JSON.parse(localStorage.getItem("ve_challenges_v1"))';
const net='window.veEconomyResults';
const eq=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label+': '+JSON.stringify({a,b}));};
const requireThat=(ok,label,details)=>{if(!ok)throw Error(label+': '+JSON.stringify(details));};

async function runLaps(evaluate){
  return evaluate(`(async()=>{
    const {race,car}=${net};
    const [{circuitPoints},T]=await Promise.all([import('/js/circuit-bed.js'),import('three')]);
    const track=race.track,points=circuitPoints(track,T).slice(0,-1),gates=track.points;
    let crossings=0;
    for(let n=0;n<gates.length*2&&!race.locked;n++){
      const gate=race.nextCheckpoint,[x,z,y]=gate;
      let j=0;for(let i=1;i<points.length;i++)if(Math.hypot(points[i].x-x,points[i].z-z)<Math.hypot(points[j].x-x,points[j].z-z))j=i;
      const tangent=points[(j+1)%points.length].clone().sub(points[(j-1+points.length)%points.length]);
      tangent.y=0;tangent.normalize();
      car.yaw=car.travelYaw=Math.atan2(-tangent.x,-tangent.z);car._splineIdx=j;
      car.speed=23;car.airVy=car.steer=0;car.braking=car.boosting=false;
      const pos=new T.Vector3(x,y,z);
      car.pos.copy(pos).addScaledVector(tangent,-2.5);
      race.update(.025,0,car,false);
      car.pos.copy(pos).addScaledVector(tangent,2.5);
      race.update(4.25,0,car,false);
      if(race.nextCheckpoint!==gate||race.locked)crossings++;
      else throw Error('Race gate failed: '+JSON.stringify(gate));
    }
    return {crossings,track:track.id,active:race.active,locked:race.locked};
  })()`);
}

export async function proveEconomyResults(ctx){
  const {evaluate,waitFor,press,shot,navigate}=ctx;
  const data=()=>evaluate(snap);
  const read=id=>evaluate('document.getElementById('+JSON.stringify(id)+').textContent');
  const credits=txt=>Number((txt.match(/[\d][\d,\.\s]*?(?=\s*CR)/)?.[0]??'').replace(/\D/g,''));
  async function tap(id){
    await evaluate('document.getElementById('+JSON.stringify(id)+')?.scrollIntoView({block:"center"})');
    await press(id);
  }
  async function wallet(resultId,buttonId,expected){
    for(let i=0;i<2;i++){
      await tap(buttonId);await waitFor('document.getElementById("career").open');
      eq(credits(await read('wallet-total')),expected.credits,'Wallet/result disagreement');
      await tap('career-close');await waitFor('!document.getElementById("career").open&&'+modal(resultId));
      const after=await data();eq(after.credits,expected.credits,'Wallet reopen credited again');
      eq(after.career.matchReceipts,expected.career.matchReceipts,'Wallet reopen wrote another settlement');
    }
  }
  const unrelated=`(()=>{const c=${snap}.career;return {weapon:c.kits.p18c,item:c.walletOwned,style:c.walletStyles.car,
    tune:c.tunes.ferrari458,record:c.records.unrelated,legacy:localStorage.getItem('ve_car_arena_v1')};})()`;
  await waitFor('typeof '+net+'!=="undefined"');
  await evaluate(`(async()=>{const {career}=await import('/js/career.js');const before=career(localStorage).load();
    before.credits=4317;Object.assign(before.career,{daily:0,weekly:0,races:4,matches:3,matchReceipts:[]});
    before.career.kits.p18c={optic:'legacy-sentinel'};
    before.career.walletOwned=['dockrunner'];before.career.walletStyles={car:'dockrunner'};
    before.career.tunes.ferrari458=1;before.career.records.unrelated=24.75;
    localStorage.setItem('ve_challenges_v1',JSON.stringify(before));
    localStorage.setItem('ve_car_arena_v1',JSON.stringify({version:1,bests:{pulse:4}}));
    career(localStorage).load();
  })()`);
  const original=await data(),protectedBefore=await evaluate(unrelated);
  await tap('btn-start-racing');await waitFor(modal('race-select-modal'));
  await evaluate(`(()=>{const n=document.getElementById('race-format');n.value='Time Attack';n.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await tap('track-apex_gp');await waitFor(net+'.race?.active&&!'+net+'.race.locked',240);
  const gates=await runLaps(evaluate);
  await waitFor(modal('race-result-modal'));
  const race=await data(),raceText=await read('race-res-credits');
  requireThat(gates.crossings>=10&&/Time Attack/.test(await read('race-res-title')),'Expected full flying-lap result',gates);
  eq(credits(raceText),1000,'Full Racing result amount');
  eq(race.credits-original.credits,1000,'Full Racing Wallet settlement');
  eq(race.career.races,original.career.races+1,'Race completion counter');
  eq(race.career.matchReceipts.length,1,'Race receipt count');
  await evaluate(`${net}.race.update(.1,0,${net}.car,false)`);
  await wallet('race-result-modal','race-wallet',race);
  await shot('economy-race-result');
  await navigate();
  eq((await data()).credits,race.credits,'Race payout lost or repeated on reload');

  async function battle(seconds){
    await tap('btn-start');await waitFor(modal('br-map-modal'));
    await tap('br-map-oldvale');await waitFor(net+'.br?.phase==="plane"',250);
    await tap('br-quickdrop-btn');await waitFor(net+'.br?.phase==="combat"',350);
    return evaluate(`(()=>{const b=${net}.br;
      if(typeof b.__economyBenchCombatAge!=='function')throw Error('BR stage requires economyBrResultsSource for the deterministic age');
      const age=b.__economyBenchCombatAge(${seconds});
      b.hurtPlayer(10000,false,NaN,NaN,'Economy QA');
      return {age,phase:b.phase};
    })()`);
  }
  const early=await battle(1);
  await waitFor(modal('br-result-modal'));
  eq(credits(await read('br-res-credits')),0,'Immediate BR elimination should not earn');
  const noPay=await data();
  eq(noPay.credits,race.credits,'Early defeat changed Wallet');
  eq(noPay.career.matchReceipts,race.career.matchReceipts,'Early defeat made a paid receipt');
  eq(noPay.career.matches,race.career.matches,'Early defeat advanced paid-match count');
  await shot('economy-br-early-result');await navigate();

  const completed=await battle(76);
  await waitFor(modal('br-result-modal'));
  const br=await data(),brText=await read('br-res-credits'),title=await read('br-res-title');
  const rank=Number(title.match(/#(\d+)/)?.[1]);
  requireThat(rank>=2&&rank<=30,'Missing live elimination placement',title);
  const base=1000+(rank<=3?125:rank<=10?50:0),brAmount=base+250; // second qualifying receipt of the seeded day
  eq(credits(brText),brAmount,'Eligible BR result total including daily bonus');
  eq(br.credits-race.credits,brAmount,'Eligible BR Wallet settlement');
  eq(br.career.matches,original.career.matches+1,'Eligible BR counter');
  eq(br.career.matchReceipts.length,2,'One receipt per eligible result');
  await evaluate(`${net}.br.hurtPlayer(10000,false,NaN,NaN,'Repeated QA')`);
  await wallet('br-result-modal','br-wallet',br);
  await shot('economy-br-qualified-result');
  await navigate();
  eq((await data()).credits,br.credits,'BR payout lost or repeated on reload');
  eq(await evaluate(unrelated),protectedBefore,'Existing purchases/tune/records changed');
  return {race:{gates,base:1000,text:raceText},br:{early,completed,rank,base,total:brAmount,text:brText},
    walletBefore:original.credits,walletAfter:br.credits,duplicateWalletOpensChecked:true,protectedUnchanged:true,
    fixtures:'Scripted race gate traversal/time and BR combat-age/defeat. Stock launch, results, Wallet and settlement paths.'};
}
