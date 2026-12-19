import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {brVehicleEntryLabel,canOfferBrVehicle,createBrVehicleEntry} from './js/br-vehicle-entry.js';

const main=readFileSync(new URL('js/main.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const runtime=readFileSync(new URL('js/br-match.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const html=readFileSync(new URL('index.html',import.meta.url),'utf8');
const style=readFileSync(new URL('tactical-ui.css',import.meta.url),'utf8');
const span=(source,first,after)=>{
  const start=source.indexOf(first),end=source.indexOf(after,start);
  assert.ok(start>=0&&end>start,first);
  return source.slice(start,end);
};
function control(){
  const events=new Map(),label={textContent:''},key={textContent:'',hidden:true};
  const button={hidden:true,querySelector:s=>s==='kbd'?key:label,
    addEventListener:(name,fn)=>events.set(name,fn)};
  const event=(type='touch')=>({pointerType:type,defaultWasPrevented:false,stopped:false,
    preventDefault(){this.defaultWasPrevented=true;},stopPropagation(){this.stopped=true;}});
  return {button,label,key,event,events};
}
const v=(type,x,y=20,z=0,name)=>({type,name,pos:{x,y,z},mesh:{visible:true},destroyed:false});

test('BR interaction state only allows active combat on foot, with names that fall back gracefully',()=>{
  const match={active:true,phase:'combat'},state={started:true,loading:false,invOpen:false,mode:'foot'};
  assert.equal(canOfferBrVehicle(match,state),true);
  for(const phase of ['idle','plane','skydive','ended'])assert.equal(canOfferBrVehicle({active:true,phase},state),false);
  assert.equal(canOfferBrVehicle({active:false,phase:'combat'},state),false);
  for(const change of [{mode:'car'},{mode:'plane'},{mode:'heli'},{mode:'tank'},{loading:true},{started:false},{invOpen:true}]){
    assert.equal(canOfferBrVehicle(match,{...state,...change}),false);
  }
  assert.equal(brVehicleEntryLabel({type:'heli',name:' '}),'Enter helicopter');
  assert.equal(brVehicleEntryLabel({type:'car',name:'  Aventador  '}),'Enter Aventador');
});
test('the button queries at most once per update and rejects a replaced, hidden or out-of-range target',()=>{
  const {button,label,key,events,event}=control();
  const entered=[];
  let target=v('car',0,20,0,'Aventador'),offered=target,allowed=true,checks=0;
  const prompt=createBrVehicleEntry({button,label,key,available:()=>allowed,nearest:()=>{checks++;return target;},
    enter:vehicle=>entered.push(vehicle),readKey:()=>allowed?'E':''});
  prompt.update();
  assert.equal(checks,1);
  assert.equal(button.hidden,false);
  assert.equal(label.textContent,'Enter Aventador');
  assert.equal(key.textContent,'E');
  assert.equal(key.hidden,false);
  const pointer=event();
  events.get('pointerdown')(pointer);
  assert.equal(pointer.stopped,true);
  assert.ok(!entered.length);
  target=v('car',0,20,0,'Other');
  events.get('click')(event());
  assert.equal(button.hidden,true);
  assert.ok(!entered.length);
  prompt.update();
  target=null;
  events.get('click')(event());
  assert.ok(!entered.length);
  target=offered;
  prompt.update();
  allowed=false;
  events.get('click')(event());
  assert.ok(!entered.length);
  allowed=true;
  prompt.update();
  const click=event();
  events.get('click')(click);
  assert.deepEqual(entered,[offered]);
  assert.equal(click.stopped,true);
  assert.equal(click.defaultWasPrevented,true);
  assert.equal(button.hidden,true);
});

test('the actual main bridge uses the existing managed and fallback enter ranges and retains door and pause behavior',()=>{
  const dom=control(),entered=[],state={started:true,loading:false,invOpen:false,mode:'foot',px:0,py:20,pz:0};
  let blockedNow=false,openMenu=false,overlay=false,releases=0,personalAllowed=false,personalChecks=0;
  const car=v('car',5.28,24,0,'Aventador'),tank=v('tank',8,20,0,'Titan'),plane=v('plane',7.49,20,0,'Viper'),heli=v('heli',12,20,0,'Hawk');
  const personalCar=v('car',12,20,0,'Unowned personal car');
  const context=createContext({state,canOfferBrVehicle,createBrVehicleEntry,
    vehicles:{car:personalCar},currentPersonalCarAllowed:()=>{personalChecks++;return personalAllowed;},
    document:{getElementById:id=>id==='br-vehicle-entry'?dom.button:undefined,body:{classList:{contains:()=>openMenu}},querySelector:()=>overlay},
    brMatch:{active:true,phase:'combat'},creativeSandbox:null,riding:false,ruralWorld:false,vehMgr:{vehicles:[car,tank]},vehicleList:[plane,heli,personalCar],
    blocked:()=>blockedNow,doorAction:{hidden:true},IS_MOBILE:false,keyLabel:()=> 'E',
    releaseControls:()=>{releases++;},enterMode:(type,entry)=>{entered.push([type,entry]);state.mode=type;}
  });
  runInContext(span(runtime,'  function findNearestEnterable(','\n\n  function updateLoot'),context);
  runInContext('brMatch.findNearestEnterable=findNearestEnterable;',context);
  runInContext(span(main,'function findNearestVehicle() {','function traceVoxels('),context);
  runInContext('let brVehicleEntry;\n'+span(main,"const vehicleEntryButton=document.getElementById('br-vehicle-entry')","document.getElementById('t-act').addEventListener"),context);
  const update=()=>runInContext('brVehicleEntry.update()',context);
  update();assert.equal(dom.label.textContent,'Enter Aventador','BR field car ignores personal ownership');
  assert.equal(personalChecks,0);
  car.pos.x=5.30;
  update();assert.equal(dom.label.textContent,'Enter Viper','uses the native packed car-radius threshold');
  plane.pos.x=7.5;
  update();assert.equal(dom.button.hidden,true,'exact fallback boundary is outside');
  plane.pos.x=6;plane.mesh.visible=false;
  update();assert.equal(dom.button.hidden,true,'unavailable fallback craft cannot be offered');
  car.pos.x=5.28;car.pos.y=24.01;
  update();assert.equal(dom.button.hidden,true,'different decks are not enterable');
  tank.pos.x=5;
  update();assert.equal(dom.label.textContent,'Enter Titan');
  context.doorAction.hidden=false;
  update();assert.equal(dom.key.hidden,true,'the keyboard hint does not compete with the door action');
  blockedNow=true;
  update();assert.equal(dom.button.hidden,true);
  blockedNow=false;openMenu=true;
  update();assert.equal(dom.button.hidden,true);
  openMenu=false;overlay=true;
  update();assert.equal(dom.button.hidden,true);
  overlay=false;context.IS_MOBILE=true;
  update();assert.equal(dom.key.hidden,true);
  dom.events.get('click')(dom.event());
  assert.equal(releases,1);
  assert.deepEqual(entered,[['tank',tank]]);
  update();assert.equal(dom.button.hidden,true,'already seated');
  state.mode='foot';context.brMatch.phase='plane';
  update();assert.equal(dom.button.hidden,true,'still in a drop plane');
  context.brMatch.phase='combat';context.brMatch.active=false;
  update();assert.equal(dom.button.hidden,true,'started another mode');
  assert.equal(personalChecks,0,'BR field and native fallback did not consult personal ownership');
  personalCar.pos.x=3;
  assert.equal(runInContext('findNearestVehicle()',context),null,'locked personal car is not offered outside BR');
  assert.equal(personalChecks,1);
  personalAllowed=true;
  assert.equal(runInContext('findNearestVehicle()',context),personalCar,'owned personal car keeps normal proximity');
  assert.equal(personalChecks,2);
});

test('the dedicated touch target does not expose the old unconditional BR Enter button',()=>{
  assert.match(html,/<button type="button" id="br-vehicle-entry" hidden>/);
  assert.match(style,/#br-vehicle-entry:not\(\[hidden\]\)\{[^\n]*min-height:46px/);
  assert.match(style,/body\.mode-br:not\(:has\(#door-action:not\(\[hidden\]\)\)\) #t-act\{display:none!important\}/);
  assert.match(style,/body\.mode-br #t-act \.standard-action-label\{display:none\}/);
});
