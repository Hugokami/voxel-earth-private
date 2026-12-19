import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceZone,createStormExposure,createZoneState,tickPlayerStorm,ZONE_PHASES} from './js/br-zone.js';
import {createBRLoadout} from './js/br-loadout.js';
import {BR_MAPS} from './js/custom-maps.js';

const close=(got,want,tolerance=.000001)=>assert.ok(Math.abs(got-want)<tolerance,got+' != '+want);
function run(fps,seconds,exposure,zone,player,outside=true){
  for(let frames=0;frames<Math.round(fps*seconds);frames++)tickPlayerStorm(exposure,zone,player,outside?999:0,0,1/fps);
}
test('a vest does not turn fractional storm damage into one health per frame',()=>{
  for(const fps of [30,60,144]){
    const zone=createZoneState(),exposure=createStormExposure(),player=createBRLoadout();
    player.armor.vest=2;player.armor.vestHp=200;
    run(fps,2.5,exposure,zone,player);
    close(player.hp,100);assert.equal(exposure.outside,true);
    run(fps,10,exposure,zone,player);
    close(player.hp,90);assert.equal(player.armor.vestHp,200);
  }
});
test('crossing back stops drain immediately, without rearming the grace on border flicker',()=>{
  const zone=createZoneState(),exposure=createStormExposure(),player=createBRLoadout();
  run(60,3,exposure,zone,player);close(player.hp,99.5);
  run(60,1,exposure,zone,player,false);assert.equal(exposure.outside,false);close(player.hp,99.5);
  run(60,1,exposure,zone,player);close(player.hp,98.5);
  run(60,4.5,exposure,zone,player,false);close(exposure.outSeconds,0);
  run(60,2,exposure,zone,player);close(player.hp,98.5);
});
test('the last ring keeps pressure but gives a healthy player time to turn back',()=>{
  const zone=createZoneState(),exposure=createStormExposure(),player=createBRLoadout();
  zone.phase=5;zone.dps=ZONE_PHASES.at(-1).dps;
  run(60,5,exposure,zone,player);close(player.hp,23.5);
  run(60,2,exposure,zone,player);assert.equal(player.hp,0);
  assert.equal(ZONE_PHASES.every((cfg,i)=>!i||cfg.dps>ZONE_PHASES[i-1].dps),true);
});
test('small map circles continue shrinking instead of jumping back to island scale',()=>{
  for(const {zoneStartR} of BR_MAPS){
    const z=createZoneState(77,zoneStartR);
    let old=z.cur.r;
    for(let sec=0;sec<290;sec++){
      advanceZone(z,1);
      assert.ok(z.cur.r<=old,'small imported map cannot grow from '+old+' to '+z.cur.r);
      assert.ok(z.next.r<=z.cur.r);
      old=z.cur.r;
    }
    assert.equal(z.cur.r,12);
  }
});
