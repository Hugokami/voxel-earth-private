import { B, H, PISTON_DIRS as DIRS6 } from './world.js';


const DIR_NAMES = ['+X (EAST)', '-X (WEST)', '+Y (UP)', '-Y (DOWN)', '+Z (SOUTH)', '-Z (NORTH)'];
const keyOf = (x, y, z) => `${x},${y},${z}`;
const parseKey = (k) => k.split(',').map(Number);

export function isRedstoneBlock(id) {
  return (id >= B.REDSTONE_DUST && id <= B.TARGET_BLOCK) || id === B.PISTON || id === B.HEAD || id === B.TNT;
}

export class RedstoneEngine {
  constructor(ctx) {
    this.ctx = ctx; // { getBlock, isSolid, applyEdits, audio, igniteTNT, fireDispenser, getEntities, showPrompt }
    this.powerMap = new Map();
    this.blockMeta = new Map(); // "x,y,z" -> { dirIdx, delay, pitch, extended, timer, prevPow, pendingState, pendingTicks }
    this.dirty = new Set();
    this.activeTimed = new Set();
    this.trackedPlates = new Set();
    this.tickAccum = 0;
  }

  getMeta(x, y, z) {
    const k = keyOf(x, y, z);
    let m = this.blockMeta.get(k);
    if (!m) { m = { dirIdx: 2, delay: 1, pitch: 6, extended: false, timer: 0, prevPow: false }; this.blockMeta.set(k, m); }
    return m;
  }

  exportMeta() {
    const out = {};
    for (const [k, v] of this.blockMeta) out[k] = [v.dirIdx, v.delay, v.pitch, v.extended ? 1 : 0];
    return out;
  }

  importMeta(obj) {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, arr] of Object.entries(obj)) {
      if (!/^-?\d+,\d+,-?\d+$/.test(k)||!Array.isArray(arr)||!Number.isInteger(arr[0])||
          !DIRS6[arr[0]]||!Number.isInteger(arr[1])||!Number.isInteger(arr[2])) continue;
      this.blockMeta.set(k, { dirIdx: arr[0] ?? 2, delay: arr[1] ?? 1, pitch: arr[2] ?? 6, extended: Boolean(arr[3]), timer: 0, prevPow: false });
      const [x, y, z] = parseKey(k);
      this.markDirty(x, y, z);
    }
  }

  onBlockPlaced(x, y, z, id, lookDir) {
    const k = keyOf(x, y, z);
    // Pick facing direction from player look vector
    let dirIdx = 2;
    if (id === B.PISTON || id === B.STICKY_PISTON || id === B.DISPENSER || id === B.OBSERVER || id === B.REPEATER_OFF) {
      const ax = Math.abs(lookDir.x), ay = Math.abs(lookDir.y), az = Math.abs(lookDir.z);
      if (id !== B.REPEATER_OFF && ay > ax && ay > az) dirIdx = lookDir.y > 0 ? 2 : 3;
      else if (ax >= az) dirIdx = lookDir.x > 0 ? 0 : 1;
      else dirIdx = lookDir.z > 0 ? 4 : 5;
      // Piston/Dispenser faces toward player on placement, Repeater faces away
      if (id === B.PISTON || id === B.STICKY_PISTON || id === B.DISPENSER) dirIdx ^= 1;
      if (id === B.PISTON || id === B.STICKY_PISTON) this.ctx.setPistonFacing(x,y,z,dirIdx);
      this.blockMeta.set(k, { dirIdx, delay: 1, pitch: 6, extended: false, timer: 0, prevPow: false });
    } else if (id === B.PRESSURE_PLATE) {
      this.trackedPlates.add(k);
    } else if (id === B.NOTE_BLOCK) {
      this.blockMeta.set(k, { dirIdx: 2, delay: 1, pitch: 6, extended: false, timer: 0, prevPow: false });
    }
    this.notifyObserversAround(x, y, z);
    this.markDirty(x, y, z);
  }

  onBlockBroken(x, y, z, prevId) {
    const k = keyOf(x, y, z);
    this.blockMeta.delete(k);
    this.powerMap.delete(k);
    this.activeTimed.delete(k);
    this.trackedPlates.delete(k);
    this.notifyObserversAround(x, y, z);
    this.markDirty(x, y, z);
  }

  notifyObserversAround(x, y, z) {
    for (const [dx, dy, dz] of DIRS6) {
      const ox = x + dx, oy = y + dy, oz = z + dz;
      const oid = this.ctx.getBlock(ox, oy, oz);
      if (oid === B.OBSERVER) {
        const ok = keyOf(ox, oy, oz);
        const m = this.getMeta(ox, oy, oz);
        m.timer = 0.25;
        this.activeTimed.add(ok);
        this.ctx.applyEdits([[ok, B.OBSERVER_ON]], false);
        this.markDirty(ox, oy, oz);
      }
    }
  }

  pulseTarget(x, y, z) {
    if (this.ctx.getBlock(x, y, z) !== B.TARGET_BLOCK) return;
    const k = keyOf(x, y, z);
    const m = this.getMeta(x, y, z);
    m.timer = 0.5;
    this.activeTimed.add(k);
    this.ctx.audio.playRedstoneClick();
    this.markDirty(x, y, z);
  }

  interact(x, y, z, isWrench = false) {
    const id = this.ctx.getBlock(x, y, z);
    const k = keyOf(x, y, z);
    if (isWrench) {
      if (id === B.PISTON || id === B.STICKY_PISTON || id === B.REPEATER_OFF || id === B.REPEATER_ON || id === B.OBSERVER || id === B.DISPENSER) {
        const m = this.getMeta(x, y, z);
        const maxD = (id === B.REPEATER_OFF || id === B.REPEATER_ON) ? 4 : 6;
        const dirs = maxD === 4 ? [0, 1, 4, 5] : [0, 1, 2, 3, 4, 5];
        const cur = dirs.indexOf(m.dirIdx);
        const piston = id === B.PISTON || id === B.STICKY_PISTON;
        if (piston && m.extended) this.triggerPiston(x,y,z,id,false);
        m.dirIdx = dirs[(cur + 1) % dirs.length];
        if (piston) this.ctx.setPistonFacing(x,y,z,m.dirIdx);
        this.ctx.audio.playRedstoneClick();
        this.ctx.showPrompt(`ROTATED TO ${DIR_NAMES[m.dirIdx]}`, 1.2);
        this.markDirty(x, y, z);
        return true;
      }
      return false;
    }
    if (id === B.LEVER_OFF || id === B.LEVER_ON) {
      this.ctx.applyEdits([[k, id === B.LEVER_OFF ? B.LEVER_ON : B.LEVER_OFF]], false);
      this.ctx.audio.playRedstoneClick();
      this.markDirty(x, y, z);
      return true;
    }
    if (id === B.BUTTON_OFF) {
      const m = this.getMeta(x, y, z);
      m.timer = 1.0;
      this.activeTimed.add(k);
      this.ctx.applyEdits([[k, B.BUTTON_ON]], false);
      this.ctx.audio.playRedstoneClick();
      this.markDirty(x, y, z);
      return true;
    }
    if (id === B.REPEATER_OFF || id === B.REPEATER_ON) {
      const m = this.getMeta(x, y, z);
      m.delay = (m.delay % 4) + 1;
      this.ctx.audio.playRedstoneClick();
      this.ctx.showPrompt(`REPEATER DELAY: ${m.delay} TICKS`, 1.1);
      this.markDirty(x, y, z);
      return true;
    }
    if (id === B.NOTE_BLOCK) {
      const m = this.getMeta(x, y, z);
      m.pitch = (m.pitch + 1) % 25;
      this.ctx.audio.playNoteBlock(m.pitch);
      this.ctx.showPrompt(`NOTE BLOCK PITCH: ${m.pitch}`, 1.0);
      return true;
    }
    return false;
  }

  inspect(x, y, z) {
    const id = this.ctx.getBlock(x, y, z);
    if (!isRedstoneBlock(id)) return '';
    const k = keyOf(x, y, z);
    const sig = this.powerMap.get(k) || 0;
    const m = this.blockMeta.get(k);
    const extra = m ? ` · FACING: ${DIR_NAMES[m.dirIdx] || 'UP'}${id === B.REPEATER_OFF || id === B.REPEATER_ON ? ` · DELAY: ${m.delay}T` : ''}` : '';
    return `REDSTONE SIGNAL: ${sig} / 15${extra}`;
  }

  markDirty(x, y, z) {
    this.dirty.add(keyOf(x, y, z));
    for (const [dx, dy, dz] of DIRS6) this.dirty.add(keyOf(x + dx, y + dy, z + dz));
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      this.dirty.add(keyOf(x + dx, y + 1, z + dz));
      this.dirty.add(keyOf(x + dx, y - 1, z + dz));
    }
  }

  isPowerSource(x, y, z, id) {
    if (id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH || id === B.LEVER_ON || id === B.BUTTON_ON || id === B.PRESSURE_PLATE_ON || id === B.OBSERVER_ON || id === B.REPEATER_ON) return true;
    if (id === B.TARGET_BLOCK) {
      const m = this.blockMeta.get(keyOf(x, y, z));
      return Boolean(m && m.timer > 0);
    }
    return false;
  }

  triggerPiston(x, y, z, id, powered) {
    const k = keyOf(x, y, z);
    const m = this.getMeta(x, y, z);
    const [dx, dy, dz] = DIRS6[m.dirIdx ?? 2];
    const isSticky = id === B.STICKY_PISTON;
    const headId = isSticky ? B.STICKY_HEAD : B.HEAD;
    const hx = x + dx, hy = y + dy, hz = z + dz;

    if (powered && !m.extended) {
      let pushCount = 0;
      let ex = hx, ey = hy, ez = hz;
      while (pushCount < 12 && ey > 0 && ey < H - 1) {
        const bid = this.ctx.getBlock(ex, ey, ez);
        if (bid === B.AIR || bid === B.WATER) break;
        if (bid === B.PISTON || bid === B.STICKY_PISTON || bid === 49 || bid === B.HEAD || bid === B.STICKY_HEAD || bid === B.CHEST) return; // unmovable
        pushCount++;
        ex += dx; ey += dy; ez += dz;
      }
      if (ey <= 0 || ey >= H - 1) return;
      const tailId = this.ctx.getBlock(ex, ey, ez);
      if (tailId !== B.AIR && tailId !== B.WATER) return;
      const edits = [];
      for (let i = pushCount; i >= 1; i--) {
        const sx = x + dx * i, sy = y + dy * i, sz = z + dz * i;
        const tx = sx + dx, ty = sy + dy, tz = sz + dz;
        edits.push([keyOf(tx, ty, tz), this.ctx.getBlock(sx, sy, sz)]);
      }
      edits.push([keyOf(hx, hy, hz), headId]);
      m.extended = true;
      this.ctx.applyEdits(edits, false);
      this.ctx.audio.playPistonSfx(true);
      this.markDirty(hx, hy, hz);
    } else if (!powered && m.extended) {
      const edits = [[keyOf(hx, hy, hz), B.AIR]];
      if (isSticky) {
        const px = hx + dx, py = hy + dy, pz = hz + dz;
        const pullId = this.ctx.getBlock(px, py, pz);
        if (pullId !== B.AIR && pullId !== B.WATER && pullId !== B.PISTON && pullId !== B.STICKY_PISTON && pullId !== 49 && pullId !== B.HEAD && pullId !== B.STICKY_HEAD && pullId !== B.CHEST) {
          edits[0] = [keyOf(hx, hy, hz), pullId];
          edits.push([keyOf(px, py, pz), B.AIR]);
        }
      }
      m.extended = false;
      this.ctx.applyEdits(edits, false);
      this.ctx.audio.playPistonSfx(false);
      this.markDirty(hx, hy, hz);
    }
  }

  solveNetwork() {
    if (this.dirty.size === 0) return;
    // Gather connected redstone cluster up to 180 nodes around dirty seeds
    const cluster = new Set();
    const visitQ = [];
    for (const dk of this.dirty) {
      if (!cluster.has(dk)) { cluster.add(dk); visitQ.push(dk); }
    }
    this.dirty.clear();

    let qi = 0;
    while (qi < visitQ.length && cluster.size < 220) {
      const [cx, cy, cz] = parseKey(visitQ[qi++]);
      for (const [dx, dy, dz] of DIRS6) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz;
        const nk = keyOf(nx, ny, nz);
        if (cluster.has(nk)) continue;
        const nid = this.ctx.getBlock(nx, ny, nz);
        if (isRedstoneBlock(nid)) { cluster.add(nk); visitQ.push(nk); }
      }
      // Step-up/down dust connectivity
      for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        for (const dy of [-1, 1]) {
          const nk = keyOf(cx + dx, cy + dy, cz + dz);
          if (cluster.has(nk)) continue;
          const nid = this.ctx.getBlock(cx + dx, cy + dy, cz + dz);
          if (nid === B.REDSTONE_DUST || nid === B.REDSTONE_DUST_ON) { cluster.add(nk); visitQ.push(nk); }
        }
      }
    }

    // 15-Level BFS from all active sources in cluster
    const nextPower = new Map();
    const bfs = [];
    for (const k of cluster) {
      const [x, y, z] = parseKey(k);
      const id = this.ctx.getBlock(x, y, z);
      if (this.isPowerSource(x, y, z, id)) {
        nextPower.set(k, 15);
        bfs.push([x, y, z, 15, id]);
      }
    }

    let bi = 0;
    while (bi < bfs.length) {
      const [x, y, z, sig, srcId] = bfs[bi++];
      if (sig <= 1) continue;
      // Directional output for repeaters/observers
      let dirs = DIRS6;
      if (srcId === B.REPEATER_ON || srcId === B.OBSERVER_ON) {
        const m = this.getMeta(x, y, z);
        dirs = [DIRS6[m.dirIdx ?? 0]];
      }
      for (const [dx, dy, dz] of dirs) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        const nk = keyOf(nx, ny, nz);
        const nid = this.ctx.getBlock(nx, ny, nz);
        const nextSig = (nid === B.REDSTONE_DUST || nid === B.REDSTONE_DUST_ON) ? sig - 1 : sig - 1;
        if (nextSig > (nextPower.get(nk) || 0)) {
          nextPower.set(nk, nextSig);
          if (nid === B.REDSTONE_DUST || nid === B.REDSTONE_DUST_ON) {
            bfs.push([nx, ny, nz, nextSig, nid]);
          }
        }
      }
      if (srcId === B.REDSTONE_DUST || srcId === B.REDSTONE_DUST_ON) {
        for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          for (const dy of [-1, 1]) {
            const nx = x + dx, ny = y + dy, nz = z + dz;
            const nid = this.ctx.getBlock(nx, ny, nz);
            if (nid === B.REDSTONE_DUST || nid === B.REDSTONE_DUST_ON) {
              const nk = keyOf(nx, ny, nz);
              if (sig - 1 > (nextPower.get(nk) || 0)) {
                nextPower.set(nk, sig - 1);
                bfs.push([nx, ny, nz, sig - 1, nid]);
              }
            }
          }
        }
      }
    }

    // Apply visual & mechanical state changes
    const edits = [];
    const pistonsToRun = [];
    for (const k of cluster) {
      const [x, y, z] = parseKey(k);
      const id = this.ctx.getBlock(x, y, z);
      const sig = nextPower.get(k) || 0;
      const powered = sig > 0;
      this.powerMap.set(k, sig);

      if (id === B.REDSTONE_DUST && powered) edits.push([k, B.REDSTONE_DUST_ON]);
      else if (id === B.REDSTONE_DUST_ON && !powered) edits.push([k, B.REDSTONE_DUST]);
      else if (id === B.REDSTONE_LAMP && powered) edits.push([k, B.REDSTONE_LAMP_ON]);
      else if (id === B.REDSTONE_LAMP_ON && !powered) edits.push([k, B.REDSTONE_LAMP]);
      else if (id === B.TNT && powered) this.ctx.igniteTNT(x, y, z);
      else if (id === B.PISTON || id === B.STICKY_PISTON) pistonsToRun.push([x, y, z, id, powered]);
      else if (id === B.REPEATER_OFF || id === B.REPEATER_ON) {
        const m = this.getMeta(x, y, z);
        const [dx, dy, dz] = DIRS6[m.dirIdx ?? 0];
        const inSig = nextPower.get(keyOf(x - dx, y - dy, z - dz)) || 0;
        const wantOn = inSig > 0;
        if (wantOn !== (id === B.REPEATER_ON)) {
          m.pendingState = wantOn;
          m.pendingTicks = m.delay || 1;
          this.activeTimed.add(k);
        }
      } else if (id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF) {
        const belowSig = nextPower.get(keyOf(x, y - 1, z)) || 0;
        if (id === B.REDSTONE_TORCH && belowSig > 0) { edits.push([k, B.REDSTONE_TORCH_OFF]); this.markDirty(x, y, z); }
        else if (id === B.REDSTONE_TORCH_OFF && belowSig === 0) { edits.push([k, B.REDSTONE_TORCH]); this.markDirty(x, y, z); }
      } else if (id === B.DISPENSER) {
        const m = this.getMeta(x, y, z);
        if (powered && !m.prevPow) {
          const [dx, dy, dz] = DIRS6[m.dirIdx ?? 0];
          this.ctx.fireDispenser(x + 0.5 + dx * 0.8, y + 0.5 + dy * 0.8, z + 0.5 + dz * 0.8, dx, dy, dz);
        }
        m.prevPow = powered;
      } else if (id === B.NOTE_BLOCK) {
        const m = this.getMeta(x, y, z);
        if (powered && !m.prevPow) this.ctx.audio.playNoteBlock(m.pitch || 6);
        m.prevPow = powered;
      }
    }

    if (edits.length > 0) this.ctx.applyEdits(edits, false);
    for (const [px, py, pz, pid, pow] of pistonsToRun) this.triggerPiston(px, py, pz, pid, pow);
  }

  tick(dt) {
    this.tickAccum += dt;
    if (this.tickAccum < 0.1) return; // 10 Hz Redstone ticks
    const stepDt = this.tickAccum;
    this.tickAccum = 0;

    // Pressure plate entity detection
    if (this.trackedPlates.size > 0) {
      const ents = this.ctx.getEntities();
      const plateEdits = [];
      for (const pk of this.trackedPlates) {
        const [x, y, z] = parseKey(pk);
        const curId = this.ctx.getBlock(x, y, z);
        if (curId !== B.PRESSURE_PLATE && curId !== B.PRESSURE_PLATE_ON) { this.trackedPlates.delete(pk); continue; }
        let pressed = false;
        for (let i = 0; i < ents.length; i++) {
          const e = ents[i];
          if (Math.abs(e.x - (x + 0.5)) < 0.9 && Math.abs(e.z - (z + 0.5)) < 0.9 && Math.abs(e.y - y) < 1.2) { pressed = true; break; }
        }
        if (pressed && curId === B.PRESSURE_PLATE) { plateEdits.push([pk, B.PRESSURE_PLATE_ON]); this.markDirty(x, y, z); }
        else if (!pressed && curId === B.PRESSURE_PLATE_ON) { plateEdits.push([pk, B.PRESSURE_PLATE]); this.markDirty(x, y, z); }
      }
      if (plateEdits.length > 0) this.ctx.applyEdits(plateEdits, false);
    }

    // Buttons, Observers, Target Blocks & Repeater Delays
    if (this.activeTimed.size > 0) {
      const timedEdits = [];
      for (const tk of [...this.activeTimed]) {
        const [x, y, z] = parseKey(tk);
        const id = this.ctx.getBlock(x, y, z);
        const m = this.blockMeta.get(tk);
        if (!m) { this.activeTimed.delete(tk); continue; }
        if (m.pendingTicks > 0) {
          m.pendingTicks--;
          if (m.pendingTicks === 0 && (id === B.REPEATER_OFF || id === B.REPEATER_ON)) {
            timedEdits.push([tk, m.pendingState ? B.REPEATER_ON : B.REPEATER_OFF]);
            this.markDirty(x, y, z);
            this.activeTimed.delete(tk);
          }
          continue;
        }
        if (m.timer > 0) {
          m.timer -= stepDt;
          if (m.timer <= 0) {
            m.timer = 0;
            if (id === B.BUTTON_ON) timedEdits.push([tk, B.BUTTON_OFF]);
            else if (id === B.OBSERVER_ON) timedEdits.push([tk, B.OBSERVER]);
            this.markDirty(x, y, z);
            this.activeTimed.delete(tk);
          }
        }
      }
      if (timedEdits.length > 0) this.ctx.applyEdits(timedEdits, false);
    }

    if (this.dirty.size > 0) this.solveNetwork();
  }
}
