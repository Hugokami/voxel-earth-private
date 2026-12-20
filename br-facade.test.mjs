import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {B} from './js/world.js';
import {buildChunkGeometry} from './js/mesher.js';
import {BR_FACADE_SILL_LIMIT,brFacadeBelt,brFacadeTag,openFacadeColumn} from './js/br-facade.js';

const tagOf=(geo,i)=>geo.surface[i*4+3];
const isFacade=tag=>tag<=-21&&tag>=-24;
const count=(geo,fn)=>{let n=0;for(let i=0;i<geo.pos.length/3;i++)n+=Number(fn(i));return n;};

function building(){
  const cells=new Uint8Array(256*13);
  const block=(x,y,z,id)=>{cells[x+z*16+y*256]=id;};
  cells.fill(B.SIDEWALK,512,768);
  for(let x=2;x<=13;x++)for(let z=4;z<=11;z++)block(x,12,z,B.ROOF);
  for(let y=3;y<12;y++)for(let x=2;x<=13;x++){
    if(y>=6||x<7||x>8)block(x,y,4,x===5&&y===7?B.GLASS:B.BRICK);
    block(x,y,11,B.CONCRETE);
  }
  return cells;
}

test('BR exterior replaces printed bays but interior and real window panes keep their materials',()=>{
  const cells=building(),copy=cells.slice();
  const make=(br,far=false)=>buildChunkGeometry(0,0,cells,13,null,far,false,new Map(),'oldvale',null,br);
  const before=make(false),after=make(true);
  assert.ok(count(after,i=>tagOf(after,i)===brFacadeTag(3)&&after.norm[i*3+2]<0)>0);
  const inside=geo=>Array.from({length:geo.pos.length/3},(_,i)=>i)
    .filter(i=>Math.abs(geo.pos[i*3+2]-5)<.3&&geo.norm[i*3+2]>70&&geo.pos[i*3+1]>4)
    .map(i=>tagOf(geo,i));
  assert.ok(inside(before).length>0);
  assert.ok(inside(after).every(tag=>!isFacade(tag)));
  assert.deepEqual(inside(after),inside(before));
  assert.equal(count(before,i=>isFacade(tagOf(before,i))),0);
  assert.deepEqual(cells,copy);
  assert.deepEqual(after.panes,before.panes);
  assert.deepEqual(after.paneNormals,before.paneNormals);
  for(const far of [false,true]){
    const a=make(true,far),b=make(false,far);
    assert.equal(a.pos.length,b.pos.length);
    assert.equal(a.ind.length,b.ind.length);
    assert.deepEqual(a.ind,b.ind);
    assert.ok(count(a,i=>isFacade(tagOf(a,i)))>0);
  }
  const noOp=make(false);
  assert.deepEqual(noOp.pos,before.pos);
  assert.deepEqual(noOp.surface,before.surface);
  assert.notDeepEqual(after.pos,before.pos,'existing outer ledges have real profile variation');
});

test('near facade depth is optional, capped, and within the visual-only shell region',()=>{
  const cells=building(),copy=cells.slice();
  const make=(br,far=false)=>buildChunkGeometry(0,0,cells,13,null,far,false,new Map(),'oldvale',null,br);
  const low=make(1),near=make(2),far=make(2,true);
  const trim=geo=>count(geo,i=>tagOf(geo,i)<=-25&&tagOf(geo,i)>=-28);
  assert.equal(trim(low),0);
  assert.equal(trim(far),0);
  assert.ok(trim(near)>0);
  assert.ok(trim(near)<=BR_FACADE_SILL_LIMIT*20);
  assert.equal(near.pos.length-low.pos.length,trim(near)*3);
  assert.equal(near.ind.length-low.ind.length,trim(near)*1.5);
  assert.ok(Array.from({length:near.pos.length/3},(_,i)=>i).every(i=>
    tagOf(near,i)>-25 || !(near.pos[i*3+2]<4&&near.pos[i*3]>7&&near.pos[i*3]<9&&near.pos[i*3+1]<6)));
  assert.deepEqual(cells,copy);
  assert.deepEqual(near.panes,low.panes);
});

test('door void and existing visual lintel remain intact',()=>{
  const roof=building();
  const make=(br)=>buildChunkGeometry(0,0,roof,13,null,false,false,new Map(),'oldvale',null,br);
  const doorCorners=geo=>Array.from({length:geo.pos.length/3},(_,i)=>i).filter(i=>{
    const [x,y,z]=geo.pos.slice(i*3,i*3+3);
    return x>=6.5&&x<=9.5&&y>=3&&y<=6&&z>=4&&z<=5;
  }).map(i=>Array.from(geo.pos.slice(i*3,i*3+3)).join(':'));
  assert.deepEqual(doorCorners(make(true)),doorCorners(make(false)));
});

test('outside designation is exact at chunk borders and conservative under a roof',()=>{
  const field=new Uint32Array(324);
  const idx=(x,z)=>x+1+(z+1)*18;
  field[idx(-1,4)]=(21<<8)|B.SIDEWALK;
  field[idx(16,4)]=(27<<8)|B.CONCRETE;
  assert.equal(openFacadeColumn(field,-1,21,4),true);
  assert.equal(openFacadeColumn(field,-1,20,4),false);
  assert.equal(openFacadeColumn(field,16,23,4),false);
  assert.equal(openFacadeColumn(field,16,27,4),true);
  assert.equal(openFacadeColumn(field,0,30,4),false);
  assert.equal(openFacadeColumn(null,-1,100,4),false);
  for(const [kind,depth] of [[1,.24],[2,.19],[3,.24],[4,.28]]){
    assert.ok(brFacadeBelt(kind,0)<=depth);
    assert.ok(brFacadeBelt(kind,.5)>brFacadeBelt(kind,0));
    assert.ok(Math.abs(brFacadeBelt(kind,35.176)-brFacadeBelt(kind,-7.824))<1e-10);
  }
});

test('only Battle Royale activates facade caching for regular and worker chunk paths',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const worker=readFileSync(new URL('./js/chunk-worker.js',import.meta.url),'utf8');
  assert.match(main,/activeBrMap=[^\n]+brFacade:true/);
  assert.match(main,/activeCustomMap\.brFacade===mapCfg\.brFacade/);
  assert.match(main,/type: 'build'[^\n]+brFacade:brFacadeDetail\(\)/);
  assert.match(main,/buildChunkGeometry\([^\r\n]+,\s*brFacadeDetail\(\),\s*creativeOpenTerrain\?metroInteriorFaceStyle\(cx,cz,lodCoarse,creativeLightworksTerrain\):null,Boolean\(activeCustomMap\?\.brFacade\)\);/);
  assert.match(worker,/const metroFaces=metros\?metroInteriorFaceStyle\(cx,cz,lodCoarse,lightworks\):null;/);
  assert.match(worker,/buildChunkGeometry\([^\r\n]+,\s*msg\.brFacade,metroFaces,Boolean\(msg\.brFacade\)\);/);
  assert.match(main,/const brFacadeDetail=\(\)=>activeCustomMap\?\.brFacade\?\(graphics\.level===0\?1:2\):0/);
  assert.match(main,/if\(refreshFacade\)\{[^}]+stalePackChunks\.add\(key\)/);
  assert.equal((main.match(/brFacade:true/g)||[]).length,1);
});
