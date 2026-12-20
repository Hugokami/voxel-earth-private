import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {B} from './js/world.js';
import {buildChunkGeometry} from './js/mesher.js';
import {contourBorder} from './js/landscape-mesh.js';
import {WEST_ANNEX,WEST_POST,WEST_BEVEL,WEST_SOFFIT,WEST_FASCIA,WEST_PORTAL,westAnnexFinish} from './js/br-west-boulevard-finish.js';
import {loadMeridianTankTerrain} from './bench/meridian-tank-terrain-fixture.mjs';

const {read}=loadMeridianTankTerrain();
const columns=new Map(),marks=new Set([WEST_POST,WEST_BEVEL,WEST_SOFFIT,WEST_FASCIA,WEST_PORTAL]);
function voxels(key){
  if(columns.has(key))return columns.get(key);
  const [cx,cz]=key.split(',').map(Number),data=new Uint8Array(68*256);
  for(let y=0;y<68;y++)for(let z=0;z<16;z++)for(let x=0;x<16;x++)data[(x&15)+16*(z&15)+256*y]=read(cx*16+x,y,cz*16+z);
  columns.set(key,data);return data;
}
function geometry(cx,cz,{far=false,coarse=false,region='cheminecraft',facade=2}={}){
  const data=voxels(cx+','+cz);
  const border=contourBorder(cx,cz,voxels),before=data.slice();
  const g=buildChunkGeometry(cx,cz,data,68,read,far,coarse,new Map(),region,border,facade,null,true);
  assert.ok(Buffer.from(data).equals(Buffer.from(before)),'mesher keeps exact collision and world bytes');
  return g;
}
function tagged(g,tag){
  let count=0;
  for(let i=3;i<g.surface.length;i+=4)if(tag?g.surface[i]===tag:marks.has(g.surface[i]))count++;
  return count;
}
const stockNear=[13750,19544];

test('the photographed West Boulevard split frontage is recognized from actual native support cells',()=>{
  const finish=westAnnexFinish(-9,-3,'cheminecraft',2);
  assert.ok(finish);
  for(const x of [-133,-125,-121,-113])for(const z of [-43,-35]){
    assert.equal(read(x,21,z),B.OAK_LOG,'art uses an authored corner column, not procedural foliage');
    assert.ok(finish.post(x,21,z,read(x,21,z)));
  }
  for(const y of [25,30])assert.ok(finish.fascia(-130,y,-43,0,-1,read(-130,y,-43)));
  assert.equal(read(-130,21,-43),B.GLASS);
  assert.equal(finish.fascia(-130,21,-43,0,-1,B.GLASS),false);
  assert.ok(finish.portal(-125,22,-46,read(-125,22,-46)));
  assert.equal(finish.portal(-123,22,-46,read(-123,22,-46)),false,'central opening is unstyled');
  assert.equal(finish.fascia(-140,25,-43,0,-1,B.BRICK),false);
  assert.equal(finish.soffit(-130,30,-42,1),false,'no upper walking texture swapped');
  assert.equal(westAnnexFinish(-9,-3,'cheminecraft',0),null);
  assert.equal(westAnnexFinish(-9,-3,'oldvale',2),null);
  assert.equal(westAnnexFinish(-9,-4,'cheminecraft',2),null);
});

test('existing shell and transparent windows stay separate; only capped near relief adds vertices',()=>{
  for(const [i,cx] of [-9,-8].entries()){
    const near=geometry(cx,-3),far=geometry(cx,-3,{far:true}),coarse=geometry(cx,-3,{far:true,coarse:true});
    for(const tag of [WEST_POST,WEST_SOFFIT,WEST_FASCIA]){
      assert.ok(tagged(near,tag)>0);
      assert.ok(tagged(far,tag)>0,'far keeps its facade finish and no cold visual swap');
      assert.ok(tagged(coarse,tag)>0,'same tone at the horizon');
    }
    assert.ok(tagged(near,WEST_BEVEL)>0&&tagged(near,WEST_BEVEL)<=136);
    assert.equal(tagged(far,WEST_BEVEL),0);
    assert.equal(near.panes.length/9,[266,600][i]);
    assert.deepEqual(near.panes,far.panes);
    assert.deepEqual(near.paneNormals,far.paneNormals);
    assert.equal(near.lInd.length/3,[8,56][i]);
    assert.ok(near.ind.length/3-stockNear[i]<=180,'near mobile geometry growth is bounded');
    assert.equal(far.ind.length/3,[2754,2540][i]);
    assert.equal(coarse.ind.length/3,[2760,2594][i]);
  }
  assert.ok(tagged(geometry(-8,-3),WEST_PORTAL)>0,'supported portal is opted in');
  assert.equal(tagged(geometry(-9,-4)),0,'adjacent native street mesh untouched');
  assert.equal(tagged(geometry(-9,-3,{facade:0})),0,'Creative packed counterpart untouched');
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.ok(main.includes('${westAnnexFragment}else ${meridianHouseFrostFragment}'),'shared shader uses the scoped tags');
  assert.deepEqual(WEST_ANNEX,{minX:-133,maxX:-113,minZ:-46,maxZ:-35});
});
