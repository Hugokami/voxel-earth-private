import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHeavyVehicleDrive} from './js/heavy-vehicle-drive.js';
import {isOutsideZone} from './js/br-zone.js';

const tankAt=(x=0,y=20.045,z=0,yaw=0)=>({pos:{x,y,z},yaw,speed:0,hp:417,occupant:{hp:53},mesh:{rotation:{y:yaw}}});
const tick=(d,t,n,accel=0,steer=0)=>{for(let i=0;i<n;i++)d.drive(t,1/60,accel,steer);};
const dry={contains:()=>true,floor:()=>20,blocked:()=>false};

test('steering pivots on stable ground, analog power is proportional and a stalled cue stays after lifting the thumb',()=>{
  const d=createHeavyVehicleDrive(dry),slow=tankAt(),fast=tankAt(),pivot=tankAt();
  tick(d,slow,45,.35);tick(d,fast,45,1);tick(d,pivot,45,0,1);
  assert.ok(slow.speed>1&&fast.speed>2*slow.speed);
  assert.ok(pivot.yaw>1&&pivot.pos.x===0&&pivot.pos.z===0);
  const wall=createHeavyVehicleDrive({...dry,blocked:(_x,_y,z,r)=>z-r< -3});
  const stuck=tankAt();
  tick(wall,stuck,103);
  assert.equal(wall.cue(stuck),'');
  tick(wall,stuck,120,1);
  assert.equal(wall.cue(stuck),'trapped');
  tick(wall,stuck,12);
  assert.equal(wall.cue(stuck),'trapped');
  tick(wall,stuck,33,-1);
  assert.equal(wall.cue(stuck),'');
});

test('an already stranded tank returns a few meters to recently driven dry land without health or occupancy changes',()=>{
  let serial=0;
  const d=createHeavyVehicleDrive({contains:x=>x<2.8,floor:x=>x<2.8?20:null,blocked:()=>false},{onRecovered:()=>serial++});
  const tank=tankAt(),rider=tank.occupant;
  tick(d,tank,18);
  assert.equal(d.recover(tank),false,'dry idle cannot teleport');
  tank.pos={x:3.5,y:19.60,z:0};
  tick(d,tank,32);
  assert.equal(serial,1);
  assert.ok(tank.pos.x<1&&Math.abs(tank.pos.y-20.045)<.001);
  assert.equal(tank.speed,0);
  assert.equal(tank.hp,417);
  assert.strictEqual(tank.occupant,rider);
  assert.equal(rider.hp,53);
  assert.equal(d.cue(tank),'');
  assert.equal(d.recover(tank),false);
});

test('recovery cannot cross a wall or zone, place into an occupied spot, or undo destruction',()=>{
  for(const mode of ['wall','storm','occupied']){
    const t=tankAt(), zone={cur:{x:-40,z:0,r:42}};
    let restrict=false;
    const d=createHeavyVehicleDrive({
      contains:()=>true,
      floor:x=>x<1.3?20:null,
      blocked:(x,y,z,w)=>restrict&&mode==='wall'&&Math.abs(x-1.8)<w+.23&&Math.abs(z)<16,
      zoneAllowed:(a,b)=>!restrict||mode!=='storm'||isOutsideZone(zone,a.x,a.z)===isOutsideZone(zone,b.x,b.z),
      recoveryOccupied:()=>restrict&&mode==='occupied'
    });
    tick(d,t,18);restrict=true;t.pos={x:3.5,y:19.6,z:0};
    tick(d,t,32);
    assert.equal(d.cue(t),'edge',mode);
    assert.equal(d.recover(t),false,mode);
    assert.equal(t.pos.x,3.5,mode);
    t.destroyed=true;
    assert.equal(d.cue(t),'');
    assert.equal(d.recover(t),false);
  }
});

test('voluntary dismount only returns a nearby clear foot position on the same side of the BR zone',()=>{
  const t=tankAt(),rightExit=createHeavyVehicleDrive({...dry,blocked:(x,y,z,w)=>x<-.9});
  assert.ok(rightExit.exit(t)?.x>2);
  const allBlocked=createHeavyVehicleDrive({...dry,blocked:()=>true});
  assert.equal(allBlocked.exit(t),null);
  const storm=createHeavyVehicleDrive({...dry,zoneAllowed:(_a,b)=>Math.hypot(b.x,b.z)<2});
  assert.equal(storm.exit(t),null);
});

test('Tank Stop is wired to the established keyboard and touch brake and retains low-speed pivot',()=>{
  const d=createHeavyVehicleDrive(dry),t=tankAt();
  tick(d,t,45,1);
  assert.ok(t.speed>3);
  const moving={...t.pos};
  for(let i=0;i<120;i++)d.drive(t,1/60,1,.25,true);
  assert.deepEqual(t.pos,moving,'Stop wins over live throttle and does not translate');
  assert.equal(t.speed,0);
  assert.ok(t.yaw>.60,'Stop retains pivot steering');
  assert.equal(d.cue(t),'','holding Stop and throttle never arms the stuck cue');
  tick(d,t,24,1);
  assert.ok(t.speed>1&&t.pos.z!==moving.z,'move again after release');
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/heavyTankDrive\.drive\(tank,dt,accel,steer,keys\.KeyX\|\|touchState\.brake\)/);
  assert.match(main,/bindHold\('t-brake', 'brake'\)/);
});
