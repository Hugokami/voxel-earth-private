import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripRetiredModeLinks} from './js/launcher.js';
import {career,installCareer} from './js/career.js';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const key='ve_challenges_v1';
const retired=['courier','courier-run','courier-van','hunt','landmark-hunt','landmark-haunt'];

test('retired URL entries fall back without discarding unrelated state or supported URLs',()=>{
  for(const alias of retired)for(const param of ['event','world','launch']){
    const url=new URL('https://game.invalid/?'+param+'='+alias+'&graphics=native#worlds');
    assert.equal(stripRetiredModeLinks(url),true);
    assert.equal(url.searchParams.has(param),false);
    assert.equal(url.searchParams.get('graphics'),'native');
    assert.equal(url.hash,'#worlds');
    assert.equal(stripRetiredModeLinks(url),false);
  }
  for(const query of ['world=survival&launch=survival&slot=frontier','world=city&launch=creative&slot=build',
    'event=island','event=circuits','event=arena','legacy=1']){
    const url=new URL('https://game.invalid/?'+query);
    assert.equal(stripRetiredModeLinks(url),false);
    assert.equal(url.search.slice(1),query);
  }
});

test('live markup and runtime expose only the four remaining launch cards, plus My Worlds',()=>{
  const html=read('./index.html'),main=read('./js/main.js'),launcher=read('./js/launcher.js'),css=read('./launcher.css');
  const nav=html.match(/<nav class="world-strip"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/<[a-z]+[^>]*id="([^"]+)"/g)].map(x=>x[1]),
    ['btn-start','btn-start-racing','btn-start-creative','car-arena-launch']);
  for(const name of ['worlds-open','career','garage-modal'])assert.ok(html.includes('id="'+name+'"'));
  assert.doesNotMatch(html,/id="(?:btn-start-courier|btn-start-hunt|neighborhood-|courier-job)/);
  assert.doesNotMatch(main,/neighborhood|launchNeighborhood|chooseNeighborhoodRoute/i);
  assert.match(main,/new URL\(location.href\);\s*if\(stripRetiredModeLinks\(worldUrl\)\)history\.replaceState/);
  assert.match(main,/METROPOLIS OPEN WORLD/);
  assert.match(launcher,/show\(Object\.hasOwn\(modes,recent\)\?recent:'br'\)/);
  assert.match(css,/world-strip\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

function walletFixture({owned=true,claimed=true}={}){
  const historical=new Map([
    ['ve_neighborhood_courier','24'],
    ['ve_neighborhood_courier_avenue_fragile_assisted','83'],
    ['ve_neighborhood_hunt','3'],
    ['ve_last_mode','courier']
  ]);
  const data=new Map(historical);
  const saved={credits:7000,career:{migrated:true,
    routeClaims:claimed?{courier:115,hunt:85}:{},
    walletOwned:owned?['meridian','prism']:['prism'],
    walletStyles:owned?{courier:'meridian',trail:'prism'}:{trail:'prism'}}};
  data.set(key,JSON.stringify(saved));
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const el=(tag='div',text='')=>({tag,textContent:text,dataset:{},style:{getPropertyValue(){return '';},setProperty(){}},
    children:[],append(...kids){this.children.push(...kids);},replaceChildren(...kids){this.children=kids;},
    setAttribute(){},addEventListener(){}});
  const panel=el('dialog'),nodes={career:panel,credits:el(),'ch-workshop':el()};
  globalThis.localStorage=storage;
  globalThis.document={createElement:el,getElementById:id=>nodes[id],body:el('body'),
    querySelectorAll:()=>[],dispatchEvent(){}};
  const render=()=>installCareer();
  const current=()=>JSON.parse(storage.getItem(key));
  const flatten=(e)=>[e,...e.children.flatMap(flatten)];
  return {storage,render,current,inspect:()=>flatten(panel),assertLegacy:()=>{
    for(const [k,v] of historical)assert.equal(data.get(k),v);
  }};
}

test('already earned route data, Credits and equipped compass survive retirement without new sales',()=>{
  const old=walletFixture();old.render();
  assert.equal(old.current().credits,7000);
  assert.deepEqual(old.current().career.routeClaims,{courier:115,hunt:85});
  assert.deepEqual(old.current().career.walletOwned,['meridian','prism']);
  assert.deepEqual(old.current().career.walletStyles,{courier:'meridian',trail:'prism'});
  assert.equal(career(old.storage).orderWalletItem('meridian',0),false);
  const items=old.inspect();
  assert.ok(items.some(node=>node.textContent==='Meridian Compass'));
  assert.ok(items.some(node=>node.textContent==='Retired route gear. Kept in your collection.'));
  assert.ok(items.some(node=>node.dataset.walletItem==='prism'));
  assert.equal(items.some(node=>node.dataset.walletItem==='meridian'),false);
  assert.equal(items.some(node=>node.textContent?.includes('Neighborhood routes:')),false);
  old.assertLegacy();
});

test('historical unclaimed wallet rewards receive one preserved migration, not an active new sale',()=>{
  const old=walletFixture({owned:false,claimed:false});
  old.render();
  assert.equal(old.current().credits,7200);
  old.render();
  assert.equal(old.current().credits,7200);
  assert.equal(career(old.storage).orderWalletItem('meridian',3500),false);
  assert.equal(old.inspect().some(node=>node.textContent==='Meridian Compass'),false);
  old.assertLegacy();
});
