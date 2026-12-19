import assert from 'node:assert/strict';
import test from 'node:test';
import {B,CHUNK,GENERATED_HEIGHT,WATER_Y,getTerrainInfo,computeBlockWithInfo} from './js/world.js';
import {
  METROPOLIS_APRON_SITES as sites,METROPOLIS_APRON_OUTER,
  metropolisApronRoadCross,getMetropolisCreativeTerrain as terrain,getMetropolisCreativeBlock as block
} from './js/metropolis-creative-apron.js';

const world=(site,a,c)=>site.x?[Math.sign(site.x)*a,c]:[c,Math.sign(site.z)*a];
const coord=(site,a,c)=>world(site,a,c+(site.x?site.z:site.x));
const empty=b=>b===B.AIR||b===B.WATER;
const cache=new Map();
function column(x,z) {
  x=Math.floor(x);z=Math.floor(z);
  const k=x+','+z;
  if(cache.has(k))return cache.get(k);
  const info=terrain(x,z);
  const cells=Uint8Array.from({length:GENERATED_HEIGHT},(_,y)=>block(x,y,z,info));
  const value={cells,ground:cells.findLastIndex(b=>!empty(b))+1,info};
  cache.set(k,value);
  return value;
}
function checkCarPath(points) {
  let last=21;
  for(const [x,z] of points){
    const center=column(x+.5,z+.5),y=center.ground;
    const label=x+','+z;
    assert.ok(y>=WATER_Y+3&&Math.abs(y-last)<=1,label+' continuous dry one-block grades');
    assert.ok([B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.BIKE_LANE].includes(center.cells[y-1]),label+' paved line');
    let highest=y,lowest=y;
    // Match stock Creative's 9-point footprint and exact streamed cell floor.
    for(const dx of [-1.05,0,1.05])for(const dz of [-1.05,0,1.05]){
      const sample=column(x+.5+dx,z+.5+dz);
      highest=Math.max(highest,sample.ground);lowest=Math.min(lowest,sample.ground);
      for(let dy=0;dy<3;dy++)assert.ok(empty(sample.cells[sample.ground+dy]),label+' usable headroom');
    }
    assert.ok(lowest>=WATER_Y+2&&highest-lowest<=1,label+' wide supported wheel path');
    last=y;
  }
}

test('every cardinal causeway adds a connected drivable hill and a return loop',()=>{
  assert.equal(sites.length,4);
  for(const site of sites){
    const main=[];
    for(let a=438;a<=597;a++){
      const c=site.id==='cedar'&&a<452?Math.min(10,7+Math.floor((a-438)/2)):metropolisApronRoadCross(site,a);
      main.push(world(site,a,c));
    }
    checkCarPath(main);
    for(const side of [-1,1]){
      const loop=[];
      // Start at the same height as the route and run both sides of the loop.
      for(let c=0;c<=38;c++)loop.push(coord(site,597,side*c));
      for(let a=596;a>=549;a--)loop.push(coord(site,a,side*38));
      for(let c=37;c>=0;c--)loop.push(coord(site,549,side*c));
      checkCarPath([...main,...loop]);
    }
  }
});

test('new sites contain eight flat, empty build plots, supported land and safety water outside',()=>{
  for(const site of sites){
    for(const side of [-1,1])for(let a=558;a<=588;a++)for(let c=16;c<=29;c++){
      const [x,z]=coord(site,a,c*side),{cells,ground}=column(x,z);
      assert.equal(ground,site.level+1);
      assert.equal(cells[ground-1],site.lawn);
      assert.equal(cells[WATER_Y-1],B.STONE);
      assert.ok(cells.slice(ground,ground+12).every(b=>b===B.AIR));
    }
    // A pile supports the causeway, while non-pile cells underneath stay open.
    let [x,z]=world(site,480,metropolisApronRoadCross(site,480)+5);
    assert.equal(column(x,z).cells[WATER_Y-2],B.STONE);
    [x,z]=world(site,480,metropolisApronRoadCross(site,480));
    assert.ok(empty(column(x,z).cells[WATER_Y-2]));
    [x,z]=world(site,500,metropolisApronRoadCross(site,500)+10);
    assert.ok(!empty(column(x,z).cells[column(x,z).info.metropolisApron.top+1]),'bridge edge is visibly guarded');
    [x,z]=coord(site,METROPOLIS_APRON_OUTER,0);
    assert.ok(column(x,z).ground<WATER_Y);
    assert.equal(column(x,z).info.metropolisApron,undefined);
  }
});

test('stock city, airport, rail columns, landmarks and original solids are unchanged',()=>{
  const protectedColumns=[[12,12],[-28,40],[86,19],[-180,180],[-492,-424],[524,524],
    [570,82],[570,92],[-570,89],[82,570],[94,-570],[-570,-78],[490,22],[1279,1310],[549,37],[598,24],[-475,38],[-445,12],[-462,14]];
  for(const [x,z] of protectedColumns){
    const original=getTerrainInfo(x,z),extended=terrain(x,z);
    assert.equal(extended.metropolisApron,undefined);
    for(let y=0;y<100;y++)
      assert.equal(block(x,y,z,extended),computeBlockWithInfo(x,y,z,original),[x,y,z].join(','));
  }
  for(const site of sites)for(let a=440;a<=629;a+=3)for(let c=-68;c<=68;c+=5){
    const [x,z]=coord(site,a,c),original=getTerrainInfo(x,z),extended=terrain(x,z);
    for(let y=0;y<37;y++){
      const before=computeBlockWithInfo(x,y,z,original),after=block(x,y,z,extended);
      if(!empty(before)||a<443||Math.abs(c)>62&&Math.abs((site.x?z:x)-metropolisApronRoadCross(site,a))>10)
        assert.equal(after,before,[x,y,z].join(','));
    }
  }
});

test('real chunk worker uses the same collision cells across chunks and respects map/realm fences and edits',async()=>{
  const previous=globalThis.self;
  const replies=[];
  globalThis.self={postMessage(message){replies.push(message);}};
  try{
    await import('./js/chunk-worker.js');
    const send=data=>globalThis.self.onmessage({data});
    const build=(cx,cz,opts={})=>{
      send({type:'build',cx,cz,lodFar:false,lodCoarse:false,...opts});
      const out=replies.shift();
      assert.equal(out.type,'built');
      return out;
    };
    const read=(result,x,y,z)=>result.data[x-result.cx*CHUNK+(z-result.cz*CHUNK)*CHUNK+y*256];
    for(const [cx,cz] of [[29,-1],[30,-2],[35,-4],[-36,1]]){
      const withMetro=build(cx,cz,{creativeOpen:true}),stock=build(cx,cz);
      assert.equal(withMetro.chunkHeight,GENERATED_HEIGHT);
      assert.ok(withMetro.geo.pos.length>0);
      assert.notDeepEqual(withMetro.data,stock.data);
      for(let x=cx*16;x<cx*16+16;x+=3)for(let z=cz*16;z<cz*16+16;z+=3)
        for(let y=5;y<30;y++)
          assert.equal(read(withMetro,x,y,z),column(x,z).cells[y],[x,y,z].join(','));
    }
    const stock=build(35,-4),named=build(35,-4,{template:'Superflat',seed:2});
    assert.deepEqual(build(35,-4,{creativeOpen:true,template:'Superflat',seed:2}).data,named.data);
    const floor=column(570,-58).ground;
    send({type:'edits',changes:[['570,'+floor+',-58',B.BRICK]]});
    assert.equal(read(build(35,-4,{creativeOpen:true}),570,floor,-58),B.BRICK);
    send({type:'clearEdits'});
    assert.equal(read(build(35,-4),570,floor,-58),read(stock,570,floor,-58));
    send({type:'customMap',active:true,borderY:18,borderBlock:B.GRASS,waterY:20});
    assert.deepEqual(build(35,0,{creativeOpen:true}).data,build(35,0).data);
  }finally{globalThis.self=previous;}
});
