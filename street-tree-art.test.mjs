import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {landscape,contourBorder} from './js/landscape-mesh.js';
import {buildChunkGeometry} from './js/mesher.js';
import {getMetropolisInteriorTerrain as at,getMetropolisInteriorBlock as block} from './js/metropolis-building-interiors.js';

const arrays=()=>({pos:[],norm:[],uv:[],surface:[],ind:[]});
function planted(x,z,far=false){
  const cx=Math.floor(x/16),cz=Math.floor(z/16),y=20,local=new Uint8Array(256*29);
  local[(x&15)+(z&15)*16+y*256]=B.SIDEWALK;
  const a=arrays(),before=local.slice(),meta=landscape(local,cx*16,cz*16,far,'open_world',null,a);
  assert.deepEqual(before,local);
  // Plant trim must not consume existing pavement or turn it into a new solid.
  assert.equal(meta.replaced(x&15,20,z&15,B.SIDEWALK,0,0,0),false);
  assert.equal(meta.replaced(x&15,22,z&15,B.AIR,0,0,0),false);
  return a;
}
function bounds(a,tag){
  const lim=[Array(3).fill(Infinity),Array(3).fill(-Infinity)];
  for(let i=0;i<a.pos.length/3;i++)if(a.surface[i*4+3]===tag)for(let k=0;k<3;k++){
    lim[0][k]=Math.min(lim[0][k],a.pos[i*3+k]);
    lim[1][k]=Math.max(lim[1][k],a.pos[i*3+k]);
  }
  return lim;
}

test('decorative street trees keep old planter locations, varied lobed profiles and cheap near/LOD geometry',()=>{
  const picks=[[-10,-37],[-10,-34],[-10,-30],[10,42],[10,45],[10,49],[-10,44],[10,54]];
  const palettes=new Set(),shapes=new Set();
  for(const [x,z] of picks){
    const near=planted(x,z),far=planted(x,z,true),same=planted(x,z);
    assert.deepEqual(near,same);
    assert.ok(near.pos.length/3===124&&near.ind.length/3===220);
    assert.ok(far.pos.length/3===43&&far.ind.length/3===74);
    const nv=near.surface.filter((_,i)=>i%4===3),fv=far.surface.filter((_,i)=>i%4===3);
    assert.equal(nv.filter(t=>t===-4).length,30,'visible central stem and two tapered forks');
    assert.equal(fv.filter(t=>t===-4).length,8,'one proxy stem');
    assert.equal(nv.filter(t=>t===-3).length,70,'smooth tiered crown and two asymmetrical lobes');
    assert.equal(fv.filter(t=>t===-3).length,20,'whole proxy crown');
    const [lo,hi]=bounds(near,-3),[fl,fh]=bounds(far,-3);
    for(const lim of [lo,hi,fl,fh]){
      assert.ok(Math.abs(lim[0]-(x+.5))<=1.72&&Math.abs(lim[2]-(z+.5))<=1.72,[x,z,lim]);
      assert.ok(lim[1]>23.3&&lim[1]<26.45,[x,z,lim]);
    }
    assert.ok(Math.abs(hi[1]-fh[1])<.10,'LOD keeps canopy top stable');
    const rgb=near.surface.slice(4*nv.indexOf(-3),4*nv.indexOf(-3)+3);
    palettes.add((rgb[0]/rgb[1]).toFixed(4));
    shapes.add((hi[1]-lo[1]).toFixed(2));
    assert.ok(near.ind.every(i=>i<near.pos.length/3));
    assert.ok(near.norm.every(n=>n>=-110&&n<=110));
  }
  assert.ok(palettes.size>=3&&shapes.size>=4,'nearby trees should not be one shape/palette');
});

function nativeMetropolisChunk(cx,cz){
  const height=40,data=new Uint8Array(256*height);
  for(let i=0;i<256;i++){
    const x=cx*16+(i&15),z=cz*16+(i>>4),t=at(x,z);
    for(let y=0;y<height;y++)data[i+y*256]=block(x,y,z,t,at);
  }
  return data;
}
test('exact airport street anchors build through the live chunk mesher with unchanged raw voxels',()=>{
  const plants=[[-10,-37],[-10,-34],[-10,-30],[10,42],[10,45],[10,49],[-10,44]];
  const chunks=new Map();
  const readChunk=(cx,cz)=>{
    const k=cx+','+cz;if(!chunks.has(k))chunks.set(k,nativeMetropolisChunk(cx,cz));return chunks.get(k);
  };
  for(const [x,z] of plants){
    const cx=Math.floor(x/16),cz=Math.floor(z/16),data=readChunk(cx,cz),old=data.slice();
    const t=at(x,z);
    assert.equal(block(x,20,z,t,at),B.SIDEWALK);
    for(let y=21;y<=27;y++)assert.equal(block(x,y,z,t,at),B.AIR);
    const near=buildChunkGeometry(cx,cz,data,40,null,false,false,new Map(),'open_world',
      contourBorder(cx,cz,k=>chunks.get(k)));
    const far=buildChunkGeometry(cx,cz,data,40,null,true,true,new Map(),'open_world',
      contourBorder(cx,cz,k=>chunks.get(k)));
    assert.deepEqual(data,old);
    for(const a of [near,far]){
      assert.ok(a.ind.every(i=>i<a.pos.length/3));
      let stamp=false;
      for(let i=0;i<a.pos.length;i+=3)if(a.surface[i/3*4+3]===-4&&
        Math.abs(a.pos[i]-x-.5)<.2&&Math.abs(a.pos[i+2]-z-.5)<.2&&Math.abs(a.pos[i+1]-21.23)<.1)stamp=true;
      assert.equal(stamp,true,[x,z]);
    }
  }
});

test('authored log and leaf columns do not get a synthetic sidewalk tree or lose their original world cells',()=>{
  const d=new Uint8Array(256*27),i=(-10&15)+(-37&15)*16;
  d[i+20*256]=B.SIDEWALK;
  for(let y=21;y<=24;y++)d[i+y*256]=B.OAK_LOG;
  d[i+25*256]=B.OAK_LEAVES;
  const near=arrays(),state=landscape(d,-16,-48,false,'open_world',null,near);
  // Existing natural canopy/trunk rendering still declares the original voxels as replaced.
  assert.equal(state.replaced(-10&15,23,-37&15,B.OAK_LOG,0,0,0),true);
  assert.equal(state.replaced(-10&15,25,-37&15,B.OAK_LEAVES,0,0,0),true);
  assert.equal(d[i+23*256],B.OAK_LOG);
  assert.equal(d[i+25*256],B.OAK_LEAVES);
  assert.equal(near.surface.some((v,i)=>i%4===3&&v===-6),false,'no decorative planter over real trunk');
});
