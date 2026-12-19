import * as T from 'three';

const APPROACH_POLL=.075,APPROACH_REACH=1.8,APPROACH_REARM=2.45;

export function interiorPhysics(scene,wallHit){
  const bins=new Map();
  const binKey=(x,z)=>x*65536+z;
  function nearby(x,y,z,w,h,d){
    for(let i=Math.floor((x-w)/4);i<=Math.floor((x+w)/4);i++)
      for(let j=Math.floor((z-d)/4);j<=Math.floor((z+d)/4);j++){
        const items=bins.get(binKey(i,j));
        if(items)for(const b of items)if(intersects(b,x,y,z,w,h,d))return true;
      }
    return false;
  }
  const furniture=[],panels=[],states=new Map();
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.54}),1200);
  mesh.setColorAt(0,new T.Color());
  mesh.count=0;mesh.frustumCulled=false;mesh.name='Sliding entry doors';scene.add(mesh);
  const transform=new T.Object3D(),color=new T.Color(),ray=new T.Ray(),point=new T.Vector3();
  const approachOrigin=new T.Vector3(),approachDir=new T.Vector3();
  let doors=[],ids=new Set(),exterior=[],near=null,changed=false,active=false,approachDelay=0;
  function box(x,y,z,w,h,d){
    return new T.Box3(new T.Vector3(x-w/2,y,z-d/2),new T.Vector3(x+w/2,y+h,z+d/2));
  }
  function intersects(b,x,y,z,w,h,d){
    return x+w>b.min.x&&x-w<b.max.x&&z+d>b.min.z&&z-d<b.max.z&&y+h>b.min.y&&y<b.max.y;
  }
  function render(){
    mesh.count=0;panels.length=0;
    function drawDoor(door,solid){
      const {x,y,z,ax,az,width,h,id}=door;
      const t=states.get(id)?.t??0,industrial=h>=5,top=Math.min(h,industrial?4.65:2.85);
      function piece(u,v,w,height,depth,tint,hasPanel=false){
        const a=x+u*ax,b=z+u*az,sx=ax?w:depth,sz=ax?depth:w;
        if(solid&&hasPanel)panels.push(box(a,y+v,b,sx,height,sz));
        transform.position.set(a,y+v+height/2,b);
        transform.scale.set(sx,height,sz);transform.updateMatrix();
        mesh.setMatrixAt(mesh.count,transform.matrix);mesh.setColorAt(mesh.count++,color.setHex(tint));
      }
      if(h>top)piece(0,top,width,h-top,.18,0x313c42,true);
      piece(0,top-.075,width,.075,.26,0x202832);
      piece(0,top-.067,.44,.045,.29,t>.9?0x69fbd8:0xff9d30);
      for(const sign of [-1,1]){
        const w=width/2,u=sign*w*(.5+t);
        if(t>=1)continue;
        // Pocket panels disappear into the jamb. Trim exposed width at both edges.
        const exposed=w*(1-t),mid=sign*(w-exposed/2);
        piece(mid,0,exposed,top-.075,.135,industrial?0x40515c:0x81533b,true);
        for(let v=.24;v<top-.18;v+=industrial?.38:.79){
          const trim=industrial?0x293842:0x50382a;
          piece(mid,v,exposed,.034,.155,trim);
        }
        if(exposed>.25){
          const rail=industrial?0x70828a:0xb88a63;
          piece(mid,.09,exposed-.055,.045,.160,rail);
          piece(mid,top-.18,exposed-.055,.045,.160,rail);
        }
        if(exposed>.12){
          piece(u-sign*w*.5,.015,.045,top-.105,.169,0x1b272d);
          piece(u-sign*(w*.5-.09),.88,.05,.52,.225,industrial?0xf5b333:0xd9bb89);
        }
      }
    }
    if(active)for(const door of doors)drawDoor(door,true);
    for(const door of exterior)if(!active||!ids.has(door.id))drawDoor(door,false);
    if(mesh.count)for(const [attribute,stride] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]]){
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,mesh.count*stride);
      attribute.needsUpdate=true;
    }
  }
  function occupied(d,p){
    const a=p.x-d.x,b=p.z-d.z;
    return Math.abs(a*d.ax+b*d.az)<d.width/2+.34&&Math.abs(a*d.az-b*d.ax)<.55&&p.y<d.y+d.h&&p.y+1.8>d.y;
  }
  function approachClear(d,p,along,normal){
    const center=Math.max(-d.width/2+.18,Math.min(d.width/2-.18,along));
    // Ray to our side of the opening, not into its own moving door panels.
    const side=Math.sign(normal)*Math.min(.16,Math.abs(normal));
    approachOrigin.set(p.x,p.y+.78,p.z);
    approachDir.set(d.x+d.ax*center+d.az*side-p.x,d.y-p.y,d.z+d.az*center-d.ax*side-p.z);
    const reach=approachDir.length();
    if(reach<.035)return false;
    approachDir.multiplyScalar(1/reach);
    if(wallHit(approachOrigin,approachDir,reach))return false;
    ray.set(approachOrigin,approachDir);
    const limit=(reach+.001)**2;
    for(const b of panels)if(ray.intersectBox(b,point)&&point.distanceToSquared(approachOrigin)<limit)return false;
    for(const b of furniture)if(ray.intersectBox(b,point)&&point.distanceToSquared(approachOrigin)<limit)return false;
    return true;
  }
  function approachDoor(p){
    let choice=null,nearest=APPROACH_REACH;
    for(const d of doors){
      if(d.autoOpen!==true||d.locked||d.scripted)continue;
      const s=states.get(d.id),a=p.x-d.x,b=p.z-d.z;
      const along=a*d.ax+b*d.az,normal=a*d.az-b*d.ax;
      const dist=Math.abs(normal),level=Math.abs(p.y-d.y);
      if(dist>APPROACH_REARM||Math.abs(along)>d.width/2+.5||level>1.3)s.approachHeld=false;
      if(level>.78||Math.abs(along)>d.width/2-.09||dist>APPROACH_REACH)continue;
      // Treat an already-open leaf as visited; manually closing it is respected.
      if(s.open){s.approachHeld=true;continue;}
      if(s.approachHeld||dist>nearest||!approachClear(d,p,along,normal))continue;
      choice=s;nearest=dist;
    }
    if(choice){choice.open=true;choice.approachHeld=true;}
  }
  return {
    clear(){bins.clear();furniture.length=0;},
    add(...args){
      const b=box(...args);furniture.push(b);
      for(let i=Math.floor(b.min.x/4);i<=Math.floor(b.max.x/4);i++)
        for(let j=Math.floor(b.min.z/4);j<=Math.floor(b.max.z/4);j++){
          const key=binKey(i,j);
          if(!bins.has(key))bins.set(key,[]);
          bins.get(key).push(b);
        }
    },
    rebuild(list){
      doors=list.slice(0,30);ids=new Set(doors.map(door=>door.id));
      for(const d of doors)if(!states.has(d.id))states.set(d.id,{t:0,open:false,fresh:true,approachHeld:false});
      changed=true;
    },
    hasDoor:id=>active&&ids.has(id),
    showExterior(list){
      if(exterior===list)return;
      exterior=list;changed=true;
    },
    reset(){bins.clear();states.clear();doors=[];ids.clear();exterior=[];near=null;mesh.count=0;active=mesh.visible=false;approachDelay=0;changed=false;panels.length=furniture.length=0;},
    tick(p,enabled,dt,others=[],automatic=false){
      if(active!==enabled){active=enabled;changed=true;}
      mesh.visible=enabled||exterior.length>0;near=null;
      if(!enabled||!automatic)approachDelay=0;
      if(!enabled){if(changed){render();changed=false;}return '';}
      let best=2.45;
      for(const d of doors){
        const s=states.get(d.id);
        if(!s.open&&(s.fresh||s.t>0)&&(occupied(d,p)||others.some(b=>b.alive&&occupied(d,b.pos)))){
          s.open=true;if(s.fresh)s.t=1;
        }
        s.fresh=false;
        const next=Math.max(0,Math.min(1,s.t+(s.open?1:-1)*dt*2.45));
        if(next!==s.t){changed=true;s.t=next;}
        const a=p.x-d.x,b=p.z-d.z;
        const dist=Math.hypot(Math.max(0,Math.abs(a*d.ax+b*d.az)-d.width/2),a*d.az-b*d.ax);
        if(Math.abs(p.y-d.y)<1.1&&dist<best){near=d;best=dist;}
      }
      if(changed){render();changed=false;}
      if(automatic&&wallHit&&(approachDelay-=dt)<=0){approachDelay=APPROACH_POLL;approachDoor(p);}
      return near?(states.get(near.id).open?'Close door':'Open door'):'';
    },
    toggle(p){
      if(!near||!active)return false;
      const s=states.get(near.id);
      if(s.open&&occupied(near,p))return 'Move clear of the doorway';
      s.open=!s.open;s.approachHeld=true;return true;
    },
    obstructsBot(x,y,z){
      if(!active)return false;
      for(const b of panels)if(intersects(b,x,y+.08,z,.23,1.62,.23)){
        for(const d of doors)if(occupied(d,{x,y,z}))states.get(d.id).open=true;
        return true;
      }
      return nearby(x,y+.08,z,.23,1.62,.23);
    },
    blocked(x,y,z,w,h,d=w){
      if(!active)return false;
      for(const b of panels)if(intersects(b,x,y,z,w,h,d))return true;
      return nearby(x,y,z,w,h,d);
    },
    support(x,y,z,delta){
      if(!active||delta>0)return null;
      let top=null;
      for(const b of furniture)if(b.max.y<=y+.001&&b.max.y>=y+delta&&intersects(b,x,b.min.y,z,.28,1,.28))top=Math.max(top??-Infinity,b.max.y);
      return top;
    },
    trace(origin,dir,limit){
      if(!active)return null;
      ray.set(origin,dir);
      let hit=null;
      for(const list of [panels,furniture])for(const b of list){
        if(!ray.intersectBox(b,point))continue;
        const dist=point.distanceTo(origin);
        if(dist>=limit)continue;
        limit=dist;const cell=point.toArray().map(Math.floor);
        hit={hit:cell,place:cell,point:point.clone(),dist};
      }
      return hit;
    }
  };
}
