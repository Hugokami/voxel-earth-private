import {Extrusion} from './profile-geometry.js';
import {highways,highwayCenter,highwayWidth} from './dead-highway.js';
import {skyfall,flightPath} from './skyfall-rescue.js';
import * as T from 'three';
import {B, CELL, PAD, TILE, ATLAS_COLS, ATLAS_ROWS} from './world.js';
import {buildChunkGeometry} from './mesher.js';

// Reuse the sandbox's atlas, face shading, corner occlusion and emissive materials.
// A motif is meshed once per scene, then shared by every copy along the route.
export function scenery({scene,owned,art,rand,box,updates,stage,id}){
  const {voxelMat,lampMat,skyMat}=art;
  const prototypes=new Map(),slabs=new Map(),islandBatches=new Map();
  const instance=new T.Object3D(),offset=new T.Matrix4(),matrix=new T.Matrix4();
  function model(name,height,build){
    if(!prototypes.has(name)){
      const cells=new Uint8Array(height*256);
      function fill(x,y,z,sx,sy,sz,block){
        for(let j=Math.max(0,y);j<Math.min(height,y+sy);j++)
          for(let k=Math.max(0,z);k<Math.min(16,z+sz);k++){
            const row=j*256+k*16;
            if(x+sx>0&&x<16)cells.fill(block,row+Math.max(0,x),row+Math.min(16,x+sx));
          }
      }
      build(fill);
      const g=buildChunkGeometry(0,0,cells,height,null);
      const template=new T.Group();
      for(const lit of [false,true]){
        const p=lit?g.lPos:g.pos;
        if(!p.length)continue;
        const geo=new T.BufferGeometry();
        const attr=(name,data,n)=>geo.setAttribute(name,new T.BufferAttribute(data,n));
        attr('position',p,3);attr('normal',lit?g.lNorm:g.norm,3);attr('uv',lit?g.lUv:g.uv,2);
        attr('aSurface',lit?g.lOrigin:g.surface,lit?2:4);
        geo.setIndex(new T.BufferAttribute(lit?g.lInd:g.ind,1));
        const m=new T.Mesh(geo,lit?lampMat:voxelMat);
        m.position.set(-8,0,-8);m.castShadow=m.receiveShadow=!lit;
        template.add(m);owned.add(geo);
      }
      prototypes.set(name,template);
    }
    return (x,y,z,sx=1,sy=sx,sz=sx,angle=0)=>{
      const template=prototypes.get(name);
      if(id==='plane'){
        const key=name+':'+Math.floor(z/112);
        if(!islandBatches.has(key))islandBatches.set(key,{template,transforms:[]});
        instance.position.set(x,y,z);instance.scale.set(sx,sy,sz);instance.rotation.y=angle;
        instance.updateMatrix();
        islandBatches.get(key).transforms.push(instance.matrix.clone());
        return;
      }
      const m=template.clone();
      m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=angle;
      m.matrixAutoUpdate=false;m.updateMatrix();scene.add(m);return m;
    };
  }
  // Textured rectangular surfaces reuse one instanced draw per tile and route section.
  function slab(x,y,z,w,h,d,tile,tint=0xffffff,angle=0,repeat=1){
    const key=tile+':'+Math.floor(z/96);
    if(!slabs.has(key))slabs.set(key,{tile,parts:[]});
    slabs.get(key).parts.push({x,y,z,w,h,d,tint,angle,repeat});
  }
  function bake(){
    for(const {template,transforms} of islandBatches.values()){
      for(const source of template.children){
        const batch=new T.InstancedMesh(source.geometry,source.material,transforms.length);
        offset.makeTranslation(source.position.x,source.position.y,source.position.z);
        transforms.forEach((transform,i)=>batch.setMatrixAt(i,matrix.multiplyMatrices(transform,offset)));
        batch.castShadow=source.castShadow;batch.receiveShadow=source.receiveShadow;
        scene.add(batch);owned.add(batch);
      }
    }
    islandBatches.clear();
    let mat;
    for(const {tile,parts} of slabs.values()){
      const geo=new Extrusion(),n=geo.attributes.position.count;
      const surface=[];
      for(let i=0;i<n;i++){
        surface.push((tile%ATLAS_COLS+(PAD+.1)/CELL)/ATLAS_COLS,1-(Math.floor(tile/ATLAS_COLS)+(PAD+TILE-.1)/CELL)/ATLAS_ROWS,1,0);
      }
      geo.setAttribute('aSurface',new T.Float32BufferAttribute(surface,4));
      if(!mat){mat=voxelMat.clone();
      mat.customProgramCacheKey=()=> 'challenge-atlas-instance';
      mat.onBeforeCompile=shader=>{
        voxelMat.onBeforeCompile(shader);
        shader.vertexShader='attribute vec3 repeats;\n'+shader.vertexShader.replace('vGreedyUv = uv;',
          'vGreedyUv = uv * (abs(normal.y)>.5 ? repeats.xz : abs(normal.x)>.5 ? repeats.zy : repeats.xy);');
      };
      }
      const batch=new T.InstancedMesh(geo,mat,parts.length),repeats=[],tmp=new T.Object3D();
      parts.forEach(({x,y,z,w,h,d,tint,angle,repeat},i)=>{
        tmp.position.set(x,y,z);tmp.rotation.y=angle;tmp.scale.set(w,h,d);tmp.updateMatrix();
        batch.setMatrixAt(i,tmp.matrix);batch.setColorAt(i,new T.Color(tint));
        repeats.push(...[w,h,d].map(v=>Math.max(1,Math.round(v/repeat))));
      });
      geo.setAttribute('repeats',new T.InstancedBufferAttribute(new Float32Array(repeats),3));
      batch.receiveShadow=true;batch.castShadow=true;
      scene.add(batch);owned.add(batch);owned.add(geo);owned.add(mat);
    }
    slabs.clear();
  }
  const sky=skyMat.clone(),geo=new T.SphereGeometry(510,32,20),dome=new T.Mesh(geo,sky);
  const dusk=id==='tower'||id==='plane'&&stage===2;
  const roadSky=[0x30234e,0x674446,0x354e72];
  sky.uniforms.uTopColor.value.setHex(dusk?0x261649:id==='car'?roadSky[stage]:0x2472db);
  sky.uniforms.uHorizonColor.value.copy(scene.background);
  sky.uniforms.uNightFactor.value=dusk?.78:id==='car'&&stage===0?.43:0;
  sky.uniforms.uSunDir.value.set(.25,.29,-1).normalize();
  dome.frustumCulled=false;scene.add(dome);owned.add(geo);owned.add(sky);
  function tree(f,x,y,z,h=5){
    f(x,y,z,1,h,1,B.OAK_LOG);
    for(let k=0;k<3;k++){
      const r=k===2?1:2;
      f(x-r,y+h-2+k,z-r,2*r+1,1,2*r+1,k===0?B.SPRUCE_LEAVES:B.OAK_LEAVES);
      for(const s of [-1,1])for(const t of [-1,1])f(x+s*r,y+h-2+k,z+t*r,1,1,1,B.AIR);
    }
    f(x,y+h+1,z,1,1,1,B.OAK_LEAVES);
  }
  function city(){
    const buildings=[0,1,2,3,4].map(i=>model('block'+i,68,f=>{
      const floors=[6,11,8,14,5][i],skin=[B.BRICK,B.STEEL,B.LIMESTONE,B.CONCRETE,B.COPPER][i];
      const glow=[B.NEON_GOLD,B.NEON_CYAN,B.GLOWSTONE,B.NEON_PINK,B.TRAFFIC_RED][i];
      const base=stage===1?B.BRICK:skin;
      f(0,0,0,16,1,16,B.SIDEWALK);
      f(1,1,1,14,5,14,B.DARK_GLASS);
      for(let k=1;k<=14;k+=3){
        f(0,1,k,16,5,1,base);f(k,1,0,1,5,16,base);
      }
      f(0,5,0,16,1,16,B.STEEL);f(0,4,0,16,1,1,glow);
      for(let y=6;y<6+floors*4;y+=4){
        const inset=i===3&&y>33?2:1;
        const size=16-2*inset;
        f(inset,y,inset,size,4,size,base);
        for(let k=inset+1;k<14-inset;k+=3){
          for(const side of [inset,15-inset]){
            const glass=rand()<.09?B.GLOWSTONE:i%2?B.CURTAIN_GLASS:B.DARK_GLASS;
            f(k,y+1,side,2,2,1,glass);f(side,y+1,k,1,2,2,glass);
          }
        }
        if(i%2||y%12===6)f(inset-1,y+3,inset-1,size+2,1,size+2,i===2?B.MARBLE_TRIM:B.STEEL);
        if(i===1||i===3)f(inset,y,0,1,4,1,glow);
      }
      const top=6+floors*4;
      f(3,top,4,10,2,8,B.ROOF);f(5,top+2,6,5,2,4,B.VENT_GRATE);
      f(5,top+4,6,1,4,1,B.STEEL);f(5,top+8,6,1,1,1,B.TRAFFIC_RED);
    }));
    const grove=model('grove',12,f=>{
      f(1,0,1,14,1,14,B.GRASS);tree(f,5,1,4);tree(f,10,1,10,7);
      for(let i=0;i<6;i++)f(2+i*2,1,13,2,1,1,B.OAK_LEAVES);
    });
    const route=highways[stage],trim=route.trim;
    if(stage===2)slab(0,-9.5,-555,225,.9,1300,53,0x2877a1,0,6);
    for(let d=-40;d<=1180;d+=10){
      const z=-d,cx=highwayCenter(stage,d),half=highwayWidth(stage,d)+.88;
      const dx=highwayCenter(stage,d+5)-highwayCenter(stage,d-5);
      const angle=-Math.atan2(dx,10),length=Math.hypot(dx,10)+1.05;
      slab(cx,-.24,z,half*2+.5,.48,length,19,stage===2?0xe3f2ff:0xf1eaf2,angle,1.35);
      const at=(x,y,w,h,depth,c,lit=false)=>box(cx+x,y,z,w,h,depth,c,lit,angle);
      for(const side of [-1,1]){
        at(side*(half-.48),.022,.13,.025,length-.45,trim,true);
        at(side*3.35,.018,.10,.021,4.1,0xe9e2d8);
        at(side*half,.45,.38,.9,length,0x8e9bad);
        at(side*half,.94,.28,.11,length,0x445671);
        if(d%20===0)at(side*(half-.23),.69,.10,.18,.7,trim,true);
        if(stage===0&&d%20===0){
          const i=Math.floor(rand()*5);
          buildings[i](cx+side*(23+rand()*3),-.8,z,1.12,1.05+rand()*.2,1.12,-side*Math.PI*.5);
          slab(cx+side*14.6,0,z,5,.44,20,68);
          if(d%60===0)grove(cx+side*14.6,.24,z,.33,.7,.68);
        }else if(stage===1&&d%20===0){
          slab(cx+side*15,1.55,z,4.15,3.1,18,76,d%40?0xf8ab81:0xaeb9d7,0,2);
          if(d%40===0){
            buildings[d%80===0?0:4](cx+side*27,-.4,z,1.25,.48,1.27,-side*Math.PI*.5);
            at(side*14.3,9.5,2.5,19,2.7,0xa66d57);
            for(const y of [15,17.5])at(side*14.3,y,2.68,.42,2.83,0xe6c7ae);
          }
        }else if(stage===2){
          if(d%70===0){
            at(side*7.6,-4.6,2.5,9,3.1,0x657e9d);
            at(side*15,-8.8,4,.21,1.9,0x83b6cc,true);
          }
          if(d%150===0){
            at(side*(half+.6),4.1,1.28,8.25,1.49,0x47687e);
            at(side*(half+.57),8.22,1.38,.23,1.59,trim,true);
            at(side*32,-7.7,12,3,5,0x2c4d67);
          }
          if(d%160===0)buildings[1](cx+side*58,-9,z,1.4,.75,1.6,0);
        }
      }
      if(stage===1&&((d>=230&&d<=396)||(d>=713&&d<=792))){
        slab(cx,8.85,z,26,.76,length,30,0xdbd7e6,angle,1.6);
        at(0,8.44,20,.092,1.38,trim,true);
        for(const side of [-1,1]){
          at(side*12,4.42,.52,8.65,length,0x4e4a5d);
          at(side*11.66,2.03,.11,.42,length,0x717184);
          at(side*11.65,5.7,.08,.09,length,0xffa66b,true);
          if(d%20===0){
            at(side*11.56,4.16,.25,7.8,.58,0x8a6c63);
            at(side*11.4,3.25,.09,.61,.27,trim,true);
          }
        }
      }else if(d%140===0){
        slab(cx,10.2,z,25,1.28,2,76,0xb7c1d9,angle,1.5);
        at(0,9.49,22,.14,1.1,trim,true);
        for(const side of [-1,1])at(side*11.2,5.1,.56,10,1.3,0x445371);
      }
    }
  }
  function islands(){
    const variants=[0,1,2,3,4].map(i=>model('isle'+i,40,f=>{
      for(let x=0;x<16;x++)for(let z=0;z<16;z++){
        const d=Math.hypot(x-7.5,z-7.5)+rand()*1.85;
        if(d>8.3)continue;
        const base=Math.max(0,Math.floor(d*1.55+rand()*2.6));
        const top=15+(d<5?1:0)+(rand()<.18?1:0);
        f(x,base,z,1,top-base,1,rand()<.22?B.COBBLE:B.STONE);
        f(x,top-2,z,1,2,1,stage===0?B.DIRT:B.STEEL);
        f(x,top,z,1,1,1,stage===0?B.GRASS:stage===1?B.COPPER:B.PRISMARINE);
        if(d>6&&rand()<.14)f(x,top+1,z,1,1,1,stage?B.NEON_PINK:B.OAK_LEAVES);
      }
      if(stage===0||i===4){
        tree(f,4,16,6,5+i);tree(f,11,16,5,7);tree(f,9,16,11,4);
        if(i===1||i===3){
          f(3,16,4,10,1,9,B.OAK_PLANK);
          f(4,17,5,8,5,7,B.LIMESTONE);
          for(const x of [4,11]){
            for(const z of [5,11])f(x,17,z,1,5,1,B.OAK_LOG);
            f(x,18,7,1,2,2,B.CURTAIN_GLASS);
          }
          f(5,22,6,1,6,1,B.COBBLE);
          for(let n=0;n<4;n++)f(3+n,22+n,4,10-2*n,1,9,B.BRICK);
          f(6,17,11,2,4,1,B.OAK_PLANK);f(9,18,11,2,2,1,B.GLOWSTONE);
        }
      }else{
        for(const k of [4,10]){
          const h=7+Math.floor(rand()*13);
          f(k,16,5,3,h,4,B.DARK_GLASS);
          for(let y=18;y<16+h;y+=4)f(k-1,y,4,5,1,6,B.STEEL);
          f(k+1,16,9,1,h,1,stage===1?B.NEON_GOLD:B.NEON_PINK);
        }
      }
    }));
    const ruins=model('temple',28,f=>{
      f(1,0,1,14,2,14,B.LIMESTONE);
      for(const x of [2,12])for(const z of [2,12]){
        f(x,2,z,2,11,2,B.MARBLE_TRIM);
        f(x,5,z,2,1,2,B.GOLD_BLK);
        f(x,12,z,2,1,2,B.NEON_GOLD);
      }
      f(1,13,1,14,1,14,B.LIMESTONE);
      for(let i=0;i<5;i++)f(2+i,14+i,2+i,12-i*2,1,12-i*2,B.PRISMARINE);
      f(7,19,7,2,5,2,B.GOLD_BLK);
    });
    for(let i=0;i<88;i++){
      const near=i%4<2,side=i%2?1:-1;
      const z=12-i*11.6;
      const track=flightPath(stage,-z);
      const x=track.x+side*(near?44+rand()*22:82+rand()*76),y=near?track.y-26+rand()*17:rand()*65-35;
      const scale=near?1.05+rand()*1.2:1.7+rand()*2.1;
      variants[i%5](x,y-16*scale,z,scale,scale,scale,(i%4)*Math.PI/2);
      if(!stage&&i%5===0)ruins(x,y+scale*1.2,z,scale*.82);
      if(i%3!==0){
        const x0=x-side*6.7*scale;
        for(let k=-1;k<=1;k++)box(x0+k*scale*.32,y-18*scale,z+scale*(1+k),scale*.85,36*scale,scale*1.24,k===0?0x49baf2:0x83e5ff,true);
        for(let k=0;k<7;k++)box(x0-side*rand()*1.8,y-rand()*24*scale,z+rand()*4,.48,rand()*6,.5,0xc3fbff,true);
      }
      for(let k=0;k<3;k++){
        const cx=x+rand()*14,cy=-57+rand()*19,cz=z+rand()*24;
        box(cx,cy,cz,27+rand()*35,6,24,0xb9dff7);
        box(cx+6,cy+4,cz,24,4,17,0xeef7ff);
        box(cx-8,cy+3.2,cz+7,18,3,16,0xffffff);
      }
      if(!near)box(x,52+rand()*16,z,42,3,18,0xf5fcff);
    }
    const nestBase=model('altar',20,f=>{
      for(let x=0;x<16;x++)for(let z=0;z<16;z++){
        const d=Math.hypot(x-7.5,z-7.5);
        if(d<7.6){
          const y=Math.floor(d*1.6+rand()*1.4);
          f(x,y,z,1,15-y,1,B.STONE);
          f(x,15,z,1,1,1,d>6?B.GRASS:d>5?B.NEON_PINK:B.DARK_GLASS);
        }
      }
    });
    for(const relay of skyfall[stage].relays){
      nestBase(flightPath(stage,relay.at).x+relay.x,-31,-relay.at,2);
    }
    if(stage===2)for(const distance of [162,327,468,618,768]){
      const {x,y}=flightPath(stage,distance);
      for(const side of [-1,1]){
        box(x+side*39,y+6,-distance,8,21,8,0x442052);
        box(x+side*39,y+17,-distance,5,7,5,0xe97dfc,true);
      }
    }
  }
  function fortress(){
    const spire=model('citadel',36,f=>{
      for(let j=0;j<4;j++){
        const n=2+j;
        f(n,j*3,n,16-2*n,4,16-2*n,B.STEEL);
        f(n,j*3+2,n,16-2*n,1,16-2*n,B.MARBLE_TRIM);
      }
      f(5,10,5,6,12,6,B.DARK_GLASS);
      for(const x of [4,10])for(const z of [4,10]){
        f(x,9,z,2,16,2,B.CONCRETE);f(x,13,z,1,10,1,B.NEON_PINK);
        f(x,24,z,2,3,2,B.STEEL);f(x,27,z,2,1,2,B.NEON_GOLD);
      }
      f(3,21,3,10,2,10,B.STEEL);f(4,23,4,8,1,8,B.MARBLE_TRIM);
      f(6,24,6,4,4,4,B.DARK_GLASS);f(7,28,7,2,6,2,B.NEON_PINK);
    });
    slab(0,-1.12,0,40,2,42,42,0xb3a4d9,0,2);
    slab(0,-5,0,160,1,160,53,0x624abe,0,4);
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14;
      slab(30*Math.cos(a),-2,30*Math.sin(a),7,.8,6,42,0x9376ff,a);
      box(30*Math.cos(a),-1.4,30*Math.sin(a),5,.12,3.5,0x8856da,true,a);
    }
    for(let x=-18;x<=18;x+=3)for(let z=-18;z<=18;z+=3){
      slab(x,-.1,z,2.94,.2,2.94,68,(x+z)%2?0x625a87:0x534870,0,1.5);
      if(Math.abs(x)>14)box(x,.012,z,1.98,.024,.09,0x9e8be4,true);
    }
    for(let i=0;i<26;i++){
      const a=i*Math.PI/13;
      spire(Math.cos(a)*56,-6,Math.sin(a)*56,1.18,.65+rand()*1.27,1.18,a);
    }
    for(const side of [-1,1]){
      for(let z=-19;z<21;z+=4){
        slab(side*19,1,z,2,2,4,42);
        slab(side*19,2.1,z,2.2,.28,4,30);
        box(side*17.91,1.4,z,.12,.15,3.45,0xff80dc,true);
        slab(side*19,2.6,z,2,.82,1.9,43);
      }
      for(const z of [-17,-2,13])spire(side*23,0,z,.72,.6,.72);
      for(const x of [7,19]){
        spire(x*side,0,-21,.72,.6,.72);
        slab(side*x,4,-18,3,8,3,30);
      }
      for(let k=0;k<8;k++){
        const z=k*4-15;
        slab(side*17,.25,z,1.65,.5,1.65,42);
        slab(side*17,.53,z,1.46,.19,1.46,30);
        box(side*17,.66,z,1.2,.069,1.2,0xd086ff,true);
      }
    }
    const portalMat=new T.ShaderMaterial({
      uniforms:{clock:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:[
        'varying vec2 v; uniform float clock; void main(){',
        'vec2 p=floor(v*vec2(68.,98.))/vec2(34.,49.)-1.;',
        'float d=length(p); float a=atan(p.y,p.x+.0001);',
        'float f=sin(18.*d+3.*sin(a*3.+clock)+clock*2.6);',
        'float rim=smoothstep(.62,1.07,d);',
        'vec3 col=mix(vec3(.11,.03,.29),vec3(.93,.12,.73),.3*rim+.25*(1.+f)*d);',
        'col+=vec3(.7,.42,.64)*pow(abs(sin(d*11.-clock*1.8+a*2.)),18.)*rim;',
        'gl_FragColor=vec4(col,1.);}'
      ].join(' ')
    });
    const gateGeo=new T.PlaneGeometry(3.76,5.84);
    owned.add(portalMat);owned.add(gateGeo);updates.push(t=>portalMat.uniforms.clock.value=t);
    for(const x of [-14,0,14]){
      const gate=new T.Mesh(gateGeo,portalMat);gate.position.set(x,2.96,-18.85);scene.add(gate);
      for(const sign of [-1,1]){
        box(x+sign*1.89,3,-18.81,.09,5.95,.16,0xff85ff,true);
        for(let j=1;j<=4;j++)box(x+sign*2.54,1.3*j,-18.14,.69,.13,.2,0xfcd484,true);
      }
      for(const side of [-1,1]){
        slab(x+side*2.53,3.35,-19.5,1.28,6.7,2.3,30);
        box(x+side*2.53,3.5,-18.3,.32,5.5,.14,0xffab4e,true);
        slab(x+side*3,1,-19.5,2,2,3,42);
      }
      for(let i=0;i<3;i++)slab(x,6.4+i*.57,-19.5,7.3-i*1.48,.64,2.65,30);
      box(x,6.38,-18.08,1.2,1.2,.2,0xff67ed,true,.7);
    }
    for(let n=0;n<24;n++){
      const a=n*Math.PI/12;
      slab(Math.sin(a)*4.3,.42,12+Math.cos(a)*4.3,1.18,.84,.51,30,0xe9ddff,a);
      box(Math.sin(a)*4.3,.89,12+Math.cos(a)*4.3,1,.1,.4,n%3?0xcf85ff:0xffca62,true,a);
    }
    for(let n=0;n<4;n++){
      const a=n*Math.PI/2+.785;
      const x=Math.sin(a)*3.4,z=12+Math.cos(a)*3.4;
      slab(x,.58,z,1,1.16,1,42);
      box(x,1.24,z,1.15,.16,1.15,0xe485ff,true);
    }
  }
  return {city,islands,fortress,slab,bake,dome};
}
