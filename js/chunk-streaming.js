import { CHUNK } from './world.js';

// Use the vehicle's position inside its chunk so diagonal routes do not skip
// the cells crossed between two samples.
export function forwardChunks(x, z, heading, speed, radius) {
  const dx = -Math.sin(heading), dz = -Math.cos(heading);
  const reach = Math.min(radius + 6, Math.max(6, Math.ceil(speed * 3.8 / CHUNK)));
  const route = new Map();
  for (let depth = 0.5; depth <= reach; depth += 0.5) {
    const width = depth <= 5 ? 2 : 1;
    for (let side = -width; side <= width; side++) {
      const cx = Math.floor(x / CHUNK + dx * depth - dz * side);
      const cz = Math.floor(z / CHUNK + dz * depth + dx * side);
      const key = `${cx},${cz}`;
      const score = -165 + depth * 6 + Math.abs(side) * 29;
      const priority=side===0&&depth<=10 ? -600+depth :
        Math.abs(side)===1&&depth<=3 ? -550+depth : score;
      const old=route.get(key);
      if (!old || old.priority>priority) route.set(key, {cx,cz,score,priority});
    }
  }
  return route;
}

// Fill holes in the near travel path before refining already visible terrain.
export function streamPriority(chunk,hasSurface,distanceSq){
  if(distanceSq===0)return -2000;
  if(!hasSurface)return chunk.priority;
  return chunk.score+(distanceSq>16?65:0);
}

export function chunkDetail(distanceSq, airborne) {
  return {
    lodFar: distanceSq > (airborne ? 64 : 144),
    lodCoarse: distanceSq > (airborne ? 196 : 400)
  };
}
