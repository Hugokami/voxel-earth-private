# Phantom car art

The game-ready model is assets/models/car_phantom.glb. The body, canopy,
split rear fins, violet strips and all materials were authored for Voxel
Earth. The four curved smoke-glass panes use standard glTF alpha blending
with independent sort centers and no transmission pass. The dash and bucket
seats are real meshes. There are no external textures or required glTF
extensions. Nose −Z,
up +Y, wheel spin axis X. Use model length 4.9 and yaw offset 0. The four
independent pivots are WheelFrontL, WheelFrontR, WheelRearL and WheelRearR.

## Wheel source

The tire/rim geometry is by **Quaternius**, from OBJ/SportsCar2.obj (object
SportsCar2_FrontLeftWheel_Cylinder.017) in the
[official Cars Pack](https://quaternius.com/packs/cars.html). The official
[download folder](https://drive.google.com/drive/folders/1fKlbDry77iY8KlEoxzUxIAZQL_XhzWlA)
includes a License.txt identifying the pack as
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
The original OBJ SHA-256 is
57dcbb4807ae0bb673b0cb122022b1f2818d0351a7b420365a969d0f0cd28b96.
The [Poly Pizza bundle listing](https://poly.pizza/bundle/Cars-Bundle-FE5IWe6OMk)
also identifies Quaternius and CC0. This build uses the official OBJ, not
the Poly Pizza conversions.

The extracted CC0 wheel subset is in bench/phantom-wheel-cc0.json.
To rebuild offline, run: **node bench/build-phantom.mjs**. To regenerate
the donor subset from the original pack, run:
**node bench/extract-phantom-wheel.mjs path/to/SportsCar2.obj** first.
Neither command needs Blender or network access.
