import {Extrusion} from './profile-geometry.js';
import {reticle,pickCharacter} from './reticle.js';
import * as T from 'three';
import {roadContact,setCarHealth} from './challenge-rules.js';

export function createRoadCombat({state,car,camera,mobSys,scene,canvas,mobile,audio,enterMode,showPrompt,boxCollidesWorld,getFloorUnder,WATER_Y}){
  const pad=document.getElementById('road-stick'),label=document.getElementById('road-hp');
  const prev=new T.Vector3(),origin=new T.Vector3(),end=new T.Vector3();
  const trace=new T.Mesh(new Extrusion(1,1,1),new T.MeshBasicMaterial({color:0x52fff3}));
  trace.visible=false;scene.add(trace);
  let hp=100,cool=0,mouse=null,wasActive=false,invulnerable=0;
  const active=()=>state.started&&!state.loading&&state.mode==='car'&&state.gameMode==='survival'&&!state.invOpen;
  const mark=document.getElementById('road-target'),aim=reticle(mark,pad,(dx,dy)=>{
    state.orbitYaw-=dx*1.4;
    state.orbitPitch=Math.max(0.05,Math.min(1.15,state.orbitPitch+dy*1.05));
  });
  const reset=()=>{aim.reset();mouse=null;trace.visible=false;};
  window.addEventListener('blur',reset);
  canvas.addEventListener('pointerdown',e=>{
    if(!active()||e.pointerType==='touch'||e.button!==0)return;
    mouse=e.pointerId;canvas.setPointerCapture(mouse);aim.down(e);
  });
  canvas.addEventListener('pointermove',e=>{if(active()&&e.pointerType!=='touch')aim.move(e);});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{
    if(e.pointerId===mouse){mouse=null;aim.up();}
  });
  function hurt(damage){
    if(!active()||invulnerable>0)return;
    hp=Math.max(0,hp-damage);invulnerable=.55;audio.playBump();
    if(hp>0){showPrompt('CAR  −'+damage+' HP',.65);return;}
    const location=car.pos.clone();
    enterMode('foot');
    state.px=state.homeX;state.py=state.homeY;state.pz=state.homeZ;
    for(let i=0;i<12;i++){
      const x=location.x+3*Math.cos(i*Math.PI/6),z=location.z+3*Math.sin(i*Math.PI/6);
      const y=getFloorUnder(x,z,location.y)+.05;
      if(y>WATER_Y+.5&&Math.abs(y-location.y)<2&&!boxCollidesWorld(x,y,z,.36,1.86)){
        state.px=x;state.py=y;state.pz=z;break;
      }
    }
    car.pos.copy(car.spawn);car.speed=car.steer=0;car.yaw=car.travelYaw=car.mesh.rotation.y=car.spawnYaw;
    car.nitro=car.spec.nitroCap;hp=100;reset();
    showPrompt('CAR DISABLED  ·  RETURNED TO SPAWN',2.5);
  }
  function update(dt){
    const live=active();
    if(wasActive!==live){
      reset();wasActive=live;pad.hidden=!live||!mobile;label.hidden=mark.hidden=!live;
    }
    const carActive=state.started&&!state.loading&&state.mode==='car'&&!state.invOpen;
    if(!carActive)return;
    for(const m of mobSys.mobs){
      if(!m.alive)continue;
      const impact=roadContact(m,prev,car.pos,car.speed);
      if(impact<0){
        m.alive=false;scene.remove(m.root);audio.playExplosion();
        if(live)hurt(-impact);
        if(live&&!active())return;
        continue;
      }
      if(impact){
        const len=Math.hypot(car.pos.x-prev.x,car.pos.z-prev.z)||1;
        const kx=((car.pos.x-prev.x)/len)*8,kz=((car.pos.z-prev.z)/len)*8;
        mobSys.damageMob(m,impact,kx,4.5,kz,'CAR');
      }
    }
    if(!live)return;
    cool-=dt;invulnerable-=dt;trace.visible=cool>.09;
    if(label.dataset.hp!==String(hp)){setCarHealth(label,hp,100);label.dataset.hp=hp;}
    aim.advance(dt);
    const firing=aim.pressed()&&cool<=0;
    if(firing){
      const ray=aim.ray(camera);
      const pick=pickCharacter(ray,mobSys.mobs,65,m=>m.alive&&m.hostile?m.root:null);
      origin.copy(car.pos);origin.y+=1.15;
      ray.at(58,end);
      if(pick){end.copy(pick.point);mobSys.damageMob(pick.actor,30,0,1,0,'PULSE');}
      trace.position.copy(origin).lerp(end,.5);trace.scale.set(.086,.086,origin.distanceTo(end));
      trace.lookAt(end);trace.visible=true;cool=.16;
    }
  }
  return {get active(){return active();},beforeMove(){prev.copy(car.pos);},update,hurt};
}
