// The normal car sweep already accepts one-block climbs using the raised
// height. On authored Creative approaches, keep that accepted height until
// the centre reaches it, so next frame's overlap recovery can't undo the move.
export function creativeApronCarStepY(currentY,centerFloor,wheelFloor,blocked,hasLoadedSupport) {
  if(!Number.isFinite(currentY)||!Number.isInteger(centerFloor)||wheelFloor!==centerFloor+1||
    Math.abs(wheelFloor-currentY)>1.05)return null;
  if(!blocked(centerFloor)||blocked(wheelFloor)||!hasLoadedSupport(wheelFloor))return null;
  return wheelFloor;
}
