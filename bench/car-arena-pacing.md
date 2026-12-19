# Car Arena frame-pacing extension (bench only)

Fallback's real launcher proof owns the selector, actual input and HUD checks. Its optional
clean-loopback dispatch can append `arenaPacingSource` to the *verified* main module and call
`profileArenaWindow({evaluate,label,snapshotSource,exercise,nearMeters:10})` around any existing
trusted exercise. Keep it exclusive with other injectors and disabled for live/preview URLs.
The snapshot function is a cheap, read-only adapter to current match state:

```js
{
  active: true, player: {x, z},
  rivals: [{x, z, alive}], // all five slots in stable order, including temporarily inactive ones
  respawns: 0, // cumulative; explicit null when not observable
  fx: {visible: 0, reducedMotion: false}, // actual scene count, not a selection assumption
  settings: {graphics, view, camera, seed} // actual resolved settings
}
```

`exercise({mark})` uses the real keyboard/joystick and move button via the existing proof.
It can tag an observed action or reappearance; a tag's frame delta is only a scheduling
proxy, not time to action feedback or to display. It can return trusted input counters,
path progress, and proof of an actual completed respawn. Keep marks sparse; detect the
transition through actual state/HUD before ending. Do not teleport, force destruction,
or alter random seeds mid-window; if the benchmark seeds the match before launch,
report the fixture explicitly. Screenshots taken after the sampling window avoid skewing it.

Suggested serial test: landscape emulated touch and desktop, same build/settings/DPR
and route. Separate cold map-to-first-visible/gameplay from warm drive; then record a
matched clustered action (at least three nearby rival cars observed) and one natural
respawn; replay with OS/app reduced motion and actual fewer effects observed. Match
applied settings, seed, start, travel, nearby actor counts and action/respawn evidence;
if the effect or match path is not comparable, don't use it as a performance A/B.
Collect at least three comparable warm repeats if making a claim beyond a smoke check.
Portrait is useful for HUD/controls, but should not be pooled with the landscape timing.

Initial goals (not measured or guaranteed): desktop p95 ≤33ms; landscape emulated
touch ≤40ms; both p99 ≤67ms and no reproducible ≥100ms stall while actively playing.
Report all ≥50ms events by count and ≥100ms outliers separately. Compare like for like;
other Racing results are a device reference only. Report per-frame renderer CPU return
(not GPU execution), draw/triangle counters (not necessarily every pass), resident geometry range, resolved DPR,
nearby/live cars, sample length, effect count, respawn count and program-count changes.
Browser long tasks are partial and generic; program count is a clue only, not shader
compile duration. Estimated path is sampled every ≥100ms and may include respawn
relocations. No physical phone or 60-FPS claim from touch emulation.
