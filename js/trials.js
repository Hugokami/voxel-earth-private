const trials={
  ember:['Ember Titan',[0,2,1],{maxHp:240,creature:'sentinel',attackCd:2.3,style:'magma',dmg:14,orbitR:4.4,hoverY:2.2}],
  aether:['Sky Serpent',[2,3,0,1],{maxHp:280,creature:'drake',attackCd:2.0,style:'lightning',dmg:14,orbitR:6.0,hoverY:4.4}],
  hollow:['Hollow Guardian',[3,2,0,3],{maxHp:320,creature:'charger',attackCd:2.2,style:'spore',dmg:15,orbitR:4.8,hoverY:1.4}],
  ocean:['Leviathan',[1,3,0,2],{maxHp:360,creature:'guardian',attackCd:2.1,style:'tidal',dmg:16,orbitR:5.4,hoverY:3.2}],
  void:['Void Sovereign',[0,1,3,2,0],{maxHp:450,creature:'moth',attackCd:1.75,style:'void',dmg:18,orbitR:5.6,hoverY:3.9}]
};
const seals=[[-4,2],[4,2],[0,5],[-5,-1]];
export const guardian=id=>trials[id][0];
export const bossSpec=id=>trials[id]?.[2]??null;

export function startTrial(r){
  const [name,pattern,spec]=trials[r.id];
  return {
    id:r.id,name,pattern,x:r.x+.5,y:r.y+1,z:r.z-71.5,index:0,time:10,
    maxHp:spec.maxHp,hp:spec.maxHp,phase:1,attackTimer:1.8,spec:{...spec}
  };
}
export function targetSeal(t){
  const [x,z]=seals[t.pattern[t.index]];
  return {x:t.x+x,y:t.y,z:t.z+z};
}
export function damageTrialBoss(t,amount){
  if(!t||t.hp<=0||!Number.isFinite(amount)||amount<=0)return 'none';
  const prevPhase=t.phase||1;
  t.hp=Math.max(0,t.hp-Math.round(amount));
  t.phase=t.hp<=t.maxHp*.5?2:1;
  if(t.hp<=0){
    t.index=t.pattern.length;
    return 'win';
  }
  return t.phase>prevPhase?'phase2':'hit';
}
export function advanceTrial(t,pos,dt,realm){
  if(!t||realm!==t.id||Math.hypot(t.x-pos.x,t.z-pos.z)>11||Math.abs(t.y-pos.y)>6)return 'retreat';
  if(dt<=0)return 'pause';
  if(t.hp<=0){
    t.index=t.pattern.length;
    return 'win';
  }
  const seal=targetSeal(t);
  if(Math.hypot(seal.x-pos.x,seal.z-pos.z)<1.52&&Math.abs(pos.y-t.y)<.7){
    if(++t.index===t.pattern.length){t.hp=0;return 'win';}
    const burst=Math.ceil(t.maxHp/(t.pattern.length+1));
    t.hp=Math.max(1,t.hp-burst);
    t.phase=t.hp<=t.maxHp*.5?2:1;
    t.time=10-t.index;
    return 'next';
  }
  t.time-=dt;
  if(t.time<=0){t.time=10;return 'miss';}
  return 'run';
}
export function claimTrial(p,id){
  if(p.realm!==id||!p.attuned.includes(id)||p.guardians.includes(id))return false;
  p.guardians.push(id);
  if(id==='void')p.finale=true;
  return true;
}
