# Phantom, smooth Tevy revision

The shipped asset is assets/models/car_phantom.glb. It adapts the
[author-published Tevy Mid-Engine Supercar](https://tevy.dev/models/supercar),
[pinned v2 LOD1 GLB](https://tevy.dev/models/supercar/v2/lod1.glb), explicitly
dedicated under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
The original SHA-256 is
7c43eb11cbd921c9c23b6767c0b0d94f7084dff76680479bec94c7cb0bde5dd9.

Tevy's unbranded body, cockpit, glazing, exhausts, lamps and wheel geometry are
preserved. This adaptation changes the finish to ghost-blue satin with subdued
violet details, retints the cockpit, replaces transmission with standard alpha
blend, and uses texture-free materials rather than Tevy's KTX2 maps. It retains
the original 44,632 triangles and authored panel normals (quantized for disk
size), batches 101 source primitives down to 30 draws, and grounds the four
independent wheel pivots. The existing opaque wheel-well liners retain their
own double-sided material so the far rim cannot show through the cockpit
when seen from a raised angle; the transparent windows are unchanged.
The nose faces -Z, up is +Y, wheel spin is X. Use 4.9
m and yaw offset 0 with the normal Garage/road model loader.

Rebuild with **node bench/build-phantom-tevy.mjs path/to/tevy-lod1.glb**.
No package download or Blender is needed: it uses the game's bundled glTF
and Meshopt decoders to read the pinned Tevy file. The exported asset needs
neither Meshopt nor KTX2, only the loader's standard mesh quantization support.

The earlier hand-shaped Quaternius-wheel version remains on the prior
Phantom art branch. The older bench/build-phantom.mjs and wheel source are
for that archived version only, not this replacement.
