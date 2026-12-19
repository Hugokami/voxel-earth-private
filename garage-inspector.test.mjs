import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const source=read('js/garage-showroom.js'), page=read('index.html'), css=read('garage-inspector.css');
const shop=source.slice(source.indexOf('  function shop(){'),source.indexOf('  let appearancePreview'));
function render({owned=false,credits=15000,tab='car',trial=true}={}){
 const node=()=>({dataset:{},children:[],textContent:'',disabled:false,
  setAttribute(){},append(...children){this.children.push(...children);},replaceChildren(){this.children=[];}});
 const row=node(),go=node(),balance=[];
 const ctx=createContext({
  document:{getElementById:id=>id==='gar-shop'?row:go,createElement:node},
  clearGarageTrial(){},renderGarageTrial(id,name){balance.push([id,name]);},
  creativeTrialRoute:()=>trial?{kind:'picker'}:null,
  localStorage:{},career:()=>({load:()=>({credits,career:{tunes:{},kits:{}}})}),
  garTab:tab,garIdx:0,garageCars:[{id:'porsche',name:'Porsche'}],planeFleet:[{id:'jet',name:'Viper'}],
  formatCredits:n=>n.toLocaleString('en-US')+' CR',ownsVehicle:()=>owned,vehiclePrice:()=>15000,
  vehicleTunePrice:()=>2200,planeTunePrices:[7500],paidActionUnlock:0,performance:{now:()=>1000}
 });
 runInContext(shop+'\nshop();',ctx);
 return {row,go,balance};
}
test('real showroom renders distinct ownership, price, balance and free trial availability',()=>{
 const a=render({credits:10000});
 assert.equal(a.row.dataset.offerMode,'locked');
 assert.deepEqual(a.row.children[0].children.map(n=>n.textContent),['Locked · 15,000 CR','Balance: 10,000 CR']);
 assert.equal(a.row.children[2].id,'gar-buy');
 assert.equal(a.row.children[2].disabled,true);
 assert.match(a.row.children[1].textContent,/Need 5,000 CR more/);
 assert.equal(a.go.disabled,true);
 assert.deepEqual(a.balance,[['porsche','Porsche']]);
 const b=render({trial:false});
 assert.doesNotMatch(b.row.children[1].textContent,/Creative/);
 assert.equal(b.row.children[2].disabled,false);
 assert.deepEqual(b.balance,[]);
 const c=render({owned:true});
 assert.equal(c.row.dataset.offerMode,'owned');
 assert.equal(c.row.children[2].id,'gar-order');
 assert.equal(c.go.textContent,'Equip & race');
 assert.equal(c.go.disabled,false);
 assert.deepEqual(c.balance,[]);
 const d=render({tab:'plane'});
 assert.equal(d.row.dataset.offerMode,'plane');
 assert.equal(d.row.children[2].id,'gar-order');
 assert.equal(d.go.disabled,false);
});
test('same visible metric and action IDs, accessible two-column spec block, paint layout, and released CSS',()=>{
 assert.match(page,/class="garage-specs" aria-label="Specifications"/);
 for(const x of ['spd','acc','han','nit'])for(const kind of ['v','b'])assert.match(page,new RegExp('id="gar-'+kind+'-'+x+'"'));
 assert.match(page,/id="gar-select-btn"[\s\S]*id="gar-custom-row"/);
 assert.match(css,/repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:44px/);
 assert.match(css,/\.challenge-picker \.garage-specs \{display:none\}/);
 for(const f of ['index.html','bench/runtime.mjs','bench/vercel-build.mjs'])assert.match(read(f),/garage-inspector\.css/);
});
