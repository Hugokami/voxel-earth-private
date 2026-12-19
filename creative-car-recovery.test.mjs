import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {creativeDryPose,creativeCarWet,findCreativeRecoveryPose} from './js/creative-car-recovery.js';

const pose=(x=0,y=21.02,z=0,yaw=0)=>({x,y,z,yaw});
const terrain={
  contains:(x,z)=>Math.abs(x)<16&&Math.abs(z)<16,
  dryFloor:(x,z)=>z<-7?null:21,
  wetAt:(x,y,z)=>z<-7&&y<19.75,
  occupied:()=>false
};

test('dry recovery requires all wheel positions, ground, map bounds and no solid or moving actor',()=>{
  assert.equal(creativeDryPose(pose(),5.35,terrain)?.y,21.035);
  assert.equal(creativeDryPose(pose(0,21,-5),5.35,terrain),null,'front reaches water');
  assert.equal(creativeDryPose(pose(0,21,-5,Math.PI/2),5.35,terrain)?.z,-5,'uses actual yaw');
  assert.equal(creativeDryPose(pose(0,21,15),5.35,terrain),null,'front extends outside pack');
  assert.equal(creativeDryPose(pose(0,16),5.35,terrain),null,'cannot plant a car on a high face');
  assert.equal(creativeDryPose(pose(),5.35,{...terrain,occupied:()=>true}),null);
  assert.equal(creativeCarWet(pose(0,18,-6),5.35,terrain),true);
  assert.equal(creativeCarWet(pose(0,21,-6),5.35,terrain),false,'no warning atop usable bridges');
});

test('pick the most recent still-safe position; otherwise use bounded safe parking, never a blind teleport',()=>{
  const calls=[];
  const cfg={recent:[pose(0,21,-5),pose(3)],spawn:pose(9),here:pose(-2,18,-9),entry:pose(4),
    length:5.35,world:terrain,parking(p){calls.push(p);return p===cfg.entry?pose(8):pose(0,18,-8);}};
  assert.equal(findCreativeRecoveryPose(cfg)?.x,3);
  assert.deepEqual(calls,[]);
  cfg.recent.shift();cfg.recent.shift();
  assert.equal(findCreativeRecoveryPose(cfg)?.x,9);
  cfg.spawn=pose(0,18,-7);
  assert.equal(findCreativeRecoveryPose(cfg)?.x,8);
  assert.deepEqual(calls,[cfg.here,cfg.entry]);
  cfg.parking=()=>pose(0,18,-8);
  assert.equal(findCreativeRecoveryPose(cfg),null);
});

test('actual Creative HUD recovery stays seated, stops motion and Phase, and cannot run in competitive modes',()=>{
  const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const controls={},labels=[],classes=new Set(['nitro-active']);
  const button={hidden:true,addEventListener(name,fn){controls[name]=fn;}},pause={};
  const vector=Object.assign(pose(0,21,0),{set(x,y,z){Object.assign(this,{x,y,z});}});
  const car={pos:vector,spec:{targetLen:4.9},brVisual:false,yaw:0,speed:0,steer:.3,drift:true,boosting:true,
    nitro:37,mesh:{rotation:{}},body:{rotation:{}},nitroFlames:{visible:true},nitroLight:{intensity:7},
    brakeMat:{opacity:.95}};
  let now=0,releases=0,interrupts=0,snaps=0;
  const ctx=createContext({creativeDryPose,creativeCarWet,findCreativeRecoveryPose,activeCustomMap:null,
    state:{mode:'car',invOpen:false,homeX:0,homeY:21,homeZ:0},canTestDriveCars:()=>!ctx.competitive,
    currentPersonalCarAllowed:()=>true,vehicles:{car},vehicleList:[car],creativeSandbox:{bots:[]},mobSys:{mobs:[]},
    getFloorUnder:(x,z)=>z<-7?16:21,isSolid:()=>true,getBlock:(x,y,z)=>z<-7?5:1,
    B:{WATER:5},WATER_Y:19,boxCollidesWorld:()=>false,activeRealm:null,blocked:()=>false,
    fieldLife:{paused:()=>false},survivalWorld:{paused:()=>false},sandboxParking:()=>null,
    performance:{now:()=>now},lastCenterCX:0,lastCenterCZ:0,
    releaseControls(){releases++;},phantomPhase:{busy:false,interrupt(){interrupts++;}},
    updatePhantomHud(){},phantomDrive:()=>true,updateCamera:dt=>{if(dt===1)snaps++;},
    showPrompt:msg=>labels.push(msg),
    document:{getElementById:id=>id==='creative-recover-car'?button:id==='qp-recover-car'?pause:{open:false},
      body:{classList:{remove:key=>classes.delete(key)}}}});
  runInContext(source.slice(source.indexOf('const creativeRecoverButton='),source.indexOf('const phaseButton=')),ctx);
  const sample=t=>{now=t;runInContext('sampleCreativeRecoveryCar()',ctx);};
  sample(1);
  assert.equal(button.hidden,true);
  car.pos.set(0,18,-10);car.speed=2;ctx.phantomPhase.busy=true;
  sample(190);sample(380);
  assert.equal(button.hidden,true,'brief edge contact does not show recovery');
  sample(570);
  assert.equal(button.hidden,false);
  ctx.competitive=true;
  controls.click({stopPropagation(){}});
  assert.equal(car.pos.z,-10);assert.equal(interrupts,0);
  ctx.competitive=false;
  controls.click({stopPropagation(){}});
  assert.deepEqual([car.pos.x,car.pos.y,car.pos.z],[0,21.035,0]);
  assert.equal(ctx.state.mode,'car');
  assert.equal(car.speed,0);assert.equal(car.steer,0);assert.equal(car.nitro,37);
  assert.equal(car.drift,false);assert.equal(car.nitroFlames.visible,false);
  assert.equal(button.hidden,true);assert.deepEqual([interrupts,releases,snaps],[1,1,1]);
  assert.match(labels[0],/recovered to dry ground/);assert.equal(classes.size,0);
  controls.click({stopPropagation(){}});
  assert.deepEqual([interrupts,releases,snaps],[1,1,1],'repeated activation cannot relocate again');
});
