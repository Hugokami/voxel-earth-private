import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {registerHooks} from 'node:module';
import {B} from './js/world.js';
import {createCreativeBotGround} from './js/creative-bot-ground.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './js/metropolis-building-interiors.js';

const vendor=new URL('./assets/three-r160/build/three.module.js',import.meta.url).href;
const actorMock='import * as T from '+JSON.stringify(vendor)+';export function performer(){'+
  'const root=new T.Group(),body=new T.Group(),weaponSlot=new T.Group(),matArmor=new T.MeshStandardMaterial();'+
  'root.add(body,weaponSlot);const rig={root,body,weaponSlot,matArmor,ready:Promise.resolve(true)};'+
  'rig.pose=(...args)=>{rig.lastPose=args;weaponSlot.visible=Boolean(args[2]&&!args[5]);};return rig;}';
const hooks=registerHooks({resolve(s,c,n){
  if(s==='three')return {url:vendor,shortCircuit:true};
  if(s.startsWith('three/addons/'))return {url:new URL('./assets/three-r160/examples/jsm/'+s.slice(13),import.meta.url).href,shortCircuit:true};
  if(s==='./performer.js'&&c.parentURL?.endsWith('/js/br-bots.js'))
    return {url:'data:text/javascript,'+encodeURIComponent(actorMock),shortCircuit:true};
  return n(s,c);
}});
const T=await import(vendor);
const {createCreativeSandboxController}=await import('./js/creative-sandbox.js');
const {createBRBotSystem}=await import('./js/br-bots.js');
after(()=>hooks.deregister());

function world(read,halfX=50,halfZ=50){
  const open=new Set([B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.TORCH,
    B.REDSTONE,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL]);
  const solid=(x,y,z)=>!open.has(read(x,y,z));
  const blocked=(cx,y,cz,w,h)=>{
    for(let x=Math.floor(cx-w);x<=Math.floor(cx+w);x++)for(let z=Math.floor(cz-w);z<=Math.floor(cz+w);z++)
      for(let k=Math.floor(y);k<=Math.floor(y+h);k++)if(solid(x,k,z))return true;
    return false;
  };
  return { read,solid,blocked,bounds:()=>({halfX,halfZ}) };
}
function onFloor(p,field){return field.solid(Math.floor(p.x),p.y-1,Math.floor(p.z));}
const unobstructed=(x,y,z)=>y===19?B.GRASS:B.AIR;
const dryEarth=world(unobstructed,56,36);

test('near-edge points stay separated inside each map axis, away from water and the unrelated roof',()=>{
  const field=world((x,y,z)=>{
    if(y>=20&&y<=22&&x>46)return B.WATER;
    if(y===42&&x<11)return B.CONCRETE;
    return unobstructed(x,y,z);
  },56,36);
  const solver=createCreativeBotGround(field),focus={x:48,y:20.06,z:30};
  const result=solver.plan(focus,10,2);
  assert.ok(result.length>=8);
  assert.deepEqual(solver.plan(focus,10,2),result);
  for(let i=0;i<result.length;i++){
    const p=result[i];
    assert.equal(p.y,20);
    assert.ok(Math.abs(p.x)+.26<56&&Math.abs(p.z)+.26<36);
    assert.notEqual(field.read(Math.floor(p.x),20,Math.floor(p.z)),B.WATER);
    assert.ok(onFloor(p,field)&&!field.blocked(p.x,p.y+.025,p.z,.26,1.9));
    for(const q of result.slice(0,i))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=2.25);
  }
});

test('actual Twin Spires upper-floor spawns keep the same story and avoid walls, lift voids and drop-offs',()=>{
  const byColumn=new Map();
  function at(x,z){
    const key=x+','+z;
    if(!byColumn.has(key))byColumn.set(key,getMetropolisInteriorTerrain(x,z,true));
    return byColumn.get(key);
  }
  const field=world((x,y,z)=>getMetropolisInteriorBlock(x,y,z,at(x,z),at));
  const solver=createCreativeBotGround(field);
  for(const focus of [{x:21.5,y:109.05,z:28.5},{x:30.5,y:50.05,z:27.5}]){
    const result=solver.plan(focus,10,1);
    assert.ok(result.length>0&&result.length<10,'bounded indoor space should not pack a full squad');
    for(const p of result){
      assert.ok(Math.abs(p.y-focus.y)<3.1,'an indoor spawn cannot land on another deck');
      assert.ok(onFloor(p,field)&&!field.blocked(p.x,p.y+.025,p.z,.26,1.9));
    }
  }
  assert.deepEqual(createCreativeBotGround(world(()=>B.WATER)).plan({x:0,y:20,z:0},10,0),[]);
});

test('a practice actor walks a real one-block stair without sinking, rejects a wall and unsafe fall',()=>{
  const field=world((x,y,z)=>{
    if(x>=8)return B.AIR;
    if(x>=5&&y>=20&&y<=23)return B.CONCRETE;
    if(x>=1&&y===20)return B.COBBLE;
    return unobstructed(x,y,z);
  });
  const solver=createCreativeBotGround(field),b={pos:{x:.2,y:20.025,z:.5},practiceFloor:20};
  let largestRise=0;
  for(let i=0;i<120;i++){
    const v=solver.step(b,b.pos.x+.06,b.pos.z,1/60);
    if(!v)continue;
    largestRise=Math.max(largestRise,v.y-b.pos.y);
    b.pos={x:v.x,y:v.y,z:v.z};b.practiceFloor=v.floor;
    assert.ok(!field.blocked(b.pos.x,b.pos.y,b.pos.z,.26,1.9));
  }
  assert.equal(b.practiceFloor,21);
  assert.ok(b.pos.x>4.2&&b.pos.x<4.75);
  assert.ok(largestRise>0&&largestRise<.16,'step is smoothed, not a vertical teleport');
  solver.push(b,1.4,0);
  assert.ok(!field.blocked(b.pos.x,b.pos.y,b.pos.z,.26,1.9));
  assert.ok(b.pos.x<4.75,'knockback does not push through a wall');
  const cliff=createCreativeBotGround(world((x,y,z)=>x<1?unobstructed(x,y,z):B.AIR));
  assert.equal(cliff.step({pos:{x:.9,y:20.025,z:.5},practiceFloor:20},1.4,.5,1/60),null);
});

class Node {
  constructor(){this.children=[];this.dataset={};this.style={};this.hidden=false;this.classList={toggle(){},add(){},remove(){}};this.events={};}
  addEventListener(name,fn){this.events[name]=fn;}
  setAttribute(){}
  replaceChildren(){this.children=[];}
  append(...children){this.children.push(...children);}
  click(){const e={stopPropagation(){}};this.onclick?.(e);this.events.click?.(e);}
}
function dockDOM(){
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
  const bots=new Node();bots.dataset.sbtab='bots';
  get('sandbox-dock').querySelectorAll=()=>[bots];
  get('sb-compass').firstElementChild=new Node();
  get('sb-compass').lastElementChild=new Node();
  return {get,bots,document:{getElementById:get,createElement:()=>new Node(),body:new Node()}};
}
function promptButton(root,label){
  if(root.textContent===label)return root;
  for(const child of root.children){const found=promptButton(child,label);if(found)return found;}
}
test('the real Creative Tools bot buttons replace a grounded squad and clear it without BR landing state',t=>{
  const {get,bots,document}=dockDOM(), holdDoc=globalThis.document,holdWindow=globalThis.window;
  globalThis.document=document;globalThis.window={};
  t.after(()=>{globalThis.document=holdDoc;globalThis.window=holdWindow;});
  const state={mode:'foot',px:0,py:20.05,pz:0,yaw:0},scene=new T.Scene(),prompts=[];
  let flood=false;
  const fields={...dryEarth,read:(x,y,z)=>flood?B.WATER:dryEarth.read(x,y,z)};
  const c=createCreativeSandboxController({state,scene,vehicles:{},audio:{},carFleet:[],planeFleet:[],
    botGround:fields,groundY:()=>{throw Error('Creative tried to use the BR global floor finder');},
    showPrompt:text=>prompts.push(text)});
  c.start(null);
  get('sandbox-toggle-btn').click();
  bots.click();
  const body=get('sandbox-dock-body');
  for(const count of [5,10,5]){
    promptButton(body,'+'+count+' TACTICAL BOTS').click();
    assert.equal(prompts.at(-1),'Spawned '+count+' tactical targets');
    assert.equal(c.bots.length,count);
    assert.equal(get('sb-bots-count').textContent,count+' hostiles');
    for(const b of c.bots){
      assert.equal(b.pos.y,20.025);
      assert.equal(b.vy,0);
      assert.equal(b.rig.lastPose[5],false);
      assert.ok(!b.aboard&&!b.skydiving&&!b.rig.chute.visible);
      assert.equal(b.landingY,undefined);
    }
  }
  const before=[...c.bots];
  flood=true;
  promptButton(body,'+10 TACTICAL BOTS').click();
  assert.equal(prompts.at(-1),'No clear ground nearby for bots.');
  assert.deepEqual(c.bots,before);
  state.flyMode=true;
  promptButton(body,'+10 TACTICAL BOTS').click();
  assert.equal(prompts.at(-1),'Land before spawning bots.');
  promptButton(body,'CLEAR ALL BOTS').click();
  assert.equal(c.bots.length,0);
  c.stop();
  const br=createBRBotSystem({scene:new T.Scene(),groundY:()=>20});
  assert.equal(br.spawnPracticeBots([{x:0,y:20,z:0,yaw:0}]),0);
  br.spawnMatchBots(29,17,{halfX:242,halfZ:169,waterY:19},true);
  assert.ok(br.bots.every(b=>b.aboard&&b.skydiving&&b.vy===-10&&b.landingY===20&&b.practiceFloor===undefined));
  br.clear();
});
