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

function bounds(width,height,tap,fire,gap,stick,base,quick,handed){
  const row=tap+gap,inner=fire+gap,full=2*row+fire,clear=5;
  const quickInner=fire+clear,optional=Math.max(inner+row,quickInner+quick+clear);
  const scopeY=Math.max(2*row,row+quick+clear),phonePortrait=height>width&&width<=780;
  const slideX=!phonePortrait?0:width<=350?inner:inner+quick+clear;
  const slideY=!phonePortrait?Math.min(0,row-quick-clear):width<=350?scopeY+quick+clear:row+tap+clear;
  const coords=[
    ['jump',0,full-tap,quick],['fire',0,row,fire],['slide',slideX,slideY,quick],
    ['aim',inner,scopeY,quick],['reload',quickInner,row,quick],['door',inner,0,tap],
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
function separate(a,b,gap=0){
  return a.right+gap<=b.left||b.right+gap<=a.left||a.bottom+gap<=b.top||b.bottom+gap<=a.top;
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
  assert.match(css,/--br-touch-quick:52px;[\s\S]{0,40}--br-touch-clear:5px;/);
  assert.match(css,/max-width:350px[\s\S]{0,150}--br-touch-quick:50px;/);
  assert.match(css,/@media \(pointer:coarse\) and \(orientation:portrait\) and \(max-width:780px\)[\s\S]*?--br-action-x:var\(--br-touch-slide-x\);\s*--br-action-y:var\(--br-touch-slide-y\);/);
  assert.match(css,/:is\(#t-scope,#t-up,#t-reload,#t-slide\) \{[\s\S]*?width:var\(--br-touch-quick\)!important;/);
  assert.match(css,/--br-touch-jetpack:max\(var\(--br-touch-optional\),calc\(var\(--br-touch-quick-inner\) \+ var\(--br-touch-quick\) \+ var\(--br-touch-clear\)\)\)/);
  assert.match(css,/#t-atk \{\s*--br-action-y:var\(--br-touch-row\);\s*width:var\(--br-touch-fire\)!important;/);
  assert.match(source,/:is\(#t-scope,#t-up,#t-reload,#t-slide\)::after\{inset:3px;/);
  assert.match(source,/:is\(#t-scope,#t-up,#t-reload,#t-slide\) svg\{width:21px!important;height:21px!important/);
  const cases=[
    [812,375,46,64,6,94,15,52],[390,844,48,66,7,110,112,52],[320,568,46,64,6,96,112,50]
  ];
  for(const layout of cases)for(const handed of [false,true]){
    const [w,h,tap,fire,gap,stick,floor,quick]=layout;
    const all=bounds(...layout,handed);
    const map={left:8,right:104,top:6,bottom:98},center={left:w/2-14,right:w/2+14,top:h/2-14,bottom:h/2+14};
    for(const a of all){
      const lowEdge=h-floor+(a.id==='slide'?5:0);
      assert.ok(a.size>=44&&a.left>=0&&a.top>=0&&a.right<=w&&a.bottom<=lowEdge&&a.bottom<=h-8,a.id+' outside '+w);
      for(const b of all)if(a!==b)assert.ok(separate(a,b,5),a.id+' gap to '+b.id+' is below 5px at '+w);
      if(a.id!=='joystick')assert.ok(separate(a,map,5)&&separate(a,center,5),a.id+' intersects map or sightline at '+w);
    }
    const fireRect=all.find(r=>r.id==='fire');
    const originalFireLeft=handed?18:w-18-fire;
    assert.deepEqual([fireRect.left,fireRect.bottom,fireRect.size],[originalFireLeft,h-floor-tap-gap,fire]);
    for(const id of ['aim','jump','reload','slide'])assert.equal(all.find(r=>r.id===id).size,quick);
    if(h>w){
      const slide=all.find(r=>r.id==='slide'),scope=all.find(r=>r.id==='aim'),jet=all.find(r=>r.id==='jetpack');
      // Reserve a tall, deliberately conservative shelf band, not merely its painted glyphs.
      const shelf={left:0,right:w,top:h-135,bottom:h};
      assert.ok(separate(slide,shelf,5),'portrait Slide enters the weapon shelf at '+w);
      if(w<=350)assert.equal(scope.top-slide.bottom,5,'narrow phone uses the top of the Scope column');
      else assert.equal(jet.top-slide.bottom,5,'ordinary portrait uses the free bay above Jetpack');
    }
  }
});
