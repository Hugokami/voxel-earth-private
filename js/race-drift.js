const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const angle=n=>Math.atan2(Math.sin(n),Math.cos(n));

export function raceSlideIntent(speed,steer,handbrake,assisted,stopped,wasSliding){
  return !stopped&&(handbrake||assisted)&&speed>(wasSliding?7:10)
    &&Math.abs(steer)>(wasSliding?.08:.17);
}

export function raceCoastDrag(handbrake,sliding,boosting){
  return boosting?.72:handbrake?sliding?.68:2.7:.42;
}

// Body rotation leads the tires in a slide. Countersteer and release
// recover faster than breakaway, without a snap or an automatic boost.
export function steerRaceCar(car,sliding,handbrake,grip,dt){
  const traction=clamp(grip,.4,1);
  if(sliding)car.yaw+=car.steer*(handbrake?2.15:1.35)*dt;
  const gap=angle(car.yaw-car.travelYaw);
  const counter=car.steer*gap<-.018;
  const recovery=sliding?(counter?7.3:2.6):13.5;
  const slide=gap*Math.exp(-recovery*traction*dt);
  car.travelYaw=car.yaw-(sliding?clamp(slide,-.68,.68):slide);
}
