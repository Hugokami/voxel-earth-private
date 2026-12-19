// Run with node --test challenge-rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {skyfall,skyEnemies,flightPath,nextObjective,advanceFlight,planeTuning} from './js/skyfall-rescue.js';
import {highways,highwayCenter,highwayWidth,carTuning,branchPack,roadPlan,dodge} from './js/dead-highway.js';
import {waves,routes,pads,gates,towers,enemyTypes,placeOnRoute,shieldHit,towerStats,priorityTarget} from './js/tower-defense.js';
import {carriages,carriagePlan,moveInCarriage,trainLayout,trainWeapons} from './js/train-carriages.js';
test('tower specializations and targeting operate independently',()=>{
  for(const kind of towers.keys()){
    const a=towerStats({level:3,kind,branch:0}),b=towerStats({level:3,kind,branch:1});
    assert.notEqual(a.title,b.title);
    assert.ok(a.delay>0&&b.delay>0);
  }
  const mob=(hp,progress,x)=>({hp,progress,pos:{x,z:0}});
  const group=[mob(2,.2,2),mob(10,.5,1),mob(30,.4,3),mob(8,.9,7)];
  for(const [i,priority] of ['Weakest','Nearest','Strongest','First'].entries()){
    assert.equal(priorityTarget(group,priority,0,0),group[i]);
  }
});
test('seeded carriage attackers start in the aisle, outside collision cover',()=>{
  for(let seed=0;seed<100;seed++)for(const stage of carriages.keys()){
    const layout=carriagePlan(stage,seed);
    if(!stage)assert.equal(layout,carriages[0]);
    for(const [x,z] of layout.enemies){
      assert.ok(z<-4&&z>trainLayout.exit&&Math.abs(x)<trainLayout.walkLimit);
      assert.ok(layout.cover.every(([a,b,w,d])=>Math.abs(x-a)>=w/2+.28||Math.abs(z-b)>=d/2+.28));
    }
  }
});
import {missions,workshop,roadContact,missionMedal} from './js/challenge-rules.js';

function memory(){
  const data=new Map([['sandbox','existing save']]);
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
}
test('Skyfall reapproaches each missed objective with continuous travel at varied timesteps',()=>{
  for(const sector of skyfall)for(const step of [.3,1.8,3.2]){
    const gates=sector.gates.map(g=>({...g})),relays=sector.relays.map(g=>({...g,hp:110}));
    const state={dist:0},attempts=new Map();
    let defeated=false,previous=[0,0],progress=0;
    for(let i=0;i<30000&&state.dist<sector.length;i++){
      const target=nextObjective(sector,gates,relays,defeated);
      const turn=advanceFlight(state,sector,target,step);
      assert.ok(Math.hypot(state.dist-previous[0],turn.offset-previous[1])>0);
      assert.ok(state.progress>=progress);
      progress=state.progress;previous=[state.dist,turn.offset];
      if(!state.loop&&target<sector.length&&state.dist>=target&&state.dist-step<target){
        attempts.set(target,1+(attempts.get(target)||0));
        if(attempts.get(target)===2){
          if(target===sector.bossAt)defeated=true;
          for(const g of gates)if(g.at===target)g.done=true;
          for(const m of relays)if(m.at===target)m.hp=0;
        }
      }
    }
    assert.equal(state.dist,sector.length);
    assert.ok(state.flown>sector.length);
    assert.equal(attempts.size,gates.filter(g=>g.required).length+relays.length+Number(!!sector.bossAt));
    assert.ok([...attempts.values()].every(n=>n===2));
  }
});
test('road variants leave enough steering time for every barricade over 1000 seeds',()=>{
  for(let stage=0;stage<3;stage++)for(let seed=0;seed<1000;seed++){
    const route=roadPlan(stage,seed);
    for(const [at,lane] of route.gates){
      const width=highwayWidth(stage,at),required=width+Math.abs(lane*width*.63)-2.65;
      assert.ok(required<(58/34.8-.25)*(8+2.15*1.7));
    }
    assert.ok(route.waves.every((w,i)=>!i||w.side!==route.waves[i-1].side));
  }
});
test('near misses pay once after passing, swept moving impacts disqualify them',()=>{
  const p=z=>({x:0,z,y:0}),m={type:'charger',pos:{x:2,z:0,y:0}};
  assert.equal(dodge(m,-1,roadContact(m,p(3),p(-1),35)),0);
  assert.equal(dodge(m,-4,roadContact(m,p(-1),p(-4),35)),60);
  assert.equal(dodge(m,-5,0),0);
  const hit={type:'charger',pos:{x:6,z:0,y:0}};
  const impact=roadContact(hit,p(1),p(-1),35,-6,0);
  assert.ok(impact>0);
  assert.equal(dodge(hit,-4,impact),0);
});
test('campaign bank and boundary commit together, resume once, preserve newer tab and finish',()=>{
  const storage=memory(),shop=workshop(storage);
  const next={version:1,stage:1,runId:'a',seed:83,vehicle:'conceptx',levels:[1,2,3,0,0,0,0],score:500,hp:92,energy:100,
    perk:0,objectives:1,overdrive:0,earned:0,towers:[]};
  const earn=shop.start('car');
  assert.equal(earn(0,500,true,next),85);
  const fresh=workshop(storage),stale=workshop(storage);
  const checkpoint=fresh.checkpoint('car');
  assert.equal(checkpoint.earned,85);
  const pay=fresh.start('car',checkpoint);
  assert.equal(pay(0,500,true,next),0);
  assert.equal(pay(1,720,true,{...checkpoint,stage:2}),50);
  stale.start('car',stale.checkpoint('car'))(1,700,false,{...checkpoint,stage:2});
  assert.ok(stale.volatile);
  assert.equal(workshop(storage).data.credits,135);
  assert.equal(pay(2,1000,true,null,3),200);
  assert.equal(pay(2,1000,true,null,3),0);
  const finished=workshop(storage);
  assert.equal(finished.data.credits,420);
  assert.equal(finished.data.wins.car,1);
  assert.equal(finished.data.medals.car,3);
  assert.equal(finished.checkpoint('car'),undefined);
});
test('checkpoint rewards are sequential, replay safe and separate from sandbox saves',()=>{
  const storage=memory(),shop=workshop(storage);
  for(const [id,mission] of Object.entries(missions)){
    const earn=shop.start(id);
    assert.equal(earn(1,800),0);
    mission.stages.forEach((_,i)=>{
      assert.equal(earn(i,100*(i+1)),i===mission.stages.length-1?200:50);
      assert.equal(earn(i,99999),0);
    });
    assert.equal(shop.data.wins[id],1);
  }
  assert.equal(shop.data.credits,1650);
  assert.equal(shop.buy('train',1),true);
  const reloaded=workshop(storage);
  assert.equal(reloaded.data.credits,1550);
  assert.equal(reloaded.data.levels.train[1],1);
  assert.equal(reloaded.data.levels.car[1],0);
  assert.equal(storage.getItem('sandbox'),'existing save');
});
test('upgrades obey prices, available credit and level caps',()=>{
  const shop=workshop(memory());
  assert.equal(shop.buy('tower',2),false);
  shop.data.credits=3000;
  for(let i=0;i<5;i++)assert.ok(shop.buy('tower',2));
  assert.equal(shop.buy('tower',2),false);
  assert.equal(shop.data.credits,1000);
});
test('storage failure keeps in-session progression usable',()=>{
  const shop=workshop({getItem(){return '{';},setItem(){throw Error('quota');}});
  assert.equal(shop.start('train')(0,150),50);
  assert.ok(shop.volatile);
  assert.equal(shop.data.credits,50);
});
test('swept car contact scales with speed and separates before another hit',()=>{
  const point=z=>({x:0,y:0,z}),mob={pos:point(0),type:'zombie'};
  assert.equal(roadContact(mob,point(0),point(0),0),0);
  assert.equal(roadContact(mob,point(1),point(0),5),16);
  assert.equal(roadContact(mob,point(0),point(1),35),0);
  assert.equal(roadContact(mob,point(3),point(5),35),0);
  assert.equal(roadContact(mob,point(5),point(-5),35),112);
  assert.equal(roadContact({...mob,touchingCar:false,type:'creeper'},point(-5),point(5),-15),-35);
});

test('Workshop imports old levels, equips a single perk and rewards an optional objective once',()=>{
  const storage=memory();
  storage.setItem('ve_challenges_v1',JSON.stringify({credits:350,levels:{car:[2,0,1]}}));
  const shop=workshop(storage);
  assert.deepEqual(shop.data.levels.car,[2,0,1,0,0,0,0]);
  assert.equal(shop.equipPerk('car','bumper'),true);
  assert.equal(shop.equipPerk('car','quick'),true);
  assert.equal(shop.data.credits,50);
  assert.equal(shop.data.equipped.car,'quick');
  const finish=shop.start('car');
  assert.equal(finish(0,100,true),85);
  assert.equal(finish(0,100,true),0);
  assert.equal(finish(1,200,true),50);
  assert.equal(workshop(storage).start('car')(0,100,true),50);
  assert.equal(workshop(storage).data.equipped.car,'quick');
});

test('campaign medals reward improvements once and preserve legacy saves',()=>{
  const storage=memory();
  storage.setItem('ve_challenges_v1',JSON.stringify({credits:20,wins:{plane:2}}));
  const shop=workshop(storage);
  assert.equal(shop.data.medals.plane,0);
  assert.equal(missionMedal(.79,2),2);
  assert.equal(missionMedal(.8,1),2);
  assert.equal(missionMedal(.8,2),3);
  assert.equal(missionMedal(.49,5),1);
  assert.equal(shop.recordMedal('plane',2),35);
  assert.equal(shop.recordMedal('plane',3),50);
  assert.equal(shop.recordMedal('plane',3),0);
  assert.equal(shop.recordMedal('plane',2),0);
  assert.equal(shop.recordMedal('plane',1.5),0);
  const reloaded=workshop(storage);
  assert.equal(reloaded.data.wins.plane,2);
  assert.equal(reloaded.data.medals.plane,3);
  assert.equal(reloaded.data.credits,105);
});

test('the lounge has a clear opening encounter and room to sidestep cover',()=>{
  assert.equal(carriages[0].weapon,undefined);
  assert.ok(trainWeapons.sword_short.damage<trainWeapons.shotgun_tac.damage);
  assert.ok(carriages.slice(1).every(carriage=>trainWeapons[carriage.weapon]?.sound));
  assert.ok(carriages.every(carriage=>!carriage.stations&&!carriage.vents));
  const position={x:-1,z:-11};
  moveInCarriage(position,-.3,.2,carriages[0].cover,.28);
  assert.deepEqual(position,{x:-1,z:-10.8});
  moveInCarriage(position,4,0,carriages[0].cover,.28);
  assert.equal(position.x,trainLayout.walkLimit);
  assert.ok(trainLayout.walkLimit>2.5);
});

test('the defense schedule uses three valid routes and reserves the siege titan for the finale',()=>{
  assert.equal(waves.length,10);
  assert.equal(towers.length,9);
  assert.equal(pads.length,15);
  const position={set(x,y,z){Object.assign(this,{x,y,z});}};
  for(const [i,g] of gates.entries()){
    assert.ok(routes[i].length>30);
    placeOnRoute(position,i,0);
    assert.deepEqual([position.x,position.z],g.path[0]);
    placeOnRoute(position,i,1);
    assert.deepEqual([position.x,position.z],[0,12]);
  }
  for(const [i,wave] of waves.entries()){
    for(const spawn of wave.spawns){
      assert.ok(gates[spawn.lane]&&enemyTypes[spawn.type]&&spawn.interval>0);
      if(i<9)assert.notEqual(spawn.type,'boss');
    }
  }
  assert.equal(waves.at(-1).spawns.at(-1).type,'boss');
  assert.deepEqual(shieldHit(100,12,20),{hp:92,shield:0});
  assert.deepEqual(shieldHit(100,12,9),{hp:100,shield:3});
});

test('Highway districts have distinct curves and branching encounters, and new upgrades persist',()=>{
  assert.equal(highways.length,3);
  assert.equal(new Set(highways.map((_,i)=>highwayCenter(i,340))).size,3);
  assert.ok(highwayWidth(1,310)<highwayWidth(1,100));
  for(const highway of highways){
    assert.deepEqual(highway.waves.map(w=>w.at),highway.waves.map(w=>w.at).sort((a,b)=>a-b));
    for(const fork of highway.forks){
      assert.notDeepEqual(branchPack(fork,-1).enemies,branchPack(fork,1).enemies);
    }
  }
  const storage=memory(),shop=workshop(storage);
  shop.data.credits=500;
  for(const i of [3,4,5,6])assert.equal(shop.buy('car',i),true);
  const tuning=carTuning(workshop(storage).data.levels.car);
  assert.equal(tuning.steering,1.08);
  assert.equal(tuning.ram,1.09);
  assert.equal(tuning.recharge,3.85);
  assert.equal(tuning.collision,.94);
});

test('Skyfall tracks pending required objectives and preserves upgraded aircraft saves',()=>{
  const [rescue,strike,rift]=skyfall;
  const gates=rescue.gates.map(gate=>({...gate,done:false}));
  assert.equal(nextObjective(rescue,gates,[],false),gates[0].at);
  gates[0].done=true;
  assert.equal(nextObjective(rescue,gates,[],false),gates[1].at);
  gates[1].done=true;
  assert.equal(nextObjective(rescue,gates,[],false),rescue.length);
  const relays=strike.relays.map(relay=>({...relay,hp:110}));
  assert.equal(nextObjective(strike,strike.gates,relays,false),relays[0].at);
  relays[0].hp=0;
  assert.equal(nextObjective(strike,strike.gates,relays,false),relays[1].at);
  assert.equal(nextObjective(rift,[],[],false),rift.bossAt);
  assert.equal(nextObjective(rift,[],[],true),rift.length);
  assert.notDeepEqual(flightPath(0,200),flightPath(1,200));
  for(const sector of skyfall)for(const wave of sector.waves)assert.ok(wave.enemies.every(type=>skyEnemies[type]));
  const storage=memory();
  storage.setItem('ve_challenges_v1',JSON.stringify({credits:400,levels:{plane:[2,1,3]}}));
  const shop=workshop(storage);
  assert.deepEqual(shop.data.levels.plane,[2,1,3,0,0,0,0]);
  for(const i of [3,4,5,6])assert.ok(shop.buy('plane',i));
  const tuning=planeTuning(workshop(storage).data.levels.plane);
  assert.equal(tuning.response,1.09);
  assert.equal(tuning.pulse,1.09);
  assert.equal(tuning.recharge,24.6);
  assert.ok(Math.abs(tuning.reload-2.58)<.00001);
});
