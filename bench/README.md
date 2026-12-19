# Voxel Earth local verification

Run from the project root with Node 26 and Chrome installed. The default browser path is the standard Windows Chrome installation. Set CHROME_PATH to use another Chrome binary.

```powershell
node --test *.test.mjs
node bench/runtime.mjs
node bench/run.mjs smoke touch
node bench/run.mjs save desktop
node bench/run.mjs car desktop 90 15
node bench/run.mjs plane touch 90 15
```

The manifest includes the four stylesheets, index.html, js and assets. Review files before deployment. The runner serves only that manifest on a temporary loopback port and appends an in-memory probe to the local main module. Keep bench outside public deployments. Chrome uses a temporary isolated profile. The runner removes its own profile at exit. It needs no credentials and does not operate on player saves.

- **smoke** opens the four challenge intros, starts and pauses each first stage, returns to the menu and checks first playable frames in Creative and Survival. It also checks eight reused creature models. A fixture appended only to the local challenge module simulates 60 seconds of carriage movement after defeating all attackers with pending strikes, then checks that Brace and Reinforced Bumper still allow damage and a combo reset on red impacts. It uses scripted button clicks. It does not certify complete campaigns or touch gestures.
- **save** exercises a legacy import, repeated writes, retained sections, recovery after simulating a damaged revision, a stale writer, two edited sections, reload at 37 HP and custom music mute.
- **car** starts on the highway at x=4 and z=384. It replenishes boost and requests maximum Concept X speed every frame for a sustained stress case.
- **plane** starts at x=1280, y=155 and z=2640 above the Future City and Midtown corridor. It maintains full throttle. Reject results that fail the minimum travel check.
- For either route choose **desktop** at 1280×720 DPR 1 or **touch** at 812×375 DPR 1.25. Touch emulates browser input and screen metrics on the host GPU. It is not a physical phone. Both use High graphics and the device's default view preset. The last two arguments are seconds measured and warmup seconds. Run serially to avoid GPU contention.
- Report the actual GPU, route distance, build digest, refresh and cache conditions with results. The game caps simulation steps, so slower runs cover less distance. Frame intervals come from browser animation callbacks. The probe samples chunk residency beneath the centerline and six chunks ahead. It cannot detect every visual gap. Peak draw counts include shadow and post-processing passes.
- The final image check renders an unchanged scene through the fused and original bloom paths, then compares 8-bit channel values before closing Chrome. It is outside the measured time. The reference uses the original additive pass and output shader. The optimized path retains multisampled scene color and merges bloom before tone mapping.
- **profileP50P95Max** reports median, 95th percentile and maximum for each measurement. Submit times are CPU wall time including driver waits. Main time includes rendering. GPU timings use asynchronous WebGL2 timer queries when supported. Invalidated queries are discarded. These overlapping times should never be added together. A slow draw identifies where the driver paused, which can include work queued earlier.
- **glass** compares the final Concept X frame with the original two-pass renderer at matching sample counts. A zero reuse count means the fallback was active. The comparison checks one frame. It does not prove pixel equivalence at every camera position. The local Three.js r160 modifications in the renderer and UnrealBloomPass must be reviewed when updating the dependency.
- For release testing repeat the same scenario on real hardware and follow the longer acceptance procedure in [the implementation plan](../IMPLEMENTATION_PLAN.md). A single local result is a diagnostic sample.

For clean or neighborhood touch verification, set `VOXEL_TOUCH_PORTRAIT=1` for a 390×844 portrait viewport. For Racing pacing, set `VOXEL_RACE_PACING_CAR` to the zero-based menu index to match the same vehicle across builds.

## Additional local checks

Run each command with desktop and touch as the final argument.

~~~powershell
node bench/run.mjs large desktop
node bench/run.mjs trials desktop
node bench/run.mjs smoke desktop
node bench/run.mjs save desktop
~~~

The large fixture interrupts a 100,000-cell edit, then confirms it and compares SHA-256 digests of the in-memory edit map through undo and redo. The trials fixture checks all seven arena setups and forces stage boundaries in the three alternate run types to verify progression and campaign isolation. The smoke fixture intercepts PNG downloads inside a disposable profile and checks image variation, maximum size and restored player state. It also tests blueprint transfer across slots, map controls, regional alerts and city elevator obstruction. These automated checks do not establish mission balance, physical touch ergonomics or sustained frame rate.

Run node bench/stage.mjs to verify an isolated static copy by HTTP. The optional --linked flag adds only the existing Vercel project link to that temporary directory for deployment after the external project has been confirmed.
