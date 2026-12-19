import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from './js/career.js';
import {appearanceOptions,appearanceOption,appearanceSlotAllowed,appearancePaintHex,
  equippedVehicleAppearance,stockAppearance} from './js/vehicle-appearance.js';
import {garageAppearanceModel,renderGarageAppearance} from './js/garage-appearance-controls.js';

const key='ve_challenges_v1';
function account(credits=20000,c={},legacy={}){
  const records=new Map([[key,JSON.stringify({credits,career:{migrated:true,...c}})],...Object.entries(legacy)]);
  let fail=false;
  const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('save refused');records.set(k,v);}};
  return {storage,service:career(storage,()=>0),block:()=>{fail=true;},raw:()=>records.get(key)};
}

test('all eleven nonstock vehicle looks have one-time prices; stock options remain free',()=>{
  const offers=Object.values(appearanceOptions).flat();
  assert.equal(new Set(offers.map(x=>x.id)).size,14);
  assert.equal(offers.filter(x=>x.price>0).length,11);
  for(const id of Object.values(stockAppearance))assert.equal(appearanceOption(id).price,0);
  assert.ok(offers.filter(x=>x.price).every(x=>x.price>=3000&&x.price<=6500));
});

test('one-time migration preserves the last old selected paint/rims/stripe, wallet ownership and the exact balance',()=>{
  const x=account(19643,{vehicleCatalogVersion:2,vehiclesOwned:['porsche911'],vehiclePurchaseIds:['porsche911'],
    fleet:{car:'porsche911',plane:'viper'},vehicleSelected:'porsche911',
    walletOwned:['dockrunner','survey','prism'],walletStyles:{car:'dockrunner',plane:'survey',trail:'prism'},tunes:{porsche911:2}},
    {'ve_car_paint_v1':'violet',ve_rims:'Gold',ve_stripe:'Ivory'});
  assert.equal(equippedVehicleAppearance(x.service.peek().career).paint,'violet');
  assert.equal(JSON.parse(x.raw()).career.vehicleAppearance,undefined,'peek does not commit old preferences');
  const migrated=x.service.load();
  assert.equal(migrated.credits,19643);
  assert.deepEqual(equippedVehicleAppearance(migrated.career,'porsche911'),{paint:'violet',rims:'gold',stripe:'ivory'});
  assert.deepEqual(migrated.career.vehicleAppearance.owned,['violet','gold','ivory']);
  assert.deepEqual(migrated.career.walletStyles,{car:'dockrunner',plane:'survey',trail:'prism'});
  assert.equal(migrated.career.tunes.porsche911,2);
  assert.equal(migrated.career.vehicleSelected,'porsche911');
  assert.deepEqual(migrated.career.vehiclePurchaseIds,['porsche911']);
  x.storage.setItem('ve_car_paint_v1','orange');x.storage.setItem('ve_rims','Graphite');
  assert.deepEqual(x.service.load().career.vehicleAppearance,migrated.career.vehicleAppearance);
  assert.equal(x.service.orderVehicleAppearance('porsche911','violet',0).credits,19643,'old paid-looking selection is not billed');
});

test('buy/equip saves once atomically and stale, unaffordable, unrelated or locked requests cannot charge',()=>{
  const x=account(4200);
  x.service.load();const start=x.raw();
  for(const [car,look,price] of [
    ['porsche911','cobalt',3000],['ferrari458','gold',6000],['ferrari458','cobalt',1],
    ['ferrari458','phantom',500000],['ferrari458','prism',6000],['viper','cobalt',3000],['ferrari458','constructor',0]
  ])assert.equal(x.service.orderVehicleAppearance(car,look,price),false);
  assert.equal(x.raw(),start);
  const first=x.service.orderVehicleAppearance('ferrari458','cobalt',3000);
  assert.equal(first.credits,1200);assert.equal(first.career.vehicleAppearance.equipped.paint,'cobalt');
  assert.equal(x.service.orderVehicleAppearance('ferrari458','cobalt',3000),false,'duplicate old quote rejected');
  assert.equal(x.service.orderVehicleAppearance('ferrari458','crimson',0).credits,1200);
  assert.equal(x.service.orderVehicleAppearance('ferrari458','cobalt',0).credits,1200);
  const ownership=career(x.storage,()=>0).load();
  assert.deepEqual(ownership.career.vehicleAppearance.owned,['cobalt']);
  assert.equal(appearancePaintHex(equippedVehicleAppearance(ownership.career,'ferrari458')),0x2563eb);
  assert.deepEqual(equippedVehicleAppearance(ownership.career,'porsche911'),stockAppearance,'unowned trial uses stock');

  const denied=account(9000);const previous=denied.raw();denied.block();
  assert.throws(()=>denied.service.orderVehicleAppearance('ferrari458','cobalt',3000),/save refused/);
  assert.equal(denied.raw(),previous,'failed save changed neither balance nor selections');
});

test('a purchased finish transfers only to owned eligible cars; Eclipse and Phantom factory choices keep their restrictions',()=>{
  const x=account(24000,{vehicleCatalogVersion:2,vehiclesOwned:['porsche911','eclipse','phantom']});
  const skin=x.service.orderVehicleAppearance('ferrari458','cobalt',3000);
  assert.equal(skin.credits,21000);
  assert.equal(equippedVehicleAppearance(x.service.peek().career,'porsche911').paint,'cobalt');
  assert.equal(x.service.orderVehicleAppearance('eclipse','cobalt',0),false,'Eclipse factory paint locked');
  assert.equal(x.service.orderVehicleAppearance('phantom','gold',6000),false,'Phantom factory-only even if owned');
  assert.equal(x.service.orderVehicleAppearance('eclipse','ivory',4000).credits,17000);
  assert.deepEqual(equippedVehicleAppearance(x.service.peek().career,'eclipse'),{paint:'crimson',rims:'factory',stripe:'ivory'});
  assert.deepEqual(equippedVehicleAppearance(x.service.peek().career,'phantom'),stockAppearance);
  assert.deepEqual(equippedVehicleAppearance(x.service.peek().career,'conceptx'),stockAppearance,'owning edition never unlocks base trial looks');
  assert.equal(appearanceSlotAllowed('eclipse','paint'),false);
});

function nodes(){
  const doc={createElement(type){return {type,ownerDocument:doc,children:[],attributes:{},style:{},
    append(...kids){this.children.push(...kids);},setAttribute(k,v){this.attributes[k]=v;}};}};
  const wrap=doc.createElement('div');
  function find(id,n=wrap){if(n.id===id)return n;for(const c of n.children){const x=find(id,c);if(x)return x;}}
  return {wrap,find};
}
test('actual Garage controls preview without writing and require a separate priced action',()=>{
  const x=account(5000);x.service.load();const before=x.raw();
  const {wrap,find}=nodes();let previewId=null;
  const render=()=>{
    wrap.children.length=0;
    const d=x.service.peek();
    return renderGarageAppearance(wrap,{kit:d.career,vehicleId:'ferrari458',credits:d.credits,previewId,
      onPreview:id=>{previewId=id;},onApply:(opt,price)=>x.service.orderVehicleAppearance('ferrari458',opt.id,price)});
  };
  render();
  const paint=find('gar-appearance-paint');
  assert.ok(paint.children.some(o=>o.value==='cobalt'&&o.textContent.includes('3,000 CR')));
  paint.value='cobalt';paint.onchange();
  assert.equal(x.raw(),before,'preview control did not write');
  const model=render();
  assert.equal(model.look.paint,'cobalt');assert.equal(model.equipped.paint,'crimson');
  const button=find('gar-appearance-apply');
  assert.equal(button.textContent,'Unlock & equip · 3,000 CR');assert.equal(button.disabled,false);
  button.onclick();button.onclick();
  assert.equal(x.service.peek().credits,2000);
  assert.equal(x.service.peek().career.vehicleAppearance.equipped.paint,'cobalt');
  assert.equal(garageAppearanceModel(x.service.peek().career,'ferrari458','gold',2000).affordable,false);
  assert.equal(garageAppearanceModel(x.service.peek().career,'porsche911','gold',2000).active,null);
});

