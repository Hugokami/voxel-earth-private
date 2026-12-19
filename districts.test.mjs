import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldGrid} from './js/field-grid.js';
import {buildChunkGeometry} from './js/mesher.js';
import {contourBorder} from './js/landscape-mesh.js';
import {B} from './js/world.js';

test('nearby inventory handles negative boundaries, taken slots, walls and upstairs loot',()=>{
  const grid=new FieldGrid();
  const items=[[-12.4,1,0],[-10,1,0],[-11,4,0],[-13,1,1],[-9,1,0],[21,1,0]];
  items.forEach(([x,y,z],id)=>grid.add({x,y,z,id,taken:id===1}));
  assert.deepEqual(grid.nearby(-11.5,1,0,it=>it.id!==3).map(it=>it.id),[0,4]);
});
test('terrain joins adjacent packed chunks without changing collision storage',()=>{
  const a=new Uint8Array(256).fill(B.GRASS),b=new Uint8Array(512).fill(B.DIRT);
  b.fill(B.GRASS,256);
  const chunks=new Map([['-1,0',a],['0,0',b]]);
  for(const x of [-1,0]){
    const data=chunks.get(x+',0'),copy=data.slice();
    const border=contourBorder(x,0,key=>chunks.get(key));
    const geo=buildChunkGeometry(x,0,data,data.length/256,null,false,false,new Map(),'oldvale',border);
    assert.deepEqual(data,copy);
    const shared=[];
    for(let i=0;i<geo.pos.length;i+=3)if(geo.pos[i]===0&&geo.surface[i/3*4+3]===-2)shared.push(geo.pos[i+1]);
    assert.ok(shared.length&&shared.every(v=>v===1.5));
    assert.ok(geo.ind.every(i=>i<geo.pos.length/3));
    assert.ok(geo.pos.every(Number.isFinite));
  }
});
test('alpine cobble paths use contours while urban masonry stays structural',()=>{
  const local=new Uint8Array(256).fill(B.COBBLE);
  for(const region of ['oldvale','mountain_offroad','cheminecraft','']){
    const geo=buildChunkGeometry(0,0,local,1,null,false,false,new Map(),region);
    assert.equal(geo.surface.some(v=>v<0),region==='mountain_offroad');
  }
});

test('flat natural surfaces merge to one quad while steps and roof pitches keep contours',()=>{
  const flat=new Uint8Array(256).fill(B.GRASS);
  const g=buildChunkGeometry(0,0,flat,1,null);
  assert.equal(g.surface.filter((v,i)=>i%4===3&&v===-2).length,4);
  const pitched=new Uint8Array(512);
  pitched.fill(B.ROOF,0,256);
  for(let z=0;z<16;z++)pitched.fill(B.ROOF,256+z*16+8,256+z*16+16);
  const roof=buildChunkGeometry(0,0,pitched,2,null);
  assert.ok(roof.surface.includes(-7));
  assert.ok(roof.pos.some((v,i)=>i%3===1&&v===1.5));
});

test('a narrow masonry pier and its caps share a non-square footprint at both detail levels',()=>{
  const data=new Uint8Array(256*10);
  for(let y=5;y<10;y++)data[y*256+5*16+5]=B.BRICK;
  for(const far of [false,true]){
    const g=buildChunkGeometry(0,0,data,10,null,far);
    assert.ok(g.pos.length>0);
    assert.ok(g.pos.every((v,i)=>i%3===1||v>5&&v<6));
    assert.ok(g.surface.every((v,i)=>i%4!==3||v<=-16));
    assert.ok(g.ind.every(i=>i<g.pos.length/3));
  }
});
test('a cross-chunk building keeps its doorway and shared exterior seam',()=>{
  const cells=new Uint8Array(256*12);
  for(let y=5;y<12;y++)for(let x=0;x<16;x++)
    if(x!==7||y>=8)cells[y*256+5*16+x]=B.CONCRETE;
  const neighbour=(x,y,z)=>z===5&&y>=5&&y<12?B.CONCRETE:0;
  const mesh=buildChunkGeometry(0,0,cells,12,neighbour);
  assert.ok(mesh.surface.some(v=>v===-12||v===-14));
  for(let i=0;i<mesh.ind.length;i+=3){
    const vertices=[0,1,2].map(k=>mesh.ind[i+k]*3);
    // The lintel underside at height 8 must span the opening.
    if(vertices.some(p=>mesh.pos[p+1]<8)){
      const xs=vertices.map(p=>mesh.pos[p]);
      assert.ok(Math.max(...xs)<=7.4||Math.min(...xs)>=7.6);
    }
  }
});

test('walls meet pavement without an exposed gap below the bevel',()=>{
  const data=new Uint8Array(256*5).fill(B.AIR);
  data.fill(B.SIDEWALK,0,256);
  for(let y=1;y<5;y++)data[256*y+34]=B.CONCRETE;
  const g=buildChunkGeometry(0,0,data,5,null);
  const feet=[];
  for(let i=0;i<g.pos.length;i+=3)if(g.pos[i+1]===1&&g.surface[4*i/3+3]===-19)
    feet.push(g.pos[i],g.pos[i+2]);
  assert.ok(feet.length>0&&feet.every(Number.isInteger));
});
