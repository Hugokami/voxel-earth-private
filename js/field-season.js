import * as THREE from 'three';
import { beds } from './archive-world.js';

const apiaryPoint=new THREE.Vector3(350.5,19.05,119.5);
export const iceCamp={x:-400.5,z:-130.5};

export function createSeason({actor,piece,group,ground,data,inventory,prompt,save,damage,pollinate}) {
  const bees=[0,1,2].map(()=>actor('bee',apiaryPoint,0xf6b63f));
  const beeHouse=new THREE.Group();
  beeHouse.position.copy(apiaryPoint);group.add(beeHouse);
  piece(beeHouse,0xb88148,[1.24,.77,.91],[0,.65,0]);
  piece(beeHouse,0x613728,[.35,.13,.04],[0,.62,.47],true);
  piece(beeHouse,0xc9a06e,[1.37,.17,1.04],[0,1.1,0]);
  const feederPoint=new THREE.Vector3(354.5,19.05,126.5);
  const feeder=new THREE.Group();
  feeder.position.copy(feederPoint);group.add(feeder);
  piece(feeder,0x40506b,[.16,1.56,.16],[0,.78,0]);
  piece(feeder,0xe09c9f,[.62,.28,.62],[0,1.48,0]);
  const nectar=piece(feeder,0xff7da7,[.46,.12,.46],[0,1.66,0],true);
  const bird=actor('hummingbird',feederPoint,0x4cd7bb);
  const fox=actor('fox',new THREE.Vector3(),0xb23f2d);
  const foxStart=new THREE.Vector3(),foxEnd=new THREE.Vector3();
  const cache=new THREE.Group();group.add(cache);
  piece(cache,0x305073,[.62,.37,.55],[0,.2,0]);
  piece(cache,0xfdbc6e,[.48,.075,.04],[0,.27,.28],true);
  let foxProgress=0, tracking=false, nectarTime=0;
  const camp=new THREE.Group();
  camp.position.set(iceCamp.x,0,iceCamp.z);group.add(camp);
  piece(camp,0x403b43,[1.4,.35,1.4],[0,.18,0]);
  piece(camp,0x654f41,[.96,.35,.96],[0,.53,0]);
  const heat=piece(camp,0xffac55,[.72,.4,.73],[0,.86,0],true);
  const sentinel=actor('sentinel',camp.position,0x5088b8);
  const shard=piece(sentinel.root,0x67e9ff,[.22,.39,.24],[0,1.15,0],true);
  const enemy={pos:sentinel.root.position,alive:false,height:1.53,radius:.68};
  let terrainKnown=false, atIceCamp=false, fire=0, frost=0, hp=120, charge=0, cooldown=0, pollination=0;
  const goal=new THREE.Vector3();

  function update(focus,dt,t,creative,foot,inArchive) {
    const profile=data();
    beeHouse.visible=creative&&inArchive;
    for(const [i,bee] of bees.entries()){
      bee.root.visible=Boolean(beeHouse.visible&&profile.apiary);
      if(!bee.root.visible)continue;
      bee.ensure();
      const bed=beds[(Math.floor(t/5)+i)%beds.length];
      const cycle=(t+i*1.25)%5/5;
      const progress=Math.sin(Math.PI*cycle)**2;
      bee.root.position.copy(apiaryPoint);
      goal.set(bed.x+.5,21.7,bed.z+.5);
      bee.root.position.lerp(goal,progress);
      bee.root.position.y+=.9+.24*Math.cos(t*7+i);
      bee.root.rotation.y=Math.atan2(goal.x-apiaryPoint.x,goal.z-apiaryPoint.z)+(cycle>.5?Math.PI:0);
      bee.motion?.play('idle');
      bee.motion?.update(dt);
    }
    if(beeHouse.visible&&profile.apiary){
      pollination+=dt;
      if(pollination>=3.5){pollinate();pollination=0;}
    }
    feeder.visible=creative&&inArchive;
    nectar.visible=profile.nectar;
    bird.root.visible=feeder.visible&&profile.nectar;
    if(bird.root.visible){
      bird.ensure();
      const phase=t*2;
      bird.root.position.set(feederPoint.x+Math.sin(phase)*1.15,feederPoint.y+1.75+Math.sin(t*5)*.13,feederPoint.z+Math.cos(phase)*1.15);
      bird.root.rotation.y=phase+Math.PI/2;
      bird.motion?.update(dt);
      nectarTime+=dt;
      if(nectarTime>=5){pollinate(2400);nectarTime=0;}
    }
    const close=Math.hypot(focus.x-iceCamp.x,focus.z-iceCamp.z)<42;
    camp.visible=close;atIceCamp=close&&!creative;
    if(close&&!terrainKnown){
      camp.position.y=ground(iceCamp.x,iceCamp.z,26);
      sentinel.root.position.set(iceCamp.x+7,ground(iceCamp.x+7,iceCamp.z-3,26),iceCamp.z-3);
      foxStart.set(iceCamp.x-2,ground(iceCamp.x-2,iceCamp.z+2,26),iceCamp.z+2);
      foxEnd.set(iceCamp.x-9,ground(iceCamp.x-9,iceCamp.z+7,26),iceCamp.z+7);
      cache.position.copy(foxEnd);
      terrainKnown=true;
    }
    fox.root.visible=atIceCamp&&profile.iceTrial&&!profile.foxCache;
    cache.visible=fox.root.visible&&foxProgress>=1;
    if(fox.root.visible){
      fox.ensure();
      if(tracking&&foxProgress<1){
        foxProgress=Math.min(1,foxProgress+dt*.29);
        fox.motion?.play('walk');
        fox.root.rotation.y=Math.atan2(foxEnd.x-foxStart.x,foxEnd.z-foxStart.z);
      }else fox.motion?.play('idle');
      fox.root.position.lerpVectors(foxStart,foxEnd,foxProgress);
      fox.motion?.update(dt);
    }
    fire=Math.max(0,fire-dt);
    frost=Math.max(0,frost-dt);
    heat.visible=fire>0;
    heat.scale.y=.42+.14*Math.sin(t*10);
    const warmed=fire>0&&focus.distanceToSquared(camp.position)<49;
    if(warmed)frost=0;
    sentinel.root.visible=enemy.alive=Boolean(close&&!creative&&!profile.iceTrial);
    if(!enemy.alive)return;
    sentinel.ensure();
    const pos=enemy.pos;
    const dx=focus.x-pos.x,dz=focus.z-pos.z;
    const distance=Math.hypot(dx,dz);
    const near=foot&&distance<14&&Math.abs(focus.y-pos.y)<4;
    cooldown=Math.max(0,cooldown-dt);
    if(!near)charge=0;
    else {
      sentinel.root.rotation.y=Math.atan2(dx,dz);
      if(distance>4){
        pos.x+=dx/distance*dt*1.9;pos.z+=dz/distance*dt*1.9;
        if(Math.floor(t*8)!==Math.floor((t-dt)*8))pos.y=ground(pos.x,pos.z,pos.y+1.4);
      }
      if(cooldown===0&&distance<7.5){
        if(charge===0)prompt('Ice Sentinel charging · step out of range or light the brazier');
        charge+=dt;
        if(charge>=1.2){
          cooldown=2.5;charge=0;
          sentinel.motion?.play('attack');
          if(!warmed){
            frost=4;
            damage(dx*.12,dz*.12,'ICE SENTINEL');
          }else prompt('Brazier warmth blocked the freezing pulse');
        }
      }
    }
    shard.visible=charge>0&&Math.floor(t*12)%2===0;
    if(cooldown<1.9)sentinel.motion?.play('idle');
    sentinel.motion?.update(dt);
  }
  function context(pos,creative){
    if(beeHouse.visible&&pos.distanceToSquared(apiaryPoint)<5.2){
      return ['apiary',data().apiary?'Close the pollinator house':'Open the pollinator house'];
    }
    if(feeder.visible&&pos.distanceToSquared(feederPoint)<5.2){
      return ['nectar',data().nectar?'Close nectar feeder':'Open nectar feeder'];
    }
    if(cache.visible&&pos.distanceToSquared(foxEnd)<4)return ['fox-cache','Open fox cache'];
    if(fox.root.visible&&!tracking&&pos.distanceToSquared(foxStart)<6)return ['fox-trail','Follow the fox'];
    if(!creative&&camp.visible&&pos.distanceToSquared(camp.position)<7.2){
      return ['brazier',fire?'Brazier lit':'Light brazier · 1 coal'];
    }
    return [];
  }
  function interact(type){
    if(type==='apiary'){
      data().apiary=!data().apiary;save();
      prompt(data().apiary?'Archive bees help active grow beds':'Pollinator house closed');
      return true;
    }
    if(type==='nectar'){
      data().nectar=!data().nectar;nectarTime=0;save();
      prompt(data().nectar?'A hummingbird is visiting the grow beds':'Nectar feeder closed');
      return true;
    }
    if(type==='fox-trail'){
      tracking=true;prompt('Follow the fox to its cache');return true;
    }
    if(type==='fox-cache'&&cache.visible&&!data().foxCache){
      data().foxCache=true;cache.visible=false;
      inventory().addResource('iron',3);inventory().addResource('coal',2);save();
      prompt('Fox cache recovered · 3 iron and 2 coal');return true;
    }
    if(type==='brazier'){
      if(fire>0){prompt('The brazier is already warm');return true;}
      if(!inventory().bag.coal){prompt('Bring one coal to light the brazier');return true;}
      inventory().addResource('coal',-1);
      fire=45;frost=0;save();prompt('Warmth protects you near the brazier');
      return true;
    }
    return false;
  }
  function hit(target,amount){
    if(target!==enemy||!enemy.alive)return false;
    hp-=amount;
    if(hp<=0){
      data().iceTrial=true;sentinel.root.visible=enemy.alive=false;frost=0;
      inventory().addResource('lapis',5);save();
      prompt('Ice treads unlocked · look for a fox near the camp');
    }
    return true;
  }
  return {update,context,interact,hit,
    mobs:list=>enemy.alive?[...list,enemy]:list,
    get speed(){return atIceCamp?(data().iceTrial?1.12:frost>0?.58:1):1;}
  };
}
