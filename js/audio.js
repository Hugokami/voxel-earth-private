/* ============================================================
   8. NOISE-FREE MUSICAL WEB AUDIO + COLLISION THUD SFX
   ============================================================ */
export class AudioEngine {
  setVehicleProvider(fn) { this.getVehicles = fn; }
  constructor() {
    this.ctx=null; this.master=null;
    this.mix={master:100,music:100,ambient:100,engine:100,effects:100,ui:70};
    this.buses={};this.muted=false;
    try{
      const prefs=JSON.parse(localStorage.getItem('ve_mix_v1'));
      for(const id in this.mix)if(Number.isFinite(prefs?.[id]))this.mix[id]=Math.max(0,Math.min(100,prefs[id]));
      this.muted=prefs?.muted===true;
    }catch{}
    this.engOsc = null; this.engGain = null; this.engFilter = null;
    this.jetNodes = null; this.heliNodes = null;
    this.nextNoteTime = 0; this.step = 0; this.bar = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.36; this.master.connect(this.ctx.destination);
    for(const id in this.mix)if(id!=='master'){
      const bus=this.buses[id]=this.ctx.createGain();
      bus.connect(this.master);
    }
    this.applyMix();
    const rate = this.ctx.sampleRate, len = rate * 2.4, imp = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { lp = lp * 0.86 + ((Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5)) * 0.14; d[i] = lp * 0.48; }
    }
    this.reverb = this.ctx.createConvolver(); this.reverb.buffer = imp;
    const rg = this.ctx.createGain(); rg.gain.value = 0.46; this.reverb.connect(rg); rg.connect(this.buses.music);

    // Ground/water vehicle engine synth
    this.engOsc = this.ctx.createOscillator(); this.engOsc.type = 'sawtooth'; this.engOsc.frequency.value = 55;
    this.engFilter = this.ctx.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 180;
    this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0;
    this.engOsc.connect(this.engFilter); this.engFilter.connect(this.engGain); this.engGain.connect(this.buses.engine); this.engOsc.start();

    // Shared 3-second pink/brown noise buffer for realistic Jet & Helicopter synthesis
    const nLen = rate * 3, nBuf = this.ctx.createBuffer(1, nLen, rate), nd = nBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.96300 * b1 + w * 0.296516; b2 = 0.57000 * b2 + w * 1.052691;
      nd[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.1848) * 0.14));
    }
    this.noiseBuffer = nBuf;
    const wind=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter();
    wind.buffer=nBuf;wind.loop=true;
    filter.type='lowpass';filter.frequency.value=1250;
    this.weather=this.ctx.createGain();this.weather.gain.value=0;
    wind.connect(filter);filter.connect(this.weather);this.weather.connect(this.buses.ambient);wind.start();

    // 1) Realistic Jet Turbofan + Afterburner Synthesizer
    const jetNoise = this.ctx.createBufferSource(); jetNoise.buffer = nBuf; jetNoise.loop = true;
    const jetFilter = this.ctx.createBiquadFilter(); jetFilter.type = 'lowpass'; jetFilter.frequency.value = 220; jetFilter.Q.value = 1.1;
    const jetRoarGain = this.ctx.createGain(); jetRoarGain.gain.value = 0;
    jetNoise.connect(jetFilter); jetFilter.connect(jetRoarGain); jetRoarGain.connect(this.buses.engine); jetNoise.start();

    const jetTurb1 = this.ctx.createOscillator(); jetTurb1.type = 'sine'; jetTurb1.frequency.value = 780;
    const jetTurb2 = this.ctx.createOscillator(); jetTurb2.type = 'triangle'; jetTurb2.frequency.value = 1560;
    const jetTurbGain = this.ctx.createGain(); jetTurbGain.gain.value = 0;
    jetTurb1.connect(jetTurbGain); jetTurb2.connect(jetTurbGain); jetTurbGain.connect(this.buses.engine);
    jetTurb1.start(); jetTurb2.start();

    const jetSub = this.ctx.createOscillator(); jetSub.type = 'sawtooth'; jetSub.frequency.value = 52;
    const jetSubFlt = this.ctx.createBiquadFilter(); jetSubFlt.type = 'lowpass'; jetSubFlt.frequency.value = 110;
    const jetSubGain = this.ctx.createGain(); jetSubGain.gain.value = 0;
    jetSub.connect(jetSubFlt); jetSubFlt.connect(jetSubGain); jetSubGain.connect(this.buses.engine); jetSub.start();
    this.jetNodes = { jetFilter, jetRoarGain, jetTurb1, jetTurb2, jetTurbGain, jetSub, jetSubGain };

    // 2) Realistic Helicopter Rotor Blade-Slap ("wop-wop-wop") + Turboshaft Synthesizer
    const heliNoise = this.ctx.createBufferSource(); heliNoise.buffer = nBuf; heliNoise.loop = true;
    const heliFlt = this.ctx.createBiquadFilter(); heliFlt.type = 'bandpass'; heliFlt.frequency.value = 165; heliFlt.Q.value = 1.4;
    const heliChopGain = this.ctx.createGain(); heliChopGain.gain.value = 0.55;
    const heliLfo = this.ctx.createOscillator(); heliLfo.type = 'sine'; heliLfo.frequency.value = 12.5;
    const heliLfoDepth = this.ctx.createGain(); heliLfoDepth.gain.value = 0.45;
    heliLfo.connect(heliLfoDepth); heliLfoDepth.connect(heliChopGain.gain);
    const heliMasterGain = this.ctx.createGain(); heliMasterGain.gain.value = 0;
    heliNoise.connect(heliFlt); heliFlt.connect(heliChopGain); heliChopGain.connect(heliMasterGain); heliMasterGain.connect(this.buses.engine);
    heliNoise.start(); heliLfo.start();

    const heliShaft = this.ctx.createOscillator(); heliShaft.type = 'sawtooth'; heliShaft.frequency.value = 135;
    const heliShaftFlt = this.ctx.createBiquadFilter(); heliShaftFlt.type = 'lowpass'; heliShaftFlt.frequency.value = 320;
    const heliShaftGain = this.ctx.createGain(); heliShaftGain.gain.value = 0;
    heliShaft.connect(heliShaftFlt); heliShaftFlt.connect(heliShaftGain); heliShaftGain.connect(this.buses.engine); heliShaft.start();
    this.heliNodes = { heliFlt, heliLfo, heliMasterGain, heliShaft, heliShaftGain };

    this.nextNoteTime = this.ctx.currentTime + 0.15;
    setInterval(() => this.scheduleMusic(), 80);
  }
  playPadChord(freqs, time, dur, vol) {
    if (!this.ctx || this.muted) return;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass';
    flt.Q.value = 1.6;
    flt.frequency.setValueAtTime(280, time);
    flt.frequency.linearRampToValueAtTime(980, time + dur * 0.48);
    flt.frequency.exponentialRampToValueAtTime(260, time + dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    flt.connect(env); env.connect(this.buses.music); env.connect(this.reverb);
    for (const f of freqs) {
      for (const det of [-8, 0, 8]) {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, time); o.detune.setValueAtTime(det, time);
        o.connect(flt); o.start(time); o.stop(time + dur + 0.08);
      }
    }
  }
  playPluck(freq, time, dur, vol) {
    if (!this.ctx || this.muted) return;
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, time); o2.frequency.setValueAtTime(freq * 0.996, time);
    const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.Q.value = 2.2;
    flt.frequency.setValueAtTime(freq * 3.8, time); flt.frequency.exponentialRampToValueAtTime(Math.max(190, freq * 0.95), time + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time); g.gain.linearRampToValueAtTime(vol, time + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o1.connect(flt); o2.connect(flt); flt.connect(g); g.connect(this.buses.music); g.connect(this.reverb);
    o1.start(time); o2.start(time); o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05);
  }
  playSubPulse(freq, time, dur, vol) {
    if (!this.ctx || this.muted) return;
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, time); o2.frequency.setValueAtTime(freq * 0.5, time);
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(320, time); flt.frequency.exponentialRampToValueAtTime(140, time + dur);
    g.gain.setValueAtTime(0.0001, time); g.gain.linearRampToValueAtTime(vol, time + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o1.connect(flt); o2.connect(flt); flt.connect(g); g.connect(this.buses.music);
    o1.start(time); o2.start(time); o1.stop(time + dur + 0.04); o2.stop(time + dur + 0.04);
  }
  scheduleMusic() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Dark synthwave atmospheric progression inspired by Memory Reboot (F#m9 -> Dmaj7 -> A -> E)
    const prog = [
      { pad: [185.00, 220.00, 277.18, 415.30], arp: [369.99, 440.00, 554.37, 830.61, 554.37, 440.00, 369.99, 277.18], bass: 92.50 },
      { pad: [146.83, 220.00, 277.18, 369.99], arp: [293.66, 369.99, 440.00, 659.25, 440.00, 369.99, 293.66, 220.00], bass: 73.42 },
      { pad: [220.00, 277.18, 329.63, 415.30], arp: [440.00, 554.37, 659.25, 830.61, 659.25, 554.37, 440.00, 329.63], bass: 110.00 },
      { pad: [164.81, 207.65, 246.94, 369.99], arp: [329.63, 415.30, 493.88, 739.99, 493.88, 415.30, 329.63, 246.94], bass: 82.41 }
    ];
    if(this.nextNoteTime<this.ctx.currentTime-.5)this.nextNoteTime=this.ctx.currentTime;
    while (this.nextNoteTime < this.ctx.currentTime + 0.35) {
      const barIdx = Math.floor(this.step / 16) % prog.length;
      const ch = prog[barIdx];
      const s = this.step % 16;
      if (s === 0) this.playPadChord(ch.pad, this.nextNoteTime, 4.4, 0.026);
      if (s % 2 === 0) this.playSubPulse(ch.bass, this.nextNoteTime, 0.28, s % 4 === 0 ? 0.09 : 0.055);
      if (s % 2 === 0 || s === 11 || s === 15) {
        const note = ch.arp[(s + barIdx * 2) % ch.arp.length];
        this.playPluck(note, this.nextNoteTime, 0.45, 0.032);
      }
      this.nextNoteTime += 0.255; this.step++;
    }
  }
  updateEngine(activeType, normSpeed) {
    if (!this.ctx || !this.engGain) return;
    const now = this.ctx.currentTime;
    const isPlane = activeType === 'plane' && !this.muted;
    const isHeli = activeType === 'heli' && !this.muted;
    if (this.jetNodes) {
      const thr = (this.getVehicles?.().plane) ? (this.getVehicles?.().plane).throttle : normSpeed;
      const pwr = Math.max(0.05, Math.min(1, thr * 0.75 + normSpeed * 0.35));
      this.jetNodes.jetFilter.frequency.setTargetAtTime(140 + pwr * 580, now, 0.1);
      this.jetNodes.jetRoarGain.gain.setTargetAtTime(isPlane ? 0.06 + pwr * 0.14 : 0, now, 0.1);
      this.jetNodes.jetTurbGain.gain.setTargetAtTime(0, now, 0.05);
      this.jetNodes.jetSubGain.gain.setTargetAtTime(0, now, 0.05);
    }
    if (this.heliNodes) {
      const heli = this.getVehicles?.().heli;
      const pwr = Math.min(1, normSpeed + Math.abs(heli ? heli.vy : 0) * 0.045);
      const rpm = heli ? heli.rotorRpm : 0.6;
      this.heliNodes.heliLfo.frequency.setTargetAtTime(11.0 + rpm * 5.5 + pwr * 3.5, now, 0.1);
      this.heliNodes.heliFlt.frequency.setTargetAtTime(140 + pwr * 210, now, 0.09);
      this.heliNodes.heliMasterGain.gain.setTargetAtTime(isHeli ? 0.32 + pwr * 0.24 : 0, now, 0.08);
      this.heliNodes.heliShaft.frequency.setTargetAtTime(125 + pwr * 55, now, 0.1);
      this.heliNodes.heliShaftGain.gain.setTargetAtTime(isHeli ? 0.032 + pwr * 0.025 : 0, now, 0.08);
    }
    if (activeType === 'plane' || activeType === 'heli' || this.muted || activeType === 'foot' || normSpeed < 0.01) {
      this.engGain.gain.setTargetAtTime(0, now, 0.08); return;
    }
    const base = activeType === 'car' ? 54 : 58;
    this.engOsc.frequency.setTargetAtTime(base + normSpeed * 105, now, 0.06);
    this.engFilter.frequency.setTargetAtTime(160 + normSpeed * 420, now, 0.06);
    this.engGain.gain.setTargetAtTime(0.045 + normSpeed * 0.06, now, 0.08);
  }
  foley(kind){
    if(!this.ctx||this.muted||!this.noiseBuffer)return;
    const [start,end,duration,volume]={
      splash:[4200,260,.56,.48],stroke:[1850,380,.34,.27],fabric:[900,240,.68,.52],
      gravel:[3000,610,.095,.12],reload:[5200,1900,.12,.2],land:[820,160,.2,.45]
    }[kind];
    const c=this.ctx,t=c.currentTime,src=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain();
    src.buffer=this.noiseBuffer;src.loop=true;filter.type='bandpass';
    filter.frequency.setValueAtTime(start,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+.012);
    g.gain.exponentialRampToValueAtTime(.001,t+duration);
    src.connect(filter);filter.connect(g);g.connect(this.buses.effects);
    src.start(t,Math.random()*src.buffer.duration);src.stop(t+duration);
  }
  playStep() {
    this.foley('gravel');
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(95 + Math.random() * 25, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.06);
    g.gain.setValueAtTime(0.065, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.07);
  }
  playBlockSfx(isPlace) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(isPlace ? 340 : 185, now); o.frequency.exponentialRampToValueAtTime(isPlace ? 160 : 75, now + 0.08);
    g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.1);
  }
  thunder(sheltered){
    if(!this.ctx||this.muted||!this.noiseBuffer)return;
    const ctx=this.ctx,t=ctx.currentTime+.45,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=this.noiseBuffer;source.loop=true;
    filter.type='lowpass';filter.frequency.setValueAtTime(330,t);filter.frequency.exponentialRampToValueAtTime(65,t+2);
    gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(sheltered?.18:.48,t+.13);
    gain.gain.exponentialRampToValueAtTime(.001,t+2.6);
    source.connect(filter);filter.connect(gain);gain.connect(this.buses.ambient);
    source.start(t);source.stop(t+2.7);
  }
  playBump() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(115, now); o.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.17);
  }
  playExplosion() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(), flt = this.ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, now); o.frequency.exponentialRampToValueAtTime(22, now + 0.55);
    flt.type = 'lowpass'; flt.frequency.value = 180; g.gain.setValueAtTime(0.38, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    o.connect(flt); flt.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.62);
  }
  playSwordSwing() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(950, now); flt.frequency.exponentialRampToValueAtTime(280, now + 0.14);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(flt); flt.connect(g); g.connect(this.buses.effects); src.start(now); src.stop(now + 0.16);
  }
  playGunshot(kind = 'rifle',volume=1) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
    const g = this.ctx.createGain();
    const isSniper = kind === 'sniper', isShot = kind === 'shotgun', isRpg = kind === 'rpg';
    const dur = isSniper ? 0.34 : (isRpg ? 0.42 : (isShot ? 0.25 : 0.11));
    flt.frequency.setValueAtTime(isSniper ? 1400 : (isRpg ? 260 : (isShot ? 780 : 1200)), now);
    flt.frequency.exponentialRampToValueAtTime(140, now + dur);
    g.gain.setValueAtTime(volume*(isSniper ? 0.45 : (isShot ? 0.40 : 0.26)), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(this.buses.effects); src.start(now); src.stop(now + dur + 0.02);
    const punch = this.ctx.createOscillator(), pg = this.ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(isSniper ? 160 : (isRpg ? 110 : 190), now);
    punch.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    pg.gain.setValueAtTime(volume*.28, now); pg.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    punch.connect(pg); pg.connect(this.buses.effects); punch.start(now); punch.stop(now + 0.11);
  }
  playMobSfx(kind = 'hit') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'creeper_hiss' && this.noiseBuffer) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 1800;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(flt); flt.connect(g); g.connect(this.buses.ambient); src.start(now); src.stop(now + 0.56);
      return;
    }
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    if (kind === 'villager') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(210, now); o.frequency.linearRampToValueAtTime(175, now + 0.18);
      g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else if (kind === 'zombie') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, now); o.frequency.linearRampToValueAtTime(78, now + 0.28);
      g.gain.setValueAtTime(0.11, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    } else {
      o.type = 'square'; o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }
    o.connect(g); g.connect(this.buses.ambient); o.start(now); o.stop(now + 0.32);
  }
  playPistonSfx(extend = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(extend ? 115 : 165, now);
    o.frequency.exponentialRampToValueAtTime(extend ? 185 : 72, now + 0.11);
    g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.13);
  }
  playRedstoneClick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(520, now); o.frequency.exponentialRampToValueAtTime(240, now + 0.04);
    g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.05);
  }
  playMarketExitCue(){
    if(this.ctx?.state!=='running'||this.muted||!this.mix.master||!this.mix.effects||!this.buses.effects)return;
    const ctx=this.ctx,start=ctx.currentTime;
    for(const [offset,hz,volume] of [[0,546,.042],[.056,728,.034]]){
      const t=start+offset,o=ctx.createOscillator(),g=ctx.createGain();
      o.type='triangle';o.frequency.setValueAtTime(hz,t);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.014);
      g.gain.exponentialRampToValueAtTime(.0001,t+.16);
      o.connect(g);g.connect(this.buses.effects);o.start(t);o.stop(t+.17);
    }
  }
  playNoteBlock(semitone = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = 185 * Math.pow(2, (semitone % 25) / 12);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    o.connect(g); g.connect(this.buses.effects); o.start(now); o.stop(now + 0.34);
  }
  applyMix(){
    if(this.master){
      this.master.gain.setTargetAtTime(this.muted?0:.0036*this.mix.master,this.ctx.currentTime,.018);
      for(const [key,bus] of Object.entries(this.buses)){
        const duck=key==='music'&&this.custom&&!this.custom.paused?0:1;
        bus.gain.setTargetAtTime(duck*this.mix[key]/100,this.ctx.currentTime,.018);
      }
    }
    if(this.custom){
      this.custom.muted=this.muted;
      this.custom.volume=this.trackLevel*this.mix.master*this.mix.music/10000;
    }
  }
  setWeather(rain){
    if(!this.weather||this.rain===rain)return;
    this.rain=rain;
    this.weather.gain.setTargetAtTime(rain?.12:0,this.ctx.currentTime,.35);
  }
  connectMusic(custom,level){
    this.trackLevel=level;this.custom=custom;
    for(const event of ['playing','pause','ended'])custom.addEventListener(event,()=>this.applyMix());
    this.applyMix();
  }
  click(){
    if(!this.ctx||this.muted||!this.mix.ui)return;
    const at=this.ctx.currentTime;
    if(at-this.lastClick<.055)return;
    this.lastClick=at;
    const node=this.ctx.createOscillator(),gain=this.ctx.createGain();
    node.frequency.setValueAtTime(740,at);node.frequency.exponentialRampToValueAtTime(490,at+.05);
    gain.gain.setValueAtTime(.06,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.055);
    node.connect(gain);gain.connect(this.buses.ui);node.start();node.stop(at+.06);
  }
  saveMix(){
    this.applyMix();
    try{localStorage.setItem('ve_mix_v1',JSON.stringify({...this.mix,muted:this.muted}));}catch{}
  }
  toggleMute(){this.muted=!this.muted;this.saveMix();return this.muted;}
}


