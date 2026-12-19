import {compounds} from './footprints.js';
import {interiorPhysics} from './interior-physics.js';
import * as T from 'three';
import {ProfileGeometry} from './profile-geometry.js';
import {roomTile,doorway,brDoorFurnitureLanes} from './room-layout.js';
import {isBrEntrywayDoor} from './br-entryways.js';
import {meridianDoorFix,meridianSharedDoor,meridianDoorFloorCells,meridianDoorCellKey} from './meridian-doors.js';
import {meridianExteriorDoors} from './meridian-exterior-doors.js';
import {oldvaleRoomFinishes} from './oldvale-compound-refit.js';
import {appliedBrMeridianHouses} from './meridian-br-rowhouse.js';
import {meridianBrRoomPaint,meridianBrCeilingFixtures} from './meridian-br-room-art.js';

const graphite=0x202930,bronze=0xc69960,oak=0xa67248,walnut=0x564032,ivory=0xe8dfca;
const themes={
  house:[0x845c40,0xe0cba9,0x376866,0xffd394],
  lobby:[0xb8b1a4,0x333a40,0x995138,0xffdb9d],
  studio:[0x858e94,0x293840,0x397488,0xc5edff],
  library:[0x866951,0x463a32,0x904e42,0xffdda6],
  depot:[0x697176,0x35424a,0xf0a636,0xe3f4ff]
};
export function furnish(scene,read,wallHit,reservesBay,{reservesFurniture,leaveOpen,exteriorReady}={}){
  const physics=interiorPhysics(scene,wallHit);
  const exterior=meridianExteriorDoors(read,exteriorReady);
  const diffuse=new T.MeshStandardMaterial({roughness:.73});
  // Model-space noise travels with each piece. A fine directional grain
  // keeps larger panels from reading as one sheet of flat colour.
  diffuse.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 finishPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfinishPos=(instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 finishPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 seed=fract(floor(finishPos*96.)*vec3(.1031,.11369,.13787));
      seed+=dot(seed,seed.yzx+19.19);
      float fleck=fract((seed.x+seed.y)*seed.z);
      float wave=finishPos.x*235.+finishPos.y*194.+2.2*sin(finishPos.z*4.+finishPos.x*6.);
      float wood=smoothstep(.04,.23,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb*=1.+(.09*(fleck-.5)+wood*.059*sin(wave))*(1.-smoothstep(.005,.036,length(fwidth(finishPos))));
    `);
  };
  const light=new T.MeshBasicMaterial({toneMapped:false});
  const group=new T.Group();group.name='Interior fittings';scene.add(group);
  const dummy=new T.Object3D(),color=new T.Color();
  function batch(geometry,material,max){
    const mesh=new T.InstancedMesh(geometry,material,max);
    mesh.setColorAt(0,color); // Compile the instanced colour variant during loading.
    mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);return mesh;
  }
  const panel=batch(new T.BoxGeometry(),diffuse,12000);
  const soft=batch(new ProfileGeometry(1,1,1,.32),diffuse,900);
  const round=batch(new T.CylinderGeometry(.5,.5,1,12),diffuse,1200);
  const glow=batch(new T.BoxGeometry(),light,1600);
  const pixels=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const u=((i%32)-15.5)/15.5,v=((i>>5)-15.5)/15.5;
    pixels[i*4+3]=Math.round(178*Math.max(0,1-u*u-v*v)**1.35);
  }
  const shade=new T.DataTexture(pixels,32,32);
  shade.magFilter=shade.minFilter=T.LinearFilter;shade.needsUpdate=true;
  const shadows=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }),1300);
  let ox,oy,oz,angle,sin,cos;
  function frame(x,y,z,dx=0,dz=1){
    ox=x;oy=y;oz=z;angle=Math.atan2(dx,dz);sin=dx;cos=dz;
  }
  function part(x,y,z,w,h,d,paint,target=panel,tilt=0){
    const i=target.count;
    if(i>=target.instanceMatrix.count)return;
    dummy.position.set(ox+x*cos+z*sin,oy+y,oz+z*cos-x*sin);
    dummy.rotation.set(0,angle,tilt,'YXZ');
    dummy.scale.set(w,h,d);dummy.updateMatrix();
    target.setMatrixAt(i,dummy.matrix);target.setColorAt(i,color.setHex(paint));
    target.count++;
  }
  function plant(x,y,z){
    part(x,y+.085,z,.18,.17,.18,ivory,round);
    part(x,y+.162,z,.22,.036,.22,ivory,round);
    part(x,y+.184,z,.18,.014,.18,walnut,round);
    part(x,y+.255,z,.035,.138,.035,0x456342,round);
    for(let i=-2;i<=2;i++){
      part(x+i*.052,y+.36-Math.abs(i)*.025,z+.060*Math.cos(i*2.6),.081,.26,.058,
        i%2?0x427657:0x669456,soft,-i*.36);
    }
  }
  function bay(cell,wall,palette){
    if(reservesBay?.(cell))return;
    const {x,y,z,h,style,walls}=cell,{dx,dz,glass,clear}=wall;
    frame(x+.5-dx*.5,y,z+.5-dz*.5,dx,dz);
    const [,trim,accent,lamp]=palette;
    const index=x*dz-z*dx;
    const n=((index+13*y+7*(x*dx+z*dz))%8+8)%8;
    const warehouse=style==='depot';
    // Skirting, shadow gap, sill and light cove.
    part(0,.095,.044,1,.19,.088,trim);
    part(0,.196,.056,1,.018,.06,warehouse?accent:bronze);
    part(0,h-.105,.105,1,.21,.21,trim);
    part(0,h-.218,.122,.995,.022,.068,lamp,glow);
    if(glass){
      part(0,.93,.084,1,.076,.17,walnut);
      if(n%3===0)part(0,h/2,.05,.064,h,.1,graphite);
    }else{
      part(0,1.12,.023,.992,1.91,.046,trim);
      if(n%4===0){
        for(let j=-3;j<=3;j++)part(j*.128,1.14,.074,.054,1.87,.08,warehouse?graphite:oak);
      }else if(!warehouse&&n%3===1){
        // Layered graphic print in a brass frame.
        part(0,1.51,.074,.76,.94,.065,bronze);
        part(0,1.51,.111,.7,.88,.014,ivory);
        if((Math.abs(x+z+y)%3)===0){
          for(let k=0;k<5;k++)part(-.23+k*.115,1.45,.135,.066,.35+.23*Math.sin(k*1.3),.022,k%2?bronze:accent);
        }else{
        part(-.105,1.54,.125,.32,.61,.016,accent);
        part(.1,1.48,.14,.24,.47,.016,walnut);
        part(.08,1.66,.155,.2,.2,.016,bronze,soft,.78);
        }
      }
    }
    if(!clear||walls.length>1)return;
    function collider(w,d,h,offset=d/2){
      physics.add(ox+dx*offset,y,oz+dz*offset,dx?d:w,h,dx?w:d);
    }
    part(0,.023,.28,n===5&&!warehouse?1:1.65,1,n===5&&!warehouse?.93:1.32,0xffffff,shadows);
    if(warehouse){
      if(n%4===0){
        collider(.22,.35,h);
        part(0,h/2,.17,.21,h,.34,graphite);
        for(let i=0;i<4;i++)part(0,.3+i*.23,.35,.19,.11,.02,accent,panel,-.34);
      }else if(n%4<3){
        collider(.96,.47,2.36);
        for(const u of [-.45,.45])part(u,1.18,.25,.055,2.36,.42,graphite);
        for(let j=0;j<3;j++){
          const v=.16+j*.76;
          part(0,v,.26,.95,.068,.45,accent);
          part(0,v+.27,.26,.78,.45,.38,j%2?0x596256:0x896a48,soft);
          for(const u of [-.26,.26])part(u,v+.27,.46,.043,.45,.02,graphite);
          part(0,v+.32,.463,.18,.09,.02,ivory);
        }
      }
    }else if(n===0||n===7){
      collider(.96,.68,.48);collider(.95,.25,.97);
      part(0,.15,.32,.96,.29,.62,walnut,soft);
      part(0,.075,.32,.89,.15,.56,graphite);
      part(0,.37,.36,.95,.22,.63,accent,soft);
      part(0,.67,.14,.95,.59,.22,accent,soft);
      part(n===0?-.24:.24,.649,.316,.35,.34,.15,ivory,soft,n===0?.16:-.16);
    }else if((style==='library'||style==='house')&&!glass&&n%2===0){
      collider(.98,.4,2.19);
      part(0,1.1,.12,.94,2.13,.22,walnut);
      for(const side of [-.465,.465])part(side,1.08,.21,.045,2.16,.37,walnut);
      part(0,2.16,.21,.98,.05,.4,oak);
      for(let j=0;j<5;j++){
        const v=.17+j*.405;
        part(0,v,.23,.96,.049,.31,oak);
        for(let k=0;k<7;k++){
          const height=.21+.029*((j*3+k+n)%5);
          part(-.36+k*.112,v+.025+height/2,.26,.095,height,.18,[ivory,accent,oak,graphite,0xa25739][(k+3*j+n)%5]);
        }
      }
    }else if(n===3||n===4){
      collider(.98,.56,.83);
      part(0,.41,.25,.91,.7,.46,trim,soft);
      part(0,.79,.29,.98,.072,.55,style==='lobby'?ivory:oak);
      for(let i=0;i<3;i++){
        part(0,.205+i*.212,.49,.855,.19,.035,walnut);
        part(0,.23+i*.212,.52,.2,.02,.04,bronze);
      }
      if(style==='studio'||style==='lobby'&&n===3){
        collider(.76,.12,1.46,.24);
        part(0,.99,.22,.065,.32,.07,graphite);
        part(0,1.24,.24,.76,.43,.075,graphite,soft);
        part(0,1.24,.285,.7,.37,.012,0x174363,glow);
        for(let j=0;j<4;j++)part(-.15+j*.024,1.34-j*.054,.296,.27+j*.048,.012,.01,0x8aeafa,glow);
        part(0,.842,.45,.52,.028,.15,graphite);
      }else plant(.15,.83,.28);
    }else if(n===5){
      collider(.44,.44,.93,.27);
      part(0,.42,.27,.062,.84,.062,bronze,round);
      part(0,.05,.27,.4,.06,.4,graphite,round);
      part(0,.87,.27,.48,.09,.48,walnut,round);
      plant(0,.92,.27);
    }
  }
  function dress(cell,noFurniture){
    const {x,y,z,h,style,walls}=cell;
    const palette=paint?.(cell)??oldvalePaint?.(cell)??themes[style];
    const [floor,trim,accent,lamp]=palette;
    frame(x+.5,y,z+.5);
    const depot=style==='depot',wood=style==='house'||style==='library';
    const variation=Math.abs(x*71+z*113)%4;
    const finish=floor+variation*0x020202;
    part(0,.007,0,.995,.012,.995,finish);
    if(wood){
      const cuts=[-.29,.19,-.08,.34];
      for(let j=-1;j<=1;j++){
        const board=finish+((j+variation+3)%3)*0x030303;
        if(j!==0){part(j*.333,.015,0,.323,.005,.99,board);continue;}
        const cut=cuts[(x+z*3)&3],front=cut+.49,back=.49-cut;
        part(0,.015,-.49+front/2,.323,.005,front,board);
        part(0,.015,.49-back/2,.323,.005,back-.018,board+0x030201);
      }
    }
    if(depot&&x%6===0)part(0,.019,0,.09,.01,.96,accent);
    if(x%4===0){
      part(0,h-.085,0,depot?.26:.13,.17,1,trim);
      if(depot)part(0,h-.193,0,.34,.054,1,graphite);
    }
    if((x+2)%4===0&&(z+2)%4===0&&h>=3){
      const drop=Math.min(h-2.6,h>5?1.62:.28);
      part(0,h-drop/2,0,.036,drop,.036,graphite,round);
      part(0,h-drop,0,.83,.12,.28,trim,soft);
      part(0,h-drop-.065,0,.75,.027,.22,lamp,glow);
    }
    const keepClear=noFurniture||reservesFurniture?.(cell);
    for(const wall of walls)bay(cell,keepClear?{...wall,clear:false}:wall,palette);
  }
  const cache=new Map();
  let anchorX,anchorZ,anchorY;
  let last='',world,sites=[],queue=[],delay=0,paint,oldvalePaint,ceilingFixtures=[];
  return {
    physics, renderWarmupSample:panel,
    changed(cx,cz){
      exterior.changed();
      if(Math.abs(cx*16+8-anchorX)<=30&&Math.abs(cz*16+8-anchorZ)<=30){
        for(const id of cache.keys()){
          const [u,,w]=id.split(',').map(Number);
          if(Math.abs(u*8+4-cx*16-8)<=12&&Math.abs(w*8+4-cz*16-8)<=12)cache.delete(id);
        }
        last='';
      }
    },
    reset(){physics.reset();exterior.reset();anchorY=null;last='';cache.clear();group.visible=false;},
    update(p,map,enabled,dt,exteriorVisible=false){
      if((enabled||exteriorVisible)&&world!==map){
        this.reset();world=map;sites=compounds(map);
        const plots=appliedBrMeridianHouses(map);
        paint=meridianBrRoomPaint(map,sites,plots);
        oldvalePaint=oldvaleRoomFinishes(map);
        ceilingFixtures=meridianBrCeilingFixtures(map,plots);
      }
      physics.showExterior(exterior.update(p,map,exteriorVisible,dt,physics.hasDoor));
      if(!enabled){group.visible=false;return;}
      if((delay-=dt)>0)return;
      delay=.055;
      const x=Math.floor(p.x/8),z=Math.floor(p.z/8);
      let y=Math.floor(p.y+.12);
      while(y>p.y-2&&!read(Math.floor(p.x),y-1,Math.floor(p.z)))y--;
      const brLanes=exteriorVisible&&(map?.brEntrywaysRevision??0)>0;
      const key=[x,y,z,brLanes].join();
      anchorX=p.x;anchorZ=p.z;
      if(!read(Math.floor(p.x),y-1,Math.floor(p.z))&&Math.abs(anchorY-p.y)<4)y=anchorY;
      anchorY=y;
      group.visible=true;
      if(last!==key){
        last=key;
        const keep=new Set();queue=[];
        for(const a of [0,-1,1,-2,2])for(const b of [0,-1,1,-2,2]){
          if(Math.abs(a)+Math.abs(b)>3)continue;
          const id=[x+a,y,z+b].join();keep.add(id);
          if(!cache.has(id))queue.push([id,(x+a)*8,y,(z+b)*8,a*a+b*b]);
        }
        queue.sort((a,b)=>a[4]-b[4]);
        for(const id of cache.keys())if(!keep.has(id))cache.delete(id);
      }else if(!queue.length)return;
      for(let i=0;i<4&&queue.length;i++){
        const [id,u,v,w]=queue.shift();
        const cells=roomTile(u,v,w,read,map);
        cells.entriesHere=[];
        for(const c of cells)for(const ax of [0,1]){
          const d=doorway(c.x,v,c.z,ax,1-ax,read);
          if(d)cells.entriesHere.push(d);
        }
        cache.set(id,cells);
      }
      for(const mesh of group.children)mesh.count=0;
      physics.clear();
      const entries=[],known=new Set(),meridian=meridianDoorFix(map);
      function addDoor(candidate,authored=false){
        if(!candidate)return;
        const d=meridian?meridianSharedDoor(candidate,read):candidate;
        if(leaveOpen?.(d)||known.has(d.id)&&(meridian||!authored))return;
        entries.push(d);known.add(d.id);
      }
      for(const {cx,cz,hx,hz,floor} of sites){
        if(Math.abs(cx-p.x)>78||Math.abs(cz-p.z)>78)continue;
        for(const side of [-1,1]){
          const front=doorway(cx-2,floor+1,cz+side*hz,1,0,read);
          const flank=doorway(cx+side*hx,floor+1,cz-1,0,1,read);
          addDoor(front,true);addDoor(flank,true);
        }
      }
      for(const cells of cache.values())for(const d of cells.entriesHere)addDoor(d);
      const clear=meridian&&meridianDoorFloorCells(entries);
      const nativeLane=brLanes&&brDoorFurnitureLanes(entries,map.brOpenEntries);
      for(const cells of cache.values())for(const cell of cells)
        dress(cell,(clear&&clear.has(meridianDoorCellKey(cell.x,cell.y,cell.z)))||
          (nativeLane&&nativeLane(cell.x,cell.y,cell.z)));
      for(const f of ceilingFixtures){
        if(Math.abs(f.x+.5-p.x)>26||Math.abs(f.z+.5-p.z)>26||Math.abs(f.feet-p.y)>7||
          !read(f.x,f.y,f.z)||read(f.x,f.y-1,f.z)||read(f.x,f.y-2,f.z))continue;
        frame(f.x+.5,f.y,f.z+.5);
        part(0,-.073,0,f.width,.146,.38,f.trim,soft);
        part(0,-.145,0,f.width*.84,.035,.26,f.lamp,glow);
      }
      physics.rebuild(map?.brOpenEntries?.length?entries.filter(d=>!isBrEntrywayDoor(map,d)):entries);
      for(const mesh of group.children){
        mesh.visible=mesh.count>0;
        if(mesh.count){
          mesh.instanceMatrix.clearUpdateRanges();
          mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
          mesh.instanceColor.clearUpdateRanges();
          mesh.instanceColor.addUpdateRange(0,mesh.count*3);
          mesh.instanceMatrix.needsUpdate=true;
          mesh.instanceColor.needsUpdate=true;
        }
      }
    }
  };
}
