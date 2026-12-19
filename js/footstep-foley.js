import {B} from './world.js';

const soft=new Set([B.GRASS,B.DIRT,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.HAY_BALE]);
const grit=new Set([B.SAND,B.SANDSTONE,B.SNOW]);
const wood=new Set([B.OAK_LOG,B.BIRCH_LOG,B.OAK_PLANK,B.BOOKSHELF]);
const metal=new Set([B.STEEL,B.COPPER,B.IRON_BARS,B.VENT_GRATE,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL,B.PISTON]);
export function footstepSurface(block){
  if(soft.has(block))return 'soft';
  if(grit.has(block))return 'grit';
  if(wood.has(block))return 'wood';
  if(metal.has(block))return 'metal';
  return 'stone';
}

const stride={walk:2.08,sprint:2.7,crouch:1.52};
// One audible step at most per frame, based only on accepted travel.
// Reset on a mode change, jump, menu pause or teleport; no catch-up burst.
export function createFootstepCadence(){
  let carried=0,idle=0,since=.25;
  return (distance,dt,active,style='walk')=>{
    if(!active||!(dt>0&&dt<=.12)||!(distance>=0&&distance<=1.45)){
      carried=idle=0;since=.25;return false;
    }
    since+=dt;
    if(distance<.003){
      idle+=dt;if(idle>.22)carried=0;
      return false;
    }
    idle=0;
    const target=stride[style]??stride.walk;
    carried=Math.min(1.35,carried+distance/target);
    if(carried<1||since<.12)return false;
    carried-=1;since=0;return true;
  };
}
