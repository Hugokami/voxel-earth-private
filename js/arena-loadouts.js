// Arena-only fictional abilities. Pulse/Foam tuning and existing save IDs are
// kept identical; the old Arc remains accepted by the pure rules for replay
// compatibility, but is not presented as an arcade loadout.
const kit=(name,description,range,minDot,radius,speed,energy,cooldown,push=0,slow=0,maxTargets=1,shape='bolt',windUp=0)=>Object.freeze({
  name,description,range,minDot,radius,speed,energy,cooldown,push,slow,maxTargets,shape,windUp
});
export const ARENA_POWER_KITS=Object.freeze({
  pulse:kit('Pulse','Quick narrow light packets that nudge a car on contact.',16,.86,.54,29,25,.95,1),
  foam:kit('Foam','A broader short packet briefly slows a car on contact.',10.5,.65,1.25,15,30,1.55,0,.85),
  arc:kit('Arc','A slower fan of light reaches up to two different cars ahead.',8.2,.36,0,13,36,2.2,0,0,2,'fan'),
  scatter:kit('Scatter Burst','Close-range fan. Can catch two rivals in front.',7.4,.69,0,22,34,1.55,.65,0,2,'fan'),
  lance:kit('Arc Lance','Narrow long shot. A visible charge warns rivals.',24,.9,.39,37,44,2.45,0,0,1,'bolt',.42),
});
export const ARENA_SELECTABLE_KITS=Object.freeze(['pulse','foam','scatter','lance']);
export const ARENA_KIT_LABELS=Object.freeze(Object.fromEntries(
  ARENA_SELECTABLE_KITS.map(id=>[id,ARENA_POWER_KITS[id].name])
));
export const arenaKitSelectable=id=>typeof id==='string'&&Object.hasOwn(ARENA_KIT_LABELS,id);

const identity=(rivalRange,aimTolerance,badge)=>Object.freeze({rivalRange,aimTolerance,badge});
export const ARENA_KIT_PRESENTATION=Object.freeze({
  pulse:identity(13,.23,0x56d8ff),foam:identity(10,.36,0xf689ce),
  scatter:identity(6.1,.41,0xa0ee7a),lance:identity(18.5,.16,0xffd16e),
});
