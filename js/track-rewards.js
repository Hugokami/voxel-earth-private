export function projectedSample(samples,nearest,x,z){
  const n=samples.length;
  let best=Infinity,y=nearest.pos.y,slope=0;
  for(let i=nearest.idx-1;i<=nearest.idx;i++){
    const a=samples[(i+n)%n].pos,b=samples[(i+1)%n].pos;
    const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
    const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(l||1)));
    const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(d<best){best=d;y=a.y+t*(b.y-a.y);slope=Math.atan2(b.y-a.y,Math.sqrt(l));}
  }
  return {y,slope};
}

export const SHIFT_MAX = 2;
export const SHIFT_SECONDS = 0.68;
export const SHIFT_KICK_SPEED = 13.5;
export const SHIFT_TOP_SPEED = 1.24;

// Three deliberate gates per course. The lanes alternate and remain inside the wall margin.
export function shiftLane(gateIndex, gateCount, roadWidth, circuitIndex) {
  const gates = [0.22, 0.5, 0.78].map(f => Math.round((gateCount - 1) * f));
  const rank = gates.indexOf(gateIndex);
  if (gateIndex <= 0 || rank < 0) return null;
  return {center: ((circuitIndex + rank) % 2 ? 1 : -1) * roadWidth * 0.19, halfWidth: roadWidth * 0.15};
}

export function cleanShiftCrossing(lane, from, to, gate, fraction, car) {
  if (!lane || !from || fraction == null || car.speed < 14 || car.braking || car.airVy) return false;
  if (Math.cos(car.yaw - gate.yaw) < 0.82) return false;
  const dx = from.x + (to.x - from.x) * fraction - gate.pos.x;
  const dz = from.z + (to.z - from.z) * fraction - gate.pos.z;
  const offset = dx * gate.right.x + dz * gate.right.z;
  return Math.abs(offset - lane.center) <= lane.halfWidth;
}
export function earnShift(shift, lane, from, to, gate, fraction, car) {
  if (!cleanShiftCrossing(lane,from,to,gate,fraction,car) || shift.charge >= SHIFT_MAX) return false;
  shift.charge++;
  return true;
}

export function shiftAvailable(shift, car, blocked = false) {
  return !blocked && shift.charge >= SHIFT_MAX && shift.time <= 0 &&
    !!car && car.speed >= 14 && !car.braking && !car.airVy;
}

export function fireShift(shift, car, blocked = false, topSpeed = car?.spec?.topSpeed ?? car?.topSpeed) {
  if (!shiftAvailable(shift, car, blocked) || !Number.isFinite(car.speed)) return false;
  const cap = Number.isFinite(topSpeed) && topSpeed > 0 ? topSpeed * SHIFT_TOP_SPEED : car.speed + SHIFT_KICK_SPEED;
  // Velocity only: normal swept movement and checkpoint rules still own position.
  car.speed = Math.max(car.speed, Math.min(cap, car.speed + SHIFT_KICK_SPEED));
  shift.charge = 0;
  shift.time = SHIFT_SECONDS;
  shift.uses++;
  return true;
}
