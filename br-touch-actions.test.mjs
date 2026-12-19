import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('./tactical-ui.css',import.meta.url),'utf8');
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const start=source.indexOf('/* BR touch foot controls:');
const end=source.indexOf('/* On phones the status shelf',start);
const css=source.slice(start,end);
const variables=Object.fromEntries([...css.matchAll(/(--br-touch-(?:tap|fire|gap)):([0-9]+)px/g)]
  .slice(0,3).map(([,name,value])=>[name,+value]));

function bounds(width,height,tap,fire,gap,stick,base,handed){
  const row=tap+gap,inner=fire+gap,optional=inner+row,full=2*row+fire;
  const coords=[
    ['jump',0,full-tap,tap],['fire',0,row,fire],['slide',0,0,tap],
    ['aim',inner,2*row,tap],['reload',inner,row,tap],['door',inner,0,tap],
    ['jetpack',optional,row,tap]
  ];
  const anchor=18;
  return coords.map(([id,inset,bottom,size])=>{
    const left=handed?anchor+inset:width-anchor-inset-size;
    const top=height-base-bottom-size;
    return {id,left,top,right:left+size,bottom:top+size,size};
  }).concat({id:'joystick',left:handed?width-anchor-stick:anchor,
    right:handed?width-anchor:anchor+stick,top:height-base-stick,bottom:height-base,size:stick});
}
function separate(a,b){
  return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;
}

test('BR touch action redesign is coarse-only, foot-only, preserves existing IDs and mode visibility',()=>{
  assert.ok(start>=0&&end>start);
  assert.match(css,/@media \(pointer:coarse\)/);
  assert.match(css,/body\.mode-br:not\(\.in-vehicle\) #touch-actions button\.t-btn/);
  assert.match(css,/body\.mode-br\.pref-left:not\(\.in-vehicle\) #touch-actions button\.t-btn \{[\s\S]*?left:var\(--br-action-x,0px\)!important;/);
  assert.doesNotMatch(css,/display\s*:\s*(none|flex)!important/);
  assert.doesNotMatch(css,/#minimap|#br-vehicle-entry|mode-race|mode-creative/);
  assert.match(source,/body\.mode-br\.br-skydiving #touch-actions,[\s\S]*?display:none!important/);
  for(const id of ['t-atk','t-scope','t-up','t-slide','t-reload','t-act','t-jetpack','touch-joy']){
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1,id);
  }
});
test('landscape, portrait and narrow portrait fit all optional states with either hand',()=>{
  assert.deepEqual(variables,{'--br-touch-tap':46,'--br-touch-fire':64,'--br-touch-gap':6});
  assert.match(css,/--br-touch-floor:calc\(112px \+ env\(safe-area-inset-bottom\)\);[\s\S]{0,90}--br-touch-tap:48px;[\s\S]{0,45}--br-touch-fire:66px;[\s\S]{0,45}--br-touch-gap:7px;/);
  assert.match(css,/max-width:350px[\s\S]{0,140}--br-touch-stick:96px;/);
  const cases=[
    [812,375,46,64,6,94,15],[390,844,48,66,7,110,112],[320,568,46,64,6,96,112]
  ];
  for(const layout of cases)for(const handed of [false,true]){
    const [w,h,,, , ,floor]=layout;
    const all=bounds(...layout,handed);
    for(const a of all){
      assert.ok(a.size>=44&&a.left>=0&&a.top>=0&&a.right<=w&&a.bottom<=h-floor,a.id+' outside '+w);
      for(const b of all)if(a!==b)assert.ok(separate(a,b),a.id+' intersects '+b.id+' at '+w);
    }
  }
});
