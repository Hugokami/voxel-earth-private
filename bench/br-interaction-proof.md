# Battle Royale interaction proof (local clean bench only)

Enable the exclusive local clean dispatch with `VOXEL_BR_INTERACTION_PROOF=1` and
`VOXEL_VERIFIED_COPY` set to the exact staged runtime, then run
`node bench/run.mjs clean desktop` (or `clean touch`). This refuses any preview
URL and other mode injectors. Original /js/main.js and even the served index bytes
are checked against the checkout manifest before the local probe is appended.

1. Actual Battle Royale launcher → Oldvale. In the transport plane, run
   `verifyBrEntryInPlane`; native jump/drop still works. If doing a two-stage manual
   descent, also check hidden through the skydive DOM state before opening the chute.
2. Once phase is combat, run `verifyBrVehicleEntry`. A fixture anchors once near an
   isolated authored car with a validated dry corridor. Native walk away and back,
   native keyboard E or actual emulated touch button to board and exit; a deliberate
   temporary invalidation checks a destroyed vehicle cannot offer Enter. Checks named
   action, visible and hit-testable 44px touch target, duplicated legacy Enter label,
   away, pause, and seated exclusions. The game’s prior horizontal/vertical eligibility
   remains the contract, not a new boarding raycast. A future targeted cutoff can
   compare two clear sites on either side of sqrt(28) distance for a managed vehicle.
3. Run `verifyBrDoorApproach` on the actual Oldvale packed south depot. It establishes
   a real solid-voxel ray from a plausible near jamb, then samples both closed leaves.
   Native short walk must open the centered door *before* the old 0.55m occupancy rule.
   Sample the actual instanced leaves throughout, not only a text flip. Close with E
   or the actual door button; it must stay closed while nearby, rearm when walking
   away, and reopen on a fresh approach. Once integrated and calibrated, add a parked
   car scenario using a legitimately boarded vehicle next to a fresh, closed doorway;
   the hidden mesh is not proof the door stayed closed, so compare its panel matrices
   before/after or recheck after dismounting safely outside the approach zone.
4. Reload real launcher and choose Creative → Oldvale. Run
   `verifyCreativeDoorManualOnly` at the same depot: no approach-open or BR Enter,
   manual action still works. From a fresh real launcher start a normal Racing session
   and run `verifyRacingBrInteractionAbsent`. No root or live state changes are needed.
5. Serialize desktop and emulated landscape touch on the verified integrated stage.
   A portrait screenshot can check other controls are not overlapped. The test-only
   starting positions and invalidation are labeled fixtures, not natural travel.
   Do not accept a missing actor, absent floor, missing/zero calibrated panel
   geometry, inaccessible button, or missing real blocked voxel as success.

The exact runtime selector and depot anchor are recorded in the module. On a different
stage or map verify the game still exposes `br-vehicle-entry` and the native door action.
The closed mesh has two visible panel leaves; out of mode it may *hide* without changing
state. Capture screenshots after state checks, not as proof of a DOM click. Keyboard and
touch events must enter through CDP, not page `.click()`.
