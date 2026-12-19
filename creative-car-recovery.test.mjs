import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {creativeDryPose,creativeCarWet,findCreativeRecoveryPose,createCreativeStuckCue} from './js/creative-car-recovery.js';
import {LEGACY_PLAY_BOUNDS,insidePlayBounds} from './js/creative-expanded-bounds.js';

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
  cfg.here=pose(0);cfg.recent=[pose(0),pose(3)];
  assert.equal(findCreativeRecoveryPose(cfg)?.x,0,'preserve standard rescue preference');
  assert.equal(findCreativeRecoveryPose({...cfg,minShift:1.25})?.x,3,'dry-stuck avoids putting the car in the same location');
});

test('actual Creative HUD recovery stays seated, stops motion and Phase, and cannot run in competitive modes',()=>{
  const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const controls={},labels=[],classes=new Set(['nitro-active']);
  const button={hidden:true,addEventListener(name,fn){controls[name]=fn;}},pause={};
  const cue={hidden:true,dataset:{reason:''}},status={};let announced=0;
  Object.defineProperty(status,'textContent',{set(value){this.copy=value;announced++;}});
  const message={},detail={};
  const dom={'creative-recover-car':button,'qp-recover-car':pause,'creative-recovery-cue':cue,'creative-recovery-message':message,
    'creative-recovery-detail':detail,'creative-recovery-status':status};
  const vector=Object.assign(pose(0,21,0),{set(x,y,z){Object.assign(this,{x,y,z});}});
  const car={pos:vector,spec:{targetLen:4.9},brVisual:false,yaw:0,speed:0,steer:.3,drift:true,boosting:true,
    nitro:37,mesh:{rotation:{}},body:{rotation:{}},nitroFlames:{visible:true},nitroLight:{intensity:7},
    brakeMat:{opacity:.95}};
  let now=0,releases=0,interrupts=0,snaps=0;
  const ctx=createContext({creativeDryPose,creativeCarWet,findCreativeRecoveryPose,createCreativeStuckCue,IS_MOBILE:false,activeCustomMap:null,
    activePlayBounds:()=>LEGACY_PLAY_BOUNDS,LEGACY_PLAY_BOUNDS,insidePlayBounds,
    state:{mode:'car',invOpen:false,homeX:0,homeY:21,homeZ:0},canTestDriveCars:()=>!ctx.competitive,
    currentPersonalCarAllowed:()=>true,vehicles:{car},vehicleList:[car],creativeSandbox:{bots:[]},mobSys:{mobs:[]},
    getFloorUnder:(x,z)=>z<-7?16:21,isSolid:()=>true,getBlock:(x,y,z)=>z<-7?5:1,
    B:{WATER:5},WATER_Y:19,boxCollidesWorld:()=>false,activeRealm:null,blocked:()=>false,
    fieldLife:{paused:()=>false},survivalWorld:{paused:()=>false},sandboxParking:()=>null,
    performance:{now:()=>now},lastCenterCX:0,lastCenterCZ:0,
    releaseControls(){releases++;},phantomPhase:{busy:false,interrupt(){interrupts++;}},
    updatePhantomHud(){},phantomDrive:()=>true,updateCamera:dt=>{if(dt===1)snaps++;},
    showPrompt:msg=>labels.push(msg),
    document:{getElementById:id=>dom[id]??{open:false},
      body:{classList:{remove:key=>classes.delete(key)}}}});
  const carStart=source.indexOf('const creativeRecoverButton=');
  const carClick=source.indexOf("creativeRecoverButton.addEventListener('click',",carStart);
  const carEnd=source.indexOf('\n',carClick);
  assert.ok(carStart>=0&&carClick>carStart&&carEnd>carClick,'extract the real car HUD and click binding only');
  runInContext(source.slice(carStart,carEnd),ctx);
  const sample=t=>{now=t;runInContext('sampleCreativeRecoveryCar()',ctx);};
  sample(1);
  assert.equal(button.hidden,true);
  car.pos.set(0,18,-10);car.speed=2;ctx.phantomPhase.busy=true;
  sample(190);sample(380);
  assert.equal(button.hidden,true,'brief edge contact does not show recovery');
  sample(570);
  assert.equal(button.hidden,false);
  assert.equal(cue.dataset.reason,'water');
  assert.equal(message.textContent,'Press R to recover');
  assert.equal(status.copy,'Car in water. Press R to recover.');
  assert.equal(announced,1);
  sample(760);sample(950);assert.equal(announced,1,'sampling cannot repeat a persistent live announcement');
  ctx.competitive=true;
  controls.click({stopPropagation(){}});
  assert.equal(car.pos.z,-10);assert.equal(interrupts,0);
  ctx.competitive=false;
  controls.click({stopPropagation(){}});
  assert.deepEqual([car.pos.x,car.pos.y,car.pos.z],[0,21.035,0]);
  assert.equal(ctx.state.mode,'car');
  assert.equal(car.speed,0);assert.equal(car.steer,0);assert.equal(car.nitro,37);
  assert.equal(car.drift,false);assert.equal(car.nitroFlames.visible,false);
  assert.equal(button.hidden,true);assert.equal(cue.hidden,true);assert.deepEqual([interrupts,releases,snaps],[1,1,1]);
  assert.match(labels[0],/recovered to dry ground/);assert.equal(classes.size,0);
  controls.click({stopPropagation(){}});
  assert.deepEqual([interrupts,releases,snaps],[1,1,1],'repeated activation cannot relocate again');
  ctx.IS_MOBILE=true;car.pos.set(0,18,-10);
  sample(1140);sample(1330);sample(1520);
  assert.equal(message.textContent,'Tap Recover car');assert.equal(status.copy,'Car in water. Tap Recover car.');
});

test('dry-stuck cue requires continuous forward or reverse, persists after release and clears once moved',()=>{
  const track=createCreativeStuckCue(),still=pose();
  const frames=(n,p=still,speed=.5,command=1,braking=false,phase=false)=>{
    let result=false;for(let i=0;i<n;i++)result=track.update(typeof p==='function'?p(i):p,speed,command,braking,phase,.02);
    return result;
  };
  assert.equal(frames(120,still,.5,0),false,'standing still without input');
  assert.equal(frames(120,still,.5,1,true),false,'holding brake');
  assert.equal(frames(120,still,.5,1,false,true),false,'Phantom Phase and rewind');
  assert.equal(frames(120,i=>pose(i*.035),.8,1),false,'slowly but deliberately driving');
  assert.equal(frames(120,still,3,1),false,'not stuck with speed');
  assert.equal(frames(80,still,-.35,-1),false,'not yet held 1.65 seconds in reverse');
  assert.equal(frames(3,still,-.35,-1),true,'blocked reverse also qualifies');
  assert.equal(frames(60,still,0,0),true,'discovery remains after the joystick or keys are released');
  assert.equal(frames(1,pose(1.3),0,0),false,'clear when the car can move again');
  frames(60);track.cancelAttempt();
  assert.equal(frames(32),false,'pausing or dropping controls clears partial hold');
  assert.equal(frames(51),true);
  assert.equal(frames(1,still,0,1,false,true),false,'Phase rewind hides prior dry cue');
});
