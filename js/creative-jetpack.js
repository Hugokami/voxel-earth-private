// Quick Creative has a reusable pack with no energy limit. The separate
// Battle Royale pack still uses its own pickup, fuel and cooldown rules.
export function createCreativeJetpack() {
  const state = { equipped:true, active:false, fuel:100, maxFuel:100 };
  let needsRelease=false;
  function suspend() {
    if(state.active)needsRelease=true;
    state.active=false;
  }
  return {
    state,
    reset() {
      state.equipped=true;
      state.active=false;
      state.fuel=state.maxFuel;
      needsRelease=false;
    },
    toggle() {
      suspend();
      state.equipped=!state.equipped;
      return state.equipped;
    },
    suspend,
    thrust(held,allowed) {
      if(!held)needsRelease=false;
      else if(!allowed||!state.equipped)needsRelease=true;
      state.active=Boolean(held&&allowed&&state.equipped&&!needsRelease);
      return state.active;
    }
  };
}
