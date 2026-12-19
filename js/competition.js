// cp is the next gate. Zero denotes the finish stretch, after all intermediate gates.
export const placement=(won,remaining)=>won?1:Math.min(30,remaining+1);
export const progress=(lap,cp,count,distance)=>(lap*count+(cp||count)-1)*10000-Math.min(9999,distance);
export function crossedLine(previous,current,start){
  if(!previous)return false;
  const side=p=>(p.x-start.pos.x)*start.tan.x+(p.z-start.pos.z)*start.tan.z;
  return side(previous)<0&&side(current)>=0&&Math.hypot(current.x-start.pos.x,current.z-start.pos.z)<24;
}
export const blocked=()=>document.hidden||!!document.querySelector(
  '#quick-pause-modal.open,#br-map-modal.open,#garage-modal.open,#race-select-modal.open,#race-result-modal.open,#br-result-modal.open,.settings-sheet[open],#career[open]'
)||document.getElementById('music-modal')?.style.display==='flex';
