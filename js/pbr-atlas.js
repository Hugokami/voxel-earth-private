import { hash2, districtColors } from './world.js';

// Smooth 4x-resolution (64x64 per tile, 1536x960 padded) architectural & natural PBR texture atlas.
// Preserves exact normalized UV layout of mesher.js while eradicating pixelated 16x16 Minecraft visuals.
export function buildArchitecturalPbrAtlas({ TILE, PAD, CELL, ATLAS_COLS, ATLAS_ROWS, THREE }) {
  const S = 4; // 4x supersampled tile detail: 64x64 per tile, 16px gutter -> 1536x960
  const tilePx = TILE * S;
  const padPx = PAD * S;
  const cellPx = CELL * S;

  const rawCvs = document.createElement('canvas');
  rawCvs.width = tilePx * ATLAS_COLS;
  rawCvs.height = tilePx * ATLAS_ROWS;
  const rctx = rawCvs.getContext('2d');
  const img = rctx.createImageData(rawCvs.width, rawCvs.height);
  const data = img.data;
  const W = rawCvs.width;

  const lerp = (a, b, t) => a + (b - a) * t;
  const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

  // Smooth tileable value noise inside [0, 1) with frequency `freq` (integer for seamless wrapping)
  function tNoise(u, v, freq, seed) {
    const x = u * freq;
    const y = v * freq;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf);
    const sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % freq) + freq) % freq;
    const x1 = (x0 + 1) % freq;
    const y0 = ((yi % freq) + freq) % freq;
    const y1 = (y0 + 1) % freq;
    const h00 = hash2(x0 + seed * 17, y0 + seed * 31);
    const h10 = hash2(x1 + seed * 17, y0 + seed * 31);
    const h01 = hash2(x0 + seed * 17, y1 + seed * 31);
    const h11 = hash2(x1 + seed * 17, y1 + seed * 31);
    return lerp(lerp(h00, h10, sx), lerp(h01, h11, sx), sy);
  }

  function fbmTile(u, v, seed) {
    return (
      tNoise(u, v, 4, seed) * 0.50 +
      tNoise(u, v, 8, seed + 5) * 0.30 +
      tNoise(u, v, 16, seed + 13) * 0.14 +
      tNoise(u, v, 32, seed + 29) * 0.06
    ) - 0.5;
  }

  function setPx(tileIdx, lx, ly, r, g, b) {
    const col = tileIdx % ATLAS_COLS;
    const row = Math.floor(tileIdx / ATLAS_COLS);
    const gx = col * tilePx + lx;
    const gy = row * tilePx + ly;
    const off = (gy * W + gx) * 4;
    data[off] = clampByte(r);
    data[off + 1] = clampByte(g);
    data[off + 2] = clampByte(b);
    data[off + 3] = 255;
  }

  const mcConc = [
    0xd3d6d4, 0x868882, 0x3b3f46, 0x191d24,
    0x664631, 0x8e332e, 0xc76424, 0xd49d35,
    0x558432, 0x45582e, 0x266d7a, 0x2d749f,
    0x323b7a, 0x5c367c, 0x8f437d, 0xb8667c
  ];
  const mcTerr = [
    0xcbb1a2, 0x8a7066, 0x473831, 0x2b201b,
    0x5a4031, 0x8b4639, 0x9b5a34, 0xb38338,
    0x646f3d, 0x4b5332, 0x585f61, 0x6f6c82,
    0x4c425c, 0x734b57, 0x8f5d6b, 0x995353
  ];
  const mcGlass = [
    [164, 198, 218], [122, 138, 152], [38, 46, 58], [66, 124, 168], [210, 218, 226]
  ];

  for (let ly = 0; ly < tilePx; ly++) {
    const v = (ly + 0.5) / tilePx;
    for (let lx = 0; lx < tilePx; lx++) {
      const u = (lx + 0.5) / tilePx;

      // Multi-scale smooth organic/mineral noises
      const f1 = fbmTile(u, v, 1);
      const f2 = fbmTile(u * 1.0, v * 1.0, 11);
      const fine = (tNoise(u, v, 32, 41) - 0.5);
      const streakV = fbmTile(u * 2, v * 0.5, 7);
      const streakH = fbmTile(u * 0.5, v * 2, 19);

      // 0: Natural Meadow Grass Top (olive-sage realistic turf, subtle clover variance)
      setPx(0, lx, ly, 86 + f1 * 34 + fine * 12, 118 + f1 * 42 + fine * 14, 58 + f2 * 22);

      // 1: Soil Slope / Turf Verge
      const verge = 0.20 + fbmTile(u, 0.25, 3) * 0.14;
      if (v < verge) {
        const edgeMix = Math.max(0, Math.min(1, (verge - v) * 14));
        setPx(1, lx, ly, lerp(110, 86 + f1 * 32, edgeMix), lerp(82, 118 + f1 * 38, edgeMix), lerp(58, 58 + f2 * 20, edgeMix));
      } else {
        setPx(1, lx, ly, 108 + f1 * 32 + fine * 16, 80 + f1 * 24 + fine * 12, 57 + f1 * 18 + fine * 8);
      }

      // 2: Loam Earth
      setPx(2, lx, ly, 108 + f1 * 32 + fine * 16, 80 + f1 * 24 + fine * 12, 57 + f1 * 18 + fine * 8);

      // 3: Natural Cut Mountain Stone (stratified warm-cool slate)
      const st = f1 * 26 + streakH * 14 + fine * 10;
      setPx(3, lx, ly, 124 + st, 126 + st, 130 + st * 0.95);

      // 4: Hewn Ashlar / Cobblestone Paver (soft beveled mortar courses)
      const rowC = Math.floor(v * 4);
      const cu = (u * 2 + (rowC % 2) * 0.5) % 1;
      const cv = (v * 4) % 1;
      const edgeD = Math.min(cu, 1 - cu, cv, 1 - cv);
      const mortar = Math.max(0, 1 - edgeD / 0.08);
      const cShade = f1 * 24 + fine * 10 - mortar * 26;
      setPx(4, lx, ly, 116 + cShade, 118 + cShade, 121 + cShade);

      // 5: Wind-Rippled Coastal Sand
      const ripple = Math.sin(v * Math.PI * 10 + f1 * 5) * 4.5 + f1 * 14 + fine * 6;
      setPx(5, lx, ly, 212 + ripple, 198 + ripple * 0.92, 158 + ripple * 0.75);

      // 6: Sedimentary Architectural Sandstone
      const strata = Math.sin(v * Math.PI * 8 + f1 * 2.5) * 6 + f1 * 18 + fine * 6;
      const sj = Math.min(Math.abs(((v * 4) % 1) - 0.5), 0.5) > 0.46 ? -14 : 0;
      setPx(6, lx, ly, 202 + strata + sj, 186 + strata * 0.9 + sj, 144 + strata * 0.72 + sj);

      // 7: Packed Alpine Snow
      setPx(7, lx, ly, 232 + f1 * 14 + fine * 6, 237 + f1 * 14 + fine * 6, 244 + f1 * 10);

      // 8: Natural Oak Bark (fibrous vertical furrows)
      const bark = streakV * 36 + Math.sin(u * Math.PI * 16 + f1 * 3) * 8 + fine * 8;
      setPx(8, lx, ly, 92 + bark * 0.85, 70 + bark * 0.65, 48 + bark * 0.45);

      // 25: Heartwood Cut Timber End
      const rad = Math.hypot(u - 0.5, v - 0.5);
      const rings = Math.sin(rad * 42 + f1 * 2) * 10 + f1 * 14;
      const isBark = rad > 0.43;
      setPx(25, lx, ly, isBark ? 88 + bark * 0.5 : 158 + rings, isBark ? 68 + bark * 0.4 : 124 + rings * 0.8, isBark ? 46 : 80 + rings * 0.55);

      // 9: Natural Olive-Forest Foliage (organic dappled canopy texture, zero pixelated noise)
      const leaf = f1 * 32 + f2 * 20 + fine * 8;
      setPx(9, lx, ly, 58 + leaf * 0.55, 96 + leaf * 0.95, 46 + leaf * 0.45);

      // 10: Smooth Architectural Hardwood Planks
      const pRow = Math.floor(v * 4);
      const pSeamV = (v * 4) % 1;
      const pSeamU = (u * 2 + (pRow % 2) * 0.5) % 1;
      const pJoint = (pSeamV < 0.055 || pSeamU < 0.03) ? -22 : 0;
      const grain = streakH * 22 + Math.sin(v * 48 + f1 * 4) * 4 + fine * 5;
      setPx(10, lx, ly, 152 + grain + pJoint, 118 + grain * 0.8 + pJoint * 0.8, 78 + grain * 0.55 + pJoint * 0.6);

      // 11: Kiln-Fired Facade Brick with Recessed Mortar
      const bRow = Math.floor(v * 4);
      const bu = (u * 2 + (bRow % 2) * 0.5) % 1;
      const bv = (v * 4) % 1;
      const bMort = bu < 0.075 || bv < 0.11;
      if (bMort) {
        const mv = 178 + f1 * 14 + fine * 8;
        setPx(11, lx, ly, mv, mv - 4, mv - 10);
      } else {
        const brickTone = (hash2(Math.floor(u * 2 + (bRow % 2) * 0.5), bRow) - 0.5) * 18 + f1 * 20 + fine * 8;
        setPx(11, lx, ly, 148 + brickTone, 72 + brickTone * 0.45, 56 + brickTone * 0.4);
      }

      // 12: Clean Architectural Window Glass (subtle sky reflection & thin anodized frame)
      const winFr = u < 0.055 || u > 0.945 || v < 0.055 || v > 0.945;
      const skySheen = Math.max(0, 1 - Math.abs((u + v) - 0.72) * 6) * 30;
      setPx(12, lx, ly, winFr ? 76 : 152 + skySheen + f1 * 8, winFr ? 92 : 184 + skySheen + f1 * 8, winFr ? 108 : 206 + skySheen + f1 * 8);

      // 13: Warm Diffused Architectural Luminaire / Ceiling Strip
      const lum = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 1.15);
      setPx(13, lx, ly, 232 + lum * 23, 206 + lum * 36, 148 + lum * 52);

      // 14 & 26: Hazard Supply Crate
      const crateBand = Math.abs(v - 0.5) < 0.16;
      setPx(14, lx, ly, crateBand ? 185 + fine * 10 : 148 + f1 * 18, crateBand ? 74 : 52, crateBand ? 44 : 42);
      setPx(26, lx, ly, 128 + f1 * 16, 48, 40);

      // 15 & 16: Mineral Rock & Brushed Titanium Alloy
      setPx(15, lx, ly, 120 + st, 126 + st, 132 + st);
      setPx(16, lx, ly, 92 + streakH * 14, 178 + streakH * 16, 176 + streakH * 14);

      // 17 & 27: Stained Timber Crate
      const crFrame = u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92;
      setPx(17, lx, ly, crFrame ? 88 : 148 + grain * 0.7, crFrame ? 64 : 112 + grain * 0.6, crFrame ? 42 : 70 + grain * 0.45);
      setPx(27, lx, ly, crFrame ? 88 : 148 + grain * 0.7, crFrame ? 64 : 112 + grain * 0.6, crFrame ? 42 : 70 + grain * 0.45);

      // 18: Architectural Wood Wall Shelves
      const shEdge = v < 0.12 || v > 0.88 || (v > 0.45 && v < 0.55);
      setPx(18, lx, ly, shEdge ? 128 + grain * 0.5 : 86 + f1 * 24, shEdge ? 96 + grain * 0.4 : 74 + f2 * 24, shEdge ? 62 : 66 + f1 * 20);

      // 19: Rolled Aggregate Road Asphalt
      const asp = f1 * 12 + fine * 14;
      setPx(19, lx, ly, 42 + asp, 45 + asp, 51 + asp);

      // 20: Highway Amber Line on Asphalt
      const yLine = (u > 0.34 && u < 0.44) || (u > 0.56 && u < 0.66);
      setPx(20, lx, ly, yLine ? 226 + fine * 8 : 42 + asp, yLine ? 174 + fine * 6 : 45 + asp, yLine ? 52 : 51 + asp);

      // 21: Highway White Dashed Line on Asphalt
      const wLine = u > 0.40 && u < 0.60;
      setPx(21, lx, ly, wLine ? 232 + fine * 6 : 42 + asp, wLine ? 234 + fine * 6 : 45 + asp, wLine ? 238 + fine * 6 : 51 + asp);

      // 22: Architectural Cast Concrete Panels
      const panEdge = u < 0.025 || v < 0.025;
      const conc = 172 + f1 * 16 + fine * 8 - (panEdge ? 14 : 0);
      setPx(22, lx, ly, conc, conc + 2, conc + 4);

      // 23: Terracotta / Slate Architectural Roof Shingles
      const rRow = (v * 5) % 1;
      const rShade = f1 * 16 + (rRow < 0.12 ? -20 : (1 - rRow) * 10);
      setPx(23, lx, ly, 138 + rShade, 68 + rShade * 0.5, 50 + rShade * 0.4);

      // 24: Ribbed Sage Succulent
      const rib = Math.sin(u * Math.PI * 10) * 10 + f1 * 12;
      setPx(24, lx, ly, 58 + rib * 0.5, 118 + rib, 56 + rib * 0.5);

      // 28: Silver Birch Bark
      const bLent = (f2 > 0.24 && (v * 6) % 1 < 0.16) ? -85 : 0;
      const bBase = 214 + f1 * 14 + streakH * 10 + bLent;
      setPx(28, lx, ly, bBase, bBase - 3, bBase - 8);

      // 29: Deep Evergreen Alpine Conifer
      const pine = f1 * 26 + fine * 10;
      setPx(29, lx, ly, 36 + pine * 0.45, 72 + pine * 0.85, 44 + pine * 0.5);

      // 30: Brushed Architectural Steel Cladding
      const stSeam = (u < 0.025 || v < 0.025) ? -14 : 0;
      const brushed = 92 + streakH * 16 + f1 * 10 + stSeam;
      setPx(30, lx, ly, brushed - 4, brushed + 2, brushed + 10);

      // 31: Brushed Anodized Brass Trim
      const brass = f1 * 16 + streakH * 14;
      setPx(31, lx, ly, 214 + brass, 174 + brass * 0.85, 76 + brass * 0.5);

      // 32: Patinated Slate / Prismarine
      const slateG = f1 * 22 + streakH * 12;
      setPx(32, lx, ly, 62 + slateG * 0.7, 138 + slateG, 132 + slateG);

      // 33 & 34: Muted Coral / Weathered Copper Architectural Cladding
      setPx(33, lx, ly, 178 + st * 0.7, 72 + st * 0.4, 84 + st * 0.4);
      setPx(34, lx, ly, 166 + f1 * 24, 98 + f1 * 16, 66 + f1 * 12);

      // 35 & 36: Technical Cladding & Concrete Trim
      const trimBand = v < 0.22;
      setPx(35, lx, ly, trimBand ? 148 : 88 + st * 0.5, trimBand ? 116 : 92 + st * 0.5, trimBand ? 76 : 98 + st * 0.5);
      setPx(36, lx, ly, 146 + grain * 0.7, 108 + grain * 0.5, 68 + grain * 0.4);

      // 37..39: Railway Track Bed (gravel ballast + timber sleepers + steel rails)
      for (let k = 0; k < 3; k++) {
        const isRail = Math.abs(v - 0.22) < 0.055 || Math.abs(v - 0.78) < 0.055;
        const isSleeper = (u * 3) % 1 < 0.34;
        const colR = isRail
          ? (k === 1 ? [225, 169, 60] : k === 2 ? [184, 72, 58] : [188, 196, 204])
          : (isSleeper ? [96, 72, 52] : [76, 78, 82]);
        setPx(37 + k, lx, ly, colR[0] + fine * 12, colR[1] + fine * 12, colR[2] + fine * 12);
      }

      // 40: Tactical Turf Accent
      setPx(40, lx, ly, 76 + f1 * 26, 152 + f1 * 32, 78 + f1 * 20);

      // 41..63: Smooth District Stones, Quartz, Moss, Basalt, Granite, Mudbrick, Ice, etc.
      districtColors.forEach((c, i) => {
        const baseR = (c >> 16) & 255;
        const baseG = (c >> 8) & 255;
        const baseB = c & 255;
        const joint = (i % 3 === 0) && (Math.abs((v * 2) % 1) < 0.04 || Math.abs(((u + (v < 0.5 ? 0 : 0.25)) * 2) % 1) < 0.04) ? -14 : 0;
        const shade = f1 * 24 + fine * 8 + joint;
        setPx(41 + i, lx, ly, baseR + shade, baseG + shade, baseB + shade);
      });

      // 64: Blossom Foliage
      setPx(64, lx, ly, 224 + f1 * 20, 148 + f1 * 20, 178 + f1 * 18);

      // 65 & 66: Modern Glazed Curtain Wall & Smoked Curtain Glass
      const mul = u < 0.045 || v < 0.045 || Math.abs(v - 0.5) < 0.03;
      const glint = Math.max(0, 1 - Math.abs((u * 0.7 + v * 0.9) - 0.65) * 4.5) * 24;
      setPx(65, lx, ly, mul ? 42 : 68 + glint + f1 * 10, mul ? 50 : 108 + glint + f1 * 12, mul ? 60 : 142 + glint + f1 * 14);
      setPx(66, lx, ly, mul ? 28 : 38 + glint * 0.6 + f1 * 8, mul ? 32 : 45 + glint * 0.7 + f1 * 8, mul ? 38 : 58 + glint + f1 * 10);

      // 67: Honed Limestone Facade
      const lmJoint = (v * 2) % 1 < 0.035 || ((u + (v < 0.5 ? 0 : 0.25)) * 2) % 1 < 0.035 ? -14 : 0;
      const lm = f1 * 14 + fine * 6 + lmJoint;
      setPx(67, lx, ly, 206 + lm, 196 + lm, 178 + lm);

      // 68: Poured Architectural Sidewalk Concrete
      const swJoint = u < 0.03 || v < 0.03 || Math.abs(u - 0.5) < 0.02 || Math.abs(v - 0.5) < 0.02 ? -16 : 0;
      const sw = f1 * 12 + fine * 8 + swJoint;
      setPx(68, lx, ly, 168 + sw, 173 + sw, 180 + sw);

      // 69: Pedestrian Crosswalk Stripe over Asphalt
      const cwPaint = u >= 0.18 && u <= 0.82;
      setPx(69, lx, ly, cwPaint ? 228 + fine * 8 : 42 + asp, cwPaint ? 230 + fine * 8 : 45 + asp, cwPaint ? 235 + fine * 8 : 51 + asp);

      // 70: Clay Paver Promenade
      setPx(70, lx, ly, 162 + f1 * 20 + fine * 8, 78 + f1 * 12 + fine * 6, 62 + f1 * 10);

      // 71..74: Restraint Architectural Lighting Panels (no garish scanline pixel stripes)
      setPx(71, lx, ly, 66 + f1 * 16, 178 + f1 * 22, 204 + f1 * 20);
      setPx(72, lx, ly, 196 + f1 * 18, 78 + f1 * 14, 128 + f1 * 16);
      setPx(73, lx, ly, 224 + f1 * 16, 174 + f1 * 16, 72 + f1 * 10);
      setPx(74, lx, ly, 196 + f1 * 16, 52 + f1 * 10, 52 + f1 * 10);

      // 75: Fluted Travertine Facade
      const flute = Math.sin(u * Math.PI * 8) * 10 + f1 * 8;
      setPx(75, lx, ly, 218 + flute, 214 + flute, 206 + flute);

      // 76: Extruded Aluminum Vent Louver
      const slat = Math.sin(v * Math.PI * 10) * 22 + f1 * 6;
      setPx(76, lx, ly, 82 + slat, 88 + slat, 98 + slat);

      // 77..92: 16 Matte Architectural Concrete/Plaster Tones
      for (let i = 0; i < 16; i++) {
        const c = mcConc[i];
        const g = f1 * 12 + fine * 6;
        setPx(77 + i, lx, ly, ((c >> 16) & 255) + g, ((c >> 8) & 255) + g, (c & 255) + g);
      }

      // 93..108: 16 Textured Stucco / Terracotta Tones
      for (let i = 0; i < 16; i++) {
        const c = mcTerr[i];
        const g = f1 * 18 + streakH * 8 + fine * 6;
        setPx(93 + i, lx, ly, ((c >> 16) & 255) + g, ((c >> 8) & 255) + g, (c & 255) + g);
      }

      // 109..113: 5 Tinted Curtain/Interior Glass Panels
      const grBorder = u < 0.05 || u > 0.95 || v < 0.05 || v > 0.95;
      const gGlint = Math.max(0, 1 - Math.abs((u + v) - 0.78) * 5) * 22;
      for (let i = 0; i < 5; i++) {
        const [r, g, b] = mcGlass[i];
        setPx(109 + i, lx, ly, grBorder ? r * 0.7 : r + gGlint, grBorder ? g * 0.7 : g + gGlint, grBorder ? b * 0.7 : b + gGlint);
      }

      // 114..117: Honed Quartz, Smooth Travertine, Troweled Stone, Brushed Alloy
      const qn = f1 * 10 + fine * 5;
      setPx(114, lx, ly, 228 + qn, 224 + qn, 216 + qn);
      setPx(115, lx, ly, 212 + qn, 198 + qn, 164 + qn);
      const ssRim = (u < 0.03 || v < 0.03) ? -10 : 0;
      setPx(116, lx, ly, 148 + qn + ssRim, 150 + qn + ssRim, 154 + qn + ssRim);
      const iRim = (u < 0.04 || u > 0.96 || v < 0.04 || v > 0.96) ? -18 : 0;
      setPx(117, lx, ly, 198 + streakH * 12 + iRim, 203 + streakH * 12 + iRim, 210 + streakH * 12 + iRim);

      // 118..155: Functional Utility & Detail Tiles (clean smooth vectors)
      for (let t = 118; t <= 155; t++) {
        if (t === 141) {
          const bar = (u * 4) % 1 < 0.18 || (v * 4) % 1 < 0.18;
          setPx(t, lx, ly, bar ? 132 : 42, bar ? 138 : 46, bar ? 148 : 52);
        } else if (t === 149) {
          const rim = u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92 || Math.abs(v - 0.34) < 0.04;
          const clasp = Math.abs(u - 0.5) < 0.11 && Math.abs(v - 0.36) < 0.1;
          setPx(t, lx, ly, clasp ? 225 : rim ? 54 : 148 + grain * 0.6, clasp ? 178 : rim ? 40 : 102 + grain * 0.5, clasp ? 62 : rim ? 26 : 52 + grain * 0.4);
        } else {
          setPx(t, lx, ly, 122 + f1 * 18 + fine * 8, 124 + f1 * 18 + fine * 8, 128 + f1 * 18 + fine * 8);
        }
      }
    }
  }

  rctx.putImageData(img, 0, 0);

  // Bleed-pad every 64x64 tile into its 16px gutter (96x96 cells) so trilinear filtering has zero seam bleeding
  const padCvs = document.createElement('canvas');
  padCvs.width = cellPx * ATLAS_COLS;
  padCvs.height = cellPx * ATLAS_ROWS;
  const pctx = padCvs.getContext('2d');
  pctx.imageSmoothingEnabled = false;
  for (let row = 0; row < ATLAS_ROWS; row++) {
    for (let col = 0; col < ATLAS_COLS; col++) {
      const sx = col * tilePx;
      const sy = row * tilePx;
      const dx = col * cellPx + padPx;
      const dy = row * cellPx + padPx;
      pctx.drawImage(rawCvs, sx, sy, tilePx, tilePx, dx, dy, tilePx, tilePx);
      pctx.drawImage(rawCvs, sx, sy, tilePx, 1, dx, dy - padPx, tilePx, padPx);
      pctx.drawImage(rawCvs, sx, sy + tilePx - 1, tilePx, 1, dx, dy + tilePx, tilePx, padPx);
      pctx.drawImage(rawCvs, sx, sy, 1, tilePx, dx - padPx, dy, padPx, tilePx);
      pctx.drawImage(rawCvs, sx + tilePx - 1, sy, 1, tilePx, dx + tilePx, dy, padPx, tilePx);
      pctx.drawImage(rawCvs, sx, sy, 1, 1, dx - padPx, dy - padPx, padPx, padPx);
      pctx.drawImage(rawCvs, sx + tilePx - 1, sy, 1, 1, dx + tilePx, dy - padPx, padPx, padPx);
      pctx.drawImage(rawCvs, sx, sy + tilePx - 1, 1, 1, dx - padPx, dy + tilePx, padPx, padPx);
      pctx.drawImage(rawCvs, sx + tilePx - 1, sy + tilePx - 1, 1, 1, dx + tilePx, dy + tilePx, padPx, padPx);
    }
  }

  const map = new THREE.CanvasTexture(padCvs);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  return { map, rawTileCanvas: rawCvs, tilePx };
}
