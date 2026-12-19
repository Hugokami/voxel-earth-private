import {remember} from './field-log.js';
import { B, BUILD_CATALOG } from './world.js';
import {gear,gearRecipe,dressingCost} from './survival-rules.js';

export const RESOURCE_DEFS = {
  wood:      { name: 'Wood Planks', color: '#b48349' },
  stick:     { name: 'Stick', color: '#8c5e35' },
  cobble:    { name: 'Cobblestone', color: '#78716c' },
  coal:      { name: 'Coal', color: '#27272a' },
  iron:      { name: 'Iron Ingot', color: '#cbd5e1' },
  copper:    { name: 'Copper Ingot', color: '#d97706' },
  gold:      { name: 'Gold Ingot', color: '#facc15' },
  diamond:   { name: 'Diamond', color: '#22d3ee' },
  redstone:  { name: 'Redstone Dust', color: '#ef4444' },
  lapis:     { name: 'Lapis Lazuli', color: '#2563eb' },
  emerald:   { name: 'Emerald', color: '#10b981' },
  gunpowder: { name: 'Gunpowder', color: '#52525b' },
  glass:     { name: 'Glass', color: '#93c5fd' },
  slime:     { name: 'Slimeball', color: '#84cc16' },
  starstone: {name:'Starstone',color:'#fb8446'},
  aether: {name:'Aether crystal',color:'#75e4ff'},
  spore: {name:'Moon spores',color:'#d691f2'},
  pearl: {name:'Abyss pearl',color:'#acd9d6'},
  voidstone: {name:'Voidstone',color:'#9654d1'},
  grain:     { name: 'Rye', color:'#d69d35' },
  berry:     { name: 'Sunberry', color:'#d4495d' },
  honey:     { name: 'Honey', color:'#edad31' },
  sand:      { name: 'Sand', color:'#eed598' },
  steel:     { name: 'Steel', color:'#92a6bd' },
  meals:     { name: 'Camp meals', color:'#ed8455' },
  scrap:     { name: 'Metal Scrap', color: '#b49f85' }
};

export const HARVEST_MAP = {
  [B.OAK_LOG]: ['wood', 2], [B.BIRCH_LOG]: ['wood', 2], [B.OAK_PLANK]: ['wood', 1],
  [B.SAND]: ['sand', 1], [B.STONE]: ['cobble', 1], [B.COBBLE]: ['cobble', 1], [40]: ['cobble', 1],
  [B.COAL_ORE]: ['coal', 2], [B.IRON_ORE]: ['iron', 2], [B.COPPER_ORE]: ['copper', 2],
  [B.GOLD_ORE]: ['gold', 2], [B.DIAMOND_ORE]: ['diamond', 2], [B.DIAMOND_BLK]: ['diamond', 4],
  [B.REDSTONE_ORE]: ['redstone', 4], [B.REDSTONE_BLOCK]: ['redstone', 4],
  [B.LAPIS_ORE]: ['lapis', 3], [B.EMERALD_ORE]: ['emerald', 2],
  [B.GLASS]: ['glass', 1], [B.SLIME]: ['slime', 2], [B.TNT]: ['gunpowder', 2]
};

// Recipes reference the item catalog by display name.
export const CRAFT_RECIPES = [
  { name: 'DIAMOND SWORD', cat: 'weapon', outName: 'DIAMOND SWORD', cost: { diamond: 2, stick: 1 } },
  { name: 'DIAMOND PICKAXE', cat: 'weapon', outName: 'DIAMOND PICKAXE (2X ORE)', cost: { diamond: 3, stick: 2 } },
  { name: 'MINECRAFT BOW', cat: 'weapon', outName: 'MINECRAFT BOW', cost: { stick: 3, slime: 1 } },
  { name: 'GOLDEN APPLE', cat: 'weapon', outName: 'GOLDEN APPLE (+50 HP)', cost: { gold: 3, wood: 1 } },
  { name: 'ENDER PEARL', cat: 'weapon', outName: 'ENDER PEARL (TELEPORT)', cost: { emerald: 1, lapis: 2 } },
  { name: 'M4A1 ASSAULT RIFLE', cat: 'weapon', outName: 'M4A1 ASSAULT RIFLE', cost: { iron: 4, gunpowder: 2 } },
  { name: 'AWP SNIPER (8X SCOPE)', cat: 'weapon', outName: 'AWP SNIPER (8X SCOPE)', cost: { iron: 4, glass: 2, diamond: 1 } },
  { name: 'TACTICAL SHOTGUN', cat: 'weapon', outName: 'TACTICAL SHOTGUN', cost: { iron: 3, wood: 2, gunpowder: 1 } },
  { name: 'RPG ROCKET LAUNCHER', cat: 'weapon', outName: 'RPG ROCKET LAUNCHER', cost: { iron: 4, gunpowder: 3, redstone: 2 } },
  { name: 'REDSTONE WRENCH', cat: 'redstone', outName: 'REDSTONE WRENCH', cost: { copper: 2, redstone: 1 } },
  { name: 'REDSTONE DUST', cat: 'redstone', outName: 'REDSTONE DUST', cost: { redstone: 1 } },
  { name: 'REDSTONE TORCH', cat: 'redstone', outName: 'REDSTONE TORCH', cost: { redstone: 1, stick: 1 } },
  { name: 'REDSTONE BLOCK', cat: 'redstone', outName: 'REDSTONE BLOCK', cost: { redstone: 4 } },
  { name: 'LEVER', cat: 'redstone', outName: 'LEVER (R-CLICK TOGGLE)', cost: { stick: 1, cobble: 1 } },
  { name: 'STONE BUTTON', cat: 'redstone', outName: 'STONE BUTTON', cost: { cobble: 1 } },
  { name: 'PRESSURE PLATE', cat: 'redstone', outName: 'PRESSURE PLATE', cost: { cobble: 2 } },
  { name: 'REDSTONE REPEATER', cat: 'redstone', outName: 'REDSTONE REPEATER', cost: { redstone: 2, cobble: 3 } },
  { name: 'OBSERVER', cat: 'redstone', outName: 'OBSERVER', cost: { cobble: 4, redstone: 2 } },
  { name: 'REDSTONE LAMP', cat: 'redstone', outName: 'REDSTONE LAMP', cost: { redstone: 4, glass: 1 } },
  { name: 'PISTON', cat: 'redstone', outName: 'LIFT PISTON (USE TO PULSE)', cost: { wood: 3, cobble: 2, iron: 1, redstone: 1 } },
  { name: 'STICKY PISTON', cat: 'redstone', outName: 'STICKY PISTON', cost: { slime: 1, wood: 2, iron: 1, redstone: 1 } },
  { name: 'DISPENSER', cat: 'redstone', outName: 'DISPENSER', cost: { cobble: 4, redstone: 1, stick: 1 } },
  { name: 'NOTE BLOCK', cat: 'redstone', outName: 'NOTE BLOCK (R-CLICK TUNE)', cost: { wood: 4, redstone: 1 } },
  { name: 'TARGET BLOCK', cat: 'redstone', outName: 'TARGET BLOCK', cost: { redstone: 4, wood: 1 } },
  { name: 'TNT', cat: 'redstone', outName: 'TNT (Z TO IGNITE)', cost: { gunpowder: 3, cobble: 2 } },
  { name: 'LOOT CHEST', cat: 'block', outName: 'LOOT CHEST', cost: { wood: 4 } },
  { name: 'CRAFTING TABLE', cat: 'block', outName: 'CRAFTING TABLE', cost: { wood: 4 } },
  { name: 'TORCH', cat: 'block', outName: 'TORCH (WARM LIGHT)', cost: { coal: 1, stick: 1 } },
  { name: 'OAK FENCE', cat: 'block', outName: 'OAK FENCE', cost: { wood: 2, stick: 2 } },
  { name: 'LADDER', cat: 'block', outName: 'CLIMBABLE LADDER', cost: { stick: 3 } },
  { name: 'DIAMOND BLOCK', cat: 'block', outName: 'DIAMOND BLOCK', cost: { diamond: 4 } }
];

const fieldRecipes=[
  {name:'Steel Beams',cat:'block',outName:'SKYSCRAPER STEEL',cost:{steel:1},quantity:4,survivalOnly:true,description:'Use an advanced furnace to alloy iron with coal.'},
  {name:'Cedar Bed',cat:'block',outName:'CEDAR BED',cost:{wood:3,stick:3},survivalOnly:true,description:'Set your home and sleep until morning when safe.'},
  {name:'Sleeping Bag',cat:'block',outName:'SLEEPING BAG',cost:{stick:2,wood:1},survivalOnly:true,description:'Set a temporary checkpoint for one respawn.'},
  {name:'Wooden Sword',cat:'weapon',outName:'WOODEN SWORD',cost:{wood:2,stick:1},survivalOnly:true},
  {name:'Stone Pickaxe',cat:'weapon',outName:'STONE PICKAXE',cost:{cobble:3,stick:2},survivalOnly:true},
  {name:'Oak Planks',cat:'block',outName:'OAK PLANKS',cost:{wood:1},quantity:1,survivalOnly:true,description:'Use a plank from your materials as a building block.'},
  {name:'Cobblestone',cat:'block',outName:'COBBLESTONE',cost:{cobble:1},survivalOnly:true},
  {name:'Field Dressing',cat:'gear',kind:'dressing',cost:dressingCost,description:'Carry a dressing to heal on the trail.'},
  ...Object.entries(gear).map(([id,data])=>({name:data.name,cat:'gear',kind:'upgrade',id})),
  {name:'Cut Sticks',cat:'materials',kind:'material',cost:{wood:2},out:['stick',4],description:'Stack two planks vertically to make four sticks.'},
  ...[['starstone','steel',2],['aether','diamond',1],['spore','slime',4],['pearl','emerald',2],['voidstone','gold',4]].map(([input,output,n])=>({
    name:'Refine '+RESOURCE_DEFS[input].name,cat:'materials',kind:'material',survivalOnly:true,
    cost:{[input]:1},out:[output,n],description:'Convert one shrine offering into '+n+' × '+RESOURCE_DEFS[output].name+'.'
  })),
  {name:'Refine Salvage',cat:'materials',kind:'material',cost:{scrap:3,coal:1},out:['iron',2],description:'Refine scrap from field enemies into two iron ingots.'}
];
CRAFT_RECIPES.push(...fieldRecipes);

const patterns={
  'Cedar Bed':[['wood','wood','wood'],['stick','stick','stick']],
  'Sleeping Bag':[['stick','stick'],['wood']],
  'DIAMOND SWORD':[['diamond'],['diamond'],['stick']],
  'DIAMOND PICKAXE':[['diamond','diamond','diamond'],[null,'stick'],[null,'stick']],
  'Wooden Sword':[['wood'],['wood'],['stick']],
  'Stone Pickaxe':[['cobble','cobble','cobble'],[null,'stick'],[null,'stick']],
  'CRAFTING TABLE':[['wood','wood'],['wood','wood']],
  'LOOT CHEST':[['wood',null,'wood'],[null,null,null],['wood',null,'wood']],
  'TORCH':[['coal'],['stick']],
  'Cut Sticks':[['wood'],['wood']]
};

export function recipeGrid(recipe,size){
  if(!recipe)return null;
  const pattern=patterns[recipe.name];
  if(pattern){
    if(pattern.length>size||pattern.some(row=>row.length>size))return null;
    return Array.from({length:size*size},(_,i)=>pattern[Math.floor(i/size)]?.[i%size]??null);
  }
  const costs=Object.entries(recipe.cost);
  const units=costs.reduce((total,[,count])=>total+count,0);
  const items=units>9&&size===3?costs.map(([key,count])=>count>1?key+':'+count:key):
    costs.flatMap(([key,count])=>Array(count).fill(key));
  if(items.length>size*size)return null;
  return Array.from({length:size*size},(_,i)=>items[i]??null);
}

function trimGrid(slots,size){
  let top=size,left=size,right=-1,bottom=-1;
  slots.forEach((value,i)=>{
    if(!value)return;
    const x=i%size,y=Math.floor(i/size);
    top=Math.min(top,y);left=Math.min(left,x);right=Math.max(right,x);bottom=Math.max(bottom,y);
  });
  return JSON.stringify(Array.from({length:bottom-top+1},(_,y)=>slots.slice((y+top)*size+left,(y+top)*size+right+1)));
}

export function gridMatches(recipe,slots,size){
  const layout=recipeGrid(recipe,size);
  return Boolean(layout)&&trimGrid(layout,size)===trimGrid(slots,size);
}

export class CraftingAndLoot {
  constructor(onEquipCatalogIdx, showPrompt, onResourcesChanged = () => {}, fieldData = () => null) {
    this.onResourcesChanged = onResourcesChanged;
    this.fieldData=fieldData;this.survival=false;
    this.onEquipCatalogIdx = onEquipCatalogIdx;
    this.showPrompt = showPrompt;
    this.bag = {
      wood: 12, stick: 8, cobble: 16, coal: 6, iron: 8, copper: 4, gold: 4,
      diamond: 4, redstone: 16, lapis: 4, emerald: 2, gunpowder: 8, glass: 6, slime: 4, scrap:0,starstone:0,aether:0,spore:0,pearl:0,voidstone:0,grain:0,honey:0,berry:0,sand:0,steel:0,meals:0
    };
    this.claims=new Map();
    this.openedChests = new Map(); // "x,y,z" -> [{ res, qty, catalogName }]
    this.freeCraft = true; // Creative Craft ON by default (toggleable to Survival Craft!)
    this.selectedRecipeIdx = 0;
  }

  addResource(resKey, qty = 1) {
    if (!RESOURCE_DEFS[resKey]) return;
    this.bag[resKey] = Math.max(0,(this.bag[resKey] || 0) + qty);
    this.onResourcesChanged();
  }

  harvestBlock(id) {
    const drop = HARVEST_MAP[id];
    if (!drop) return null;
    this.addResource(drop[0], drop[1]);
    return { key: drop[0], name: RESOURCE_DEFS[drop[0]].name, qty: drop[1], total: this.bag[drop[0]] };
  }

  canAfford(cost, allowFree=true){
    return allowFree&&!this.survival&&this.freeCraft||Object.entries(cost).every(([k,v])=>(this.bag[k]||0)>=v);
  }

  spend(cost, allowFree=false){
    if(!this.canAfford(cost,allowFree))return false;
    if(allowFree&&!this.survival&&this.freeCraft)return true;
    for(const [k,v] of Object.entries(cost))this.bag[k]-=v;
    this.onResourcesChanged();
    return true;
  }

  recipe(index){
    const entry=CRAFT_RECIPES[index];
    if(!entry||entry.survivalOnly&&!this.survival)return null;
    if(entry.kind){
      if(!this.survival)return null;
      const profile=this.fieldData();
      if(entry.out?.[0]==='stick'){
        const qty=4+profile.skills.crafting;
        return {...entry,out:['stick',qty],description:'Stack two planks vertically to make '+qty+' sticks.'};
      }
      if(entry.kind==='upgrade'){
        const upgrade=gearRecipe(profile,entry.id);
        return {...entry,...upgrade,status:upgrade.limit?'Max tier':upgrade.locked};
      }
      if(entry.kind==='dressing'&&profile.dressings>=99)return {...entry,status:'Dressing pouch full'};
      return entry;
    }
    const catIdx=BUILD_CATALOG.findIndex(b=>b.name===entry.outName);
    const apple=entry.outName==='GOLDEN APPLE (+50 HP)';
    return {...entry,catIdx,apple,
      status:catIdx<0?'Item unavailable':apple&&this.survival&&this.fieldData().apples>=99?'Apple pouch full':''};
  }

  craftLimit(rec){
    if(!rec||rec.status)return 0;
    if(!this.survival&&this.freeCraft)return 1;
    const available=Math.min(...Object.entries(rec.cost).map(([k,n])=>Math.floor((this.bag[k]||0)/n)));
    if(!this.survival||rec.kind==='upgrade')return Math.min(1,available);
    const profile=this.fieldData();
    let room;
    if(rec.apple)room=99-profile.apples;
    else if(rec.kind==='dressing')room=99-profile.dressings;
    else if(rec.kind==='material')room=Math.floor((999-(this.bag[rec.out[0]]||0))/rec.out[1]);
    else room=Math.floor((999-(this.itemCount?.(rec.catIdx)??0))/(rec.quantity??1));
    return Math.max(0,Math.min(available,room));
  }

  craft(index,count=1){
    const rec=this.recipe(index),profile=this.fieldData();
    if(!Number.isInteger(count)||count<1||count>this.craftLimit(rec))return false;
    const cost=Object.fromEntries(Object.entries(rec.cost).map(([k,n])=>[k,n*count]));
    if(!this.canAfford(cost))return false;
    if(this.survival||!this.freeCraft)for(const [k,n] of Object.entries(cost))this.bag[k]-=n;
    if(rec.kind==='upgrade')profile.gear[rec.id]++;
    else if(rec.kind==='dressing')profile.dressings+=count;
    else if(rec.kind==='material')this.bag[rec.out[0]]+=rec.out[1]*count;
    else if(rec.apple&&this.survival)profile.apples+=count;
    else this.onEquipCatalogIdx(rec.catIdx,(rec.quantity??1)*count);
    this.onResourcesChanged();
    if(this.survival)remember(profile.log,'recipes',CRAFT_RECIPES[index].name);
    this.showPrompt('Crafted '+rec.name+(count>1?' × '+count:''),1.8);
    return true;
  }

  loadClaims(saved){
    for(const [key,mask] of Object.entries(saved??{}).slice(0,4096)){
      if(/^-?\d+,-?\d+,-?\d+$/.test(key)&&Number.isInteger(mask)&&mask>0&&mask<16)this.claims.set(key,mask);
    }
  }
  takeChestItem(x,y,z,index){
    const key=[x,y,z].join(','),item=this.getChestLoot(x,y,z)[index];
    if(!item||item.taken)return null;
    item.taken=true;this.claims.set(key,(this.claims.get(key)||0)|(1<<index));
    this.onResourcesChanged();
    return item;
  }
  getChestLoot(x, y, z) {
    const k = `${x},${y},${z}`;
    if (this.openedChests.has(k)) return this.openedChests.get(k);
    const seed = Math.abs(Math.imul(x * 73 + y * 19, z * 41 + 13)) % 10000;
    if(this.survival){
      const supplies=this.siteLoot?.(x,y,z)??[{res:'wood',qty:3},{res:'stick',qty:2},{res:'coal',qty:2},{res:'cobble',qty:4}];
      const items=supplies.map((item,i)=>({...item,taken:Boolean((this.claims.get(k)||0)&(1<<i))}));
      this.openedChests.set(k,items);
      return items;
    }
    const pool = [
      { res: 'diamond', qty: 2 + (seed % 4) },
      { res: 'redstone', qty: 6 + (seed % 10) },
      { res: 'iron', qty: 4 + (seed % 6) },
      { res: 'gold', qty: 2 + (seed % 5) },
      { res: 'emerald', qty: 1 + (seed % 3) },
      { res: 'gunpowder', qty: 3 + (seed % 5) },
      { res: 'slime', qty: 2 + (seed % 3) },
      { catalogName: 'RPG ROCKET LAUNCHER' },
      { catalogName: 'STICKY PISTON' },
      { catalogName: 'REDSTONE LAMP' },
      { catalogName: 'TNT (Z TO IGNITE)' },
      { catalogName: 'DIAMOND BLOCK' }
    ];
    const items = [];
    for (let i = 0; i < 4; i++) items.push({ ...pool[(seed + i * 3) % pool.length], taken:Boolean((this.claims.get(k)||0)&(1<<i)) });
    this.openedChests.set(k, items);
    return items;
  }
}
