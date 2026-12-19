import {districts} from './island-events.js';
import { MAP_HALF, WATER_Y } from './world.js';
import { RARE_SPAWNS } from './br-vehicles.js';
import {brRingGuide,syncBrRingGuide} from './br-ring-guide.js';
import {creativeApronColumn} from './creative-expanded-terrain.js';

export const ISLAND_POIS = [
  { name: 'DOWNTOWN CITY', x: 24, z: 24, c: '#38bdf8' },
  { name: 'AIRPORT RUNWAY', x: -30, z: 0, c: '#facc15' },
  { name: 'HARBOR PIER', x: 105, z: 20, c: '#60a5fa' },
  { name: 'MILITARY DEPOT', x: -180, z: 180, c: '#f97316' },
  ...districts.map(d=>({...d,c:'#'+d.color.toString(16).padStart(6,'0')})),
  { name: 'SHINKANSEN HUB', x: 84, z: 84, c: '#2dd4bf' }
];

export function createWuWaMinimap({ getTerrainInfo, getBr, getRacing, vehicles, showPrompt, releaseControls }) {
  const miniCvs = document.getElementById('wuwa-cvs');
  const miniCtx = miniCvs ? miniCvs.getContext('2d') : null;
  const fullModal = document.getElementById('tactical-map-modal');
  const fullCvs = document.getElementById('tactical-map-cvs');
  const fullCtx = fullCvs ? fullCvs.getContext('2d') : null;
  const tankPin = document.getElementById('tactical-pin-tank');
  const northBadge = document.getElementById('wuwa-north');
  const zoneTag = document.getElementById('wuwa-zone-tag');
  const coordEl = document.getElementById('wuwa-coords');
  const ringGuide = document.getElementById('br-ring-guide');

  let waypoint = null;
  let zoom = 1.0;
  let lastDraw = 0;
  let activeHalf = MAP_HALF, metroRaster=null, mapBakeVersion=0;
  let activePois = ISLAND_POIS;
  let activeRare = RARE_SPAWNS;

  const BLOCK_RGB = {
    0: [18, 42, 68], 1: [92, 162, 72], 2: [122, 92, 62], 3: [120, 126, 134],
    4: [108, 114, 122], 5: [212, 194, 138], 6: [204, 184, 132], 7: [232, 240, 248],
    8: [110, 78, 48], 9: [56, 118, 52], 10: [158, 122, 78], 11: [164, 78, 62],
    12: [168, 214, 232], 13: [248, 216, 118], 17: [148, 108, 64], 18: [132, 92, 56],
    19: [46, 52, 62], 20: [236, 198, 54], 22: [224, 228, 234], 23: [154, 82, 56],
    25: [216, 212, 198], 26: [42, 88, 48], 27: [146, 156, 168], 28: [242, 194, 52],
    29: [28, 104, 168], 40: [64, 68, 76], 41: [44, 46, 54], 42: [236, 232, 224],
    43: [88, 132, 68], 45: [176, 94, 56], 50: [104, 112, 106], 53: [164, 118, 106],
    55: [132, 96, 72], 56: [112, 186, 228], 63: [126, 182, 214], 64: [48, 58, 72],
    65: [188, 184, 174], 66: [176, 182, 190], 73: [220, 218, 210], 139: [118, 126, 134],
    147: [174, 126, 58], 148: [250, 214, 92], 149: [138, 102, 62], 152: [118, 226, 214]
  };

  // Pre-bake default island terrain once (zero per-frame terrain cost)
  const bakeSize = 512;
  const mapImg = document.createElement('canvas');
  mapImg.width = bakeSize;
  mapImg.height = bakeSize;
  const mctx = mapImg.getContext('2d');
  const imgData = mctx.createImageData(bakeSize, bakeSize);
  const pxData = imgData.data;

  for (let py = 0; py < bakeSize; py++) {
    const wz = (py / bakeSize) * (MAP_HALF * 2) - MAP_HALF;
    for (let px = 0; px < bakeSize; px++) {
      const wx = (px / bakeSize) * (MAP_HALF * 2) - MAP_HALF;
      const ti = getTerrainInfo(wx, wz);
      let r = 64, g = 112, b = 78;
      if (ti.h <= WATER_Y) {
        const d = Math.max(0.25, 1 - (WATER_Y - ti.h) / 14);
        r = Math.round(14 * d); g = Math.round(58 * d); b = Math.round(92 * d);
      } else if (wx >= -48 && wx <= -12 && wz >= -74 && wz <= 74) {
        r = 52; g = 58; b = 68; // Airport Runway
      } else if (wx >= -215 && wx <= -145 && wz >= 145 && wz <= 215) {
        r = 104; g = 96; b = 72; // Military Depot
      } else if (ti.isHighway) {
        r = 62; g = 68; b = 80;
      } else if (ti.inCity) {
        r = 86; g = 96; b = 114;
      } else if (ti.biome === 'COASTAL BEACH' || ti.biome === 'DESERT') {
        r = 178; g = 160; b = 114;
      } else if (ti.biome === 'SNOWY TAIGA' || ti.h >= 35) {
        r = 212; g = 226; b = 236;
      } else {
        const elev = (ti.h - 14) * 1.4;
        r = Math.max(25, Math.min(180, Math.round(56 + elev)));
        g = Math.max(45, Math.min(200, Math.round(112 + elev)));
        b = Math.max(35, Math.min(160, Math.round(68 + elev * 0.7)));
      }
      // Subtle Shinkansen corridors
      if (Math.abs(wx - 84.5) < 4 || Math.abs(wz - 84.5) < 4) {
        r = 32; g = 178; b = 170;
      }
      const off = (py * bakeSize + px) * 4;
      pxData[off] = r; pxData[off + 1] = g; pxData[off + 2] = b; pxData[off + 3] = 255;
    }
  }
  mctx.putImageData(imgData, 0, 0);
  const defaultPxSnapshot = new Uint8ClampedArray(imgData.data);

  function mapSizeLabel(half){
    const label=(half*2)+'m Tactical Map';
    fullModal?.setAttribute('aria-label',label);
    document.getElementById('wuwa-wrap')?.setAttribute('title','Tap to open '+label);
  }

  function resetDefaultMap() {
    mapBakeVersion++;
    activeHalf = MAP_HALF;
    mapSizeLabel(activeHalf);
    activePois = ISLAND_POIS;
    activeRare = RARE_SPAWNS;
    waypoint = null;
    imgData.data.set(defaultPxSnapshot);
    mctx.putImageData(imgData, 0, 0);
    if (fullModal?.classList.contains('open')) renderFullMap();
  }

  async function bakeFromImported(importedChunks,mapCfg,apron=null) {
    if (!mapCfg || !importedChunks?.size) return;
    activeHalf = Math.max(256, mapCfg.halfX || MAP_HALF, mapCfg.halfZ || MAP_HALF, mapCfg.eastDistrict?.maxX??0);
    activePois = Array.isArray(mapCfg.pois) && mapCfg.pois.length ? mapCfg.pois : ISLAND_POIS;
    activeRare = mapCfg.rareSpawns || RARE_SPAWNS;
    waypoint = null;
    const job=++mapBakeVersion;
    mapSizeLabel(mapCfg.creativeApron?activeHalf:MAP_HALF);
    let slice=performance.now();
    for (let py = 0; py < bakeSize; py++) {
      if(py%8===0&&performance.now()-slice>5){
        await new Promise(resolve=>setTimeout(resolve,0));
        if(job!==mapBakeVersion)return;
        slice=performance.now();
      }
      const wz = Math.floor((py / bakeSize) * (activeHalf * 2) - activeHalf);
      const cz = Math.floor(wz / 16);
      const lz = wz - cz * 16;
      for (let px = 0; px < bakeSize; px++) {
        const wx = Math.floor((px / bakeSize) * (activeHalf * 2) - activeHalf);
        const cx = Math.floor(wx / 16);
        const lx = wx - cx * 16;
        const ch = importedChunks.get(`${cx},${cz}`);
        let r = 24, g = 74, b = 112;
        if (ch && ch.data) {
          const baseOff = lx + lz * 16;
          for (let y = ch.height - 1; y >= 0; y--) {
            const bid = ch.data[baseOff + y * 256];
            if (bid) {
              const rgb = BLOCK_RGB[bid] || [142, 148, 156];
              const shade = Math.max(-18, Math.min(28, (y - 24) * 0.48));
              r = Math.max(10, Math.min(255, Math.round(rgb[0] + shade)));
              g = Math.max(10, Math.min(255, Math.round(rgb[1] + shade)));
              b = Math.max(10, Math.min(255, Math.round(rgb[2] + shade)));
              break;
            }
          }
        } else if(!mapCfg.eastDistrict){
          const edge=apron&&creativeApronColumn(apron,wx,wz);
          if(edge?.waterY>0&&edge.height<=edge.waterY){r=24;g=74;b=112;}
          else if(edge){[r,g,b]=BLOCK_RGB[edge.top]||[64,118,62];}
          else{r=64;g=118;b=62;}
        }
        const off = (py * bakeSize + px) * 4;
        pxData[off] = r; pxData[off + 1] = g; pxData[off + 2] = b; pxData[off + 3] = 255;
      }
    }
    mctx.putImageData(imgData, 0, 0);
    if (fullModal?.classList.contains('open')) renderFullMap();
  }

  async function bakeMetropolisCreative(half,pois,terrain){
    const job=++mapBakeVersion;
    if(metroRaster?.half!==half){
      const pixels=new Uint8ClampedArray(defaultPxSnapshot.length);
      let slice=performance.now();
      for(let py=0;py<bakeSize;py++){
        if(py%8===0&&performance.now()-slice>5){
          await new Promise(resolve=>setTimeout(resolve,0));
          if(job!==mapBakeVersion)return;
          slice=performance.now();
        }
        const wz=Math.floor(py/bakeSize*half*2-half);
        for(let px=0;px<bakeSize;px++){
          const wx=Math.floor(px/bakeSize*half*2-half),off=(px+py*bakeSize)*4;
          const span=Math.max(Math.abs(wx),Math.abs(wz));
          // Exact original terrain palette in the core. Only the four new
          // narrow coastal arms need fresh terrain sampling at this scale.
          if(span<MAP_HALF){
            const ox=Math.floor((wx+MAP_HALF)/(MAP_HALF*2)*bakeSize);
            const oz=Math.floor((wz+MAP_HALF)/(MAP_HALF*2)*bakeSize);
            const src=(ox+oz*bakeSize)*4;
            pixels[off]=defaultPxSnapshot[src];
            pixels[off+1]=defaultPxSnapshot[src+1];
            pixels[off+2]=defaultPxSnapshot[src+2];
          }else{
            pixels[off]=18;pixels[off+1]=43;pixels[off+2]=76;
          }
          if(span>=443&&span<628&&Math.min(Math.abs(wx),Math.abs(wz))<=62){
            const a=terrain(wx,wz).metropolisApron;
            if(a){
              const tint=a.road?[120,128,141]:a.shoulder?[118,127,121]:
                a.top<=20?[170,155,121]:BLOCK_RGB[a.site.lawn]??[91,140,80];
              pixels[off]=tint[0];pixels[off+1]=tint[1];pixels[off+2]=tint[2];
            }
          }
          pixels[off+3]=255;
        }
      }
      if(job!==mapBakeVersion)return;
      metroRaster={half,pixels};
    }
    activeHalf=half;activePois=pois;activeRare=RARE_SPAWNS;waypoint=null;
    imgData.data.set(metroRaster.pixels);mctx.putImageData(imgData,0,0);
    mapSizeLabel(activeHalf);
    if(fullModal?.classList.contains('open'))renderFullMap();
  }

  const worldToBake = (wx, wz) => [
    ((wx + activeHalf) / (activeHalf * 2)) * bakeSize,
    ((wz + activeHalf) / (activeHalf * 2)) * bakeSize
  ];

  function toggleFullMap(force) {
    if (!fullModal) return;
    const open = typeof force === 'boolean' ? force : !fullModal.classList.contains('open');
    if (open) {
      releaseControls?.();
      if (document.pointerLockElement) document.exitPointerLock();
      renderFullMap();
    }
    fullModal.classList.toggle('open', open);
  }

  document.getElementById('wuwa-wrap')?.addEventListener('click', (e) => {
    if (e.target.closest('.wuwa-zoom-btn')) return;
    toggleFullMap(true);
  });
  document.getElementById('wuwa-zoom-in')?.addEventListener('click', (e) => {
    e.stopPropagation();
    zoom = Math.min(1.8, zoom + 0.35);
  });
  document.getElementById('wuwa-zoom-out')?.addEventListener('click', (e) => {
    e.stopPropagation();
    zoom = Math.max(0.65, zoom - 0.35);
  });
  document.getElementById('tactical-map-close')?.addEventListener('click', () => toggleFullMap(false));
  document.getElementById('tactical-clear-pin')?.addEventListener('click', () => {
    waypoint = null;
    renderFullMap();
    showPrompt('WAYPOINT CLEARED', 1.1);
  });

  // A tank pin uses the current live vehicle, not a stale blueprint or destroyed tank.
  const availableTank = br => br?.active ? br.vehicles?.find(v => v.type === 'tank' && !v.destroyed) : null;
  tankPin?.addEventListener('click', () => {
    const tank = availableTank(getBr?.());
    if (!tank) { renderFullMap(); return; }
    waypoint = { x: tank.pos.x, z: tank.pos.z };
    renderFullMap();
    showPrompt('TANK LOCATION PINNED', 1.4);
  });

  if (fullCvs) {
    fullCvs.addEventListener('click', (e) => {
      const rect = fullCvs.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const nz = (e.clientY - rect.top) / Math.max(1, rect.height);
      waypoint = {
        x: Math.round(nx * (activeHalf * 2) - activeHalf),
        z: Math.round(nz * (activeHalf * 2) - activeHalf)
      };
      renderFullMap();
      showPrompt(`WAYPOINT PINNED (${waypoint.x}, ${waypoint.z})`, 1.4);
    });
  }

  let lastFx = 0, lastFz = 0, lastYaw = 0;

  function renderFullMap() {
    if (!fullCtx || !fullCvs) return;
    const S = fullCvs.width;
    fullCtx.clearRect(0, 0, S, S);
    fullCtx.drawImage(mapImg, 0, 0, S, S);

    const toF = (wx, wz) => [
      ((wx + activeHalf) / (activeHalf * 2)) * S,
      ((wz + activeHalf) / (activeHalf * 2)) * S
    ];

    // Grid overlay
    fullCtx.strokeStyle = 'rgba(255,255,255,0.08)';
    fullCtx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const p = (S / 8) * i;
      fullCtx.beginPath(); fullCtx.moveTo(p, 0); fullCtx.lineTo(p, S); fullCtx.stroke();
      fullCtx.beginPath(); fullCtx.moveTo(0, p); fullCtx.lineTo(S, p); fullCtx.stroke();
    }

    // POIs
    fullCtx.font = 'bold 11px monospace';
    fullCtx.textAlign = 'center';
    for (const poi of activePois) {
      const [px, pz] = toF(poi.x, poi.z);
      fullCtx.fillStyle = poi.c;
      fullCtx.fillRect(px - 3, pz - 3, 6, 6);
      fullCtx.fillStyle = 'rgba(7,10,18,0.75)';
      fullCtx.fillText(poi.name, px + 1, pz - 7);
      fullCtx.fillStyle = '#f8fafc';
      fullCtx.fillText(poi.name, px, pz - 8);
    }

    const br = getBr?.();
    const tank = availableTank(br);
    if (tankPin && tankPin.hidden === Boolean(tank)) tankPin.hidden = !tank;
    if (br?.active) {
      if(br.jetpackStash){
        const [x,y]=toF(br.jetpackStash.x,br.jetpackStash.z);
        fullCtx.fillStyle='#fff3cc';
        fullCtx.fillRect(x-4,y-4,3,8);fullCtx.fillRect(x+1,y-4,3,8);
        fullCtx.fillStyle='#05090de0';fullCtx.fillText('JETPACK',x+1,y+17);
        fullCtx.fillStyle='#fff3cc';fullCtx.fillText('JETPACK',x,y+16);
      }
      if(br.delivery){
        const [x,y]=toF(br.delivery.x,br.delivery.z);
        fullCtx.fillStyle='#ffda57';fullCtx.fillRect(x-5,y-5,10,10);fullCtx.fillText('SUPPLY',x,y+18);
      }
      const z = br.zone;
      // Current Blue Zone ring
      const [cx, cz] = toF(z.cur.x, z.cur.z);
      const cr = (z.cur.r / (activeHalf * 2)) * S;
      fullCtx.strokeStyle = '#38bdf8';
      fullCtx.lineWidth = 2.5;
      fullCtx.beginPath(); fullCtx.arc(cx, cz, cr, 0, Math.PI * 2); fullCtx.stroke();

      // Next Safe Zone ring
      const [nx, nz] = toF(z.next.x, z.next.z);
      const nr = (z.next.r / (activeHalf * 2)) * S;
      fullCtx.strokeStyle = '#ffffff';
      fullCtx.setLineDash([6, 4]);
      fullCtx.beginPath(); fullCtx.arc(nx, nz, nr, 0, Math.PI * 2); fullCtx.stroke();
      fullCtx.setLineDash([]);

      // Red Zone
      if (z.redZone) {
        const [rx, rz] = toF(z.redZone.x, z.redZone.z);
        fullCtx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        fullCtx.strokeStyle = '#ef4444';
        fullCtx.beginPath(); fullCtx.arc(rx, rz, (z.redZone.r / (activeHalf * 2)) * S, 0, Math.PI * 2); fullCtx.fill(); fullCtx.stroke();
      }

      // Air drops
      for (const ad of z.airDrops) {
        if (ad.looted) continue;
        const [ax, az] = toF(ad.x, ad.z);
        fullCtx.fillStyle = '#facc15';
        fullCtx.fillRect(ax - 5, az - 5, 10, 10);
      }

      // Rare vehicles
      const rareMarks = [
        ['JET', vehicles.plane?.pos || activeRare.plane, vehicles.plane?.destroyed, '#38bdf8'],
        ['HELI', vehicles.heli?.pos || activeRare.heli, vehicles.heli?.destroyed, '#22d3ee']
      ];
      for (const [lbl, pos, dead, col] of rareMarks) {
        if (dead) continue;
        const [vx, vz] = toF(pos.x, pos.z);
        fullCtx.fillStyle = col;
        fullCtx.fillRect(vx - 4, vz - 4, 8, 8);
        fullCtx.fillStyle = '#fff';
        fullCtx.fillText(lbl, vx, vz + 14);
      }
    }

    if (tank) {
      const [x, y] = toF(tank.pos.x, tank.pos.z);
      fullCtx.save();
      fullCtx.fillStyle = '#ffad65';
      fullCtx.strokeStyle = '#111827';
      fullCtx.lineWidth = 3;
      fullCtx.beginPath();
      fullCtx.moveTo(x, y - 10); fullCtx.lineTo(x + 10, y);
      fullCtx.lineTo(x, y + 10); fullCtx.lineTo(x - 10, y);
      fullCtx.closePath(); fullCtx.stroke(); fullCtx.fill();
      fullCtx.font = 'bold 14px monospace';
      fullCtx.lineJoin = 'round';
      const lx = Math.max(22, Math.min(S - 22, x));
      const ly = y > S - 24 ? y - 15 : y + 23;
      fullCtx.strokeText('TANK', lx, ly); fullCtx.fillText('TANK', lx, ly);
      fullCtx.restore();
    }

    const race = getRacing?.();
    if (race?.active) {
      const pts = race.getTrackSplinePoints?.() || race.track.points;
      fullCtx.strokeStyle = '#22d3ee';
      fullCtx.lineWidth = 3.5;
      fullCtx.beginPath();
      pts.forEach(([x, z], idx) => {
        const [fx, fz] = toF(x, z);
        if (idx === 0) fullCtx.moveTo(fx, fz); else fullCtx.lineTo(fx, fz);
      });
      if(!race.openCourse)fullCtx.closePath();
      fullCtx.stroke();
    }

    if (waypoint) {
      const [wx, wz] = toF(waypoint.x, waypoint.z);
      fullCtx.fillStyle = '#facc15';
      fullCtx.beginPath(); fullCtx.arc(wx, wz, 7, 0, Math.PI * 2); fullCtx.fill();
      fullCtx.strokeStyle = '#0f172a'; fullCtx.lineWidth = 2; fullCtx.stroke();
    }

    const [plx, plz] = toF(lastFx, lastFz);
    fullCtx.save();
    fullCtx.translate(plx, plz);
    fullCtx.rotate(-lastYaw);
    fullCtx.fillStyle = '#ffffff';
    fullCtx.beginPath(); fullCtx.moveTo(0, -10); fullCtx.lineTo(7, 8); fullCtx.lineTo(0, 4); fullCtx.lineTo(-7, 8); fullCtx.closePath(); fullCtx.fill();
    fullCtx.restore();
  }

  function update(fx, fz, yaw, now, biomeName = '') {
    lastFx = fx; lastFz = fz; lastYaw = yaw;
    if (!miniCtx || now - lastDraw < 55) return;
    lastDraw = now;

    if (coordEl) coordEl.textContent = '';
    if (zoneTag && biomeName) zoneTag.textContent = biomeName;

    const W = miniCvs.width || 164;
    const half = W * 0.5;
    // Scale: default shows ~175m radius around player
    const pxPerWorld = (half / 165) * zoom;
    const rot = yaw;

    // Position the rim 'N' compass badge along the circle border
    if (northBadge) {
      const ang = rot - Math.PI / 2;
      const rx = 50 + Math.cos(ang) * 48;
      const ry = 50 + Math.sin(ang) * 48;
      northBadge.style.left = `${rx}%`;
      northBadge.style.top = `${ry}%`;
    }

    miniCtx.clearRect(0, 0, W, W);
    miniCtx.save();
    miniCtx.beginPath();
    miniCtx.arc(half, half, half - 1, 0, Math.PI * 2);
    miniCtx.clip();

    // Draw pre-baked island rotated cleanly around player
    miniCtx.save();
    miniCtx.translate(half, half);
    miniCtx.rotate(rot);
    const [bx, bz] = worldToBake(fx, fz);
    const worldDrawSpan = (activeHalf * 2) * pxPerWorld;
    const scaleFactor = worldDrawSpan / bakeSize;
    miniCtx.scale(scaleFactor, scaleFactor);
    miniCtx.drawImage(mapImg, -bx, -bz);

    const toLocal = (wx, wz) => [(wx - fx) * pxPerWorld, (wz - fz) * pxPerWorld];

    // Revert scale back to screen pixels while keeping rotation
    miniCtx.scale(1 / scaleFactor, 1 / scaleFactor);

    const br = getBr?.();
    syncBrRingGuide(ringGuide,br?.active&&br.phase==='combat'
      ? brRingGuide(br.zone,fx,fz,rot,(half-1)/pxPerWorld):null);
    if (br?.active) {
      const z = br.zone;
      // Safe Zone ring + outside storm tint
      const [zcx, zcz] = toLocal(z.cur.x, z.cur.z);
      miniCtx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      miniCtx.lineWidth = 2;
      miniCtx.beginPath(); miniCtx.arc(zcx, zcz, z.cur.r * pxPerWorld, 0, Math.PI * 2); miniCtx.stroke();

      const [znx, znz] = toLocal(z.next.x, z.next.z);
      miniCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      miniCtx.lineWidth = 1.2;
      miniCtx.setLineDash([4, 3]);
      miniCtx.beginPath(); miniCtx.arc(znx, znz, z.next.r * pxPerWorld, 0, Math.PI * 2); miniCtx.stroke();
      miniCtx.setLineDash([]);

      if (z.redZone) {
        const [rx, rz] = toLocal(z.redZone.x, z.redZone.z);
        miniCtx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        miniCtx.beginPath(); miniCtx.arc(rx, rz, z.redZone.r * pxPerWorld, 0, Math.PI * 2); miniCtx.fill();
      }

      // Parked cars & rare vehicles
      for (const v of br.vehicles || []) {
        if (v.destroyed) continue;
        const [vx, vz] = toLocal(v.pos.x, v.pos.z);
        if (vx * vx + vz * vz > half * half) continue;
        miniCtx.fillStyle = v.type === 'tank' ? '#f97316' : '#cbd5e1';
        miniCtx.fillRect(vx - (v.type === 'tank' ? 3.5 : 2), vz - (v.type === 'tank' ? 3.5 : 2), v.type === 'tank' ? 7 : 4, v.type === 'tank' ? 7 : 4);
      }
      for (const [col, pos, dead] of [
        ['#38bdf8', vehicles.plane?.pos, vehicles.plane?.destroyed],
        ['#22d3ee', vehicles.heli?.pos, vehicles.heli?.destroyed]
      ]) {
        if (!pos || dead) continue;
        const [vx, vz] = toLocal(pos.x, pos.z);
        if (vx * vx + vz * vz <= half * half) {
          miniCtx.fillStyle = col;
          miniCtx.beginPath(); miniCtx.arc(vx, vz, 4, 0, Math.PI * 2); miniCtx.fill();
        }
      }
      // Gunfire sound pings (WuWa / PUBG style orange ripple)
      for (const p of br.gunPings || []) {
        const [gx, gz] = toLocal(p.x, p.z);
        if (gx * gx + gz * gz > half * half) continue;
        miniCtx.strokeStyle = `rgba(249, 115, 22, ${Math.min(1, p.life)})`;
        miniCtx.lineWidth = 2;
        miniCtx.beginPath(); miniCtx.arc(gx, gz, 4 + (1.6 - p.life) * 5, 0, Math.PI * 2); miniCtx.stroke();
      }
      // Supply drops
      for (const ad of z.airDrops || []) {
        if (ad.looted) continue;
        const [ax, az] = toLocal(ad.x, ad.z);
        if (ax * ax + az * az <= half * half) {
          miniCtx.fillStyle = '#facc15';
          miniCtx.fillRect(ax - 3.5, az - 3.5, 7, 7);
        }
      }
    }

    if(br?.active&&br.delivery){
      const [dx,dz]=toLocal(br.delivery.x,br.delivery.z);
      const k=Math.min(1,(half-10)/(Math.hypot(dx,dz)||1));
      miniCtx.fillStyle='#ffda57';miniCtx.fillRect(dx*k-5,dz*k-5,10,10);
    }
    const race = getRacing?.();
    if (race?.active) {
      const pts = race.getTrackSplinePoints?.() || race.track.points;
      miniCtx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
      miniCtx.lineWidth = 4;
      miniCtx.beginPath();
      pts.forEach(([x, z], i) => {
        const [lx, lz] = toLocal(x, z);
        if (i === 0) miniCtx.moveTo(lx, lz); else miniCtx.lineTo(lx, lz);
      });
      if(!race.openCourse)miniCtx.closePath();
      miniCtx.save();miniCtx.strokeStyle='#06192a';miniCtx.lineWidth=9;miniCtx.stroke();miniCtx.restore();miniCtx.stroke();
      const [ncx, ncz] = toLocal(race.nextCheckpoint[0], race.nextCheckpoint[1]);
      miniCtx.fillStyle = '#facc15';
      miniCtx.beginPath(); miniCtx.arc(ncx*Math.min(1,(half-10)/(Math.hypot(ncx,ncz)||1)), ncz*Math.min(1,(half-10)/(Math.hypot(ncx,ncz)||1)), 5, 0, Math.PI * 2); miniCtx.fill();
      for (const b of race.bots) {
        if(b.finished)continue;
        const [bxp, bzp] = toLocal(b.pos.x, b.pos.z);
        if (bxp * bxp + bzp * bzp <= half * half) {
          miniCtx.fillStyle = '#fb923c';
          miniCtx.beginPath(); miniCtx.arc(bxp, bzp, 3.2, 0, Math.PI * 2); miniCtx.fill();
        }
      }
    }

    // Waypoint marker
    if (waypoint) {
      const [wx, wz] = toLocal(waypoint.x, waypoint.z);
      const d = Math.hypot(wx, wz);
      const clampD = Math.min(d, half - 8);
      const scaleW = d > 0.1 ? clampD / d : 1;
      miniCtx.fillStyle = '#facc15';
      miniCtx.beginPath(); miniCtx.arc(wx * scaleW, wz * scaleW, 4.5, 0, Math.PI * 2); miniCtx.fill();
    }

    miniCtx.restore(); // unrotate back to screen space

    // Genshin / WuWa Translucent FOV Vision Cone
    const grad = miniCtx.createRadialGradient(half, half, 2, half, half, half * 0.72);
    grad.addColorStop(0, 'rgba(229, 169, 60, 0.26)');
    grad.addColorStop(1, 'rgba(91, 192, 235, 0.0)');
    miniCtx.fillStyle = grad;
    miniCtx.beginPath();
    miniCtx.moveTo(half, half);
    miniCtx.arc(half, half, half * 0.72, -Math.PI * 0.5 - 0.48, -Math.PI * 0.5 + 0.48);
    miniCtx.closePath();
    miniCtx.fill();

    // Crisp Player Arrow in center
    miniCtx.fillStyle = '#ffffff';
    miniCtx.strokeStyle = '#0f172a';
    miniCtx.lineWidth = 1.5;
    miniCtx.beginPath();
    miniCtx.moveTo(half, half - 7);
    miniCtx.lineTo(half + 5, half + 5);
    miniCtx.lineTo(half, half + 2);
    miniCtx.lineTo(half - 5, half + 5);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.stroke();

    miniCtx.restore();

    if (fullModal?.classList.contains('open')) renderFullMap();
  }

  return {update,toggleFullMap,bakeFromImported,bakeMetropolisCreative,resetDefaultMap,getWaypoint:()=>waypoint};
}
