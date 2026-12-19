// Passenger platforms on the existing Metropolis express corridors. Track
// height and platform-floor height are intentionally different.
export function metroStations(eastWest, northSouth) {
  return [...eastWest.map(s => fromStation('x', s.x, s.name)),
    ...northSouth.map(s => fromStation('z', s.z, s.name))];
}

function fromStation(axis, along, name) {
  return { id:name.toLowerCase().replaceAll(' ', '-'), name, axis, along,
    platformY: axis === 'x' ? 21 : 28 };
}

export function metroPlatformPose(station, alongOffset=0, across=93.5) {
  const along=station.along+.5+alongOffset;
  return {x:station.axis==='x'?along:across, y:station.platformY+.08,
    z:station.axis==='z'?along:across, yaw:station.axis==='x'?0:Math.PI/2};
}

// Test the actual edited/streamed world, not a default height or the train mesh.
// The middle platform strip is wide enough for a standing passenger and is kept
// away from the service track and the roof supports on the outer edge.
export function safeMetroPlatform(station, isSolid, isAir) {
  for(const offset of [0,2,-2,4,-4,6,-6]){
    const pose=metroPlatformPose(station,offset);
    const floor=station.platformY;
    let safe=true;
    for(const [dx,dz] of [[0,0],[.55,0],[-.55,0],[0,.55],[0,-.55],[.55,.55],[-.55,-.55]]){
      const x=Math.floor(pose.x+dx),z=Math.floor(pose.z+dz);
      if(!isSolid(x,floor-1,z)||!isAir(x,floor,z)||!isAir(x,floor+1,z)){safe=false;break;}
    }
    if(safe)return pose;
  }
  return null;
}

export function atMetroPlatform(station,{x,y,z}){
  const along=station.axis==='x'?x:z, across=station.axis==='x'?z:x;
  return Math.abs(along-station.along-.5)<=14&&across>=92.15&&across<=94.85&&
    Math.abs(y-station.platformY)<=.6;
}

export function nearestMetroStation(stations,{x,y,z}){
  let nearest=null,distance=Infinity;
  for(const station of stations){
    const p=metroPlatformPose(station);
    const d=(p.x-x)**2+(p.z-z)**2+4*(p.y-y)**2;
    if(d<distance){distance=d;nearest=station;}
  }
  return nearest;
}

export function stoppedMetroTrain(train, station) {
  const p=train.group.position;
  return train.train && train.axis===station.axis && train.wait>.24 && train.speed===0 &&
    Math.abs(p[station.axis]-station.along)<.12;
}

export function nextMetroStation(train,stations) {
  return stations.find(s=>s.axis===train.axis&&s.along===train.nextSt?.pos) ?? null;
}
