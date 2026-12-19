const LOBE=1.08, BODY_WIDTH=2.08, VERTICAL=1.42;
const RANGE=2*LOBE+BODY_WIDTH, R2=BODY_WIDTH*BODY_WIDTH;
const EPS=1e-7;

// Contacts use the same compact footprint for every visual LOD.
export function stageRaceBody(body,car,from){
  const {x,y,z}=car.pos;
  body.car=car;
  body.startX=from.x;body.startY=from.y??y;body.startZ=from.z;
  body.x=body.driveX=x;body.y=y;body.z=body.driveZ=z;
  body.fx=-Math.sin(car.yaw)*LOBE;body.fz=-Math.cos(car.yaw)*LOBE;
  body.impact=0;body.loss=0;body.push=0;
  return body;
}

function pair(a,b,dt){
  const x=a.startX-b.startX,z=a.startZ-b.startZ;
  const vy0=a.startY-b.startY,vy1=a.y-b.y;
  if(Math.min(vy0,vy1)>=VERTICAL||Math.max(vy0,vy1)<=-VERTICAL)return;
  const ax=a.driveX-a.startX,az=a.driveZ-a.startZ;
  const bx=b.driveX-b.startX,bz=b.driveZ-b.startZ;
  const dx=ax-bx,dz=az-bz;
  if(Math.min(x,x+dx)>RANGE||Math.max(x,x+dx)<-RANGE||
    Math.min(z,z+dz)>RANGE||Math.max(z,z+dz)<-RANGE)return;
  const v2=dx*dx+dz*dz;
  let at=Infinity,nx=0,nz=0,depth=-Infinity,lx=0,lz=0;
  // Swept discs at the front/rear of each body; no wheel/asset-level intersections.
  for(let af=-1;af<=1;af+=2)for(let bf=-1;bf<=1;bf+=2){
    const sx=x+af*a.fx-bf*b.fx,sz=z+af*a.fz-bf*b.fz;
    const c=sx*sx+sz*sz-R2, m=sx*dx+sz*dz;
    let t=0;
    if(c>0){
      if(v2<EPS||m>=0)continue;
      const det=m*m-v2*c;
      if(det<0)continue;
      t=(-m-Math.sqrt(det))/v2;
      if(t>1+EPS)continue;
      t=Math.max(0,Math.min(1,t));
    }else if(m>=0&&(sx+dx)**2+(sz+dz)**2>=R2)continue;
    if(t>at+EPS||Math.abs(vy0+(vy1-vy0)*t)>=VERTICAL)continue;
    const px=sx+dx*t,pz=sz+dz*t;
    const len=Math.hypot(px,pz),overlap=BODY_WIDTH-len;
    if(t>=at-EPS&&overlap<=depth)continue;
    at=t;depth=overlap;lx=sx-x;lz=sz-z;
    if(len>EPS){nx=px/len;nz=pz/len;}
    else if(v2>EPS){const travel=Math.sqrt(v2);nx=-dx/travel;nz=-dz/travel;}
    else{nx=-a.fz/LOBE;nz=a.fx/LOBE;}
  }
  if(!Number.isFinite(at))return;
  const closing=Math.max(0,-dx*nx-dz*nz);
  const incomingA=Math.max(0,-ax*nx-az*nz);
  const incomingB=Math.max(0,bx*nx+bz*nz);
  const incoming=incomingA+incomingB;
  const weight=incoming>EPS?incomingA/incoming:.5;
  const trim=closing*(1-at);
  const fixAX=nx*trim*weight,fixAZ=nz*trim*weight;
  const fixBX=-nx*trim*(1-weight),fixBZ=-nz*trim*(1-weight);
  a.x+=fixAX;a.z+=fixAZ;b.x+=fixBX;b.z+=fixBZ;
  a.driveX+=fixAX;a.driveZ+=fixAZ;b.driveX+=fixBX;b.driveZ+=fixBZ;
  const speed=closing/Math.max(1/240,dt);
  a.impact=Math.max(a.impact,speed);b.impact=Math.max(b.impact,speed);
  a.loss=Math.min(9,a.loss+Math.min(8,speed*.39)*weight);
  b.loss=Math.min(9,b.loss+Math.min(8,speed*.39)*(1-weight));
  if(Math.abs(vy1)>=VERTICAL)return;
  // Separate already-intersecting bodies gently; this displacement cannot count as driving.
  const penetration=BODY_WIDTH-(a.x-b.x+lx)*nx-(a.z-b.z+lz)*nz;
  if(penetration<=0)return;
  const amount=Math.min(.38,penetration+.008)*.5;
  const pa=Math.min(.28-a.push,amount),pb=Math.min(.28-b.push,amount);
  a.x+=nx*pa;a.z+=nz*pa;b.x-=nx*pb;b.z-=nz*pb;
  a.push+=pa;b.push+=pb;
}

export function resolveRaceContacts(bodies,dt){
  if(!(dt>0))return;
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)pair(bodies[i],bodies[j],dt);
}

// Keep any non-driving separation on the real side of the current checkpoint plane.
export function pinRaceContactToGate(body,gate){
  const {pos,tan}=gate;
  const norm=tan.x*tan.x+tan.z*tan.z;
  if(norm<EPS)return;
  const driven=(body.driveX-pos.x)*tan.x+(body.driveZ-pos.z)*tan.z;
  const corrected=(body.x-pos.x)*tan.x+(body.z-pos.z)*tan.z;
  if((driven<0)===(corrected<0))return;
  const delta=(corrected-(driven<0?-0.002:0.002))/norm;
  body.x-=delta*tan.x;body.z-=delta*tan.z;
}
