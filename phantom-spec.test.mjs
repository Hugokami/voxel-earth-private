import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {PHANTOM_SPEC} from './js/phantom-spec.js';
import {vehicleCatalog,canSelectFleetVehicle} from './js/economy-rules.js';
import {carSignature,signatureDriveSpec} from './js/race-signatures.js';

test('Phantom descriptor is a separate model, with stock performance inside the existing Concept X envelope',()=>{
  const {id,name,url,rank,yawOffset,targetLen,topSpeed,accel,steerRate,nitroCap,nitroBoost,nitroBurn}=PHANTOM_SPEC;
  assert.deepEqual([id,name,url,rank,yawOffset,targetLen],['phantom','PHANTOM','assets/models/car_phantom.glb','S+',0,4.9]);
  assert.equal(vehicleCatalog[id].price,500000);
  assert.equal(canSelectFleetVehicle(PHANTOM_SPEC,{}),false);
  assert.ok(topSpeed<=66&&accel<=33&&steerRate<=2.95&&nitroCap<=1.45&&nitroBoost<=76&&nitroBurn>=.21);
  assert.equal(carSignature(id),carSignature('ferrari458'));
  assert.equal(signatureDriveSpec(PHANTOM_SPEC).topSpeed,signatureDriveSpec({id:'ferrari458'}).topSpeed);
  assert.equal(Object.hasOwn(PHANTOM_SPEC,'phase'),false);
});

test('Garage preserves Phantom factory finish and gates spending on a loaded showroom mesh',()=>{
  const showroom=readFileSync(new URL('./js/garage-showroom.js',import.meta.url),'utf8');
  assert.match(showroom,/const modelMissing=flagship&&phantomPreview!=='ready'/);
  assert.match(showroom,/const unaffordable=price==null\|\|price>data\.credits\|\|modelMissing/);
  assert.match(showroom,/node\.isMesh&&\(node\.geometry\?\.attributes\?\.position\?\.count/);
  assert.match(showroom,/spec\.id==='phantom'\)\{phantomPreview='ready';shop\(\);\}/);
});
