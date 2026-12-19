// The bag, pouches and catalog remain authoritative. A saved layout can
// partition available stock but can never create items or delete surplus.
export const size=27,limit=64;
export function layout(stock,saved,extra=0){
  const left=new Map(stock);
  const slots=Array.from({length:size+extra},(_,i)=>{
    const row=saved?.slots?.[i];
    if(!row||!Number.isSafeInteger(row.qty)||row.qty<=0)return null;
    const qty=Math.min(left.get(row.key)||0,row.qty,limit);
    if(!qty)return null;
    left.set(row.key,left.get(row.key)-qty);
    return {key:row.key,qty};
  });
  const overflow=[];
  for(const [key,total] of left){
    let n=total;
    if(!Number.isSafeInteger(n)||n<1)continue;
    for(const row of slots){
      if(row?.key!==key)continue;
      const add=Math.min(n,limit-row.qty);n-=add;row.qty+=add;
    }
    while(n>0){
      const index=slots.indexOf(null);
      if(index<0){overflow.push({key,qty:n});break;}
      const qty=Math.min(limit,n);slots[index]={key,qty};n-=qty;
    }
  }
  const favorites=[...new Set((Array.isArray(saved?.favorites)?saved.favorites:[]).filter(k=>typeof k==='string'&&k.length<=140))].slice(0,256);
  return {slots,overflow,favorites};
}
export function move(pack,from,to,split=false){
  if(![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<pack.slots.length)||from===to)return false;
  const a=pack.slots[from],b=pack.slots[to];
  if(!a||split&&(a.qty<2||b&&b.key!==a.key))return false;
  if(b&&a.key!==b.key){
    [pack.slots[from],pack.slots[to]]=[b,a];return true;
  }
  const qty=Math.min(split?Math.floor(a.qty/2):a.qty,limit-(b?.qty||0));
  if(!qty)return false;
  pack.slots[to]={key:a.key,qty:(b?.qty||0)+qty};
  a.qty-=qty;
  if(!a.qty)pack.slots[from]=null;
  return true;
}
