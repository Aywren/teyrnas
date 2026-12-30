import { Howl, Howler } from 'howler';

export type SfxKey =
  | 'click'
  | 'rapier'
  | 'pemberton_rapier'
  | 'greatsword'
  | 'staff'
  | 'ward'
  | 'brent_ward'
  | 'arcane_teleport'
  | 'enemy_hit'
  | 'heal'
  | 'encounter'
  | 'victory'
  | 'levelup'
  | 'flee'
  | 'wolf_howl'
  | 'horse_nicker'
  | 'mule_snort'
  | 'sheep_baa'
  | 'dog_bark'
  | 'cat_purr'
  | 'bird_tweet'
  | 'bird_melody'
  | 'nick_laugh'
  | 'nick_scythe_reap'
  | 'nick_arcana_burst'
  | 'nick_card_surge'
  | 'help_male'
  | 'help_female'
  | 'thank_you_male'
  | 'thank_you_female'
  | 'victory_cheer'
  | 'dice_shake'
  | 'dice_clatter'
  | 'dice_win';

export type BgmTrack =
  | 'explore'
  | 'explore_refreshed'
  | 'eastern_wilds'
  | 'eastern_wilds_refreshed'
  | 'crimson_dusk'
  | 'cozy_hearth'
  | 'battle'
  | 'crimson_battle'
  | 'sullivan'
  | 'victory'
  | 'dungeon'
  | 'boss'
  | 'rivals_battle'
  | 'secret_boss'
  | 'haunted_manor'
  | 'parlor_piano'
  | 'branwen_parlor_waltz'
  | 'piano_hearth_tune'
  | 'piano_fireside_reverie'
  | 'piano_travelers_march'
  | 'horse_ride'
  | 'horse_race'
  | 'carriage_travel'
  | 'shady_dice'
  | 'llew_mansion'
  | 'branwen_home'
  | 'edmund_ashworth'
  | 'greaves_binding'
  | 'southern_road'
  | 'southern_coast'
  | 'saltport_harbor'
  | 'tide_draw'
  | 'nick_theme'
  | 'brents_theme'
  | 'memory_sanctuary'
  | 'realm_cavern'
  | 'realm_hollow'
  | 'realm_ruin'
  | 'realm_wreck'
  | 'realm_grotto'
  | 'realm_beacon'
  | 'realm_starwell'
  | 'starwell_breach'
  | 'tavern_brawl'
  | 'gray_stronghold'
  | 'pemberton_theme'
  | 'hearthguard_medley'
  | 'finch_theme'
  | 'hidden_way'
  | 'vigil_hadrian'
  | 'vigil_linnet'
  | 'vigil_younger_nick'
  | 'vigil_younger_gray'
  | 'broken_wheel'
  | 'starlight_sullivan'
  | 'morwens_theme'
  | 'hawkes_theme'
  | 'stellmere'
  | 'path_theme'
  | 'journey_home'
  | 'final_boss'
  | 'concept_gallery'
  | 'none';

let sharedMasterLimiter: DynamicsCompressorNode | null = null;
let sharedLimiterCtx: AudioContext | null = null;
let howlerMasterRoutedToLimiter = false;

function getSafeDestination(ctx: AudioContext): AudioNode {
  if (!sharedMasterLimiter || sharedLimiterCtx !== ctx) {
    sharedLimiterCtx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-6, ctx.currentTime);
    comp.knee.setValueAtTime(14, ctx.currentTime);
    comp.ratio.setValueAtTime(10, ctx.currentTime);
    comp.attack.setValueAtTime(0.003, ctx.currentTime);
    comp.release.setValueAtTime(0.18, ctx.currentTime);
    const headroom = ctx.createGain();
    headroom.gain.setValueAtTime(0.88, ctx.currentTime);
    comp.connect(headroom);
    headroom.connect(ctx.destination);
    sharedMasterLimiter = comp;
    howlerMasterRoutedToLimiter = false;
  }
  if (!howlerMasterRoutedToLimiter) {
    try {
      const masterGain = (Howler as unknown as { masterGain?: GainNode }).masterGain;
      if (masterGain && masterGain.context === ctx) {
        masterGain.disconnect();
        masterGain.connect(sharedMasterLimiter);
        howlerMasterRoutedToLimiter = true;
      }
    } catch {
      // Leave Howler.masterGain routing as-is if unavailable
    }
  }
  return sharedMasterLimiter;
}

class FoggyRoadAmbience {
  private running = false;
  private windGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private highWindGain: GainNode | null = null;
  private highWindSource: AudioBufferSourceNode | null = null;
  private highWindLfo: OscillatorNode | null = null;
  private forestLeafGain: GainNode | null = null;
  private forestLeafSource: AudioBufferSourceNode | null = null;
  private forestLeafLfo: OscillatorNode | null = null;
  private owlTimer: number | null = null;
  private wolfTimer: number | null = null;
  private leafTimer: number | null = null;
  private birdTimer: number | null = null;
  private windGustTimer: number | null = null;
  private forestDensity = 0;
  private lastAppliedDensity = -1;
  private isCrimsonDusk = false;
  private onAmbientWolfHowl: (() => void) | null = null;

  public setWolfHowlHandler(fn: () => void): void {
    this.onAmbientWolfHowl = fn;
  }

  public setForestDensity(density: number, crimsonDusk = false): void {
    const clamped = Math.max(0, Math.min(1, density));
    const unchanged =
      this.lastAppliedDensity >= 0 &&
      Math.abs(clamped - this.lastAppliedDensity) < 0.018 &&
      this.isCrimsonDusk === crimsonDusk;
    this.forestDensity = clamped;
    this.isCrimsonDusk = crimsonDusk;
    if (unchanged) return;
    const ctx = this.getContext();
    if (ctx && this.running) {
      this.lastAppliedDensity = clamped;
      const openMoor = 1 - clamped;
      if (this.forestLeafGain) {
        const targetVol = clamped > 0.08 ? 0.008 + clamped * 0.032 : 0.0001;
        try {
          this.forestLeafGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.45);
        } catch {
          // Ignore audio param errors
        }
      }
      if (this.windGain) {
        // Stronger sweeping wind on open moors, gentler in sheltered groves
        const windVol = 0.082 + openMoor * 0.044;
        try {
          this.windGain.gain.setTargetAtTime(windVol, ctx.currentTime, 0.6);
        } catch {
          // Ignore audio param errors
        }
      }
      if (this.highWindGain) {
        const highVol = 0.032 + openMoor * 0.028;
        try {
          this.highWindGain.gain.setTargetAtTime(highVol, ctx.currentTime, 0.6);
        } catch {
          // Ignore audio param errors
        }
      }
    }
  }

  private getContext(): AudioContext | null {
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (ctx && ctx.state !== 'closed') return ctx;
    } catch {
      // Ignore in headless environments
    }
    return null;
  }

  public start(): void {
    if (this.running) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.running = true;
    try {
      // Create a smooth 4-second brown/pink-tinted noise loop for sweeping moorland wind
      const sampleRate = ctx.sampleRate || 44100;
      const length = sampleRate * 4;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        // Soft crossfade at loop edges so the wind never clicks
        const fadeLen = Math.floor(sampleRate * 0.15);
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        data[i] = lastOut * 2.6 * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      // Bandpass filter swept gently by a slow LFO to evoke rolling moorland wind
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.4;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 135;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.105, ctx.currentTime + 1.2);

      src.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Second airy moorland & canopy breeze layer for highland wind swells
      const canopyBuf = ctx.createBuffer(1, length, sampleRate);
      const cData = canopyBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        const fadeLen = Math.floor(sampleRate * 0.18);
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        cData[i] = (b0 + b1 + b2) * 0.65 * env;
      }

      const highSrc = ctx.createBufferSource();
      highSrc.buffer = canopyBuf;
      highSrc.loop = true;

      const highFilter = ctx.createBiquadFilter();
      highFilter.type = 'bandpass';
      highFilter.frequency.value = 840;
      highFilter.Q.value = 1.9;

      const highLfo = ctx.createOscillator();
      highLfo.type = 'sine';
      highLfo.frequency.value = 0.07;
      const highLfoGain = ctx.createGain();
      highLfoGain.gain.value = 220;
      highLfo.connect(highLfoGain);
      highLfoGain.connect(highFilter.frequency);

      const highGain = ctx.createGain();
      highGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      highGain.gain.linearRampToValueAtTime(0.048, ctx.currentTime + 1.8);

      highSrc.connect(highFilter);
      highFilter.connect(highGain);
      highGain.connect(ctx.destination);

      // Third subtle forested foliage-shimmer bed (swells gently when walking beneath oak groves)
      const leafBuf = ctx.createBuffer(1, length, sampleRate);
      const lData = leafBuf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const fadeLen = Math.floor(sampleRate * 0.2);
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        // Organic dappled breeze shimmer across leaves
        const shimmer = 0.68 + 0.32 * Math.sin(t * Math.PI * 6) * Math.cos(t * Math.PI * 10);
        lData[i] = (Math.random() * 2 - 1) * 0.52 * shimmer * env;
      }

      const leafSrc = ctx.createBufferSource();
      leafSrc.buffer = leafBuf;
      leafSrc.loop = true;

      const leafFilter = ctx.createBiquadFilter();
      leafFilter.type = 'bandpass';
      leafFilter.frequency.value = 2750;
      leafFilter.Q.value = 1.25;

      const leafLfo = ctx.createOscillator();
      leafLfo.type = 'sine';
      leafLfo.frequency.value = 0.16;
      const leafLfoGain = ctx.createGain();
      leafLfoGain.gain.value = 520;
      leafLfo.connect(leafLfoGain);
      leafLfoGain.connect(leafFilter.frequency);

      const leafGain = ctx.createGain();
      const initialLeafVol = this.forestDensity > 0.08 ? 0.008 + this.forestDensity * 0.032 : 0.0001;
      leafGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      leafGain.gain.linearRampToValueAtTime(initialLeafVol, ctx.currentTime + 1.4);

      leafSrc.connect(leafFilter);
      leafFilter.connect(leafGain);
      leafGain.connect(ctx.destination);

      src.start();
      lfo.start();
      highSrc.start();
      highLfo.start();
      leafSrc.start();
      leafLfo.start();

      this.windSource = src;
      this.lfoOsc = lfo;
      this.windGain = masterGain;
      this.highWindSource = highSrc;
      this.highWindLfo = highLfo;
      this.highWindGain = highGain;
      this.forestLeafSource = leafSrc;
      this.forestLeafLfo = leafLfo;
      this.forestLeafGain = leafGain;

      // Schedule sweeping moorland wind gusts across open heather
      this.scheduleNextWindGust(2400 + Math.random() * 3200);
      // Schedule gentle stereo-panned rustling leaves through oak canopies
      this.scheduleNextLeafRustle(1500 + Math.random() * 2200);
      // Schedule woodland & moorland birdsong
      this.scheduleNextBirdsong(2200 + Math.random() * 2800);
      // Schedule first soft distant owl call after 5-9 seconds on the road
      this.scheduleNextOwl(5000 + Math.random() * 4000);
      // Schedule occasional, sparing distant moorland wolf howls (every 26-46 seconds)
      this.scheduleNextWolf(18000 + Math.random() * 14000);
    } catch {
      this.running = false;
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.windGustTimer !== null) {
      window.clearTimeout(this.windGustTimer);
      this.windGustTimer = null;
    }
    if (this.leafTimer !== null) {
      window.clearTimeout(this.leafTimer);
      this.leafTimer = null;
    }
    if (this.birdTimer !== null) {
      window.clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.owlTimer !== null) {
      window.clearTimeout(this.owlTimer);
      this.owlTimer = null;
    }
    if (this.wolfTimer !== null) {
      window.clearTimeout(this.wolfTimer);
      this.wolfTimer = null;
    }

    const ctx = this.getContext();
    const gain = this.windGain;
    const src = this.windSource;
    const lfo = this.lfoOsc;
    const highGain = this.highWindGain;
    const highSrc = this.highWindSource;
    const highLfo = this.highWindLfo;
    const leafGain = this.forestLeafGain;
    const leafSrc = this.forestLeafSource;
    const leafLfo = this.forestLeafLfo;
    this.windGain = null;
    this.windSource = null;
    this.lfoOsc = null;
    this.highWindGain = null;
    this.highWindSource = null;
    this.highWindLfo = null;
    this.forestLeafGain = null;
    this.forestLeafSource = null;
    this.forestLeafLfo = null;

    if (ctx && (gain || highGain || leafGain)) {
      try {
        const now = ctx.currentTime;
        if (gain) {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
          gain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
        }
        if (highGain) {
          highGain.gain.cancelScheduledValues(now);
          highGain.gain.setValueAtTime(Math.max(0.0001, highGain.gain.value), now);
          highGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
        }
        if (leafGain) {
          leafGain.gain.cancelScheduledValues(now);
          leafGain.gain.setValueAtTime(Math.max(0.0001, leafGain.gain.value), now);
          leafGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
        }
        window.setTimeout(() => {
          try {
            src?.stop();
            lfo?.stop();
            gain?.disconnect();
            highSrc?.stop();
            highLfo?.stop();
            highGain?.disconnect();
            leafSrc?.stop();
            leafLfo?.stop();
            leafGain?.disconnect();
          } catch {
            // Already stopped
          }
        }, 500);
        return;
      } catch {
        // Fallback immediate stop
      }
    }

    try {
      src?.stop();
      lfo?.stop();
      gain?.disconnect();
      highSrc?.stop();
      highLfo?.stop();
      highGain?.disconnect();
      leafSrc?.stop();
      leafLfo?.stop();
      leafGain?.disconnect();
    } catch {
      // Ignore
    }
  }

  private scheduleNextWindGust(delayMs: number): void {
    if (!this.running) return;
    if (this.windGustTimer !== null) {
      window.clearTimeout(this.windGustTimer);
    }
    this.windGustTimer = window.setTimeout(() => {
      this.windGustTimer = null;
      if (!this.running) return;
      this.playMoorWindGust();
      // Sweeping highland gusts every 6.5 - 13.5 seconds (more frequent on open moors)
      const openMoor = 1 - this.forestDensity;
      const delay = (7500 + Math.random() * 6500) * (1.15 - openMoor * 0.3);
      this.scheduleNextWindGust(delay);
    }, delayMs);
  }

  private playMoorWindGust(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 2.6 + Math.random() * 1.8;
      const len = Math.floor(sampleRate * dur);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const w = Math.random() * 2 - 1;
        b0 = 0.992 * b0 + w * 0.045;
        b1 = 0.965 * b1 + w * 0.055;
        const swell = Math.sin(t * Math.PI);
        ch[i] = (b0 + b1) * swell * swell * 1.45;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const fLow = 240 + Math.random() * 90;
      const fPeak = 520 + Math.random() * 220;
      bp.frequency.setValueAtTime(fLow, now);
      bp.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.42);
      bp.frequency.exponentialRampToValueAtTime(fLow * 0.85, now + dur);
      bp.Q.value = 2.2;

      const openMoor = 1 - this.forestDensity;
      const peakVol = (0.045 + openMoor * 0.042) * (this.isCrimsonDusk ? 1.15 : 1.0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakVol, now + dur * 0.38);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panNode) {
        const panStart = Math.random() < 0.5 ? -0.75 : 0.75;
        panNode.pan.setValueAtTime(panStart, now);
        panNode.pan.linearRampToValueAtTime(-panStart, now + dur);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(panNode);
        panNode.connect(ctx.destination);
      } else {
        src.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
      }

      src.start(now);
      src.stop(now + dur + 0.06);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private scheduleNextLeafRustle(delayMs: number): void {
    if (!this.running) return;
    if (this.leafTimer !== null) {
      window.clearTimeout(this.leafTimer);
    }
    this.leafTimer = window.setTimeout(() => {
      this.leafTimer = null;
      if (!this.running) return;
      if (this.forestDensity >= 0.12) {
        this.playRustlingLeaves();
      }
      const densityScale = 1 - Math.min(0.45, this.forestDensity * 0.45);
      this.scheduleNextLeafRustle((3200 + Math.random() * 4600) * densityScale);
    }, delayMs);
  }

  private playRustlingLeaves(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 1.1 + Math.random() * 0.85;
      const len = Math.floor(sampleRate * dur);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);

      // Soft fluttering envelope (2-3 gentle gusts of rustling oak foliage)
      const flutterRate = 2.6 + Math.random() * 2.4;
      const phase = Math.random() * Math.PI * 2;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const bell = Math.sin(t * Math.PI);
        const flutter = 0.55 + 0.45 * Math.sin(t * Math.PI * flutterRate + phase);
        ch[i] = (Math.random() * 2 - 1) * bell * bell * flutter;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      // High-mid bandpass filter evokes dry & leafy oak canopy rustling
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const startFreq = 2400 + Math.random() * 1400;
      bp.frequency.setValueAtTime(startFreq, now);
      bp.frequency.exponentialRampToValueAtTime(startFreq * (0.78 + Math.random() * 0.35), now + dur);
      bp.Q.value = 1.6;

      const gain = ctx.createGain();
      const densityMult = 0.5 + this.forestDensity * 0.85;
      const peakVol = (0.038 + Math.random() * 0.022) * densityMult;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakVol, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panNode) {
        panNode.pan.value = Math.random() * 1.4 - 0.7;
        src.connect(bp);
        bp.connect(gain);
        gain.connect(panNode);
        panNode.connect(ctx.destination);
      } else {
        src.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
      }

      src.start(now);
      src.stop(now + dur + 0.05);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private scheduleNextBirdsong(delayMs: number): void {
    if (!this.running) return;
    if (this.birdTimer !== null) {
      window.clearTimeout(this.birdTimer);
    }
    this.birdTimer = window.setTimeout(() => {
      this.birdTimer = null;
      if (!this.running) return;
      if (!this.isCrimsonDusk) {
        this.playDistantBirdsong();
      }
      // Natural spacing between woodland & moorland songbirds (4.5-10s, livelier in dense groves)
      const densityFactor = 1.15 - Math.min(0.4, this.forestDensity * 0.4);
      this.scheduleNextBirdsong((4400 + Math.random() * 5800) * densityFactor);
    }, delayMs);
  }

  private playDistantBirdsong(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const densityScale = 0.65 + this.forestDensity * 0.55;
      const baseVol = (0.032 + Math.random() * 0.018) * densityScale;

      // Soft air-absorption lowpass + gentle stereo panning so the birds feel distant in the canopy
      const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panNode) {
        panNode.pan.value = Math.random() * 1.6 - 0.8;
        panNode.connect(ctx.destination);
      }

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3300 + Math.random() * 700;
      lp.Q.value = 0.7;
      lp.connect(panNode ?? ctx.destination);

      const motif = Math.floor(Math.random() * 3);

      if (motif === 0) {
        // Woodland robin / warbler: delicate 3-4 note cascading chirp phrase
        const root = 2150 + Math.random() * 480;
        const notes = [
          { t: 0.0, d: 0.11, f1: root * 0.92, f2: root * 1.16, v: 0.85 },
          { t: 0.14, d: 0.13, f1: root * 1.22, f2: root * 1.02, v: 1.0 },
          { t: 0.30, d: 0.09, f1: root * 1.08, f2: root * 1.28, v: 0.8 },
          { t: 0.43, d: 0.17, f1: root * 1.26, f2: root * 0.88, v: 0.72 },
        ];
        for (const n of notes) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.f1, now + n.t);
          osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.d);

          env.gain.setValueAtTime(0.0001, now + n.t);
          env.gain.linearRampToValueAtTime(baseVol * n.v, now + n.t + n.d * 0.28);
          env.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);

          osc.connect(env);
          env.connect(lp);
          osc.start(now + n.t);
          osc.stop(now + n.t + n.d + 0.03);
        }
      } else if (motif === 1) {
        // Distant song thrush / blackbird: soft fluted two-phrase melody with subtle vibrato
        const root = 1620 + Math.random() * 340;
        const phrases = [
          { t: 0.0, d: 0.24, f1: root, f2: root * 1.18, v: 0.9 },
          { t: 0.28, d: 0.30, f1: root * 1.24, f2: root * 0.96, v: 0.82 },
        ];
        for (const p of phrases) {
          const osc = ctx.createOscillator();
          const vib = ctx.createOscillator();
          const vibGain = ctx.createGain();
          const env = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(p.f1, now + p.t);
          osc.frequency.exponentialRampToValueAtTime(p.f2, now + p.t + p.d);

          vib.type = 'sine';
          vib.frequency.value = 18 + Math.random() * 8;
          vibGain.gain.value = 24;
          vib.connect(vibGain);
          vibGain.connect(osc.frequency);

          env.gain.setValueAtTime(0.0001, now + p.t);
          env.gain.linearRampToValueAtTime(baseVol * p.v, now + p.t + 0.05);
          env.gain.exponentialRampToValueAtTime(0.0001, now + p.t + p.d);

          osc.connect(env);
          env.connect(lp);
          osc.start(now + p.t);
          vib.start(now + p.t);
          osc.stop(now + p.t + p.d + 0.03);
          vib.stop(now + p.t + p.d + 0.03);
        }
      } else {
        // Distant woodland finch / wren: quick double-trill chirp
        const root = 2550 + Math.random() * 520;
        for (let i = 0; i < 3; i++) {
          const t = i * 0.095;
          const d = 0.075;
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(root * (1 + i * 0.06), now + t);
          osc.frequency.exponentialRampToValueAtTime(root * (0.86 + i * 0.04), now + t + d);

          env.gain.setValueAtTime(0.0001, now + t);
          env.gain.linearRampToValueAtTime(baseVol * (0.78 - i * 0.1), now + t + 0.02);
          env.gain.exponentialRampToValueAtTime(0.0001, now + t + d);

          osc.connect(env);
          env.connect(lp);
          osc.start(now + t);
          osc.stop(now + t + d + 0.02);
        }
      }
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private scheduleNextOwl(delayMs: number): void {
    if (!this.running) return;
    if (this.owlTimer !== null) {
      window.clearTimeout(this.owlTimer);
    }
    this.owlTimer = window.setTimeout(() => {
      this.owlTimer = null;
      if (!this.running) return;
      this.playDistantOwlCall();
      this.scheduleNextOwl(11000 + Math.random() * 11000);
    }, delayMs);
  }

  private scheduleNextWolf(delayMs: number): void {
    if (!this.running) return;
    if (this.wolfTimer !== null) {
      window.clearTimeout(this.wolfTimer);
    }
    this.wolfTimer = window.setTimeout(() => {
      this.wolfTimer = null;
      if (!this.running) return;
      this.onAmbientWolfHowl?.();
      this.scheduleNextWolf(26000 + Math.random() * 20000);
    }, delayMs);
  }

  private playDistantOwlCall(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const baseFreq = 355 + Math.random() * 55; // Warm tawny-owl pitch range
      const notes = [
        { offset: 0.0, dur: 0.36, startF: baseFreq * 1.04, endF: baseFreq * 0.94, vol: 0.032 },
        { offset: 0.54, dur: 0.22, startF: baseFreq * 0.98, endF: baseFreq * 0.92, vol: 0.024 },
        { offset: 0.82, dur: 0.48, startF: baseFreq * 1.0, endF: baseFreq * 0.85, vol: 0.036 },
      ];

      // Subtle stereo pan to make the owl sound off among the trees
      const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panNode) {
        panNode.pan.value = (Math.random() * 1.3 - 0.65);
        panNode.connect(ctx.destination);
      }

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 780;
      lp.connect(panNode ?? ctx.destination);

      for (const n of notes) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.startF, now + n.offset);
        osc.frequency.exponentialRampToValueAtTime(n.endF, now + n.offset + n.dur);

        env.gain.setValueAtTime(0.0001, now + n.offset);
        env.gain.linearRampToValueAtTime(n.vol, now + n.offset + 0.07);
        env.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);

        osc.connect(env);
        env.connect(lp);
        osc.start(now + n.offset);
        osc.stop(now + n.offset + n.dur + 0.04);
      }
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playCampfireKindle(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 0.65;
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        // Soft flame whoosh + a few crisp ember pops
        const whoosh = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * 0.25;
        const crackle = Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.9 : 0;
        ch[i] = whoosh + crackle;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(1400, now + 0.35);
      bp.Q.value = 0.9;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } catch {
      // Ignore
    }
  }

  public playDeepRumbleSfx(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 3.2;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.32, now + 0.55);
      master.gain.setValueAtTime(0.28, now + 1.55);
      master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      master.connect(ctx.destination);

      // Filtered subterranean noise rumble
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        const swell = Math.sin(t * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * swell;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(115, now);
      lp.frequency.linearRampToValueAtTime(175, now + 0.85);
      lp.frequency.exponentialRampToValueAtTime(62, now + dur);
      lp.Q.value = 1.6;

      noise.connect(lp);
      lp.connect(master);
      noise.start(now);

      // Deep resonant low-frequency drone (distant earth/stone tremor)
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(52, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + dur);
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(0.26, now + 0.45);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(oscGain);
      oscGain.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    } catch {
      // Ignore
    }
  }

  public playMemoryDrainSfx(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // 1. Deep ominous siphon drone (low minor/tritone pull, no bright chime)
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.14);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.96);
      master.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(145, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.9);
      filter.Q.value = 3.2;
      filter.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(146.83, now); // D3
      osc1.frequency.exponentialRampToValueAtTime(103.83, now + 0.44); // Ab2 (tritone pull)
      osc1.frequency.exponentialRampToValueAtTime(110.0, now + 0.9); // A2

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(73.42, now); // D2 sub
      osc2.frequency.exponentialRampToValueAtTime(55.0, now + 0.55); // A1
      osc2.frequency.exponentialRampToValueAtTime(51.91, now + 0.9); // Ab1

      const subGain = ctx.createGain();
      subGain.gain.value = 0.85;
      osc2.connect(subGain);
      subGain.connect(filter);
      osc1.connect(filter);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.98);
      osc2.stop(now + 0.98);

      // 2. Dark spectral inhale/suction texture
      const dur = 0.88;
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        const white = Math.random() * 2 - 1;
        last = (last + 0.05 * white) / 1.05;
        ch[i] = last * Math.sin(t * Math.PI) * 1.5;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(190, now);
      bp.frequency.exponentialRampToValueAtTime(440, now + 0.45);
      bp.frequency.exponentialRampToValueAtTime(140, now + dur);
      bp.Q.value = 2.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.14, now + 0.2);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noiseSrc.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noiseSrc.start(now);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playNickFortuneSfx(
    kind: 'star_draw' | 'swift_draw' | 'wheel_impact' | 'surge_charge' | 'surge_impact'
  ): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dest = getSafeDestination(ctx);

      // Crisp parchment card-flick / warm amber air whoosh layer
      const whooshDur = kind === 'surge_charge' ? 0.55 : kind === 'swift_draw' ? 0.42 : 0.32;
      const wLen = Math.floor(sampleRate * whooshDur);
      const wBuf = ctx.createBuffer(1, wLen, sampleRate);
      const wCh = wBuf.getChannelData(0);
      for (let i = 0; i < wLen; i++) {
        const t = i / wLen;
        wCh[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * Math.pow(1 - t, 0.7);
      }
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = wBuf;
      const wBp = ctx.createBiquadFilter();
      wBp.type = 'bandpass';
      wBp.frequency.setValueAtTime(kind === 'swift_draw' ? 1400 : 1100, now);
      wBp.frequency.exponentialRampToValueAtTime(kind === 'swift_draw' ? 3200 : 2400, now + whooshDur);
      wBp.Q.value = 2.0;
      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(0.0001, now);
      wGain.gain.linearRampToValueAtTime(0.14, now + 0.04);
      wGain.gain.exponentialRampToValueAtTime(0.0001, now + whooshDur);
      wSrc.connect(wBp);
      wBp.connect(wGain);
      wGain.connect(dest);
      wSrc.start(now);

      // Distinct warm amber-gold Fortune Keeper celesta/brass-bell arpeggio (D-major / A-major Lydian warmth)
      const patterns: Record<typeof kind, Array<{ t: number; f: number; d: number; v: number }>> = {
        star_draw: [
          { t: 0.0, f: 587.33, d: 0.34, v: 0.16 }, // D5
          { t: 0.06, f: 739.99, d: 0.36, v: 0.15 }, // F#5
          { t: 0.12, f: 880.0, d: 0.44, v: 0.17 }, // A5
          { t: 0.19, f: 1174.66, d: 0.52, v: 0.15 }, // D6
        ],
        swift_draw: [
          { t: 0.0, f: 523.25, d: 0.24, v: 0.14 }, // C5
          { t: 0.055, f: 659.25, d: 0.26, v: 0.15 }, // E5
          { t: 0.11, f: 783.99, d: 0.3, v: 0.16 }, // G5
          { t: 0.165, f: 987.77, d: 0.36, v: 0.16 }, // B5
          { t: 0.22, f: 1318.51, d: 0.48, v: 0.14 }, // E6
        ],
        wheel_impact: [
          { t: 0.0, f: 293.66, d: 0.38, v: 0.18 }, // D4 warm brass root
          { t: 0.03, f: 587.33, d: 0.42, v: 0.16 }, // D5
          { t: 0.08, f: 880.0, d: 0.46, v: 0.15 }, // A5
          { t: 0.14, f: 1479.98, d: 0.5, v: 0.12 }, // F#6 shimmer
        ],
        surge_charge: [
          { t: 0.0, f: 440.0, d: 0.35, v: 0.14 },
          { t: 0.09, f: 554.37, d: 0.38, v: 0.15 },
          { t: 0.18, f: 659.25, d: 0.42, v: 0.16 },
          { t: 0.27, f: 880.0, d: 0.55, v: 0.18 },
        ],
        surge_impact: [
          { t: 0.0, f: 220.0, d: 0.5, v: 0.2 },
          { t: 0.02, f: 440.0, d: 0.48, v: 0.17 },
          { t: 0.07, f: 659.25, d: 0.52, v: 0.16 },
          { t: 0.13, f: 1108.73, d: 0.62, v: 0.15 },
        ],
      };

      for (const n of patterns[kind]) {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(n.f * 2.0, now + n.t);

        const ovGain = ctx.createGain();
        ovGain.gain.value = 0.28;

        g.gain.setValueAtTime(0.0001, now + n.t);
        g.gain.linearRampToValueAtTime(n.v, now + n.t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);

        osc.connect(g);
        overtone.connect(ovGain);
        ovGain.connect(g);
        g.connect(dest);
        osc.start(now + n.t);
        overtone.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.04);
        overtone.stop(now + n.t + n.d + 0.04);
      }
    } catch {
      // Ignore audio errors
    }
  }

  public playSullivanMagicSfx(kind: 'echo_veil' | 'resonance'): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      if (kind === 'echo_veil') {
        // Creeping shadow shroud: low detuned minor drone + dark filtered gust
        const dur = 0.95;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.2, now + 0.16);
        master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        master.connect(ctx.destination);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, now);
        lp.frequency.exponentialRampToValueAtTime(160, now + dur);
        lp.Q.value = 2.8;
        lp.connect(master);

        const voices = [
          { type: 'sine' as OscillatorType, freq: 65.41, endFreq: 61.74, vol: 0.95 }, // C2 -> B1 sub
          { type: 'sawtooth' as OscillatorType, freq: 130.81, endFreq: 123.47, vol: 0.35 }, // C3
          { type: 'triangle' as OscillatorType, freq: 155.56, endFreq: 146.83, vol: 0.42 }, // Eb3 (dark minor 3rd)
        ];
        for (const v of voices) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = v.type;
          osc.frequency.setValueAtTime(v.freq, now);
          osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + dur);
          g.gain.value = v.vol;
          osc.connect(g);
          g.connect(lp);
          osc.start(now);
          osc.stop(now + dur + 0.04);
        }

        // Low eerie mist whoosh
        const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < ch.length; i++) {
          const t = i / ch.length;
          last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
          ch[i] = last * Math.sin(t * Math.PI) * 1.4;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'lowpass';
        nFilter.frequency.setValueAtTime(380, now);
        nFilter.frequency.exponentialRampToValueAtTime(160, now + dur);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.linearRampToValueAtTime(0.15, now + 0.18);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        noise.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
      } else {
        // Spectral Resonance: ominous booming void-pulse + dissonant low resonance swell
        const dur = 1.08;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(0.24, now + 0.08);
        master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        master.connect(ctx.destination);

        // Deep sub-bass impact drop
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(112, now);
        sub.frequency.exponentialRampToValueAtTime(44, now + 0.52);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.linearRampToValueAtTime(0.32, now + 0.03);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.75);

        // Dark resonant tritone chord filtered low
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(170, now);
        lp.frequency.exponentialRampToValueAtTime(540, now + 0.22);
        lp.frequency.exponentialRampToValueAtTime(135, now + dur);
        lp.Q.value = 3.8;
        lp.connect(master);

        const chord = [
          { type: 'sawtooth' as OscillatorType, freq: 73.42, detune: -6, vol: 0.48 }, // D2
          { type: 'sawtooth' as OscillatorType, freq: 103.83, detune: 5, vol: 0.36 }, // Ab2 (ominous tritone)
          { type: 'triangle' as OscillatorType, freq: 146.83, detune: -4, vol: 0.34 }, // D3
        ];
        for (const c of chord) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = c.type;
          osc.frequency.setValueAtTime(c.freq, now);
          osc.detune.setValueAtTime(c.detune, now);
          osc.frequency.exponentialRampToValueAtTime(c.freq * 0.94, now + dur);
          g.gain.value = c.vol;
          osc.connect(g);
          g.connect(lp);
          osc.start(now);
          osc.stop(now + dur + 0.04);
        }
      }
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playVeiledTransformSfx(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // 1. Heavy dark twilight wind surge (low-passed, ominous, no high shimmer)
      const whooshDur = 1.25;
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * whooshDur), sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        const white = Math.random() * 2 - 1;
        last = (last + 0.045 * white) / 1.045;
        ch[i] = last * Math.sin(t * Math.PI) * 1.5;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;

      const lpNoise = ctx.createBiquadFilter();
      lpNoise.type = 'lowpass';
      lpNoise.frequency.setValueAtTime(160, now);
      lpNoise.frequency.exponentialRampToValueAtTime(620, now + 0.45);
      lpNoise.frequency.exponentialRampToValueAtTime(150, now + whooshDur);
      lpNoise.Q.value = 2.0;

      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.0001, now);
      whooshGain.gain.linearRampToValueAtTime(0.18, now + 0.25);
      whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + whooshDur);

      noiseSrc.connect(lpNoise);
      lpNoise.connect(whooshGain);
      whooshGain.connect(ctx.destination);
      noiseSrc.start(now);

      // 2. Ominous subterranean dark-chord swell (low bowed shadow resonance, replacing bright chimes)
      const swellDur = 1.45;
      const chordMaster = ctx.createGain();
      chordMaster.gain.setValueAtTime(0.0001, now);
      chordMaster.gain.linearRampToValueAtTime(0.24, now + 0.28);
      chordMaster.gain.exponentialRampToValueAtTime(0.0001, now + swellDur);
      chordMaster.connect(ctx.destination);

      const chordFilter = ctx.createBiquadFilter();
      chordFilter.type = 'lowpass';
      chordFilter.frequency.setValueAtTime(150, now);
      chordFilter.frequency.exponentialRampToValueAtTime(480, now + 0.55);
      chordFilter.frequency.exponentialRampToValueAtTime(130, now + swellDur);
      chordFilter.Q.value = 2.4;
      chordFilter.connect(chordMaster);

      const darkVoices = [
        { type: 'sine' as OscillatorType, freq: 55.0, endFreq: 49.0, vol: 0.72 }, // A1 -> G1 deep sub
        { type: 'sawtooth' as OscillatorType, freq: 73.42, endFreq: 73.42, vol: 0.36 }, // D2
        { type: 'sawtooth' as OscillatorType, freq: 74.6, endFreq: 72.8, vol: 0.32 }, // Detuned D2 eerie beating
        { type: 'triangle' as OscillatorType, freq: 103.83, endFreq: 110.0, vol: 0.34 }, // Ab2 -> A2 ominous tension
        { type: 'sawtooth' as OscillatorType, freq: 155.56, endFreq: 146.83, vol: 0.22 }, // Eb3 -> D3 phrygian descent
      ];
      for (const v of darkVoices) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = v.type;
        osc.frequency.setValueAtTime(v.freq, now + 0.05);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + swellDur);
        g.gain.value = v.vol;
        osc.connect(g);
        g.connect(chordFilter);
        osc.start(now + 0.05);
        osc.stop(now + swellDur + 0.05);
      }
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playSullivanResolveSurgeSfx(phase: 'charge' | 'impact'): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      if (phase === 'charge') {
        // Phase 1 (1.35s): Converging twilight eclipse inhale + rising celestial minor-9th swell
        const dur = 1.38;

        // 1. Reverse-feeling twilight vortex whoosh sweeping upward as memory wisps converge
        const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < ch.length; i++) {
          const t = i / ch.length;
          last = (last + 0.06 * (Math.random() * 2 - 1)) / 1.06;
          // Rising swell peaking right before the eclipse detonation
          const env = Math.pow(t, 1.8) * (1 - Math.max(0, (t - 0.92) / 0.08));
          ch[i] = last * env * 2.1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(160, now);
        bp.frequency.exponentialRampToValueAtTime(980, now + dur * 0.92);
        bp.Q.value = 2.6;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.linearRampToValueAtTime(0.24, now + dur * 0.85);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        noise.connect(bp);
        bp.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);

        // 2. Rising subterranean sub-bass gravity pull
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(44, now);
        sub.frequency.exponentialRampToValueAtTime(73.42, now + dur * 0.94); // F1 -> D2
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.linearRampToValueAtTime(0.28, now + dur * 0.82);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + dur + 0.04);

        // 3. Haunting ethereal minor-9th twilight choir pad swelling into the eclipse
        const padMaster = ctx.createGain();
        padMaster.gain.setValueAtTime(0.0001, now);
        padMaster.gain.linearRampToValueAtTime(0.22, now + dur * 0.78);
        padMaster.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.08);
        padMaster.connect(ctx.destination);

        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(280, now);
        padFilter.frequency.exponentialRampToValueAtTime(1650, now + dur * 0.9);
        padFilter.Q.value = 1.8;
        padFilter.connect(padMaster);

        const choirNotes = [
          { type: 'sawtooth' as OscillatorType, freq: 146.83, detune: -7, vol: 0.32 }, // D3
          { type: 'triangle' as OscillatorType, freq: 174.61, detune: 5, vol: 0.34 }, // F3
          { type: 'triangle' as OscillatorType, freq: 220.0, detune: -4, vol: 0.36 }, // A3
          { type: 'sine' as OscillatorType, freq: 261.63, detune: 6, vol: 0.28 }, // C4
          { type: 'sine' as OscillatorType, freq: 329.63, detune: -5, vol: 0.24 }, // E4 (shimmering 9th)
        ];
        for (const v of choirNotes) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = v.type;
          osc.frequency.setValueAtTime(v.freq * 0.98, now);
          osc.frequency.exponentialRampToValueAtTime(v.freq * 1.01, now + dur);
          osc.detune.setValueAtTime(v.detune, now);
          g.gain.value = v.vol;
          osc.connect(g);
          g.connect(padFilter);
          osc.start(now);
          osc.stop(now + dur + 0.1);
        }
      } else {
        // Phase 2 (Impact): Thunderous eclipse detonation + resonant twilight gong + cascading starlight echoes
        const dur = 2.05;

        // 1. Massive chest-thumping sub-bass impact drop (135Hz -> 34Hz)
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(138, now);
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.65);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.linearRampToValueAtTime(0.42, now + 0.018);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 1.2);

        // 2. Crisp shockwave crack + deep billowing twilight blast
        const blastDur = 1.35;
        const buf = ctx.createBuffer(1, Math.floor(sampleRate * blastDur), sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < ch.length; i++) {
          const t = i / ch.length;
          const white = Math.random() * 2 - 1;
          last = (last + 0.08 * white) / 1.08;
          const snap = t < 0.03 ? (1 - t / 0.03) * white * 0.85 : 0;
          const tail = last * Math.pow(1 - t, 1.55) * 2.2;
          ch[i] = snap + tail;
        }
        const blast = ctx.createBufferSource();
        blast.buffer = buf;
        const blastFilter = ctx.createBiquadFilter();
        blastFilter.type = 'lowpass';
        blastFilter.frequency.setValueAtTime(2400, now);
        blastFilter.frequency.exponentialRampToValueAtTime(220, now + blastDur);
        const blastGain = ctx.createGain();
        blastGain.gain.setValueAtTime(0.32, now);
        blastGain.gain.exponentialRampToValueAtTime(0.0001, now + blastDur);
        blast.connect(blastFilter);
        blastFilter.connect(blastGain);
        blastGain.connect(ctx.destination);
        blast.start(now);

        // 3. Resonant dark-astral bronze gong / eclipse bell strike (inharmonic bell partials)
        const gongMaster = ctx.createGain();
        gongMaster.gain.setValueAtTime(0.0001, now);
        gongMaster.gain.linearRampToValueAtTime(0.26, now + 0.025);
        gongMaster.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        gongMaster.connect(ctx.destination);

        const gongPartials = [
          { freq: 146.83, vol: 0.55, decay: 1.95 }, // D3 fundamental
          { freq: 220.0, vol: 0.42, decay: 1.75 }, // A3 fifth
          { freq: 293.66, vol: 0.34, decay: 1.55 }, // D4 octave
          { freq: 349.23, vol: 0.28, decay: 1.4 }, // F4 minor 3rd
          { freq: 466.16, vol: 0.18, decay: 1.1 }, // Bb4 haunting tension
          { freq: 659.25, vol: 0.16, decay: 1.25 }, // E5 astral shimmer
        ];
        for (const p of gongPartials) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = p.freq < 300 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(p.freq, now);
          osc.frequency.exponentialRampToValueAtTime(p.freq * 0.992, now + p.decay);
          g.gain.setValueAtTime(p.vol, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
          osc.connect(g);
          g.connect(gongMaster);
          osc.start(now);
          osc.stop(now + p.decay + 0.05);
        }

        // 4. Cascading crystalline starlight echo chimes rippling outward
        const starNotes = [587.33, 698.46, 880.0, 1046.5, 1318.51]; // D5 F5 A5 C6 E6
        starNotes.forEach((freq, idx) => {
          const t0 = now + 0.06 + idx * 0.075;
          const chime = ctx.createOscillator();
          const cGain = ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(freq, t0);
          cGain.gain.setValueAtTime(0.0001, t0);
          cGain.gain.linearRampToValueAtTime(0.085 - idx * 0.01, t0 + 0.015);
          cGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
          chime.connect(cGain);
          cGain.connect(ctx.destination);
          chime.start(t0);
          chime.stop(t0 + 0.76);
        });
      }
    } catch {
      // Ignore audio scheduling errors
    }
  }
}

class MausoleumAmbience {
  private running = false;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private whisperTimer: number | null = null;
  private echoTimer: number | null = null;
  private creakTimer: number | null = null;

  private getContext(): AudioContext | null {
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (ctx && ctx.state !== 'closed') return ctx;
    } catch {
      // Ignore in headless environments
    }
    return null;
  }

  private createCavernImpulse(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Smooth exponential cavern decay with gentle early reflections and soft high-frequency damping
        const decay = Math.pow(1 - t, 2.75);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay * 0.42;
      }
    }
    return impulse;
  }

  public start(): void {
    if (this.running) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.running = true;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // Master bus + gentle cavern reverb bus
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(1.0, now + 1.1);
      master.connect(ctx.destination);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createCavernImpulse(ctx, 2.0);
      const reverbWet = ctx.createGain();
      reverbWet.gain.value = 0.48;
      const reverbLp = ctx.createBiquadFilter();
      reverbLp.type = 'lowpass';
      reverbLp.frequency.value = 1450;
      convolver.connect(reverbLp);
      reverbLp.connect(reverbWet);
      reverbWet.connect(master);

      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.85;
      reverbSend.connect(convolver);

      // Continuous low cavernous draft / soft hollow air bed
      const length = sampleRate * 4;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.022 * white) / 1.022;
        const fadeLen = Math.floor(sampleRate * 0.2);
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        data[i] = lastOut * 2.8 * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 210;
      filter.Q.value = 2.1;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const windGain = ctx.createGain();
      windGain.gain.value = 0.052;
      src.connect(filter);
      filter.connect(windGain);
      windGain.connect(master);
      windGain.connect(reverbSend);

      src.start();
      lfo.start();

      this.masterGain = master;
      this.reverbNode = convolver;
      this.reverbSendGain = reverbSend;
      this.windSource = src;
      this.lfoOsc = lfo;

      // Schedule staggered eerie cues inside the Whispering Mausoleum
      this.scheduleNextWhisper(2400 + Math.random() * 3200);
      this.scheduleNextEcho(4800 + Math.random() * 4200);
      this.scheduleNextCreak(7500 + Math.random() * 6500);
    } catch {
      this.running = false;
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.whisperTimer !== null) {
      window.clearTimeout(this.whisperTimer);
      this.whisperTimer = null;
    }
    if (this.echoTimer !== null) {
      window.clearTimeout(this.echoTimer);
      this.echoTimer = null;
    }
    if (this.creakTimer !== null) {
      window.clearTimeout(this.creakTimer);
      this.creakTimer = null;
    }

    const ctx = this.getContext();
    const master = this.masterGain;
    const src = this.windSource;
    const lfo = this.lfoOsc;
    const rev = this.reverbNode;
    const send = this.reverbSendGain;

    this.masterGain = null;
    this.windSource = null;
    this.lfoOsc = null;
    this.reverbNode = null;
    this.reverbSendGain = null;

    const cleanup = () => {
      try {
        src?.stop();
        lfo?.stop();
        send?.disconnect();
        rev?.disconnect();
        master?.disconnect();
      } catch {
        // Already stopped/disconnected
      }
    };

    if (ctx && master) {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.35);
        window.setTimeout(cleanup, 400);
        return;
      } catch {
        // Fallback immediate cleanup
      }
    }
    cleanup();
  }

  private scheduleNextWhisper(delayMs: number): void {
    if (!this.running) return;
    if (this.whisperTimer !== null) window.clearTimeout(this.whisperTimer);
    this.whisperTimer = window.setTimeout(() => {
      this.whisperTimer = null;
      if (!this.running) return;
      this.playWhisperingDraft();
      this.scheduleNextWhisper(8500 + Math.random() * 8000);
    }, delayMs);
  }

  private scheduleNextEcho(delayMs: number): void {
    if (!this.running) return;
    if (this.echoTimer !== null) window.clearTimeout(this.echoTimer);
    this.echoTimer = window.setTimeout(() => {
      this.echoTimer = null;
      if (!this.running) return;
      this.playDistantEcho();
      this.scheduleNextEcho(9500 + Math.random() * 9500);
    }, delayMs);
  }

  private scheduleNextCreak(delayMs: number): void {
    if (!this.running) return;
    if (this.creakTimer !== null) window.clearTimeout(this.creakTimer);
    this.creakTimer = window.setTimeout(() => {
      this.creakTimer = null;
      if (!this.running) return;
      this.playStoneCreak();
      this.scheduleNextCreak(13000 + Math.random() * 11000);
    }, delayMs);
  }

  private routeToMasterAndReverb(ctx: AudioContext, node: AudioNode, panVal: number): void {
    if (!this.masterGain || !this.reverbSendGain) return;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = panVal;
      node.connect(pan);
      pan.connect(this.masterGain);
      pan.connect(this.reverbSendGain);
    } else {
      node.connect(this.masterGain);
      node.connect(this.reverbSendGain);
    }
  }

  private playWhisperingDraft(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const dur = 2.1 + Math.random() * 1.1;
      const sampleRate = ctx.sampleRate || 44100;
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        const env = Math.sin(t * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env * 0.45;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Formant-like dual-band sweep evoking distant hushed whispers
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const startF = 720 + Math.random() * 340;
      bp.frequency.setValueAtTime(startF, now);
      bp.frequency.exponentialRampToValueAtTime(startF * 1.45, now + dur * 0.48);
      bp.frequency.exponentialRampToValueAtTime(startF * 0.78, now + dur);
      bp.Q.value = 6.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.048, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      // Subtle ghostly breath overtone
      const tone = ctx.createOscillator();
      tone.type = 'sine';
      const baseNote = [293.66, 311.13, 349.23, 440.0][Math.floor(Math.random() * 4)];
      tone.frequency.setValueAtTime(baseNote, now);
      tone.frequency.exponentialRampToValueAtTime(baseNote * 0.96, now + dur);
      const toneGain = ctx.createGain();
      toneGain.gain.setValueAtTime(0.0001, now);
      toneGain.gain.linearRampToValueAtTime(0.015, now + dur * 0.4);
      toneGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      tone.connect(toneGain);

      const panVal = Math.random() * 1.5 - 0.75;
      this.routeToMasterAndReverb(ctx, gain, panVal);
      this.routeToMasterAndReverb(ctx, toneGain, panVal);

      src.start(now);
      tone.start(now);
      tone.stop(now + dur + 0.05);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  private playDistantEcho(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const panVal = Math.random() * 1.6 - 0.8;
      // Soft hollow cavern resonance / distant funeral bell chime echo (3 fading taps)
      const root = [261.63, 293.66, 329.63, 392.0, 440.0][Math.floor(Math.random() * 5)];
      const taps = [
        { offset: 0, vol: 0.032, freq: root },
        { offset: 0.42, vol: 0.018, freq: root * 0.996 },
        { offset: 0.88, vol: 0.009, freq: root * 0.992 },
      ];
      for (const tap of taps) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(tap.freq, now + tap.offset);
        osc.frequency.exponentialRampToValueAtTime(tap.freq * 0.97, now + tap.offset + 0.55);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now + tap.offset);
        gain.gain.linearRampToValueAtTime(tap.vol, now + tap.offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tap.offset + 0.62);

        osc.connect(gain);
        this.routeToMasterAndReverb(ctx, gain, panVal);
        osc.start(now + tap.offset);
        osc.stop(now + tap.offset + 0.68);
      }
    } catch {
      // Ignore
    }
  }

  private playStoneCreak(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const dur = 0.95 + Math.random() * 0.55;
      const panVal = Math.random() * 1.4 - 0.7;

      // Low resonant stone-on-stone groan (sawtooth through narrow moving bandpass)
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const baseF = 56 + Math.random() * 24;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.linearRampToValueAtTime(baseF * 0.84, now + dur * 0.6);
      osc.frequency.linearRampToValueAtTime(baseF * 0.91, now + dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(165, now);
      bp.frequency.exponentialRampToValueAtTime(98, now + dur);
      bp.Q.value = 5.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.14);
      gain.gain.linearRampToValueAtTime(0.024, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(bp);
      bp.connect(gain);
      this.routeToMasterAndReverb(ctx, gain, panVal);

      osc.start(now);
      osc.stop(now + dur + 0.05);
    } catch {
      // Ignore
    }
  }
}

class HauntedManorAmbience {
  private running = false;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private draftSource: AudioBufferSourceNode | null = null;
  private draftLfo: OscillatorNode | null = null;
  private gustTimer: number | null = null;
  private creakTimer: number | null = null;
  private lastStepCreakAt = 0;

  private getContext(): AudioContext | null {
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (ctx && ctx.state !== 'closed') return ctx;
    } catch {
      // Ignore in headless environments
    }
    return null;
  }

  private createWoodenHallImpulse(ctx: AudioContext, durationSec = 1.35): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const decay = Math.pow(1 - t, 3.1);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.78 + white * 0.22;
        data[i] = lp * decay * 0.34;
      }
    }
    return impulse;
  }

  public start(): void {
    if (this.running) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.running = true;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // Subtle master bus with gentle wooden-hall room reverb
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(1.0, now + 1.15);
      master.connect(ctx.destination);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createWoodenHallImpulse(ctx, 1.35);
      const reverbWet = ctx.createGain();
      reverbWet.gain.value = 0.36;
      const reverbLp = ctx.createBiquadFilter();
      reverbLp.type = 'lowpass';
      reverbLp.frequency.value = 1280;
      convolver.connect(reverbLp);
      reverbLp.connect(reverbWet);
      reverbWet.connect(master);

      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.72;
      reverbSend.connect(convolver);

      // Very subtle continuous interior draft whistling softly past old shutters
      const length = sampleRate * 4;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.026 * white) / 1.026;
        const fadeLen = Math.floor(sampleRate * 0.22);
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        data[i] = lastOut * 2.4 * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 235;
      filter.Q.value = 2.0;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.075;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 78;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const draftGain = ctx.createGain();
      draftGain.gain.value = 0.036;
      src.connect(filter);
      filter.connect(draftGain);
      draftGain.connect(master);
      draftGain.connect(reverbSend);

      src.start();
      lfo.start();

      this.masterGain = master;
      this.reverbNode = convolver;
      this.reverbSendGain = reverbSend;
      this.draftSource = src;
      this.draftLfo = lfo;

      // Schedule periodic eerie wind gusts & distant floorboards settling across all manor rooms
      this.scheduleNextGust(1800 + Math.random() * 2400);
      this.scheduleNextCreak(2800 + Math.random() * 3200);
    } catch {
      this.running = false;
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.gustTimer !== null) {
      window.clearTimeout(this.gustTimer);
      this.gustTimer = null;
    }
    if (this.creakTimer !== null) {
      window.clearTimeout(this.creakTimer);
      this.creakTimer = null;
    }

    const ctx = this.getContext();
    const master = this.masterGain;
    const src = this.draftSource;
    const lfo = this.draftLfo;
    const rev = this.reverbNode;
    const send = this.reverbSendGain;

    this.masterGain = null;
    this.draftSource = null;
    this.draftLfo = null;
    this.reverbNode = null;
    this.reverbSendGain = null;

    const cleanup = () => {
      try {
        src?.stop();
        lfo?.stop();
        send?.disconnect();
        rev?.disconnect();
        master?.disconnect();
      } catch {
        // Already stopped/disconnected
      }
    };

    if (ctx && master) {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.42);
        window.setTimeout(cleanup, 480);
        return;
      } catch {
        // Fallback immediate cleanup
      }
    }
    cleanup();
  }

  private scheduleNextGust(delayMs: number): void {
    if (!this.running) return;
    if (this.gustTimer !== null) window.clearTimeout(this.gustTimer);
    this.gustTimer = window.setTimeout(() => {
      this.gustTimer = null;
      if (!this.running) return;
      this.playEerieWindGust();
      this.scheduleNextGust(5800 + Math.random() * 5200);
    }, delayMs);
  }

  private scheduleNextCreak(delayMs: number): void {
    if (!this.running) return;
    if (this.creakTimer !== null) window.clearTimeout(this.creakTimer);
    this.creakTimer = window.setTimeout(() => {
      this.creakTimer = null;
      if (!this.running) return;
      this.playFloorboardCreak(1.0);
      this.scheduleNextCreak(6400 + Math.random() * 5800);
    }, delayMs);
  }

  private routeToMasterAndReverb(ctx: AudioContext, node: AudioNode, panVal: number): void {
    if (!this.masterGain || !this.reverbSendGain) return;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = panVal;
      node.connect(pan);
      pan.connect(this.masterGain);
      pan.connect(this.reverbSendGain);
    } else {
      node.connect(this.masterGain);
      node.connect(this.reverbSendGain);
    }
  }

  private playEerieWindGust(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const dur = 2.4 + Math.random() * 1.5;
      const sampleRate = ctx.sampleRate || 44100;
      const len = Math.floor(sampleRate * dur);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(Math.sin(t * Math.PI), 1.35);
        last = (last + 0.045 * (Math.random() * 2 - 1)) / 1.045;
        ch[i] = last * 2.1 * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Sweeping narrow bandpass evokes wind howling softly past leaded glass and chimney flues
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const baseF = 310 + Math.random() * 130;
      bp.frequency.setValueAtTime(baseF, now);
      bp.frequency.exponentialRampToValueAtTime(baseF * (1.45 + Math.random() * 0.25), now + dur * 0.44);
      bp.frequency.exponentialRampToValueAtTime(baseF * 0.72, now + dur);
      bp.Q.value = 5.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.034 + Math.random() * 0.012, now + dur * 0.36);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      // Faint hollow wind-howl overtone
      const howlOsc = ctx.createOscillator();
      howlOsc.type = 'sine';
      const howlStart = 330 + Math.random() * 120;
      howlOsc.frequency.setValueAtTime(howlStart, now);
      howlOsc.frequency.exponentialRampToValueAtTime(howlStart * 1.24, now + dur * 0.42);
      howlOsc.frequency.exponentialRampToValueAtTime(howlStart * 0.86, now + dur);

      const howlGain = ctx.createGain();
      howlGain.gain.setValueAtTime(0.0001, now);
      howlGain.gain.linearRampToValueAtTime(0.013, now + dur * 0.42);
      howlGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(noiseGain);
      howlOsc.connect(howlGain);

      const panVal = Math.random() * 1.4 - 0.7;
      this.routeToMasterAndReverb(ctx, noiseGain, panVal);
      this.routeToMasterAndReverb(ctx, howlGain, panVal);

      src.start(now);
      howlOsc.start(now);
      howlOsc.stop(now + dur + 0.05);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playFloorboardCreak(intensity = 1.0, panOverride?: number): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const dur = 0.24 + Math.random() * 0.24;
      const panVal = panOverride ?? (Math.random() * 1.4 - 0.7);

      // Aged timber groan: gently bending sawtooth through resonant woody bandpass
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const baseF = 92 + Math.random() * 58;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * (1.16 + Math.random() * 0.14), now + dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(baseF * (0.78 + Math.random() * 0.08), now + dur);

      // Subtle dry timber micro-flutter modulation
      const flutter = ctx.createOscillator();
      flutter.type = 'sine';
      flutter.frequency.value = 18 + Math.random() * 14;
      const flutterGain = ctx.createGain();
      flutterGain.gain.value = 9;
      flutter.connect(flutterGain);
      flutterGain.connect(osc.frequency);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const formant = 390 + Math.random() * 240;
      bp.frequency.setValueAtTime(formant, now);
      bp.frequency.exponentialRampToValueAtTime(formant * 0.76, now + dur);
      bp.Q.value = 4.6;

      const gain = ctx.createGain();
      const peak = (0.032 + Math.random() * 0.011) * intensity;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + dur * 0.22);
      gain.gain.linearRampToValueAtTime(peak * 0.65, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(bp);
      bp.connect(gain);
      this.routeToMasterAndReverb(ctx, gain, panVal);

      osc.start(now);
      flutter.start(now);
      osc.stop(now + dur + 0.04);
      flutter.stop(now + dur + 0.04);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playWalkingFloorboardStep(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 0.048;
      const len = Math.max(64, Math.floor(sampleRate * dur));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * Math.pow(1 - t, 2.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(440 + Math.random() * 140, now);
      filter.Q.setValueAtTime(1.6, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.017, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      this.routeToMasterAndReverb(ctx, gain, (Math.random() - 0.5) * 0.24);
      src.start(now);

      // Periodically layer a faint floorboards creak underfoot while walking
      if (now - this.lastStepCreakAt >= 1.65 && Math.random() < 0.36) {
        this.lastStepCreakAt = now;
        this.playFloorboardCreak(0.84, (Math.random() - 0.5) * 0.35);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }
}

class EasternWildsAmbience {
  private running = false;
  private intensity = 0;
  private deepWindGain: GainNode | null = null;
  private deepWindSource: AudioBufferSourceNode | null = null;
  private deepWindLfo: OscillatorNode | null = null;
  private hollowDroneGain: GainNode | null = null;
  private hollowDroneSource: AudioBufferSourceNode | null = null;
  private hollowDroneLfo: OscillatorNode | null = null;
  private echoTimer: number | null = null;
  private chimeTimer: number | null = null;
  private gustTimer: number | null = null;

  private getContext(): AudioContext | null {
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (ctx && ctx.state !== 'closed') return ctx;
    } catch {
      // Ignore in headless environments
    }
    return null;
  }

  private lastAppliedIntensity = -1;

  public setIntensity(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    const unchanged =
      this.lastAppliedIntensity >= 0 && Math.abs(clamped - this.lastAppliedIntensity) < 0.015;
    this.intensity = clamped;
    if (unchanged) return;
    const ctx = this.getContext();
    if (ctx && this.running) {
      this.lastAppliedIntensity = clamped;
      const now = ctx.currentTime;
      try {
        if (this.deepWindGain) {
          const targetDeep = Math.max(0.0001, clamped * 0.095);
          this.deepWindGain.gain.setTargetAtTime(targetDeep, now, 0.55);
        }
        if (this.hollowDroneGain) {
          const targetHollow = Math.max(0.0001, clamped * 0.052);
          this.hollowDroneGain.gain.setTargetAtTime(targetHollow, now, 0.65);
        }
      } catch {
        // Ignore audio param errors
      }
    }
  }

  public start(): void {
    if (this.running) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.running = true;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const length = sampleRate * 5;

      // 1. Deeper resonant moorland wind bed (lower register than western road wind)
      const deepBuf = ctx.createBuffer(1, length, sampleRate);
      const dData = deepBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      const fadeLen = Math.floor(sampleRate * 0.22);
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.024;
        b1 = 0.982 * b1 + w * 0.030;
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        dData[i] = (b0 + b1) * 1.85 * env;
      }

      const deepSrc = ctx.createBufferSource();
      deepSrc.buffer = deepBuf;
      deepSrc.loop = true;

      const deepFilter = ctx.createBiquadFilter();
      deepFilter.type = 'bandpass';
      deepFilter.frequency.value = 195;
      deepFilter.Q.value = 1.8;

      const deepLfo = ctx.createOscillator();
      deepLfo.type = 'sine';
      deepLfo.frequency.value = 0.065;
      const deepLfoGain = ctx.createGain();
      deepLfoGain.gain.value = 72;
      deepLfo.connect(deepLfoGain);
      deepLfoGain.connect(deepFilter.frequency);

      const deepGain = ctx.createGain();
      deepGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      deepGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.intensity * 0.095), ctx.currentTime + 1.4);

      deepSrc.connect(deepFilter);
      deepFilter.connect(deepGain);
      deepGain.connect(ctx.destination);

      // 2. Hollow highland resonance bed (subtle windswept stone-hollow shimmer)
      const hollowBuf = ctx.createBuffer(1, length, sampleRate);
      const hData = hollowBuf.getChannelData(0);
      let hLast = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        hLast = (hLast + 0.018 * w) / 1.018;
        let env = 1;
        if (i < fadeLen) env = i / fadeLen;
        else if (i > length - fadeLen) env = (length - i) / fadeLen;
        hData[i] = hLast * 2.4 * env;
      }

      const hollowSrc = ctx.createBufferSource();
      hollowSrc.buffer = hollowBuf;
      hollowSrc.loop = true;

      const hollowFilter = ctx.createBiquadFilter();
      hollowFilter.type = 'bandpass';
      hollowFilter.frequency.value = 118;
      hollowFilter.Q.value = 3.2;

      const hollowLfo = ctx.createOscillator();
      hollowLfo.type = 'sine';
      hollowLfo.frequency.value = 0.045;
      const hollowLfoGain = ctx.createGain();
      hollowLfoGain.gain.value = 28;
      hollowLfo.connect(hollowLfoGain);
      hollowLfoGain.connect(hollowFilter.frequency);

      const hollowGain = ctx.createGain();
      hollowGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      hollowGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.intensity * 0.052), ctx.currentTime + 1.8);

      hollowSrc.connect(hollowFilter);
      hollowFilter.connect(hollowGain);
      hollowGain.connect(ctx.destination);

      deepSrc.start();
      deepLfo.start();
      hollowSrc.start();
      hollowLfo.start();

      this.deepWindSource = deepSrc;
      this.deepWindLfo = deepLfo;
      this.deepWindGain = deepGain;
      this.hollowDroneSource = hollowSrc;
      this.hollowDroneLfo = hollowLfo;
      this.hollowDroneGain = hollowGain;

      this.scheduleNextEcho(3200 + Math.random() * 3800);
      this.scheduleNextChime(5200 + Math.random() * 4800);
      this.scheduleNextDeepGust(4000 + Math.random() * 4500);
    } catch {
      this.running = false;
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.echoTimer !== null) {
      window.clearTimeout(this.echoTimer);
      this.echoTimer = null;
    }
    if (this.chimeTimer !== null) {
      window.clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.gustTimer !== null) {
      window.clearTimeout(this.gustTimer);
      this.gustTimer = null;
    }

    const ctx = this.getContext();
    const dGain = this.deepWindGain;
    const dSrc = this.deepWindSource;
    const dLfo = this.deepWindLfo;
    const hGain = this.hollowDroneGain;
    const hSrc = this.hollowDroneSource;
    const hLfo = this.hollowDroneLfo;

    this.deepWindGain = null;
    this.deepWindSource = null;
    this.deepWindLfo = null;
    this.hollowDroneGain = null;
    this.hollowDroneSource = null;
    this.hollowDroneLfo = null;

    if (ctx && (dGain || hGain)) {
      try {
        const now = ctx.currentTime;
        if (dGain) {
          dGain.gain.cancelScheduledValues(now);
          dGain.gain.setValueAtTime(Math.max(0.0001, dGain.gain.value), now);
          dGain.gain.linearRampToValueAtTime(0.0001, now + 0.55);
        }
        if (hGain) {
          hGain.gain.cancelScheduledValues(now);
          hGain.gain.setValueAtTime(Math.max(0.0001, hGain.gain.value), now);
          hGain.gain.linearRampToValueAtTime(0.0001, now + 0.55);
        }
        window.setTimeout(() => {
          try {
            dSrc?.stop();
            dLfo?.stop();
            dGain?.disconnect();
            hSrc?.stop();
            hLfo?.stop();
            hGain?.disconnect();
          } catch {
            // Already stopped
          }
        }, 600);
        return;
      } catch {
        // Fallback immediate stop
      }
    }

    try {
      dSrc?.stop();
      dLfo?.stop();
      dGain?.disconnect();
      hSrc?.stop();
      hLfo?.stop();
      hGain?.disconnect();
    } catch {
      // Ignore
    }
  }

  private scheduleNextEcho(delayMs: number): void {
    if (!this.running) return;
    if (this.echoTimer !== null) window.clearTimeout(this.echoTimer);
    this.echoTimer = window.setTimeout(() => {
      this.echoTimer = null;
      if (!this.running) return;
      if (this.intensity > 0.22) {
        this.playEerieMoorEcho();
      }
      this.scheduleNextEcho(8500 + Math.random() * 8500);
    }, delayMs);
  }

  private playEerieMoorEcho(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      // D Dorian haunting intervals: D4, F4, A4, C5, E5
      const pitches = [293.66, 349.23, 440.0, 523.25, 659.25];
      const baseFreq = pitches[Math.floor(Math.random() * pitches.length)];
      const panStart = Math.random() * 1.4 - 0.7;
      const volScale = 0.018 * this.intensity;

      // Primary tone + 2 distant fading echoes across the valley
      const taps = [
        { offset: 0.0, dur: 1.85, gain: volScale, pan: panStart, detune: 0 },
        { offset: 0.62, dur: 1.65, gain: volScale * 0.52, pan: -panStart * 0.75, detune: -6 },
        { offset: 1.28, dur: 1.45, gain: volScale * 0.25, pan: panStart * 0.5, detune: -11 },
      ];

      for (const tap of taps) {
        const t0 = now + tap.offset;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const env = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.985, t0 + tap.dur);
        osc.detune.value = tap.detune;

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(baseFreq * 1.5, t0);
        overtone.detune.value = tap.detune + 4;

        const overGain = ctx.createGain();
        overGain.gain.value = 0.16;

        lp.type = 'lowpass';
        lp.frequency.value = 920;
        lp.Q.value = 1.4;

        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(Math.max(0.0001, tap.gain), t0 + tap.dur * 0.28);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + tap.dur);

        const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        osc.connect(lp);
        overtone.connect(overGain);
        overGain.connect(lp);
        lp.connect(env);
        if (panNode) {
          panNode.pan.value = tap.pan;
          env.connect(panNode);
          panNode.connect(ctx.destination);
        } else {
          env.connect(ctx.destination);
        }

        osc.start(t0);
        overtone.start(t0);
        osc.stop(t0 + tap.dur + 0.05);
        overtone.stop(t0 + tap.dur + 0.05);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  private scheduleNextChime(delayMs: number): void {
    if (!this.running) return;
    if (this.chimeTimer !== null) window.clearTimeout(this.chimeTimer);
    this.chimeTimer = window.setTimeout(() => {
      this.chimeTimer = null;
      if (!this.running) return;
      if (this.intensity > 0.25) {
        this.playDistantWindChimes();
      }
      this.scheduleNextChime(9500 + Math.random() * 9500);
    }, delayMs);
  }

  private playDistantWindChimes(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      // Weathered bronze shrine chime notes (D5, E5, F5, A5, C6)
      const chimePool = [587.33, 659.25, 698.46, 880.0, 1046.5];
      const count = 2 + (Math.random() < 0.45 ? 1 : 0);
      const basePan = Math.random() * 1.4 - 0.7;
      const baseVol = 0.015 * this.intensity;

      for (let i = 0; i < count; i++) {
        const t0 = now + i * (0.28 + Math.random() * 0.34);
        const freq = chimePool[Math.floor(Math.random() * chimePool.length)];
        const dur = 2.1 + Math.random() * 0.9;

        const fundamental = ctx.createOscillator();
        const partial = ctx.createOscillator();
        const pGain = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        const env = ctx.createGain();

        fundamental.type = 'sine';
        fundamental.frequency.setValueAtTime(freq, t0);

        // Bell-like metallic partial (~2.76x fundamental, soft)
        partial.type = 'sine';
        partial.frequency.setValueAtTime(freq * 2.756, t0);
        pGain.gain.setValueAtTime(0.18, t0);
        pGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.45);

        lp.type = 'lowpass';
        lp.frequency.value = 2200;

        const peak = Math.max(0.0001, baseVol * (1 - i * 0.18));
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(peak, t0 + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        fundamental.connect(lp);
        partial.connect(pGain);
        pGain.connect(lp);
        lp.connect(env);

        const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        if (panNode) {
          panNode.pan.value = Math.max(-0.85, Math.min(0.85, basePan + (Math.random() * 0.35 - 0.175)));
          env.connect(panNode);
          panNode.connect(ctx.destination);
        } else {
          env.connect(ctx.destination);
        }

        fundamental.start(t0);
        partial.start(t0);
        fundamental.stop(t0 + dur + 0.05);
        partial.stop(t0 + dur + 0.05);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  private scheduleNextDeepGust(delayMs: number): void {
    if (!this.running) return;
    if (this.gustTimer !== null) window.clearTimeout(this.gustTimer);
    this.gustTimer = window.setTimeout(() => {
      this.gustTimer = null;
      if (!this.running) return;
      if (this.intensity > 0.2) {
        this.playDeepMoorGust();
      }
      this.scheduleNextDeepGust(7800 + Math.random() * 7200);
    }, delayMs);
  }

  private playDeepMoorGust(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = 3.2 + Math.random() * 1.8;
      const len = Math.floor(sampleRate * dur);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const w = Math.random() * 2 - 1;
        b0 = 0.994 * b0 + w * 0.036;
        const swell = Math.sin(t * Math.PI);
        ch[i] = b0 * swell * swell * 1.9;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const fStart = 155 + Math.random() * 55;
      const fPeak = 330 + Math.random() * 120;
      bp.frequency.setValueAtTime(fStart, now);
      bp.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.45);
      bp.frequency.exponentialRampToValueAtTime(fStart * 0.8, now + dur);
      bp.Q.value = 2.6;

      const gain = ctx.createGain();
      const peakVol = Math.max(0.0001, 0.068 * this.intensity);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakVol, now + dur * 0.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      src.connect(bp);
      bp.connect(gain);
      if (panNode) {
        const startPan = Math.random() < 0.5 ? -0.8 : 0.8;
        panNode.pan.setValueAtTime(startPan, now);
        panNode.pan.linearRampToValueAtTime(-startPan, now + dur);
        gain.connect(panNode);
        panNode.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }

      src.start(now);
      src.stop(now + dur + 0.05);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }
}

class BranwenNightAmbience {
  private running = false;
  private breezeGain: GainNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private cricketTimer: number | null = null;
  private stopTimer: number | null = null;

  public start(): void {
    const ctx = Howler.ctx as AudioContext | null;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.running) {
      // Ensure breeze gain stays at full steady level and cricket loop is alive
      if (this.breezeGain) {
        const now = ctx.currentTime;
        this.breezeGain.gain.cancelScheduledValues(now);
        this.breezeGain.gain.setTargetAtTime(0.038, now, 0.25);
      }
      if (this.cricketTimer === null) {
        this.scheduleCricket();
      }
      return;
    }
    this.running = true;
    try {
      const dest = getSafeDestination(ctx);
      const bufLen = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufLen; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.025 * w) / 1.025;
        ch[i] = last * 2.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.038, ctx.currentTime + 1.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start();

      this.breezeSource = src;
      this.breezeGain = gain;
      this.scheduleCricket();
    } catch {
      this.running = false;
    }
  }

  private scheduleCricket(): void {
    if (!this.running) return;
    const delayMs = 650 + Math.random() * 1650;
    this.cricketTimer = window.setTimeout(() => {
      this.cricketTimer = null;
      if (!this.running) return;
      this.playCricketChirp();
      this.scheduleCricket();
    }, delayMs);
  }

  private playCricketChirp(): void {
    const ctx = Howler.ctx as AudioContext | null;
    if (!ctx || !this.running) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
      return;
    }
    try {
      const dest = getSafeDestination(ctx);
      const now = ctx.currentTime;
      const baseFreq = 3850 + Math.random() * 520;
      const pulses = 3 + Math.floor(Math.random() * 3);
      const vol = 0.022 + Math.random() * 0.014;

      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime((Math.random() * 2 - 1) * 0.72, now);
        panner.connect(dest);
      }
      const outNode: AudioNode = panner ?? dest;

      for (let i = 0; i < pulses; i++) {
        const t0 = now + i * 0.058;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t0);
        osc.frequency.linearRampToValueAtTime(baseFreq * 1.03, t0 + 0.02);
        osc.frequency.linearRampToValueAtTime(baseFreq * 0.99, t0 + 0.042);

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.044);

        osc.connect(g);
        g.connect(outNode);
        osc.start(t0);
        osc.stop(t0 + 0.048);
      }
    } catch {
      // ignore
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.cricketTimer !== null) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    try {
      const ctx = Howler.ctx as AudioContext | null;
      if (this.breezeGain && ctx) {
        const now = ctx.currentTime;
        this.breezeGain.gain.cancelScheduledValues(now);
        this.breezeGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      const src = this.breezeSource;
      this.breezeSource = null;
      this.breezeGain = null;
      if (src) {
        this.stopTimer = window.setTimeout(() => {
          this.stopTimer = null;
          try {
            src.stop();
          } catch {
            // ignore
          }
        }, 650);
      }
    } catch {
      this.breezeSource = null;
      this.breezeGain = null;
    }
  }
}

class AudioManager {
  private unlocked = false;
  private muted = false;
  private inMausoleum = false;
  private inHauntedManor = false;
  private easternWildsBlend = 0;
  private currentTrack: BgmTrack = 'none';
  private bgmExplore: Howl | null = null;
  private bgmExploreRefreshed: Howl | null = null;
  private bgmEasternWilds: Howl | null = null;
  private bgmEasternWildsRefreshed: Howl | null = null;
  private bgmCrimsonDusk: Howl | null = null;
  private bgmCozyHearth: Howl | null = null;
  private bgmBattle: Howl | null = null;
  private bgmCrimsonBattle: Howl | null = null;
  private bgmSullivan: Howl | null = null;
  private bgmVictory: Howl | null = null;
  private bgmDungeon: Howl | null = null;
  private bgmBoss: Howl | null = null;
  private bgmRivalsBattle: Howl | null = null;
  private bgmSecretBoss: Howl | null = null;
  private bgmHauntedManor: Howl | null = null;
  private bgmParlorPiano: Howl | null = null;
  private bgmBranwenParlorWaltz: Howl | null = null;
  private bgmPianoHearthTune: Howl | null = null;
  private bgmPianoFiresideReverie: Howl | null = null;
  private bgmPianoTravelersMarch: Howl | null = null;
  private bgmHorseRide: Howl | null = null;
  private bgmHorseRace: Howl | null = null;
  private bgmCarriageTravel: Howl | null = null;
  private ambCarriageRoll: Howl | null = null;
  private ambOceanWaves: Howl | null = null;
  private ambSaltedAnchor: Howl | null = null;
  private bgmShadyDice: Howl | null = null;
  private bgmLlewMansion: Howl | null = null;
  private bgmBranwenHome: Howl | null = null;
  private bgmEdmundAshworth: Howl | null = null;
  private bgmGreavesBinding: Howl | null = null;
  private bgmSouthernRoad: Howl | null = null;
  private bgmSouthernCoast: Howl | null = null;
  private bgmNickTheme: Howl | null = null;
  private bgmBrentsTheme: Howl | null = null;
  private bgmMemorySanctuary: Howl | null = null;
  private bgmRealmCavern: Howl | null = null;
  private bgmRealmHollow: Howl | null = null;
  private bgmRealmRuin: Howl | null = null;
  private bgmSaltportHarbor: Howl | null = null;
  private bgmTideDraw: Howl | null = null;
  private bgmRealmWreck: Howl | null = null;
  private bgmRealmGrotto: Howl | null = null;
  private bgmRealmBeacon: Howl | null = null;
  private bgmRealmStarwell: Howl | null = null;
  private bgmStarwellBreach: Howl | null = null;
  private bgmTavernBrawl: Howl | null = null;
  private bgmGrayStronghold: Howl | null = null;
  private bgmPembertonTheme: Howl | null = null;
  private bgmHearthguardMedley: Howl | null = null;
  private bgmFinchTheme: Howl | null = null;
  private bgmHiddenWay: Howl | null = null;
  private bgmVigilHadrian: Howl | null = null;
  private bgmVigilLinnet: Howl | null = null;
  private bgmVigilYoungerNick: Howl | null = null;
  private bgmVigilYoungerGray: Howl | null = null;
  private bgmBrokenWheel: Howl | null = null;
  private bgmStarlightSullivan: Howl | null = null;
  private bgmMorwensTheme: Howl | null = null;
  private bgmHawkesTheme: Howl | null = null;
  private bgmStellmere: Howl | null = null;
  private bgmPathTheme: Howl | null = null;
  private bgmJourneyHome: Howl | null = null;
  private bgmFinalBoss: Howl | null = null;
  private bgmConceptGallery: Howl | null = null;
  private galleryReturnTrack: BgmTrack | null = null;
  private finchThemeScopes = new Set<string>();
  private finchThemeReturnTrack: BgmTrack | null = null;
  private finchThemeRestoreTimer: number | null = null;
  private bgmPlaySeq = 0;
  private hunterVoiceCache: Map<string, Howl> = new Map();
  private fadeStopTimers = new Map<Howl, number>();
  private activeRealmJingleGains: GainNode[] = [];
  private sfx = new Map<SfxKey, Howl>();
  private ambience = new FoggyRoadAmbience();
  private easternWildsAmbience = new EasternWildsAmbience();
  private mausoleumAmbience = new MausoleumAmbience();
  private manorAmbience = new HauntedManorAmbience();
  private nightCricketsAmbience = new BranwenNightAmbience();
  private nightCricketsWanted = false;

  public init(): void {
    if (this.bgmExplore) return;
    this.bgmExplore = new Howl({
      src: ['assets/audio/bgm_explore.ogg', 'assets/audio/bgm_explore.mp3'],
      loop: true,
      volume: 0.42,
      preload: true,
    });
    this.bgmExploreRefreshed = new Howl({
      src: ['assets/audio/bgm_explore_refreshed.ogg', 'assets/audio/bgm_explore_refreshed.mp3'],
      loop: true,
      volume: 0.43,
      preload: false,
    });
    this.bgmEasternWilds = new Howl({
      src: ['assets/audio/bgm_eastern_wilds.ogg', 'assets/audio/bgm_eastern_wilds.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });
    this.bgmEasternWildsRefreshed = new Howl({
      src: ['assets/audio/bgm_eastern_wilds_refreshed.ogg', 'assets/audio/bgm_eastern_wilds_refreshed.mp3'],
      loop: true,
      volume: 0.45,
      preload: false,
    });
    this.bgmCrimsonDusk = new Howl({
      src: ['assets/audio/bgm_crimson_dusk.ogg', 'assets/audio/bgm_crimson_dusk.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });
    this.bgmCozyHearth = new Howl({
      src: ['assets/audio/bgm_cozy_hearth.ogg', 'assets/audio/bgm_cozy_hearth.mp3'],
      loop: true,
      volume: 0.44,
      preload: true,
    });
    this.bgmBattle = new Howl({
      src: ['assets/audio/bgm_battle.ogg', 'assets/audio/bgm_battle.mp3'],
      loop: true,
      volume: 0.44,
      preload: true,
    });
    this.bgmCrimsonBattle = new Howl({
      src: ['assets/audio/bgm_crimson_battle.ogg', 'assets/audio/bgm_crimson_battle.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmSullivan = new Howl({
      src: ['assets/audio/bgm_sullivan.ogg', 'assets/audio/bgm_sullivan.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmVictory = new Howl({
      src: ['assets/audio/bgm_victory.ogg', 'assets/audio/bgm_victory.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmDungeon = new Howl({
      src: ['assets/audio/bgm_dungeon.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });
    this.bgmBoss = new Howl({
      src: ['assets/audio/bgm_boss.ogg', 'assets/audio/bgm_boss.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmRivalsBattle = new Howl({
      src: ['assets/audio/bgm_rivals_battle.ogg', 'assets/audio/bgm_rivals_battle.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmHauntedManor = new Howl({
      src: ['assets/audio/bgm_haunted_manor.ogg', 'assets/audio/bgm_haunted_manor.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmParlorPiano = new Howl({
      src: ['assets/audio/bgm_parlor_piano.ogg', 'assets/audio/bgm_parlor_piano.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmBranwenParlorWaltz = new Howl({
      src: ['assets/audio/bgm_branwen_parlor_waltz.ogg', 'assets/audio/bgm_branwen_parlor_waltz.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmPianoHearthTune = new Howl({
      src: ['assets/audio/bgm_piano_hearth_tune.ogg', 'assets/audio/bgm_piano_hearth_tune.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmPianoFiresideReverie = new Howl({
      src: ['assets/audio/bgm_piano_fireside_reverie.ogg', 'assets/audio/bgm_piano_fireside_reverie.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmPianoTravelersMarch = new Howl({
      src: ['assets/audio/bgm_piano_travelers_march.ogg', 'assets/audio/bgm_piano_travelers_march.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmHorseRide = new Howl({
      src: ['assets/audio/bgm_horse_ride.ogg', 'assets/audio/bgm_horse_ride.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmHorseRace = new Howl({
      src: ['assets/audio/bgm_horse_race.ogg', 'assets/audio/bgm_horse_race.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmCarriageTravel = new Howl({
      src: ['assets/audio/bgm_carriage_travel.ogg', 'assets/audio/bgm_carriage_travel.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.ambCarriageRoll = new Howl({
      src: ['assets/audio/amb_carriage_roll.ogg', 'assets/audio/amb_carriage_roll.mp3'],
      loop: true,
      volume: 0.36,
      preload: false,
    });
    this.ambOceanWaves = new Howl({
      src: ['assets/audio/amb_ocean_waves.ogg', 'assets/audio/amb_ocean_waves.mp3'],
      loop: true,
      volume: 0.28,
      preload: false,
    });
    this.bgmSecretBoss = new Howl({
      src: ['assets/audio/bgm_secret_boss.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmShadyDice = new Howl({
      src: ['assets/audio/bgm_shady_dice.ogg', 'assets/audio/bgm_shady_dice.mp3'],
      loop: true,
      volume: 0.45,
      preload: false,
    });
    this.bgmLlewMansion = new Howl({
      src: ['assets/audio/bgm_llew_mansion.ogg', 'assets/audio/bgm_llew_mansion.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });
    this.bgmBranwenHome = new Howl({
      src: ['assets/audio/bgm_branwen_home.ogg', 'assets/audio/bgm_branwen_home.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });
    this.bgmEdmundAshworth = new Howl({
      src: ['assets/audio/bgm_edmund_ashworth.ogg', 'assets/audio/bgm_edmund_ashworth.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmGreavesBinding = new Howl({
      src: ['assets/audio/bgm_greaves_binding.ogg', 'assets/audio/bgm_greaves_binding.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmSouthernRoad = new Howl({
      src: ['assets/audio/bgm_southern_road.ogg', 'assets/audio/bgm_southern_road.mp3'],
      loop: true,
      volume: 0.45,
      preload: false,
    });
    this.bgmSouthernCoast = new Howl({
      src: ['assets/audio/bgm_southern_coast.ogg', 'assets/audio/bgm_southern_coast.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmNickTheme = new Howl({
      src: ['assets/audio/bgm_nick_theme.ogg', 'assets/audio/bgm_nick_theme.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmBrentsTheme = new Howl({
      src: ['assets/audio/bgm_brents_theme.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmMemorySanctuary = new Howl({
      src: ['assets/audio/bgm_memory_sanctuary.ogg', 'assets/audio/bgm_memory_sanctuary.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmCavern = new Howl({
      src: ['assets/audio/bgm_realm_cavern.ogg', 'assets/audio/bgm_realm_cavern.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmHollow = new Howl({
      src: ['assets/audio/bgm_realm_hollow.ogg', 'assets/audio/bgm_realm_hollow.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmRuin = new Howl({
      src: ['assets/audio/bgm_realm_ruin.ogg', 'assets/audio/bgm_realm_ruin.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmSaltportHarbor = new Howl({
      src: ['assets/audio/bgm_saltport_harbor.ogg', 'assets/audio/bgm_saltport_harbor.mp3'],
      loop: true,
      volume: 0.47,
      preload: false,
    });
    this.bgmTideDraw = new Howl({
      src: ['assets/audio/bgm_tide_draw.ogg', 'assets/audio/bgm_tide_draw.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.ambSaltedAnchor = new Howl({
      src: ['assets/audio/amb_salted_anchor_tavern.ogg', 'assets/audio/amb_salted_anchor_tavern.mp3'],
      loop: true,
      volume: 0.34,
      preload: false,
    });
    this.bgmRealmWreck = new Howl({
      src: ['assets/audio/bgm_tidal_shipwreck.ogg', 'assets/audio/bgm_tidal_shipwreck.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmGrotto = new Howl({
      src: ['assets/audio/bgm_tidal_grotto.ogg', 'assets/audio/bgm_tidal_grotto.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmBeacon = new Howl({
      src: ['assets/audio/bgm_tidal_beacon.ogg', 'assets/audio/bgm_tidal_beacon.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmRealmStarwell = new Howl({
      src: ['assets/audio/bgm_sunken_starwell.ogg', 'assets/audio/bgm_sunken_starwell.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmStarwellBreach = new Howl({
      src: ['assets/audio/bgm_starwell_breach.mp3'],
      loop: true,
      volume: 0.5,
      preload: false,
    });
    this.bgmTavernBrawl = new Howl({
      src: ['assets/audio/bgm_orion.mp3'],
      loop: true,
      volume: 0.50,
      preload: false,
    });
    this.bgmGrayStronghold = new Howl({
      src: ['assets/audio/bgm_gray_stronghold.ogg', 'assets/audio/bgm_gray_stronghold.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmPembertonTheme = new Howl({
      src: ['assets/audio/bgm_pemberton_theme.ogg', 'assets/audio/bgm_pemberton_theme.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmHearthguardMedley = new Howl({
      src: ['assets/audio/bgm_hearthguard_medley.mp3'],
      loop: true,
      volume: 0.48,
      preload: true,
    });
    this.bgmFinchTheme = new Howl({
      src: ['assets/audio/bgm_finch_theme.ogg', 'assets/audio/bgm_finch_theme.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmHiddenWay = new Howl({
      src: ['assets/audio/bgm_hidden_way.ogg', 'assets/audio/bgm_hidden_way.mp3'],
      loop: true,
      volume: 0.46,
      preload: false,
    });
    this.bgmVigilHadrian = new Howl({
      src: ['assets/audio/bgm_vigil_hadrian.ogg', 'assets/audio/bgm_vigil_hadrian.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmVigilLinnet = new Howl({
      src: ['assets/audio/bgm_vigil_linnet.ogg', 'assets/audio/bgm_vigil_linnet.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmVigilYoungerNick = new Howl({
      src: ['assets/audio/bgm_vigil_younger_nick.ogg', 'assets/audio/bgm_vigil_younger_nick.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmVigilYoungerGray = new Howl({
      src: ['assets/audio/bgm_vigil_younger_gray.ogg', 'assets/audio/bgm_vigil_younger_gray.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmBrokenWheel = new Howl({
      src: ['assets/audio/bmg_broken_wheel.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmStarlightSullivan = new Howl({
      src: ['assets/audio/bgm_starlight_sullivan.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmMorwensTheme = new Howl({
      src: ['assets/audio/bgm_morwens_theme.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmStellmere = new Howl({
      src: ['assets/audio/bmg_stellmere.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmPathTheme = new Howl({
      src: ['assets/audio/bgm_path.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmJourneyHome = new Howl({
      src: ['assets/audio/bgm_journey_home.mp3'],
      loop: false,
      volume: 0.52,
      preload: false,
    });
    this.bgmHawkesTheme = new Howl({
      src: ['assets/audio/bgm_hawkes_theme.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmFinalBoss = new Howl({
      src: ['assets/audio/bgm_final_boss.mp3'],
      loop: true,
      volume: 0.48,
      preload: false,
    });
    this.bgmConceptGallery = new Howl({
      src: ['assets/audio/bgm_concept_gallery.ogg', 'assets/audio/bgm_concept_gallery.mp3'],
      loop: true,
      volume: 0.44,
      preload: false,
    });

    const sfxFiles: Record<SfxKey, string> = {
      click: 'assets/audio/sfx_click.wav',
      rapier: 'assets/audio/sfx_rapier.wav',
      pemberton_rapier: 'assets/audio/sfx_pemberton_rapier.wav',
      greatsword: 'assets/audio/sfx_greatsword.wav',
      staff: 'assets/audio/sfx_staff.wav',
      ward: 'assets/audio/sfx_ward.wav',
      brent_ward: 'assets/audio/sfx_brent_ward.wav',
      arcane_teleport: 'assets/audio/sfx_arcane_teleport.wav',
      enemy_hit: 'assets/audio/sfx_enemy_hit.wav',
      heal: 'assets/audio/sfx_heal.wav',
      encounter: 'assets/audio/sfx_encounter.wav',
      victory: 'assets/audio/sfx_victory.wav',
      levelup: 'assets/audio/sfx_levelup.wav',
      flee: 'assets/audio/sfx_flee.wav',
      wolf_howl: 'assets/audio/sfx_wolf_howl.wav',
      horse_nicker: 'assets/audio/sfx_horse_nicker.wav',
      mule_snort: 'assets/audio/sfx_mule_snort.wav',
      sheep_baa: 'assets/audio/sfx_sheep_baa.wav',
      dog_bark: 'assets/audio/sfx_dog_bark.wav',
      cat_purr: 'assets/audio/sfx_cat_purr.wav',
      bird_tweet: 'assets/audio/sfx_bird_tweet.wav',
      bird_melody: 'assets/audio/sfx_bird_melody.wav',
      nick_laugh: 'assets/audio/sfx_nick_laugh.wav',
      nick_scythe_reap: 'assets/audio/sfx_nick_scythe_reap.wav',
      nick_arcana_burst: 'assets/audio/sfx_nick_arcana_burst.wav',
      nick_card_surge: 'assets/audio/sfx_nick_card_surge.wav',
      help_male: 'assets/audio/sfx_help_male.wav',
      help_female: 'assets/audio/sfx_help_female.wav',
      thank_you_male: 'assets/audio/sfx_thank_you_male.wav',
      thank_you_female: 'assets/audio/sfx_thank_you_female.wav',
      victory_cheer: 'assets/audio/sfx_boss_victory_cheer.wav',
      dice_shake: 'assets/audio/sfx_dice_shake.wav',
      dice_clatter: 'assets/audio/sfx_dice_clatter.wav',
      dice_win: 'assets/audio/sfx_dice_win.wav',
    };

    (Object.keys(sfxFiles) as SfxKey[]).forEach((key) => {
      const isVoice =
        key === 'help_male' ||
        key === 'help_female' ||
        key === 'thank_you_male' ||
        key === 'thank_you_female' ||
        key === 'victory_cheer';
      this.sfx.set(
        key,
        new Howl({
          src: [sfxFiles[key]],
          volume: key === 'click' ? 0.45 : isVoice ? 0.85 : 0.65,
          preload: true,
        })
      );
    });
    this.ambience.setWolfHowlHandler(() => {
      this.playDistantWolfHowl(0.18);
    });
  }

  public playDistantWolfHowl(proximity = 0.2): void {
    if (this.muted || !this.unlocked) return;
    if (this.currentTrack === 'crimson_dusk') {
      this.playCrimsonDuskEerieSound(proximity);
      return;
    }
    if (this.currentTrack !== 'explore' && this.currentTrack !== 'explore_refreshed') {
      return;
    }
    this.init();
    const howl = this.sfx.get('wolf_howl');
    if (!howl) return;
    const clamped = Math.max(0.12, Math.min(1, proximity));
    const vol = 0.14 + clamped * 0.28;
    const id = howl.play();
    howl.volume(vol, id);
    howl.rate(0.92 + Math.random() * 0.14, id);
  }

  public playThunder(intensity = 0.72): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const lvl = Math.max(0.25, Math.min(1, intensity));
      const duration = 2.6 + Math.random() * 1.3;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.22 * lvl, now + 0.08);
      master.gain.exponentialRampToValueAtTime(0.14 * lvl, now + 0.55);
      master.gain.exponentialRampToValueAtTime(0.18 * lvl, now + 1.05);
      master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      master.connect(ctx.destination);

      // Filtered brown-ish noise for deep rolling thunder rumble
      const bufLen = Math.floor(ctx.sampleRate * duration);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = Math.max(-1, Math.min(1, last * 4.5));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(240 + Math.random() * 90, now);
      lowpass.frequency.exponentialRampToValueAtTime(68, now + duration * 0.85);
      lowpass.Q.setValueAtTime(1.2, now);

      noiseSrc.connect(lowpass);
      lowpass.connect(master);
      noiseSrc.start(now);
      noiseSrc.stop(now + duration);

      // Subtle sub-bass rumble body
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(56 + Math.random() * 10, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + duration * 0.9);
      subGain.gain.setValueAtTime(0.28 * lvl, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.92);
      sub.connect(subGain);
      subGain.connect(master);
      sub.start(now);
      sub.stop(now + duration);
    } catch {
      // Ignore WebAudio context issues
    }
  }

  /**
   * Deep, dark subterranean rumbling swell played when Crimson Dusk descends over the land
   * (no bells or chimes).
   */
  public playCrimsonDuskRumble(intensity = 0.85): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const lvl = Math.max(0.25, Math.min(1, intensity));
      const dur = 3.4;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.32 * lvl, now + 0.55);
      master.gain.setValueAtTime(0.28 * lvl, now + 1.65);
      master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      master.connect(ctx.destination);

      // Filtered brown-ish subterranean rumble noise
      const bufLen = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.035 * white) / 1.035;
        data[i] = Math.max(-1, Math.min(1, last * 4.8));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(145, now);
      lp.frequency.linearRampToValueAtTime(185, now + 0.85);
      lp.frequency.exponentialRampToValueAtTime(52, now + dur);
      lp.Q.setValueAtTime(1.5, now);

      noiseSrc.connect(lp);
      lp.connect(master);
      noiseSrc.start(now);
      noiseSrc.stop(now + dur);

      // Deep sub-bass earth/sky tremor oscillators
      const subA = ctx.createOscillator();
      const subB = ctx.createOscillator();
      const subGain = ctx.createGain();
      subA.type = 'sine';
      subB.type = 'triangle';
      subA.frequency.setValueAtTime(50, now);
      subA.frequency.exponentialRampToValueAtTime(30, now + dur * 0.94);
      subB.frequency.setValueAtTime(74, now);
      subB.frequency.exponentialRampToValueAtTime(44, now + dur * 0.94);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.34 * lvl, now + 0.45);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.setValueAtTime(110, now);

      subA.connect(subLp);
      subB.connect(subLp);
      subLp.connect(subGain);
      subGain.connect(master);
      subA.start(now);
      subB.start(now);
      subA.stop(now + dur + 0.04);
      subB.stop(now + dur + 0.04);
    } catch {
      // Ignore WebAudio context issues
    }
  }

  public playCrimsonDuskEerieSound(proximity = 0.28): void {
    if (this.muted || !this.unlocked || this.currentTrack !== 'crimson_dusk') return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const intensity = Math.max(0.15, Math.min(1, proximity));
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.11 + intensity * 0.14, now + 0.35);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      master.connect(ctx.destination);

      const variant = Math.floor(Math.random() * 3);
      if (variant === 0) {
        // Deep, dark rolling subterranean rumble (replaces distant bell/chime)
        const dur = 3.5;
        const bufLen = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < bufLen; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.035 * white) / 1.035;
          data[i] = Math.max(-1, Math.min(1, last * 4.6));
        }
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = buf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(135, now);
        lp.frequency.exponentialRampToValueAtTime(48, now + dur);
        lp.Q.setValueAtTime(1.4, now);
        noiseSrc.connect(lp);
        lp.connect(master);
        noiseSrc.start(now);
        noiseSrc.stop(now + dur);

        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(52, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + dur);
        subGain.gain.setValueAtTime(0.45, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + dur);
      } else if (variant === 1) {
        // Eerie spectral whisper/moan gliding downward through resonant bandpass noise
        const bufLen = Math.floor(ctx.sampleRate * 3.2);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(9.5, now);
        filter.frequency.setValueAtTime(640 + Math.random() * 140, now);
        filter.frequency.exponentialRampToValueAtTime(240, now + 2.8);
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(98, now);
        sub.frequency.exponentialRampToValueAtTime(72, now + 2.9);
        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.32, now);
        src.connect(filter);
        filter.connect(master);
        sub.connect(subGain);
        subGain.connect(master);
        src.start(now);
        src.stop(now + 3.1);
        sub.start(now);
        sub.stop(now + 3.1);
      } else {
        // Unsettling bowed metallic drone & distant raven/chittering scrape
        const droneA = ctx.createOscillator();
        const droneB = ctx.createOscillator();
        droneA.type = 'sawtooth';
        droneB.type = 'sine';
        droneA.frequency.setValueAtTime(82.4, now);
        droneA.frequency.exponentialRampToValueAtTime(77.8, now + 3.3);
        droneB.frequency.setValueAtTime(233.1, now);
        droneB.frequency.exponentialRampToValueAtTime(220.0, now + 3.3);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(420, now);
        lp.frequency.exponentialRampToValueAtTime(160, now + 3.2);
        const gA = ctx.createGain();
        const gB = ctx.createGain();
        gA.gain.setValueAtTime(0.28, now);
        gB.gain.setValueAtTime(0.22, now);
        droneA.connect(gA);
        droneB.connect(gB);
        gA.connect(lp);
        gB.connect(lp);
        lp.connect(master);
        droneA.start(now);
        droneB.start(now);
        droneA.stop(now + 3.5);
        droneB.stop(now + 3.5);
      }
    } catch {
      // Ignore WebAudio fallback errors
    }
  }

  public setMausoleumMode(active: boolean): void {
    if (this.inMausoleum === active) return;
    this.inMausoleum = active;
    this.syncAmbience();
  }

  public setHauntedManorMode(active: boolean): void {
    const changed = this.inHauntedManor !== active;
    this.inHauntedManor = active;
    if (changed || active) {
      this.syncAmbience();
    }
  }

  public playManorFloorboardStep(): void {
    if (
      this.muted ||
      !this.unlocked ||
      !this.inHauntedManor ||
      (this.currentTrack !== 'haunted_manor' && this.currentTrack !== 'parlor_piano')
    ) {
      return;
    }
    this.manorAmbience.playWalkingFloorboardStep();
  }

  public playManorRoomCreak(): void {
    if (
      this.muted ||
      !this.unlocked ||
      !this.inHauntedManor ||
      (this.currentTrack !== 'haunted_manor' && this.currentTrack !== 'parlor_piano')
    ) {
      return;
    }
    this.manorAmbience.playFloorboardCreak(0.95);
  }

  public playHorseHoofbeat(panVal = 0, volume = 0.65, pitchJitter = 1): void {
    if (this.muted || !this.unlocked || volume <= 0.02) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      // Crisp cobblestone/packed-earth hoof clop: short resonant woody-stone knock + soft grit tail
      const dur = 0.068;
      const len = Math.max(64, Math.floor(sampleRate * dur));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const attack = Math.min(1, t * 18);
        const decay = Math.pow(1 - t, 3.2);
        ch[i] = (Math.random() * 2 - 1) * attack * decay;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((480 + Math.random() * 140) * pitchJitter, now);
      bp.Q.setValueAtTime(3.1, now);

      const clopOsc = ctx.createOscillator();
      clopOsc.type = 'triangle';
      const baseF = (165 + Math.random() * 35) * pitchJitter;
      clopOsc.frequency.setValueAtTime(baseF * 1.45, now);
      clopOsc.frequency.exponentialRampToValueAtTime(baseF * 0.68, now + 0.048);

      const clopGain = ctx.createGain();
      clopGain.gain.setValueAtTime(0.0001, now);
      clopGain.gain.linearRampToValueAtTime(0.115 * volume, now + 0.005);
      clopGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.145 * volume, now + 0.004);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = Math.max(-0.85, Math.min(0.85, panVal));
        src.connect(bp);
        bp.connect(noiseGain);
        noiseGain.connect(pan);
        clopOsc.connect(clopGain);
        clopGain.connect(pan);
        pan.connect(ctx.destination);
      } else {
        src.connect(bp);
        bp.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        clopOsc.connect(clopGain);
        clopGain.connect(ctx.destination);
      }

      src.start(now);
      clopOsc.start(now);
      clopOsc.stop(now + 0.056);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playHorseWhistle(): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;

      const scheduleNote = (startOffset: number, dur: number, fStart: number, fPeak: number, fEnd: number, gainPeak: number) => {
        const t0 = now + startOffset;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(fPeak, t0 + dur * 0.48);
        osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);

        // Subtle airy overtone for a natural finger/lip whistle timbre
        const overtone = ctx.createOscillator();
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(fStart * 2, t0);
        overtone.frequency.exponentialRampToValueAtTime(fPeak * 2, t0 + dur * 0.48);
        overtone.frequency.exponentialRampToValueAtTime(fEnd * 2, t0 + dur);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.032);
        g.gain.setValueAtTime(gainPeak * 0.92, t0 + dur * 0.72);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, t0);
        og.gain.linearRampToValueAtTime(gainPeak * 0.14, t0 + 0.03);
        og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g);
        overtone.connect(og);
        g.connect(ctx.destination);
        og.connect(ctx.destination);

        osc.start(t0);
        overtone.start(t0);
        osc.stop(t0 + dur + 0.02);
        overtone.stop(t0 + dur + 0.02);
      };

      // Two-part lilting call: crisp rising attention chirp + bright arched summon trill
      scheduleNote(0.0, 0.17, 1140, 1520, 1460, 0.14);
      scheduleNote(0.22, 0.34, 1380, 1790, 1560, 0.16);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playCheeringWhistle(): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;

      const dest = getSafeDestination(ctx);
      const howlerVol = typeof Howler.volume === 'function' ? Howler.volume() : 1;
      const volScale = typeof howlerVol === 'number' && Number.isFinite(howlerVol)
        ? Math.max(0, Math.min(1, howlerVol))
        : 1;
      if (volScale <= 0.01) return;

      const now = ctx.currentTime + 0.01;
      // Subtle per-cheer pitch variation so repeated tavern cheers feel human and organic
      const pitchJitter = 0.965 + Math.random() * 0.07;

      // Short white-noise buffer for breathy lip-whistle chiff and airflow
      const noiseLen = Math.floor(ctx.sampleRate * 0.85);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const noiseData = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        noiseData[i] = Math.random() * 2 - 1;
      }

      // Local master bus for the cheering whistle (kept cleanly under limiter threshold)
      const whistleBus = ctx.createGain();
      whistleBus.gain.setValueAtTime(0.9 * volScale, now);
      whistleBus.connect(dest);

      const scheduleCheerNote = (
        startOffset: number,
        dur: number,
        fStart: number,
        fMid: number,
        fEnd: number,
        midRatio: number,
        gainPeak: number,
        vibratoDepthHz: number
      ) => {
        const t0 = now + startOffset;
        const tMid = t0 + dur * midRatio;
        const tEnd = t0 + dur;

        const fs = fStart * pitchJitter;
        const fm = fMid * pitchJitter;
        const fe = fEnd * pitchJitter;

        // Primary human whistle fundamental (pure sine through warm lowpass)
        const fund = ctx.createOscillator();
        fund.type = 'sine';
        fund.frequency.setValueAtTime(fs, t0);
        fund.frequency.exponentialRampToValueAtTime(fm, tMid);
        fund.frequency.exponentialRampToValueAtTime(fe, tEnd);

        // Soft 2nd harmonic triangle for natural lip-cavity warmth
        const harm = ctx.createOscillator();
        harm.type = 'triangle';
        harm.frequency.setValueAtTime(fs * 2, t0);
        harm.frequency.exponentialRampToValueAtTime(fm * 2, tMid);
        harm.frequency.exponentialRampToValueAtTime(fe * 2, tEnd);

        // Subtle human breath vibrato LFO that blooms after the initial attack
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(5.9 + Math.random() * 0.7, t0);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(0.0001, t0);
        lfoGain.gain.linearRampToValueAtTime(vibratoDepthHz, t0 + Math.min(0.11, dur * 0.35));
        lfoGain.gain.setValueAtTime(vibratoDepthHz * 0.85, Math.max(t0 + 0.12, tEnd - 0.06));
        lfoGain.gain.linearRampToValueAtTime(0.0001, tEnd);

        lfo.connect(lfoGain);
        lfoGain.connect(fund.frequency);
        lfoGain.connect(harm.frequency);

        const toneFilter = ctx.createBiquadFilter();
        toneFilter.type = 'lowpass';
        toneFilter.frequency.setValueAtTime(4200, t0);
        toneFilter.Q.setValueAtTime(0.7, t0);

        const fundGain = ctx.createGain();
        fundGain.gain.setValueAtTime(0.0001, t0);
        fundGain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.028);
        fundGain.gain.setValueAtTime(gainPeak * 0.94, t0 + dur * 0.72);
        fundGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        const harmGain = ctx.createGain();
        harmGain.gain.setValueAtTime(0.0001, t0);
        harmGain.gain.linearRampToValueAtTime(gainPeak * 0.085, t0 + 0.032);
        harmGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        fund.connect(fundGain);
        harm.connect(harmGain);
        fundGain.connect(toneFilter);
        harmGain.connect(toneFilter);
        toneFilter.connect(whistleBus);

        // Breathy air/chiff layer 1: pitch-tracking narrow bandpass noise (classic lip-whistle airiness)
        const airSrc = ctx.createBufferSource();
        airSrc.buffer = noiseBuf;
        airSrc.loop = true;

        const airTrackBp = ctx.createBiquadFilter();
        airTrackBp.type = 'bandpass';
        airTrackBp.Q.setValueAtTime(8.5, t0);
        airTrackBp.frequency.setValueAtTime(fs, t0);
        airTrackBp.frequency.exponentialRampToValueAtTime(fm, tMid);
        airTrackBp.frequency.exponentialRampToValueAtTime(fe, tEnd);

        const airTrackGain = ctx.createGain();
        airTrackGain.gain.setValueAtTime(0.0001, t0);
        airTrackGain.gain.linearRampToValueAtTime(gainPeak * 0.24, t0 + 0.022);
        airTrackGain.gain.setValueAtTime(gainPeak * 0.16, t0 + dur * 0.65);
        airTrackGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        // Breathy air/chiff layer 2: soft onset puff ("fw-") so the attack sounds like real lips
        const chiffBp = ctx.createBiquadFilter();
        chiffBp.type = 'bandpass';
        chiffBp.Q.setValueAtTime(1.8, t0);
        chiffBp.frequency.setValueAtTime(2900 * pitchJitter, t0);

        const chiffGain = ctx.createGain();
        chiffGain.gain.setValueAtTime(0.0001, t0);
        chiffGain.gain.linearRampToValueAtTime(gainPeak * 0.13, t0 + 0.016);
        chiffGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.085, dur * 0.55));

        airSrc.connect(airTrackBp);
        airTrackBp.connect(airTrackGain);
        airTrackGain.connect(whistleBus);

        airSrc.connect(chiffBp);
        chiffBp.connect(chiffGain);
        chiffGain.connect(whistleBus);

        fund.start(t0);
        harm.start(t0);
        lfo.start(t0);
        airSrc.start(t0);

        const stopAt = tEnd + 0.025;
        fund.stop(stopAt);
        harm.stop(stopAt);
        lfo.stop(stopAt);
        airSrc.stop(stopAt);
      };

      // Enthusiastic two-note human cheering whistle:
      // 1) Crisp rising scoop ("fwee-") + 2) Bright arched cheer with subtle vibrato ("-eeet!")
      scheduleCheerNote(0.0, 0.165, 1260, 1780, 1890, 0.72, 0.155, 10);
      scheduleCheerNote(0.225, 0.39, 1460, 2240, 1920, 0.44, 0.185, 24);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playHorseNeigh(panVal = 0, proximity = 1): void {
    if (this.muted || !this.unlocked || proximity <= 0.04) return;
    this.init();
    const howl = this.sfx.get('horse_nicker');
    if (!howl) return;
    const clampedProx = Math.max(0.05, Math.min(1, proximity));
    const vol = 0.14 + clampedProx * 0.5;
    const id = howl.play();
    howl.volume(vol, id);
    howl.rate(1.04 + Math.random() * 0.14, id);
    if (typeof howl.stereo === 'function') {
      howl.stereo(Math.max(-0.8, Math.min(0.8, panVal)), id);
    }
  }

  public setForestDensity(density: number, crimsonDusk = false): void {
    this.ambience.setForestDensity(density, crimsonDusk);
  }

  public setEasternWildsBlend(blend: number): void {
    const clamped = Math.max(0, Math.min(1, blend));
    const wasActive = this.easternWildsBlend > 0.04;
    const isActive = clamped > 0.04;
    this.easternWildsBlend = clamped;
    this.easternWildsAmbience.setIntensity(clamped);
    if (wasActive !== isActive) {
      this.syncAmbience();
    }
  }

  private syncAmbience(): void {
    const isOutdoorExplore =
      this.currentTrack === 'explore' ||
      this.currentTrack === 'explore_refreshed' ||
      this.currentTrack === 'eastern_wilds' ||
      this.currentTrack === 'eastern_wilds_refreshed' ||
      this.currentTrack === 'southern_road' ||
      this.currentTrack === 'southern_coast' ||
      this.currentTrack === 'saltport_harbor' ||
      this.currentTrack === 'crimson_dusk';
    if (this.unlocked && !this.muted && isOutdoorExplore) {
      this.ambience.start();
    } else {
      this.ambience.stop();
    }

    if (this.unlocked && !this.muted && isOutdoorExplore && this.easternWildsBlend > 0.04) {
      this.easternWildsAmbience.start();
      this.easternWildsAmbience.setIntensity(this.easternWildsBlend);
    } else {
      this.easternWildsAmbience.stop();
    }

    if (this.unlocked && !this.muted && this.currentTrack === 'dungeon' && this.inMausoleum) {
      this.mausoleumAmbience.start();
    } else {
      this.mausoleumAmbience.stop();
    }

    const isManorTrack =
      this.currentTrack === 'haunted_manor' ||
      this.currentTrack === 'parlor_piano' ||
      isOutdoorExplore;
    if (this.unlocked && !this.muted && this.inHauntedManor && isManorTrack) {
      this.manorAmbience.start();
    } else {
      this.manorAmbience.stop();
    }

    if (this.unlocked && !this.muted && this.nightCricketsWanted) {
      this.nightCricketsAmbience.start();
    } else {
      this.nightCricketsAmbience.stop();
    }
  }

  public unlock(): void {
    this.init();
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      if (Howler.ctx) {
        if (Howler.ctx.state === 'suspended') {
          void Howler.ctx.resume();
        }
        getSafeDestination(Howler.ctx as AudioContext);
      }
    } catch {
      // Ignore in headless environments
    }
    if (this.currentTrack !== 'none' && !this.muted) {
      this.playBgm(this.currentTrack, true);
    }
    this.syncAmbience();
  }

  private getBgmHowl(track: BgmTrack): Howl | null {
    switch (track) {
      case 'explore':
        return this.bgmExplore;
      case 'explore_refreshed':
        return this.bgmExploreRefreshed;
      case 'eastern_wilds':
        return this.bgmEasternWilds;
      case 'eastern_wilds_refreshed':
        return this.bgmEasternWildsRefreshed;
      case 'crimson_dusk':
        return this.bgmCrimsonDusk;
      case 'cozy_hearth':
        return this.bgmCozyHearth;
      case 'battle':
        return this.bgmBattle;
      case 'crimson_battle':
        return this.bgmCrimsonBattle;
      case 'sullivan':
        return this.bgmSullivan;
      case 'victory':
        return this.bgmVictory;
      case 'dungeon':
        return this.bgmDungeon;
      case 'boss':
        return this.bgmBoss;
      case 'rivals_battle':
        return this.bgmRivalsBattle;
      case 'secret_boss':
        return this.bgmSecretBoss;
      case 'haunted_manor':
        return this.bgmHauntedManor;
      case 'parlor_piano':
        return this.bgmParlorPiano;
      case 'branwen_parlor_waltz':
        return this.bgmBranwenParlorWaltz;
      case 'piano_hearth_tune':
        return this.bgmPianoHearthTune;
      case 'piano_fireside_reverie':
        return this.bgmPianoFiresideReverie;
      case 'piano_travelers_march':
        return this.bgmPianoTravelersMarch;
      case 'horse_ride':
        return this.bgmHorseRide;
      case 'horse_race':
        return this.bgmHorseRace;
      case 'carriage_travel':
        return this.bgmCarriageTravel;
      case 'shady_dice':
        return this.bgmShadyDice;
      case 'llew_mansion':
        return this.bgmLlewMansion;
      case 'branwen_home':
        return this.bgmBranwenHome;
      case 'edmund_ashworth':
        return this.bgmEdmundAshworth;
      case 'greaves_binding':
        return this.bgmGreavesBinding;
      case 'southern_road':
        return this.bgmSouthernRoad;
      case 'southern_coast':
        return this.bgmSouthernCoast;
      case 'saltport_harbor':
        return this.bgmSaltportHarbor;
      case 'tide_draw':
        return this.bgmTideDraw;
      case 'nick_theme':
        return this.bgmNickTheme;
      case 'brents_theme':
        return this.bgmBrentsTheme;
      case 'memory_sanctuary':
        return this.bgmMemorySanctuary;
      case 'realm_cavern':
        return this.bgmRealmCavern;
      case 'realm_hollow':
        return this.bgmRealmHollow;
      case 'realm_ruin':
        return this.bgmRealmRuin;
      case 'realm_wreck':
        return this.bgmRealmWreck;
      case 'realm_grotto':
        return this.bgmRealmGrotto;
      case 'realm_beacon':
        return this.bgmRealmBeacon;
      case 'realm_starwell':
        return this.bgmRealmStarwell;
      case 'starwell_breach':
        return this.bgmStarwellBreach;
      case 'tavern_brawl':
        return this.bgmTavernBrawl;
      case 'gray_stronghold':
        return this.bgmGrayStronghold;
      case 'pemberton_theme':
        return this.bgmPembertonTheme;
      case 'hearthguard_medley':
        return this.bgmHearthguardMedley;
      case 'finch_theme':
        return this.bgmFinchTheme;
      case 'hidden_way':
        return this.bgmHiddenWay;
      case 'vigil_hadrian':
        return this.bgmVigilHadrian;
      case 'vigil_linnet':
        return this.bgmVigilLinnet;
      case 'vigil_younger_nick':
        return this.bgmVigilYoungerNick;
      case 'vigil_younger_gray':
        return this.bgmVigilYoungerGray;
      case 'broken_wheel':
        return this.bgmBrokenWheel;
      case 'starlight_sullivan':
        return this.bgmStarlightSullivan;
      case 'morwens_theme':
        return this.bgmMorwensTheme;
      case 'hawkes_theme':
        return this.bgmHawkesTheme;
      case 'stellmere':
        return this.bgmStellmere;
      case 'path_theme':
        return this.bgmPathTheme;
      case 'journey_home':
        return this.bgmJourneyHome;
      case 'final_boss':
        return this.bgmFinalBoss;
      case 'concept_gallery':
        return this.bgmConceptGallery;
      default:
        return null;
    }
  }

  public setNightCricketsAmbience(active: boolean): void {
    this.init();
    this.nightCricketsWanted = active;
    if (!active || !this.unlocked || this.muted) {
      this.nightCricketsAmbience.stop();
      return;
    }
    this.nightCricketsAmbience.start();
  }

  public startCarriageAmbience(): void {
    this.init();
    if (!this.unlocked || this.muted || !this.ambCarriageRoll) return;
    const h = this.ambCarriageRoll;
    this.clearFadeTimer(h);
    const targetVol = 0.58;
    const beginRoll = () => {
      if (this.muted) return;
      if (!h.playing()) {
        h.volume(0);
        h.play();
      }
      const startVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0;
      h.fade(startVol, targetVol, 700);
    };
    if (h.state() === 'loaded') {
      beginRoll();
    } else {
      h.off('load');
      h.once('load', () => {
        beginRoll();
      });
      if (h.state() === 'unloaded') {
        h.load();
      }
    }
  }

  public stopCarriageAmbience(fadeOut = true): void {
    const h = this.ambCarriageRoll;
    if (!h) return;
    this.clearFadeTimer(h);
    if (!h.playing()) return;
    if (fadeOut) {
      const curVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0.36;
      h.fade(curVol, 0, 750);
      const timer = window.setTimeout(() => {
        this.fadeStopTimers.delete(h);
        try {
          h.stop();
        } catch {
          // ignore
        }
      }, 780);
      this.fadeStopTimers.set(h, timer);
    } else {
      try {
        h.stop();
      } catch {
        // ignore
      }
    }
  }

  private oceanShoreProximity = 0.25;

  public startOceanAmbience(): void {
    this.init();
    if (!this.unlocked || this.muted || !this.ambOceanWaves) return;
    const h = this.ambOceanWaves;
    this.clearFadeTimer(h);
    const targetVol = 0.22 + this.oceanShoreProximity * 0.44;
    const beginSurf = () => {
      if (this.muted) return;
      if (!h.playing()) {
        h.volume(0);
        h.play();
      }
      const startVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0;
      h.fade(startVol, targetVol, 900);
    };
    if (h.state() === 'loaded') {
      beginSurf();
    } else {
      h.off('load');
      h.once('load', () => {
        beginSurf();
      });
      if (h.state() === 'unloaded') {
        h.load();
      }
    }
  }

  public setOceanShoreProximity(proximity: number): void {
    const clamped = Math.max(0, Math.min(1, proximity));
    this.oceanShoreProximity = clamped;
    const h = this.ambOceanWaves;
    if (!h || this.muted || !this.unlocked || !h.playing()) return;
    if (this.fadeStopTimers.has(h)) return;
    const targetVol = 0.22 + clamped * 0.44;
    const curVol = typeof h.volume() === 'number' ? (h.volume() as number) : targetVol;
    if (Math.abs(curVol - targetVol) > 0.015) {
      h.volume(curVol + (targetVol - curVol) * 0.18);
    }
  }

  public stopOceanAmbience(fadeOut = true): void {
    const h = this.ambOceanWaves;
    if (!h) return;
    this.clearFadeTimer(h);
    if (!h.playing()) return;
    if (fadeOut) {
      const curVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0.28;
      h.fade(curVol, 0, 800);
      const timer = window.setTimeout(() => {
        this.fadeStopTimers.delete(h);
        try {
          h.stop();
        } catch {
          // ignore
        }
      }, 830);
      this.fadeStopTimers.set(h, timer);
    } else {
      try {
        h.stop();
      } catch {
        // ignore
      }
    }
  }

  public startTavernAmbience(): void {
    this.init();
    if (!this.unlocked || this.muted || !this.ambSaltedAnchor) return;
    const h = this.ambSaltedAnchor;
    this.clearFadeTimer(h);
    const targetVol = 0.34;
    const beginTavern = () => {
      if (this.muted) return;
      if (!h.playing()) {
        h.volume(0);
        h.play();
      }
      const startVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0;
      h.fade(startVol, targetVol, 850);
    };
    if (h.state() === 'loaded') {
      beginTavern();
    } else {
      h.off('load');
      h.once('load', () => {
        beginTavern();
      });
      if (h.state() === 'unloaded') {
        h.load();
      }
    }
  }

  public stopTavernAmbience(fadeOut = true): void {
    const h = this.ambSaltedAnchor;
    if (!h) return;
    this.clearFadeTimer(h);
    h.off('load');
    if (!h.playing()) return;
    if (fadeOut) {
      const curVol = typeof h.volume() === 'number' ? (h.volume() as number) : 0.34;
      h.fade(curVol, 0, 650);
      const timer = window.setTimeout(() => {
        this.fadeStopTimers.delete(h);
        try {
          h.stop();
        } catch {
          // ignore
        }
      }, 680);
      this.fadeStopTimers.set(h, timer);
    } else {
      try {
        h.stop();
      } catch {
        // ignore
      }
    }
  }

  public playTavernClink(): void {
    if (this.muted) return;
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.01;
      const freqs = [1680 + Math.random() * 140, 2320 + Math.random() * 180];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.025);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + idx * 0.025 + 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.025);
        gain.gain.linearRampToValueAtTime(0.032, now + idx * 0.025 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.025 + 0.16);
        osc.connect(gain);
        gain.connect(getSafeDestination(ctx));
        osc.start(now + idx * 0.025);
        osc.stop(now + idx * 0.025 + 0.17);
      });
    } catch {
      // ignore synth errors
    }
  }

  public playSeagullCry(proximity = this.oceanShoreProximity): void {
    if (this.muted) return;
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const prox = Math.max(0, Math.min(1, proximity));
      const now = ctx.currentTime + 0.02;
      const calls = prox > 0.55 ? (Math.random() < 0.7 ? 3 : 2) : Math.random() < 0.5 ? 2 : 1;
      for (let i = 0; i < calls; i++) {
        const t0 = now + i * (0.38 + Math.random() * 0.08);
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const baseFreq = 1380 + Math.random() * 260;
        osc.frequency.setValueAtTime(baseFreq * 0.86, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.16, t0 + 0.12);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t0 + 0.34);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(baseFreq * 1.1, t0);
        filter.Q.setValueAtTime(4.0, t0);

        const baseGain = 0.028 + prox * 0.068;
        const peak = baseGain * (0.8 + Math.random() * 0.35);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(peak, t0 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(getSafeDestination(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.38);
      }
    } catch {
      // ignore synth errors
    }
  }

  public getCurrentTrack(): BgmTrack {
    return this.currentTrack;
  }

  private getBgmVolume(track: BgmTrack): number {
    switch (track) {
      case 'explore':
        return 0.42;
      case 'explore_refreshed':
        return 0.43;
      case 'eastern_wilds':
      case 'crimson_dusk':
      case 'cozy_hearth':
      case 'battle':
      case 'dungeon':
      case 'concept_gallery':
        return 0.44;
      case 'eastern_wilds_refreshed':
      case 'shady_dice':
      case 'llew_mansion':
      case 'branwen_home':
      case 'southern_road':
      case 'southern_coast':
      case 'saltport_harbor':
      case 'tide_draw':
      case 'nick_theme':
      case 'brents_theme':
      case 'memory_sanctuary':
      case 'realm_cavern':
      case 'realm_hollow':
      case 'realm_ruin':
      case 'realm_wreck':
      case 'realm_grotto':
      case 'realm_beacon':
      case 'realm_starwell':
      case 'starwell_breach':
      case 'tavern_brawl':
      case 'gray_stronghold':
      case 'hidden_way':
        return 0.46;
      case 'crimson_battle':
      case 'sullivan':
      case 'haunted_manor':
      case 'horse_ride':
      case 'horse_race':
      case 'carriage_travel':
      case 'edmund_ashworth':
      case 'greaves_binding':
      case 'pemberton_theme':
      case 'hearthguard_medley':
      case 'finch_theme':
      case 'vigil_hadrian':
      case 'vigil_linnet':
      case 'vigil_younger_nick':
      case 'vigil_younger_gray':
      case 'broken_wheel':
      case 'starlight_sullivan':
      case 'morwens_theme':
      case 'hawkes_theme':
      case 'stellmere':
      case 'path_theme':
      case 'journey_home':
      case 'final_boss':
        return 0.48;
      case 'parlor_piano':
      case 'branwen_parlor_waltz':
      case 'piano_hearth_tune':
      case 'piano_fireside_reverie':
      case 'piano_travelers_march':
        return 0.50;
      case 'victory':
      case 'boss':
      case 'rivals_battle':
        return 0.48;
      case 'secret_boss':
        return 0.50;
      default:
        return 0.44;
    }
  }

  private isCrossfadeTrack(track: BgmTrack): boolean {
    return (
      track === 'explore' ||
      track === 'explore_refreshed' ||
      track === 'eastern_wilds' ||
      track === 'eastern_wilds_refreshed' ||
      track === 'southern_road' ||
      track === 'southern_coast' ||
      track === 'saltport_harbor' ||
      track === 'tide_draw' ||
      track === 'cozy_hearth' ||
      track === 'crimson_dusk' ||
      track === 'sullivan' ||
      track === 'haunted_manor' ||
      track === 'parlor_piano' ||
      track === 'branwen_parlor_waltz' ||
      track === 'piano_hearth_tune' ||
      track === 'piano_fireside_reverie' ||
      track === 'piano_travelers_march' ||
      track === 'horse_ride' ||
      track === 'horse_race' ||
      track === 'carriage_travel' ||
      track === 'shady_dice' ||
      track === 'llew_mansion' ||
      track === 'branwen_home' ||
      track === 'edmund_ashworth' ||
      track === 'greaves_binding' ||
      track === 'pemberton_theme' ||
      track === 'hearthguard_medley' ||
      track === 'finch_theme' ||
      track === 'nick_theme' ||
      track === 'brents_theme' ||
      track === 'memory_sanctuary' ||
      track === 'realm_cavern' ||
      track === 'realm_hollow' ||
      track === 'realm_ruin' ||
      track === 'realm_wreck' ||
      track === 'realm_grotto' ||
      track === 'realm_beacon' ||
      track === 'realm_starwell' ||
      track === 'starwell_breach' ||
      track === 'tavern_brawl' ||
      track === 'gray_stronghold' ||
      track === 'hidden_way' ||
      track === 'vigil_hadrian' ||
      track === 'vigil_linnet' ||
      track === 'vigil_younger_nick' ||
      track === 'vigil_younger_gray' ||
      track === 'broken_wheel' ||
      track === 'starlight_sullivan' ||
      track === 'morwens_theme' ||
      track === 'hawkes_theme' ||
      track === 'stellmere' ||
      track === 'path_theme' ||
      track === 'final_boss' ||
      track === 'rivals_battle' ||
      track === 'dungeon' ||
      track === 'concept_gallery'
    );
  }

  public playHunterGreeting(id: 'torin' | 'torin_llew' | 'maeve' | 'garret' | 'garret_llew' | 'dunstan' | 'lantern'): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const files: Record<'torin' | 'torin_llew' | 'maeve' | 'garret' | 'garret_llew' | 'dunstan' | 'lantern', string> = {
      torin: 'assets/audio/vo_hunter_rowan.mp3',
      torin_llew: 'assets/audio/vo_hunter_rowan_llew.mp3',
      maeve: 'assets/audio/vo_hunter_tamsin.mp3',
      garret: 'assets/audio/vo_hunter_bram.mp3',
      garret_llew: 'assets/audio/vo_hunter_bram_llew.mp3',
      dunstan: 'assets/audio/vo_marshal_dunstan.mp3',
      lantern: 'assets/audio/vo_roadside_lantern.mp3',
    };
    for (const h of this.hunterVoiceCache.values()) {
      try {
        h.stop();
      } catch {
        // ignore
      }
    }
    let howl = this.hunterVoiceCache.get(id);
    if (!howl) {
      howl = new Howl({
        src: [files[id]],
        volume: 0.86,
        preload: true,
      });
      this.hunterVoiceCache.set(id, howl);
    }
    howl.play();
  }

  public playSouthScoutWelcome(female = false): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const key = female ? 'south_scout_f' : 'south_scout_m';
    const file = female ? 'assets/audio/vo_south_scout_welcome_f.mp3' : 'assets/audio/vo_south_scout_welcome.mp3';
    for (const h of this.hunterVoiceCache.values()) {
      try {
        h.stop();
      } catch {
        // ignore
      }
    }
    let howl = this.hunterVoiceCache.get(key);
    if (!howl) {
      howl = new Howl({
        src: [file],
        volume: 0.9,
        preload: true,
      });
      this.hunterVoiceCache.set(key, howl);
    }
    howl.play();
  }

  private clearFadeTimer(howl: Howl): void {
    const timer = this.fadeStopTimers.get(howl);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.fadeStopTimers.delete(howl);
    }
  }

  private getAllBgmHowls(): Array<Howl | null> {
    return [
      this.bgmExplore,
      this.bgmExploreRefreshed,
      this.bgmEasternWilds,
      this.bgmEasternWildsRefreshed,
      this.bgmCrimsonDusk,
      this.bgmCozyHearth,
      this.bgmBattle,
      this.bgmCrimsonBattle,
      this.bgmSullivan,
      this.bgmVictory,
      this.bgmDungeon,
      this.bgmBoss,
      this.bgmRivalsBattle,
      this.bgmSecretBoss,
      this.bgmHauntedManor,
      this.bgmParlorPiano,
      this.bgmBranwenParlorWaltz,
      this.bgmPianoHearthTune,
      this.bgmPianoFiresideReverie,
      this.bgmPianoTravelersMarch,
      this.bgmHorseRide,
      this.bgmHorseRace,
      this.bgmCarriageTravel,
      this.bgmShadyDice,
      this.bgmLlewMansion,
      this.bgmBranwenHome,
      this.bgmEdmundAshworth,
      this.bgmGreavesBinding,
      this.bgmSouthernRoad,
      this.bgmSouthernCoast,
      this.bgmNickTheme,
      this.bgmBrentsTheme,
      this.bgmMemorySanctuary,
      this.bgmRealmCavern,
      this.bgmRealmHollow,
      this.bgmRealmRuin,
      this.bgmSaltportHarbor,
      this.bgmTideDraw,
      this.bgmRealmWreck,
      this.bgmRealmGrotto,
      this.bgmRealmBeacon,
      this.bgmRealmStarwell,
      this.bgmStarwellBreach,
      this.bgmTavernBrawl,
      this.bgmGrayStronghold,
      this.bgmPembertonTheme,
      this.bgmHearthguardMedley,
      this.bgmFinchTheme,
      this.bgmHiddenWay,
      this.bgmVigilHadrian,
      this.bgmVigilLinnet,
      this.bgmVigilYoungerNick,
      this.bgmVigilYoungerGray,
      this.bgmBrokenWheel,
      this.bgmStarlightSullivan,
      this.bgmMorwensTheme,
      this.bgmHawkesTheme,
      this.bgmStellmere,
      this.bgmPathTheme,
      this.bgmJourneyHome,
      this.bgmFinalBoss,
      this.bgmConceptGallery,
    ];
  }

  public enterConceptGalleryBgm(fallbackTrack: BgmTrack = 'none'): void {
    this.init();
    if (this.currentTrack !== 'concept_gallery') {
      this.galleryReturnTrack = this.currentTrack !== 'none' ? this.currentTrack : fallbackTrack;
    }
    this.playBgm('concept_gallery');
  }

  public leaveConceptGalleryBgm(): void {
    const restore = this.galleryReturnTrack;
    this.galleryReturnTrack = null;
    if (this.currentTrack !== 'concept_gallery') return;
    if (restore && restore !== 'concept_gallery') {
      this.playBgm(restore);
    } else {
      this.playBgm('none');
    }
  }

  public pushFinchTheme(scope: string): void {
    if (this.finchThemeRestoreTimer !== null) {
      window.clearTimeout(this.finchThemeRestoreTimer);
      this.finchThemeRestoreTimer = null;
    }
    if (this.finchThemeScopes.size === 0 && this.currentTrack !== 'finch_theme') {
      this.finchThemeReturnTrack = this.currentTrack;
    }
    this.finchThemeScopes.add(scope);
    this.playBgm('finch_theme');
  }

  public popFinchTheme(scope: string): void {
    if (!this.finchThemeScopes.has(scope)) return;
    this.finchThemeScopes.delete(scope);
    if (this.finchThemeScopes.size > 0) return;
    if (this.finchThemeRestoreTimer !== null) {
      window.clearTimeout(this.finchThemeRestoreTimer);
    }
    this.finchThemeRestoreTimer = window.setTimeout(() => {
      this.finchThemeRestoreTimer = null;
      if (this.finchThemeScopes.size > 0) return;
      const restore = this.finchThemeReturnTrack;
      this.finchThemeReturnTrack = null;
      if (this.currentTrack === 'finch_theme' && restore && restore !== 'finch_theme') {
        this.playBgm(restore);
      }
    }, 40);
  }

  private battleReturnBgm: { track: BgmTrack; seek: number } | null = null;

  private isBattleBgmTrack(track: BgmTrack): boolean {
    return (
      track === 'battle' ||
      track === 'crimson_battle' ||
      track === 'victory' ||
      track === 'boss' ||
      track === 'rivals_battle' ||
      track === 'secret_boss' ||
      track === 'tavern_brawl' ||
      track === 'vigil_hadrian' ||
      track === 'vigil_linnet' ||
      track === 'vigil_younger_nick' ||
      track === 'vigil_younger_gray' ||
      track === 'broken_wheel' ||
      track === 'final_boss' ||
      track === 'starwell_breach'
    );
  }

  private startHowlCleanly(howl: Howl, track: BgmTrack, fadeMs: number, seq: number, resumeSeek?: number): void {
    this.clearFadeTimer(howl);
    const targetVol = this.getBgmVolume(track);

    const beginPlayback = () => {
      if (seq !== this.bgmPlaySeq || this.currentTrack !== track || !this.unlocked || this.muted) return;
      if (this.bardSongActive && track === 'cozy_hearth') return;
      for (const other of this.getAllBgmHowls()) {
        if (!other || other === howl) continue;
        this.clearFadeTimer(other);
        other.off('load');
        if (other.playing()) {
          other.stop();
        }
      }
      if (howl.playing()) {
        const curVol = typeof howl.volume() === 'number' ? (howl.volume() as number) : 0;
        if (fadeMs > 0) {
          howl.fade(curVol, targetVol, fadeMs);
        } else {
          howl.volume(targetVol);
        }
        return;
      }
      // Stop any stale queued voices before starting a single clean looping instance
      howl.stop();
      howl.loop(true);
      if (fadeMs > 0) {
        howl.volume(0);
        const sid = howl.play();
        howl.loop(true, sid);
        if (typeof resumeSeek === 'number' && Number.isFinite(resumeSeek) && resumeSeek > 0) {
          try {
            const dur = howl.duration(sid);
            howl.seek(dur > 0 ? resumeSeek % dur : resumeSeek, sid);
          } catch {
            // Ignore seek failure if metadata isn't ready
          }
        }
        howl.fade(0, targetVol, fadeMs, sid);
      } else {
        howl.volume(targetVol);
        const sid = howl.play();
        howl.loop(true, sid);
        if (typeof resumeSeek === 'number' && Number.isFinite(resumeSeek) && resumeSeek > 0) {
          try {
            const dur = howl.duration(sid);
            howl.seek(dur > 0 ? resumeSeek % dur : resumeSeek, sid);
          } catch {
            // Ignore seek failure if metadata isn't ready
          }
        }
      }
    };

    const st = howl.state();
    if (st === 'unloaded') {
      howl.off('load');
      howl.once('load', beginPlayback);
      howl.load();
    } else if (st === 'loading') {
      howl.off('load');
      howl.once('load', beginPlayback);
    } else {
      beginPlayback();
    }
  }

  public playBgm(track: BgmTrack, forceRestart = false, fadeInMs?: number): void {
    this.init();
    if (track !== 'finch_theme') {
      if (this.finchThemeRestoreTimer !== null) {
        window.clearTimeout(this.finchThemeRestoreTimer);
        this.finchThemeRestoreTimer = null;
      }
      this.finchThemeScopes.clear();
      this.finchThemeReturnTrack = null;
    }
    if (track !== 'concept_gallery') {
      this.galleryReturnTrack = null;
    }
    const prevTrack = this.currentTrack;
    const prevWasBattle = this.isBattleBgmTrack(prevTrack);
    const nextIsBattle = this.isBattleBgmTrack(track);
    let resumeSeek: number | undefined;
    if (!prevWasBattle && prevTrack !== 'none' && prevTrack !== 'concept_gallery' && nextIsBattle) {
      const prevHowl = this.getBgmHowl(prevTrack);
      const pos = prevHowl?.seek();
      if (typeof pos === 'number' && Number.isFinite(pos) && pos > 0.25) {
        this.battleReturnBgm = { track: prevTrack, seek: pos };
      } else {
        this.battleReturnBgm = null;
      }
    } else if (prevWasBattle && !nextIsBattle) {
      if (this.battleReturnBgm && this.battleReturnBgm.track === track) {
        resumeSeek = this.battleReturnBgm.seek;
      }
      this.battleReturnBgm = null;
    } else if (!prevWasBattle && !nextIsBattle && prevTrack !== track) {
      this.battleReturnBgm = null;
    }
    const incomingCheck = this.getBgmHowl(track);
    if (!forceRestart && prevTrack === track && this.unlocked) {
      // Never re-trigger loop()/play() when already playing, loading, or paused for the Inn bard song
      if (
        (this.bardSongActive && track === 'cozy_hearth') ||
        !incomingCheck ||
        incomingCheck.playing() ||
        incomingCheck.state() === 'loading'
      ) {
        return;
      }
    }
    const seq = ++this.bgmPlaySeq;
    if (track !== 'cozy_hearth' && this.bardSongActive) {
      this.stopBardSong(false);
    }
    if (track !== 'none') {
      this.stopActiveRealmJingles(0.18);
    }
    this.currentTrack = track;
    if (!this.unlocked || this.muted) {
      this.ambience.stop();
      this.easternWildsAmbience.stop();
      this.mausoleumAmbience.stop();
      this.manorAmbience.stop();
      return;
    }

    try {
      if (Howler.ctx) getSafeDestination(Howler.ctx as AudioContext);
    } catch {
      // Ignore in headless environments
    }

    const allHowls = this.getAllBgmHowls();

    const incoming = this.getBgmHowl(track);
    const outgoing = prevTrack !== track ? this.getBgmHowl(prevTrack) : null;
    const shouldCrossfade =
      !forceRestart &&
      Boolean(incoming) &&
      Boolean(outgoing) &&
      outgoing !== incoming &&
      this.isCrossfadeTrack(prevTrack) &&
      this.isCrossfadeTrack(track);

    for (const h of allHowls) {
      if (!h) continue;
      if (shouldCrossfade && (h === incoming || h === outgoing)) continue;
      if (!forceRestart && h === incoming) continue;
      this.clearFadeTimer(h);
      h.off('load');
      h.stop();
    }

    if (shouldCrossfade && outgoing && incoming) {
      this.clearFadeTimer(outgoing);
      this.clearFadeTimer(incoming);
      outgoing.off('load');

      const isGalleryTransition = track === 'concept_gallery' || prevTrack === 'concept_gallery';
      const fadeOutMs = isGalleryTransition ? 360 : 180;
      const fadeInMs = isGalleryTransition ? 520 : 280;
      const outVol = typeof outgoing.volume() === 'number' ? (outgoing.volume() as number) : this.getBgmVolume(prevTrack);
      if (outgoing.playing()) {
        outgoing.fade(outVol, 0, fadeOutMs);
        const timer = window.setTimeout(() => {
          this.fadeStopTimers.delete(outgoing);
          if (this.getBgmHowl(this.currentTrack) !== outgoing) {
            outgoing.stop();
          }
          if (seq === this.bgmPlaySeq && this.currentTrack === track) {
            this.startHowlCleanly(incoming, track, fadeInMs, seq, resumeSeek);
          }
        }, fadeOutMs + 20);
        this.fadeStopTimers.set(outgoing, timer);
      } else {
        outgoing.stop();
        this.startHowlCleanly(incoming, track, fadeInMs, seq, resumeSeek);
      }
    } else if (incoming) {
      if (forceRestart && resumeSeek === undefined) {
        this.clearFadeTimer(incoming);
        incoming.stop();
      }
      this.startHowlCleanly(incoming, track, fadeInMs ?? (track === 'concept_gallery' ? 450 : 0), seq, resumeSeek);
    }

    this.syncAmbience();
  }

  public getBgmSeek(track: BgmTrack): number | null {
    const howl = this.getBgmHowl(track);
    if (!howl || !howl.playing()) return null;
    const pos = howl.seek();
    return typeof pos === 'number' && Number.isFinite(pos) ? pos : null;
  }

  public onBgmEnd(track: BgmTrack, cb: () => void): () => void {
    const howl = this.getBgmHowl(track);
    if (!howl) return () => {};
    howl.once('end', cb);
    return () => {
      howl.off('end', cb);
    };
  }

  public fadeOutBgm(fadeOutMs = 2000): void {
    const prevTrack = this.currentTrack;
    const outgoing = this.getBgmHowl(prevTrack);
    this.bgmPlaySeq += 1;
    this.currentTrack = 'none';
    this.syncAmbience();
    if (!outgoing || !outgoing.playing()) {
      outgoing?.stop();
      return;
    }
    this.clearFadeTimer(outgoing);
    outgoing.off('load');
    const outVol = typeof outgoing.volume() === 'number' ? (outgoing.volume() as number) : this.getBgmVolume(prevTrack);
    outgoing.fade(outVol, 0, fadeOutMs);
    const timer = window.setTimeout(() => {
      this.fadeStopTimers.delete(outgoing);
      if (this.getBgmHowl(this.currentTrack) !== outgoing) {
        outgoing.stop();
      }
    }, fadeOutMs + 20);
    this.fadeStopTimers.set(outgoing, timer);
  }

  private bardTracks: Howl[] = [];
  private activeBardHowl: Howl | null = null;
  private bardSongActive = false;
  private bgmPausedForBard = false;

  private ensureBardTracks(): Howl[] {
    if (this.bardTracks.length === 0) {
      const files = [
        ['assets/audio/bgm_bard_hearth_reel.ogg', 'assets/audio/bgm_bard_hearth_reel.mp3'],
        ['assets/audio/bgm_bard_mist_ballad.ogg', 'assets/audio/bgm_bard_mist_ballad.mp3'],
        ['assets/audio/bgm_bard_lantern_jig.ogg', 'assets/audio/bgm_bard_lantern_jig.mp3'],
      ];
      this.bardTracks = files.map(
        (src) =>
          new Howl({
            src,
            loop: true,
            volume: 0.46,
            preload: true,
          })
      );
    }
    return this.bardTracks;
  }

  public isBardSongPlaying(): boolean {
    return this.bardSongActive;
  }

  public stopBardSong(resumeBgm = true): void {
    if (this.activeBardHowl) {
      try {
        this.activeBardHowl.stop();
      } catch {
        // already stopped
      }
      this.activeBardHowl = null;
    }
    this.bardSongActive = false;

    if (resumeBgm && this.bgmPausedForBard) {
      this.bgmPausedForBard = false;
      if (!this.muted && this.bgmCozyHearth && this.currentTrack === 'cozy_hearth' && !this.bgmCozyHearth.playing()) {
        const targetVol = this.getBgmVolume('cozy_hearth');
        this.bgmCozyHearth.loop(true);
        this.bgmCozyHearth.volume(0);
        const sid = this.bgmCozyHearth.play();
        this.bgmCozyHearth.loop(true, sid);
        this.bgmCozyHearth.fade(0, targetVol, 700, sid);
      }
    }
  }

  public stopSessionAudio(): void {
    this.bgmPlaySeq++;
    this.stopBardSong(false);
    this.bgmPausedForBard = false;
    this.currentTrack = 'none';

    const allHowls = this.getAllBgmHowls();
    for (const h of allHowls) {
      if (!h) continue;
      this.clearFadeTimer(h);
      h.off('load');
      try {
        h.stop();
      } catch {
        // ignore if already stopped
      }
    }
    this.stopCarriageAmbience(false);
    this.stopOceanAmbience(false);
    this.stopTavernAmbience(false);

    for (const g of this.greetingCache.values()) {
      try {
        g.stop();
      } catch {
        // ignore
      }
    }

    this.ambience.stop();
    this.easternWildsAmbience.stop();
    this.mausoleumAmbience.stop();
    this.manorAmbience.stop();
    this.nightCricketsAmbience.stop();
    this.easternWildsBlend = 0;
    this.setForestDensity(0, false);
  }

  public playBardLuteFlourish(tuneIndex = 0): void {
    if (this.muted || !this.unlocked) return;
    try {
      this.init();
      this.stopBardSong(false);

      // Pause Inn BGM while Justin's acoustic lute tune loops continuously until leaving the Inn
      if (this.bgmCozyHearth && this.bgmCozyHearth.playing()) {
        this.bgmCozyHearth.pause();
        this.bgmPausedForBard = true;
      }

      const tracks = this.ensureBardTracks();
      const idx = ((tuneIndex % tracks.length) + tracks.length) % tracks.length;
      const track = tracks[idx];
      this.activeBardHowl = track;
      this.bardSongActive = true;
      track.volume(0.46);
      track.loop(true);
      track.play();
    } catch {
      // Ignore audio playback errors
    }
  }

  public playSfx(key: SfxKey): void {
    if (this.muted || !this.unlocked) return;
    if (key === 'click' && typeof document !== 'undefined') {
      const battleHud = document.getElementById('battle-hud');
      if (battleHud && !battleHud.classList.contains('hidden')) return;
    }
    this.init();
    this.sfx.get(key)?.play();
  }

  public playCampfire(): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playCampfireKindle();
  }

  public playDeepRumble(): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playDeepRumbleSfx();
  }

  public playHeavyBodySlam(): void {
    if (this.muted || !this.unlocked) return;
    this.init();
    this.playSfx('enemy_hit');
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // Deep heavy body-thud (sub-bass drop 140 Hz -> 36 Hz)
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(140, now);
      thud.frequency.exponentialRampToValueAtTime(36, now + 0.24);
      thudGain.gain.setValueAtTime(0.65, now);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.34);

      // Low-passed impact crunch burst
      const dur = 0.22;
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        const env = Math.pow(1 - i / ch.length, 2.2);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(680, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + dur);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.5, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
    } catch {
      // Fallback already played enemy_hit
    }
  }

  public playMemoryDrain(): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playMemoryDrainSfx();
  }

  public playVeiledTransform(): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playVeiledTransformSfx();
  }

  public playCrimsonTransform(epic = false): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      const impactAt = epic ? 0.72 : 0.26;
      const whooshDur = epic ? 2.4 : 1.15;
      const chordEnd = epic ? 3.25 : 1.45;

      // 1. Rising scarlet flame whoosh (bandpass noise sweep)
      const buf = ctx.createBuffer(1, Math.floor(sampleRate * whooshDur), sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) {
        const t = i / ch.length;
        const white = Math.random() * 2 - 1;
        last = (last + 0.08 * white) / 1.08;
        ch[i] = last * Math.sin(t * Math.PI) * (epic ? 2.3 : 1.8);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(epic ? 160 : 220, now);
      bp.frequency.exponentialRampToValueAtTime(epic ? 2100 : 1450, now + impactAt + 0.16);
      bp.frequency.exponentialRampToValueAtTime(280, now + whooshDur);
      bp.Q.value = epic ? 1.35 : 1.6;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(epic ? 0.34 : 0.24, now + impactAt + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + whooshDur);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);

      if (epic) {
        // Pre-detonation rising power swell
        for (const baseFreq of [73.42, 110.0]) {
          const swell = ctx.createOscillator();
          const sGain = ctx.createGain();
          swell.type = 'sawtooth';
          swell.frequency.setValueAtTime(baseFreq * 0.85, now);
          swell.frequency.exponentialRampToValueAtTime(baseFreq, now + impactAt);
          sGain.gain.setValueAtTime(0.0001, now);
          sGain.gain.linearRampToValueAtTime(0.11, now + impactAt - 0.05);
          sGain.gain.exponentialRampToValueAtTime(0.0001, now + impactAt + 0.25);
          swell.connect(sGain);
          sGain.connect(ctx.destination);
          swell.start(now);
          swell.stop(now + impactAt + 0.3);
        }
      }

      // 2. Deep crimson sub-bass impact drop at detonation
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(epic ? 165 : 135, now + impactAt);
      sub.frequency.exponentialRampToValueAtTime(epic ? 34 : 42, now + impactAt + (epic ? 1.35 : 0.79));
      subGain.gain.setValueAtTime(0.0001, now + impactAt);
      subGain.gain.linearRampToValueAtTime(epic ? 0.48 : 0.32, now + impactAt + 0.045);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + impactAt + (epic ? 1.65 : 0.89));
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now + impactAt);
      sub.stop(now + impactAt + (epic ? 1.75 : 0.94));

      // 3. Dramatic crimson minor-fifth power chord + metallic twin-rapier shimmer
      const chordStart = Math.max(0, impactAt - 0.02);
      const chordMaster = ctx.createGain();
      chordMaster.gain.setValueAtTime(0.0001, now + chordStart);
      chordMaster.gain.linearRampToValueAtTime(epic ? 0.32 : 0.22, now + chordStart + 0.1);
      chordMaster.gain.exponentialRampToValueAtTime(0.0001, now + chordEnd);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(epic ? 3400 : 2400, now + chordStart);
      lp.frequency.exponentialRampToValueAtTime(epic ? 520 : 680, now + chordEnd);
      chordMaster.connect(lp);
      lp.connect(ctx.destination);

      const chordFreqs = epic
        ? [73.42, 110.0, 146.83, 220.0, 293.66, 349.23, 440.0, 587.33]
        : [146.83, 220.0, 293.66, 349.23, 440.0];
      for (const freq of chordFreqs) {
        const detunes = epic ? [-7, 7] : [0];
        for (const det of detunes) {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.detune.value = det;
          osc.frequency.setValueAtTime(freq * 0.985, now + chordStart);
          osc.frequency.linearRampToValueAtTime(freq, now + chordStart + 0.18);
          const g = ctx.createGain();
          g.gain.value = epic ? 0.13 : 0.2;
          osc.connect(g);
          g.connect(chordMaster);
          osc.start(now + chordStart);
          osc.stop(now + chordEnd + 0.08);
        }
      }

      // 4. Crisp steel-ring harmonic ping cascade
      const rings = epic
        ? ([
            [1174.66, impactAt + 0.02],
            [1760, impactAt + 0.09],
            [2349.32, impactAt + 0.17],
            [2936.65, impactAt + 0.26],
          ] as const)
        : ([
            [1760, 0.28],
            [2349.32, 0.33],
          ] as const);
      for (const [freq, delay] of rings) {
        const ring = ctx.createOscillator();
        const rGain = ctx.createGain();
        ring.type = 'triangle';
        ring.frequency.setValueAtTime(freq, now + delay);
        rGain.gain.setValueAtTime(0.0001, now + delay);
        rGain.gain.linearRampToValueAtTime(epic ? 0.14 : 0.11, now + delay + 0.015);
        rGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + (epic ? 0.78 : 0.45));
        ring.connect(rGain);
        rGain.connect(ctx.destination);
        ring.start(now + delay);
        ring.stop(now + delay + (epic ? 0.85 : 0.5));
      }
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playNickFortune(
    kind: 'star_draw' | 'swift_draw' | 'wheel_impact' | 'surge_charge' | 'surge_impact'
  ): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playNickFortuneSfx(kind);
  }

  public playSullivanMagic(kind: 'echo_veil' | 'resonance'): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playSullivanMagicSfx(kind);
  }

  public playSullivanResolveSurge(phase: 'charge' | 'impact'): void {
    if (this.muted || !this.unlocked) return;
    this.ambience.playSullivanResolveSurgeSfx(phase);
  }

  public playPembertonResolveSurge(): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // 1. Heavy, low-mid crimson blade cleaves (0ms, 105ms, 210ms) + thunderous finisher (310ms)
      const slashTimes = [0, 0.105, 0.21, 0.31];
      for (let i = 0; i < slashTimes.length; i++) {
        const t0 = now + slashTimes[i];
        const isFinisher = i === slashTimes.length - 1;
        const dur = isFinisher ? 0.36 : 0.16;

        // Warm brown-smoothed whoosh (low-mid weight, no shrill hiss)
        const buf = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let s = 0; s < ch.length; s++) {
          const p = s / ch.length;
          last = (last + 0.14 * (Math.random() * 2 - 1)) / 1.14;
          ch[s] = last * Math.sin(p * Math.PI) * (isFinisher ? 2.4 : 1.8);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isFinisher ? 780 : 620 + i * 90, t0);
        lp.frequency.exponentialRampToValueAtTime(isFinisher ? 210 : 280, t0 + dur);
        lp.Q.value = 1.6;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t0);
        nGain.gain.linearRampToValueAtTime(isFinisher ? 0.38 : 0.24, t0 + 0.018);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        noise.connect(lp);
        lp.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(t0);

        // Deep, menacing steel blade thrum (A2 / E3 / A3 range — zero high-pitched chirp)
        const thrum = ctx.createOscillator();
        const thrumFilter = ctx.createBiquadFilter();
        const rGain = ctx.createGain();
        thrum.type = 'sawtooth';
        const baseFreq = isFinisher ? 110 : 146.83 + i * 18;
        thrum.frequency.setValueAtTime(baseFreq * 1.12, t0);
        thrum.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, t0 + dur * 0.85);
        thrumFilter.type = 'lowpass';
        thrumFilter.frequency.setValueAtTime(isFinisher ? 680 : 540, t0);
        thrumFilter.frequency.exponentialRampToValueAtTime(160, t0 + dur);
        rGain.gain.setValueAtTime(0.0001, t0);
        rGain.gain.linearRampToValueAtTime(isFinisher ? 0.22 : 0.13, t0 + 0.012);
        rGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        thrum.connect(thrumFilter);
        thrumFilter.connect(rGain);
        rGain.connect(ctx.destination);
        thrum.start(t0);
        thrum.stop(t0 + dur + 0.02);
      }

      // 2. Heavy thunderous sub-bass slam on the finishing strike
      const finT = now + 0.30;
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, finT);
      sub.frequency.exponentialRampToValueAtTime(36, finT + 0.34);
      subGain.gain.setValueAtTime(0.0001, finT);
      subGain.gain.linearRampToValueAtTime(0.42, finT + 0.016);
      subGain.gain.exponentialRampToValueAtTime(0.0001, finT + 0.38);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(finT);
      sub.stop(finT + 0.4);
    } catch {
      // Ignore audio context errors
    }
  }

  public playGraveyardBountyFanfare(): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;

      // Storybook orchestral harp + warm horn + silver bell fanfare in D major
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.32, now + 0.04);
      master.gain.setValueAtTime(0.32, now + 1.65);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 2.85);
      master.connect(ctx.destination);

      // Rising harp arpeggio (D4 - F#4 - A4 - D5 - E5 - F#5 - A5)
      const harpNotes = [293.66, 369.99, 440.0, 587.33, 659.25, 739.99, 880.0];
      harpNotes.forEach((freq, idx) => {
        const t = now + idx * 0.085;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 1.1);
      });

      // Heroic storybook brass/horn cadence (A3 -> D4 -> F#4 -> A4 triumphant chord)
      const hornSteps = [
        { t: 0.16, dur: 0.34, freqs: [220.0, 293.66], vol: 0.13 },
        { t: 0.52, dur: 0.36, freqs: [246.94, 329.63], vol: 0.14 },
        { t: 0.88, dur: 1.65, freqs: [146.83, 293.66, 369.99, 440.0, 587.33], vol: 0.14 },
      ];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, now);
      lp.connect(master);

      for (const step of hornSteps) {
        for (const f of step.freqs) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f, now + step.t);
          g.gain.setValueAtTime(0.0001, now + step.t);
          g.gain.linearRampToValueAtTime(step.vol / step.freqs.length, now + step.t + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, now + step.t + step.dur);
          osc.connect(g);
          g.connect(lp);
          osc.start(now + step.t);
          osc.stop(now + step.t + step.dur + 0.05);
        }
      }

      // Shimmering silver sanctuary bell chime on the resolution chord
      const bellFreqs = [1174.66, 1760.0, 2349.32];
      bellFreqs.forEach((bf, i) => {
        const t = now + 0.88 + i * 0.04;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bf, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11 / (i + 1), t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.75);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 1.8);
      });
    } catch {
      // Ignore WebAudio scheduling errors in headless environments
    }
  }

  private stopActiveRealmJingles(fadeSeconds = 0.12): void {
    if (this.activeRealmJingleGains.length === 0) return;
    const gains = this.activeRealmJingleGains.splice(0, this.activeRealmJingleGains.length);
    for (const g of gains) {
      try {
        const ctx = g.context;
        const now = ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.02, fadeSeconds));
      } catch {
        // Ignore already disconnected gain nodes
      }
    }
  }

  public playPrototypeRealmVictoryFanfare(
    realmId:
      | 'sagehollow_vault'
      | 'briarwood_hollow'
      | 'mossveil_catacomb'
      | 'tidal_shipwreck'
      | 'tidal_grotto'
      | 'tidal_beacon'
      | 'sunken_starwell'
      | 'gray_stronghold'
      | 'sunken_cloister'
      | 'sunken_cloister_part2',
    tier: 'jingle' | 'triumph'
  ): void {
    // Cleanly fade out active battle BGM so the realm victory jingle/fanfare rings out cleanly,
    // and exploration music resumes naturally when returning to PrototypeRealmScene.
    this.playBgm('none');
    if (this.muted || !this.unlocked) return;
    this.stopActiveRealmJingles(0.08);
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const dest = getSafeDestination(ctx);
      const howlerVol = typeof Howler.volume === 'function' ? Howler.volume() : 1;
      const volScale = Math.max(0.0001, Math.min(1, howlerVol));
      const isTriumph = tier === 'triumph';
      const totalDur = isTriumph ? 4.35 : 2.35;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime((isTriumph ? 0.36 : 0.31) * volScale, now + 0.035);
      master.gain.setValueAtTime((isTriumph ? 0.36 : 0.31) * volScale, now + totalDur - 0.85);
      master.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);
      master.connect(dest);

      this.activeRealmJingleGains.push(master);
      window.setTimeout(() => {
        const idx = this.activeRealmJingleGains.indexOf(master);
        if (idx >= 0) this.activeRealmJingleGains.splice(idx, 1);
        try {
          master.disconnect();
        } catch {
          // Ignore
        }
      }, Math.ceil((totalDur + 0.25) * 1000));

      const makePanTarget = (pan: number): AudioNode => {
        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(pan, now);
          p.connect(master);
          return p;
        }
        return master;
      };

      if (realmId === 'sagehollow_vault') {
        // 1. SAGEHOLLOW CAVERN: Resonant crystalline cavern-chimes + warm brass/horn triumph (D major)
        const hornBus = ctx.createBiquadFilter();
        hornBus.type = 'lowpass';
        hornBus.frequency.setValueAtTime(isTriumph ? 1550 : 1320, now);
        hornBus.Q.setValueAtTime(0.9, now);
        hornBus.connect(master);

        const playCrystalChime = (
          startOffset: number,
          freq: number,
          amp: number,
          decay: number,
          pan: number,
          withEcho: boolean
        ) => {
          const target = makePanTarget(pan);
          const partials = [
            { r: 1.0, g: 1.0, d: 1.0 },
            { r: 2.0, g: 0.42, d: 0.72 },
            { r: 2.76, g: 0.22, d: 0.48 },
            { r: 4.08, g: 0.11, d: 0.3 },
          ];
          const echoes = withEcho
            ? [
                { dt: 0, mult: 1.0 },
                { dt: 0.23, mult: 0.36 },
                { dt: 0.48, mult: 0.15 },
              ]
            : [{ dt: 0, mult: 1.0 }];

          for (const e of echoes) {
            const t = now + startOffset + e.dt;
            for (const p of partials) {
              const osc = ctx.createOscillator();
              const g = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(freq * p.r, t);
              const d = Math.max(0.08, decay * p.d);
              g.gain.setValueAtTime(0.0001, t);
              g.gain.linearRampToValueAtTime(amp * p.g * e.mult, t + 0.008);
              g.gain.exponentialRampToValueAtTime(0.0001, t + d);
              osc.connect(g);
              g.connect(target);
              osc.start(t);
              osc.stop(t + d + 0.03);
            }
          }
        };

        const playCavernHorn = (startOffset: number, freqs: number[], dur: number, vol: number) => {
          const t = now + startOffset;
          for (const f of freqs) {
            const saw = ctx.createOscillator();
            const tri = ctx.createOscillator();
            const g = ctx.createGain();
            saw.type = 'sawtooth';
            tri.type = 'triangle';
            saw.frequency.setValueAtTime(f, t);
            tri.frequency.setValueAtTime(f * 0.5, t);
            const perVoice = vol / freqs.length;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(perVoice, t + 0.055);
            g.gain.setValueAtTime(perVoice * 0.88, t + Math.max(0.08, dur * 0.58));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            saw.connect(g);
            tri.connect(g);
            g.connect(hornBus);
            saw.start(t);
            tri.start(t);
            saw.stop(t + dur + 0.04);
            tri.stop(t + dur + 0.04);
          }
        };

        if (!isTriumph) {
          // Crisp crystalline cavern pack-clear jingle
          const notes = [
            { t: 0.0, f: 587.33, pan: -0.35 }, // D5
            { t: 0.11, f: 739.99, pan: -0.1 }, // F#5
            { t: 0.22, f: 880.0, pan: 0.15 }, // A5
            { t: 0.36, f: 1174.66, pan: 0.35 }, // D6
          ];
          notes.forEach((n, i) => {
            playCrystalChime(n.t, n.f, i === notes.length - 1 ? 0.17 : 0.12, i === notes.length - 1 ? 1.45 : 0.85, n.pan, i === notes.length - 1);
          });
          playCavernHorn(0.14, [220.0, 293.66], 0.3, 0.14);
          playCavernHorn(0.42, [146.83, 293.66, 369.99, 440.0], 1.45, 0.2);
        } else {
          // Grand crystalline cavern-chime & heroic brass triumph fanfare
          const phrase1 = [
            { t: 0.0, f: 587.33, pan: -0.45 }, // D5
            { t: 0.11, f: 739.99, pan: -0.2 }, // F#5
            { t: 0.22, f: 880.0, pan: 0.1 }, // A5
            { t: 0.34, f: 1174.66, pan: 0.35 }, // D6
            { t: 0.52, f: 987.77, pan: -0.15 }, // B5
            { t: 0.68, f: 1108.73, pan: 0.15 }, // C#6
            { t: 0.88, f: 1174.66, pan: 0.0 }, // D6
            { t: 1.18, f: 1479.98, pan: -0.3 }, // F#6
            { t: 1.32, f: 1760.0, pan: 0.3 }, // A6
          ];
          phrase1.forEach((n, idx) => {
            const isCrown = idx >= 6;
            playCrystalChime(n.t, n.f, isCrown ? 0.15 : 0.11, isCrown ? 1.95 : 0.95, n.pan, isCrown);
          });
          playCavernHorn(0.06, [220.0, 293.66], 0.34, 0.16);
          playCavernHorn(0.44, [246.94, 329.63, 392.0], 0.38, 0.18);
          playCavernHorn(0.86, [277.18, 369.99, 440.0], 0.38, 0.19);
          playCavernHorn(1.26, [146.83, 220.0, 293.66, 369.99, 440.0, 587.33], 2.45, 0.26);
        }
      } else if (realmId === 'briarwood_hollow') {
        // 2. OVERGROWN WOODLAND HOLLOW: Warm woodwind/flute & lively woodland-horn fanfare (G major)
        const hornBus = ctx.createBiquadFilter();
        hornBus.type = 'lowpass';
        hornBus.frequency.setValueAtTime(1260, now);
        hornBus.Q.setValueAtTime(0.75, now);
        hornBus.connect(master);

        const playWoodlandFlute = (
          startOffset: number,
          freq: number,
          dur: number,
          amp: number,
          pan: number
        ) => {
          const t = now + startOffset;
          const target = makePanTarget(pan);

          const fund = ctx.createOscillator();
          const overtone = ctx.createOscillator();
          const vib = ctx.createOscillator();
          const vibGain = ctx.createGain();
          const env = ctx.createGain();
          const overtoneGain = ctx.createGain();

          fund.type = 'sine';
          overtone.type = 'triangle';
          fund.frequency.setValueAtTime(freq * 0.992, t);
          fund.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
          overtone.frequency.setValueAtTime(freq * 2, t);

          vib.type = 'sine';
          vib.frequency.setValueAtTime(5.6, t);
          vibGain.gain.setValueAtTime(freq * 0.0085, t);
          vib.connect(vibGain);
          vibGain.connect(fund.frequency);

          overtoneGain.gain.setValueAtTime(0.16, t);

          env.gain.setValueAtTime(0.0001, t);
          env.gain.linearRampToValueAtTime(amp, t + 0.045);
          env.gain.setValueAtTime(amp * 0.85, t + Math.max(0.06, dur * 0.65));
          env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          fund.connect(env);
          overtone.connect(overtoneGain);
          overtoneGain.connect(env);
          env.connect(target);

          fund.start(t);
          overtone.start(t);
          vib.start(t);
          fund.stop(t + dur + 0.03);
          overtone.stop(t + dur + 0.03);
          vib.stop(t + dur + 0.03);
        };

        const playWoodlandHorn = (startOffset: number, freqs: number[], dur: number, vol: number) => {
          const t = now + startOffset;
          for (const f of freqs) {
            const osc = ctx.createOscillator();
            const warm = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            warm.type = 'triangle';
            osc.frequency.setValueAtTime(f, t);
            warm.frequency.setValueAtTime(f, t);
            const perVoice = vol / freqs.length;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(perVoice, t + 0.04);
            g.gain.setValueAtTime(perVoice * 0.84, t + Math.max(0.07, dur * 0.55));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            osc.connect(g);
            warm.connect(g);
            g.connect(hornBus);
            osc.start(t);
            warm.start(t);
            osc.stop(t + dur + 0.04);
            warm.stop(t + dur + 0.04);
          }
        };

        const playLutePluck = (startOffset: number, freq: number, amp: number, pan: number) => {
          const t = now + startOffset;
          const target = makePanTarget(pan);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(amp, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
          osc.connect(g);
          g.connect(target);
          osc.start(t);
          osc.stop(t + 0.76);
        };

        if (!isTriumph) {
          // Lively woodland flute & horn pack-clear jingle
          const fluteLine = [
            { t: 0.0, f: 392.0, d: 0.16, pan: -0.25 }, // G4
            { t: 0.13, f: 493.88, d: 0.16, pan: -0.08 }, // B4
            { t: 0.26, f: 587.33, d: 0.18, pan: 0.1 }, // D5
            { t: 0.41, f: 659.25, d: 0.15, pan: 0.22 }, // E5
            { t: 0.54, f: 783.99, d: 1.1, pan: 0.0 }, // G5
          ];
          fluteLine.forEach((n, idx) => {
            playWoodlandFlute(n.t, n.f, n.d, idx === fluteLine.length - 1 ? 0.22 : 0.17, n.pan);
          });
          playWoodlandHorn(0.05, [293.66, 392.0], 0.36, 0.15);
          playWoodlandHorn(0.52, [196.0, 293.66, 392.0, 493.88], 1.32, 0.21);
        } else {
          // Full lively woodland flute, hunting horn & lute triumph fanfare
          const fluteDance = [
            { t: 0.0, f: 392.0, d: 0.16, pan: -0.3 }, // G4
            { t: 0.13, f: 493.88, d: 0.16, pan: -0.15 }, // B4
            { t: 0.26, f: 587.33, d: 0.22, pan: 0.05 }, // D5
            { t: 0.46, f: 659.25, d: 0.16, pan: 0.2 }, // E5
            { t: 0.6, f: 739.99, d: 0.18, pan: 0.3 }, // F#5
            { t: 0.76, f: 783.99, d: 0.36, pan: 0.1 }, // G5
            { t: 1.12, f: 659.25, d: 0.16, pan: -0.2 }, // E5
            { t: 1.26, f: 783.99, d: 0.16, pan: 0.0 }, // G5
            { t: 1.4, f: 987.77, d: 0.22, pan: 0.22 }, // B5
            { t: 1.62, f: 1174.66, d: 1.65, pan: 0.0 }, // D6
          ];
          fluteDance.forEach((n, idx) => {
            playWoodlandFlute(n.t, n.f, n.d, idx === fluteDance.length - 1 ? 0.22 : 0.16, n.pan);
          });
          // Overlapping lively woodland horn calls
          playWoodlandHorn(0.02, [196.0, 293.66, 392.0], 0.42, 0.17);
          playWoodlandHorn(0.46, [220.0, 329.63, 440.0], 0.42, 0.18);
          playWoodlandHorn(0.94, [246.94, 369.99, 493.88], 0.46, 0.19);
          playWoodlandHorn(1.56, [196.0, 293.66, 392.0, 493.88, 587.33], 2.25, 0.25);
          // Lively plucked lute arpeggio underlay
          const luteNotes = [196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 783.99];
          luteNotes.forEach((lf, i) => {
            playLutePluck(1.56 + i * 0.07, lf, 0.12, -0.35 + i * 0.11);
          });
        }
      } else {
        // 3. MOSSVEIL SUNKEN RUIN: Ancient echoing bell & luminous harp ruin triumph (E major)
        const playAncientHarp = (
          startOffset: number,
          freq: number,
          amp: number,
          dur: number,
          pan: number
        ) => {
          const t = now + startOffset;
          const target = makePanTarget(pan);
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const g1 = ctx.createGain();
          const g2 = ctx.createGain();
          osc1.type = 'triangle';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(freq, t);
          osc2.frequency.setValueAtTime(freq * 2, t);
          g1.gain.setValueAtTime(0.0001, t);
          g1.gain.linearRampToValueAtTime(amp, t + 0.012);
          g1.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          g2.gain.setValueAtTime(0.0001, t);
          g2.gain.linearRampToValueAtTime(amp * 0.34, t + 0.008);
          g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.45);
          osc1.connect(g1);
          osc2.connect(g2);
          g1.connect(target);
          g2.connect(target);
          osc1.start(t);
          osc2.start(t);
          osc1.stop(t + dur + 0.04);
          osc2.stop(t + dur + 0.04);
        };

        const playRuinBell = (
          startOffset: number,
          freq: number,
          amp: number,
          decay: number,
          pan: number,
          echoCount: number
        ) => {
          const target = makePanTarget(pan);
          const partials = [
            { r: 1.0, g: 1.0, d: 1.0 },
            { r: 1.5, g: 0.34, d: 0.82 },
            { r: 2.0, g: 0.45, d: 0.72 },
            { r: 2.756, g: 0.24, d: 0.5 },
            { r: 4.07, g: 0.12, d: 0.32 },
          ];
          for (let e = 0; e <= echoCount; e++) {
            const t = now + startOffset + e * 0.3;
            const eMult = Math.pow(0.4, e);
            for (const p of partials) {
              const osc = ctx.createOscillator();
              const g = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(freq * p.r, t);
              const d = Math.max(0.1, decay * p.d);
              g.gain.setValueAtTime(0.0001, t);
              g.gain.linearRampToValueAtTime(amp * p.g * eMult, t + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0001, t + d);
              osc.connect(g);
              g.connect(target);
              osc.start(t);
              osc.stop(t + d + 0.04);
            }
          }
        };

        const playWarmChoirPad = (startOffset: number, freqs: number[], dur: number, vol: number) => {
          const t = now + startOffset;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(980, t);
          lp.connect(master);
          for (const f of freqs) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t);
            const perVoice = vol / freqs.length;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(perVoice, t + 0.22);
            g.gain.setValueAtTime(perVoice * 0.85, t + Math.max(0.3, dur * 0.55));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(t);
            osc.stop(t + dur + 0.05);
          }
        };

        if (!isTriumph) {
          // Ancient echoing bell-and-harp pack-clear jingle (E major)
          const harpSweep = [329.63, 415.3, 493.88, 659.25, 739.99, 830.61]; // E4 G#4 B4 E5 F#5 G#5
          harpSweep.forEach((hf, idx) => {
            playAncientHarp(idx * 0.085, hf, 0.16, 1.25, -0.4 + idx * 0.16);
          });
          playRuinBell(0.46, 659.25, 0.16, 1.55, 0.0, 2);
          playWarmChoirPad(0.32, [164.81, 246.94, 329.63, 415.3], 1.55, 0.18);
        } else {
          // Majestic ancient echoing ruin bell & sweeping harp triumph fanfare
          const sweep1 = [329.63, 415.3, 493.88, 659.25, 830.61]; // E4 G#4 B4 E5 G#5
          sweep1.forEach((hf, idx) => {
            playAncientHarp(idx * 0.08, hf, 0.15, 1.3, -0.45 + idx * 0.22);
          });
          const sweep2 = [369.99, 493.88, 659.25, 739.99, 987.77, 1318.51]; // F#4 B4 E5 F#5 B5 E6
          sweep2.forEach((hf, idx) => {
            playAncientHarp(0.88 + idx * 0.085, hf, 0.16, 1.75, 0.45 - idx * 0.18);
          });
          // Ascending ancient ruin bells with echoing stone-hall reflections
          playRuinBell(0.12, 493.88, 0.12, 1.35, -0.35, 1); // B4
          playRuinBell(0.62, 659.25, 0.14, 1.45, 0.35, 1); // E5
          playRuinBell(1.18, 987.77, 0.14, 1.65, -0.18, 2); // B5
          playRuinBell(1.52, 1318.51, 0.16, 2.2, 0.12, 2); // E6
          playWarmChoirPad(0.42, [164.81, 246.94, 329.63], 0.95, 0.16);
          playWarmChoirPad(1.42, [164.81, 246.94, 329.63, 415.3, 493.88, 659.25], 2.45, 0.26);
        }
      }
    } catch {
      // Ignore WebAudio scheduling errors in headless environments
    }
  }

  public playFootstep(surface: 'cobble' | 'dirt' | 'grass'): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;
      const dur = surface === 'cobble' ? 0.042 : surface === 'dirt' ? 0.058 : 0.064;
      const len = Math.max(64, Math.floor(sampleRate * dur));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * Math.pow(1 - t, surface === 'cobble' ? 2.4 : 1.7);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      const jitter = 0.88 + Math.random() * 0.24;
      if (surface === 'cobble') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1080 * jitter, now);
        filter.Q.setValueAtTime(1.8, now);
      } else if (surface === 'dirt') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(620 * jitter, now);
        filter.Q.setValueAtTime(1.2, now);
      } else {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1650 * jitter, now);
        filter.Q.setValueAtTime(1.1, now);
      }

      const gain = ctx.createGain();
      const peak = surface === 'cobble' ? 0.048 : surface === 'dirt' ? 0.046 : 0.028;
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);

      // Subtle muted heel thump on cobblestone
      if (surface === 'cobble') {
        const thump = ctx.createOscillator();
        const thumpGain = ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(155 * jitter, now);
        thump.frequency.exponentialRampToValueAtTime(75, now + 0.032);
        thumpGain.gain.setValueAtTime(0.038, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
        thump.connect(thumpGain);
        thumpGain.connect(ctx.destination);
        thump.start(now);
        thump.stop(now + 0.038);
      }
    } catch {
      // Ignore WebAudio scheduling errors in headless environments
    }
  }

  public playMiss(): void {
    if (this.muted || !this.unlocked) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || 44100;

      // Crisp downward air-whiff noise sweep
      const dur = 0.21;
      const len = Math.floor(sampleRate * dur);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * Math.pow(1 - t, 1.5);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);

      // Subtle hollow downward tonal dip to punctuate the whiff
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.16);
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(0.09, now + 0.03);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Ignore WebAudio scheduling errors in headless environments
    }
  }

  /** Heavy ancient stone double-door unsealing thud + grinding stone scrape + hall rumble. */
  public playHeavyStoneDoorOpen(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const dest = getSafeDestination(ctx);

      // 1. Heavy stone latch unsealing thud (sub-bass + mid-low punch)
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'triangle';
      thudOsc.frequency.setValueAtTime(105, now);
      thudOsc.frequency.exponentialRampToValueAtTime(34, now + 0.35);
      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.linearRampToValueAtTime(0.36, now + 0.018);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      thudOsc.connect(thudGain);
      thudGain.connect(dest);
      thudOsc.start(now);
      thudOsc.stop(now + 0.44);

      // 2. Grinding stone-on-stone slab slide (~1.15s)
      const dur = 1.2;
      const bufLen = Math.floor((ctx.sampleRate || 44100) * dur);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate || 44100);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.09 * white) / 1.09;
        data[i] = Math.max(-1, Math.min(1, last * 4.2));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(220, now + 0.04);
      bp.frequency.linearRampToValueAtTime(360, now + 0.48);
      bp.frequency.linearRampToValueAtTime(150, now + 1.15);
      bp.Q.value = 1.6;
      const scrapeGain = ctx.createGain();
      scrapeGain.gain.setValueAtTime(0.0001, now);
      scrapeGain.gain.linearRampToValueAtTime(0.34, now + 0.14);
      scrapeGain.gain.setValueAtTime(0.28, now + 0.65);
      scrapeGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noiseSrc.connect(bp);
      bp.connect(scrapeGain);
      scrapeGain.connect(dest);
      noiseSrc.start(now + 0.03);
      noiseSrc.stop(now + dur + 0.05);

      // 3. Low stone groan harmonic
      const groanOsc = ctx.createOscillator();
      const groanLp = ctx.createBiquadFilter();
      const groanGain = ctx.createGain();
      groanOsc.type = 'sawtooth';
      groanOsc.frequency.setValueAtTime(74, now + 0.08);
      groanOsc.frequency.linearRampToValueAtTime(92, now + 0.45);
      groanOsc.frequency.exponentialRampToValueAtTime(56, now + 1.05);
      groanLp.type = 'lowpass';
      groanLp.frequency.setValueAtTime(340, now);
      groanGain.gain.setValueAtTime(0.0001, now + 0.08);
      groanGain.gain.linearRampToValueAtTime(0.14, now + 0.25);
      groanGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      groanOsc.connect(groanLp);
      groanLp.connect(groanGain);
      groanGain.connect(dest);
      groanOsc.start(now + 0.08);
      groanOsc.stop(now + 1.12);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playDoorCreak(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(118, now + 0.34);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.value = 4.2;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playDoorBang(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      // Heavy muffled oak-door fist thud
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(112, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(getSafeDestination(ctx));
      osc.start(now);
      osc.stop(now + 0.24);

      // Subtle muffled wood rattle transient
      const bufLen = Math.floor((ctx.sampleRate || 44100) * 0.11);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate || 44100);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
      }
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(190, now);
      bp.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(getSafeDestination(ctx));
      nSrc.start(now);
      nSrc.stop(now + 0.12);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playDoorKnock(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const knockOffsets = [0, 0.22, 0.44];
      const knockGains = [0.22, 0.25, 0.2];
      for (let i = 0; i < knockOffsets.length; i++) {
        const t = now + knockOffsets[i];
        // Low resonant mahogany thump
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(165 - i * 4, t);
        bodyOsc.frequency.exponentialRampToValueAtTime(72, t + 0.085);
        bodyGain.gain.setValueAtTime(0.0001, t);
        bodyGain.gain.linearRampToValueAtTime(knockGains[i], t + 0.006);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(t);
        bodyOsc.stop(t + 0.12);

        // Crisp knuckle-on-wood transient click
        const clickOsc = ctx.createOscillator();
        const clickFilter = ctx.createBiquadFilter();
        const clickGain = ctx.createGain();
        clickOsc.type = 'square';
        clickOsc.frequency.setValueAtTime(620 + i * 25, t);
        clickOsc.frequency.exponentialRampToValueAtTime(240, t + 0.032);
        clickFilter.type = 'bandpass';
        clickFilter.frequency.setValueAtTime(740, t);
        clickFilter.Q.value = 2.4;
        clickGain.gain.setValueAtTime(0.0001, t);
        clickGain.gain.linearRampToValueAtTime(knockGains[i] * 0.45, t + 0.003);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
        clickOsc.connect(clickFilter);
        clickFilter.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(t);
        clickOsc.stop(t + 0.048);
      }
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playDoorSlam(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(140, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(36, now + 0.24);
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.55, now + 0.008);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.36);

      const crackOsc = ctx.createOscillator();
      const crackFilter = ctx.createBiquadFilter();
      const crackGain = ctx.createGain();
      crackOsc.type = 'sawtooth';
      crackOsc.frequency.setValueAtTime(420, now);
      crackOsc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      crackFilter.type = 'bandpass';
      crackFilter.frequency.setValueAtTime(520, now);
      crackFilter.Q.value = 1.8;
      crackGain.gain.setValueAtTime(0.0001, now);
      crackGain.gain.linearRampToValueAtTime(0.35, now + 0.004);
      crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      crackOsc.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(ctx.destination);
      crackOsc.start(now);
      crackOsc.stop(now + 0.13);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  private greetingCache = new Map<string, Howl>();
  private activeGreeting: Howl | null = null;

  public playMansionButlerVoice(
    kind: 'greeting' | 'restricted' | 'llew_brothers' | 'llew_pem_absent' | 'm_story'
  ): void {
    if (!this.unlocked || this.muted) return;
    const srcs =
      kind === 'restricted'
        ? ['assets/audio/vo_mansion_butler_restricted.mp3']
        : kind === 'm_story'
          ? ['assets/audio/vo_mansion_butler_m_story.ogg', 'assets/audio/vo_mansion_butler_m_story.mp3']
          : kind === 'llew_pem_absent'
            ? ['assets/audio/vo_mansion_butler_llew_pem_absent.ogg', 'assets/audio/vo_mansion_butler_llew_pem_absent.mp3']
            : kind === 'llew_brothers'
              ? ['assets/audio/vo_mansion_butler_llew_brothers.ogg', 'assets/audio/vo_mansion_butler_llew_brothers.mp3']
              : ['assets/audio/vo_mansion_butler_greeting.mp3'];
    const cacheKey = srcs[0];
    try {
      if (this.activeGreeting) {
        try {
          this.activeGreeting.stop();
        } catch {
          // ignore
        }
      }
      let howl = this.greetingCache.get(cacheKey);
      if (!howl) {
        howl = new Howl({ src: srcs, volume: 0.92, preload: true });
        this.greetingCache.set(cacheKey, howl);
      }
      this.activeGreeting = howl;
      howl.play();
    } catch {
      // ignore audio playback errors
    }
  }

  public playNannyBeatriceGreeting(): void {
    if (!this.unlocked || this.muted) return;
    const srcs = ['assets/audio/vo_nanny_beatrice_greet.ogg', 'assets/audio/vo_nanny_beatrice_greet.mp3'];
    const cacheKey = srcs[0];
    try {
      if (this.activeGreeting) {
        try {
          this.activeGreeting.stop();
        } catch {
          // ignore
        }
      }
      let howl = this.greetingCache.get(cacheKey);
      if (!howl) {
        howl = new Howl({ src: srcs, volume: 0.94, preload: true });
        this.greetingCache.set(cacheKey, howl);
      }
      this.activeGreeting = howl;
      howl.play();
    } catch {
      // ignore audio playback errors
    }
  }

  public playVivienneLockeGreeting(): void {
    if (!this.unlocked || this.muted) return;
    const srcs = ['assets/audio/vo_vivienne_locke_greet.ogg', 'assets/audio/vo_vivienne_locke_greet.mp3'];
    const cacheKey = srcs[0];
    try {
      if (this.activeGreeting) {
        try {
          this.activeGreeting.stop();
        } catch {
          // ignore
        }
      }
      let howl = this.greetingCache.get(cacheKey);
      if (!howl) {
        howl = new Howl({ src: srcs, volume: 0.94, preload: true });
        this.greetingCache.set(cacheKey, howl);
      }
      this.activeGreeting = howl;
      howl.play();
    } catch {
      // ignore audio playback errors
    }
  }

  public playLapdogYap(excited = false): void {
    if (!this.unlocked || this.muted) return;
    const ctx = Howler.ctx as AudioContext | null;
    if (!ctx) return;
    try {
      const dest = getSafeDestination(ctx);
      const now = ctx.currentTime;
      const barks = excited ? [0, 0.13, 0.27] : [0, 0.16];
      for (let i = 0; i < barks.length; i++) {
        const t0 = now + barks[i];
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        const baseFreq = (excited ? 980 : 880) + (i % 2) * 110 + (Math.random() - 0.5) * 60;
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq * 0.78, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, t0 + 0.032);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, t0 + 0.105);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(baseFreq * 1.9, t0);
        overtone.frequency.exponentialRampToValueAtTime(baseFreq * 2.5, t0 + 0.03);
        overtone.frequency.exponentialRampToValueAtTime(baseFreq * 1.2, t0 + 0.1);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1650, t0);
        filter.Q.setValueAtTime(2.6, t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.14, t0 + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.115);

        osc.connect(filter);
        overtone.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        osc.start(t0);
        overtone.start(t0);
        osc.stop(t0 + 0.125);
        overtone.stop(t0 + 0.125);
      }

      // Tiny dainty gold collar-bell jingle
      const bellOsc = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(3420, now + 0.02);
      bellGain.gain.setValueAtTime(0.0001, now + 0.02);
      bellGain.gain.linearRampToValueAtTime(0.028, now + 0.03);
      bellGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.16);
      bellOsc.connect(bellGain);
      bellGain.connect(dest);
      bellOsc.start(now + 0.02);
      bellOsc.stop(now + 0.17);
    } catch {
      // ignore audio errors
    }
  }

  public playNpcGreeting(portrait: string | undefined, speaker: string, isLlewParty = false): void {
    if (!this.unlocked || this.muted) return;
    if (
      portrait === 'mansion_butler' ||
      portrait === 'estate_lapdog' ||
      portrait === 'nanny_beatrice' ||
      portrait === 'vivienne_locke'
    ) return;
    const sp = (speaker ?? '').toLowerCase();
    // Skip inanimate objects, animals, wild horses, Nick (whose laugh is his signature greeting), and party/narrator popups
    if (
      portrait === 'nick' ||
      portrait === 'mouser_cat' ||
      portrait === 'library_bird' ||
      portrait === 'barley_horse' ||
      portrait === 'pack_mule' ||
      (portrait ?? '').includes('horse') ||
      sp.includes('nick') ||
      sp.includes('duchess') ||
      sp.includes('mouser') ||
      sp.includes('quill') ||
      sp.includes('songbird') ||
      sp.includes('birdcage') ||
      sp.includes('horse') ||
      sp.includes('mule') ||
      sp.includes('thistle') ||
      sp.includes('mount') ||
      sp.includes('stallion') ||
      sp.includes('mare') ||
      sp.includes('steed') ||
      sp.includes('pony') ||
      sp.includes('vanner') ||
      sp.includes('hearth') ||
      sp.includes('board') ||
      sp.includes('shelf') ||
      sp.includes('shelves') ||
      sp.includes('book') ||
      sp.includes('gravestone') ||
      sp.includes('chest') ||
      sp.includes('shrine') ||
      sp.includes('signpost') ||
      sp.includes('well') ||
      sp.includes('pond') ||
      (sp.includes('gate') && portrait !== 'fenwick') ||
      sp.includes('fireplace') ||
      sp.includes('portrait') ||
      sp.includes('piano') ||
      sp.includes('hound') ||
      sp.includes('sheep') ||
      sp.includes('closed')
    ) {
      return;
    }

    let src: string | null = null;
    let rate = 1.0;

    if (portrait === 'justin' || sp.includes('justin') || sp.includes('minstrel') || sp.includes('bard')) {
      src = 'assets/audio/vo_greet_justin_bard.wav';
    } else if (portrait === 'vespera' || sp.includes('vespera')) {
      src = 'assets/audio/vo_greet_vespera.wav';
    } else if (portrait === 'sable' || sp.includes('sable') || sp.includes('curio-peddler')) {
      src = 'assets/audio/vo_greet_sable.wav';
    } else if (portrait === 'rowan' || sp.includes('rowan') || sp.includes('stablehand')) {
      src = 'assets/audio/vo_greet_stablehand_rowan.wav';
    } else {
      switch (portrait) {
        // Kids — young boy & young girl with lively youthful voices
        case 'milo':
          src = 'assets/audio/vo_greet_boy_1.wav';
          rate = 1.08;
          break;
        case 'clara':
          src = 'assets/audio/vo_greet_girl_1.wav';
          rate = 1.06;
          break;
        // Women — one consistent, distinct saying per NPC
        case 'fern':
          src = 'assets/audio/vo_greet_woman_warm_1.wav';
          break;
        case 'herbalist':
          src = 'assets/audio/vo_greet_woman_warm_4.wav';
          break;
        case 'maren':
          src = 'assets/audio/vo_greet_woman_warm_2.wav';
          break;
        case 'martha':
          src = isLlewParty ? 'assets/audio/vo_greet_martha_llew.wav' : 'assets/audio/vo_greet_woman_warm_3.wav';
          break;
        case 'morwen':
          src = 'assets/audio/vo_greet_woman_mystic.wav';
          break;
        // Gruff / firm men — elder, gatekeeper, instructor, warden, road rider
        case 'halvard':
          src = 'assets/audio/vo_greet_elder_halvard.wav';
          break;
        case 'fenwick':
          src = sp.includes('open')
            ? 'assets/audio/vo_greet_fenwick_east_open.wav'
            : 'assets/audio/vo_greet_fenwick.wav';
          break;
        case 'gareth':
          src = 'assets/audio/vo_greet_man_gruff_1.wav';
          break;
        case 'warden':
          src = 'assets/audio/vo_greet_man_gruff_3.wav';
          break;
        case 'rider':
          src = 'assets/audio/vo_greet_man_gruff_2.wav';
          break;
        // Warm / jovial men — innkeeper, farmer, traveler, shepherd
        case 'bram':
          src = 'assets/audio/vo_greet_innkeeper_bram.wav';
          break;
        case 'farmer':
          src = 'assets/audio/vo_greet_man_warm_2.wav';
          break;
        case 'traveler':
          src = 'assets/audio/vo_greet_man_warm_3.wav';
          break;
        case 'shepherd':
          src = 'assets/audio/vo_greet_man_warm_4.wav';
          break;
        default:
          return;
      }
    }

    if (!src) return;

    let howl = this.greetingCache.get(src);
    if (!howl) {
      howl = new Howl({
        src: [src],
        volume: 0.82,
        preload: true,
      });
      this.greetingCache.set(src, howl);
    }

    if (this.activeGreeting && this.activeGreeting.playing()) {
      this.activeGreeting.stop();
    }
    this.activeGreeting = howl;
    const id = howl.play();
    if (rate !== 1.0) {
      howl.rate(rate, id);
    }
  }

  public playTarotChime(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.11 / (1 + idx * 0.15), t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  /** Crisp, bright brass shop door bell chime (Nick's cart arriving on the homestead). */
  public playJingleBells(): void {
    if (!this.unlocked || this.muted) return;
    try {
      const ctx = Howler.ctx as AudioContext | undefined;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      // Classic brass shopkeeper's door bell: crisp initial ding, quick swing-back ding, and a soft trailing tap
      const strikes = [
        { offset: 0.0, amp: 1.0, decay: 0.72, pitch: 1.0 },
        { offset: 0.19, amp: 0.86, decay: 0.85, pitch: 1.004 },
        { offset: 0.42, amp: 0.34, decay: 0.52, pitch: 0.998 },
      ];
      // Bright small-brass-bell partial ratios (clear fundamental + glassy metallic overtones)
      const fundamental = 1975.53; // B6 — bright, crisp counter/door shop bell
      const partials: Array<{ ratio: number; gain: number; decayMult: number }> = [
        { ratio: 1.0, gain: 0.13, decayMult: 1.0 },
        { ratio: 2.0, gain: 0.075, decayMult: 0.78 },
        { ratio: 2.756, gain: 0.048, decayMult: 0.56 },
        { ratio: 4.07, gain: 0.026, decayMult: 0.38 },
        { ratio: 5.404, gain: 0.014, decayMult: 0.24 },
      ];

      strikes.forEach((strike) => {
        const t = now + strike.offset;

        // Crisp metallic clapper transient (very short high-passed click)
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(5200 * strike.pitch, t);
        clickOsc.frequency.exponentialRampToValueAtTime(2400, t + 0.012);
        clickGain.gain.setValueAtTime(0.0001, t);
        clickGain.gain.linearRampToValueAtTime(0.065 * strike.amp, t + 0.0015);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(t);
        clickOsc.stop(t + 0.02);

        // Resonant brass bell partials
        partials.forEach((p) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(fundamental * p.ratio * strike.pitch, t);
          const dur = Math.max(0.08, strike.decay * p.decayMult);
          const peak = p.gain * strike.amp;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(peak, t + 0.0025);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + dur + 0.02);
        });
      });
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playLevelUpFanfare(): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    // Play a bright celebratory multi-voice brass/bell fanfare
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') {
      this.playSfx('levelup');
      return;
    }
    try {
      const now = ctx.currentTime + 0.02;
      // Ascending heroic fanfare: C5 -> E5 -> G5 -> C6 (with warm fifth/octave harmony & sparkle chime)
      const notes: Array<{ t: number; f: number; dur: number; gain: number; type: OscillatorType }> = [
        { t: 0.0, f: 523.25, dur: 0.14, gain: 0.12, type: 'triangle' },
        { t: 0.0, f: 261.63, dur: 0.18, gain: 0.07, type: 'sine' },
        { t: 0.13, f: 659.25, dur: 0.14, gain: 0.12, type: 'triangle' },
        { t: 0.26, f: 783.99, dur: 0.16, gain: 0.13, type: 'triangle' },
        { t: 0.26, f: 392.0, dur: 0.22, gain: 0.07, type: 'sine' },
        { t: 0.42, f: 1046.5, dur: 0.62, gain: 0.15, type: 'triangle' },
        { t: 0.42, f: 783.99, dur: 0.58, gain: 0.09, type: 'sine' },
        { t: 0.42, f: 523.25, dur: 0.58, gain: 0.08, type: 'sine' },
        // Shimmering bell overtones at the peak
        { t: 0.48, f: 1567.98, dur: 0.35, gain: 0.05, type: 'sine' },
        { t: 0.56, f: 2093.0, dur: 0.42, gain: 0.045, type: 'sine' },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.f, now + n.t);
        g.gain.setValueAtTime(0.0001, now + n.t);
        g.gain.linearRampToValueAtTime(n.gain, now + n.t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.dur + 0.03);
      }
    } catch {
      this.playSfx('levelup');
    }
  }

  /**
   * Very low-key, subtle tactile confirmation sound for clicking Brotherhood Chain
   * Contribute and Execute buttons: a muted leather/wood tap, soft parchment brush,
   * and gentle low-frequency pulse (zero bright chimes or high bell overtones).
   */
  public playBrotherhoodChainConfirm(): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.004;
      const dest = getSafeDestination(ctx);

      // 1. Muted wooden/leather tap body (warm low-passed pitch drop, no chime harmonics)
      const tapOsc = ctx.createOscillator();
      const tapFilter = ctx.createBiquadFilter();
      const tapGain = ctx.createGain();
      tapOsc.type = 'triangle';
      tapOsc.frequency.setValueAtTime(165, now);
      tapOsc.frequency.exponentialRampToValueAtTime(92, now + 0.065);
      tapFilter.type = 'lowpass';
      tapFilter.frequency.setValueAtTime(360, now);
      tapFilter.Q.setValueAtTime(0.7, now);
      tapGain.gain.setValueAtTime(0.0001, now);
      tapGain.gain.linearRampToValueAtTime(0.22, now + 0.006);
      tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      tapOsc.connect(tapFilter);
      tapFilter.connect(tapGain);
      tapGain.connect(dest);
      tapOsc.start(now);
      tapOsc.stop(now + 0.11);

      // 2. Soft parchment/leather contact brush (short band-passed warm noise puff)
      const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * 0.04));
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        const env = 1 - i / noiseLen;
        data[i] = (Math.random() * 2 - 1) * env * env;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(480, now);
      noiseFilter.Q.setValueAtTime(1.4, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.085, now + 0.005);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.045);

      // 3. Gentle low-register confirm pulse (grounded, warm, no high overtones)
      const pulseOsc = ctx.createOscillator();
      const pulseGain = ctx.createGain();
      pulseOsc.type = 'sine';
      pulseOsc.frequency.setValueAtTime(110, now + 0.01);
      pulseGain.gain.setValueAtTime(0.0001, now + 0.01);
      pulseGain.gain.linearRampToValueAtTime(0.11, now + 0.024);
      pulseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      pulseOsc.connect(pulseGain);
      pulseGain.connect(dest);
      pulseOsc.start(now + 0.01);
      pulseOsc.stop(now + 0.135);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  /**
   * Unique, powerful Crimson Three-Brother Chain climax SFX:
   * deep scarlet sub-boom, ascending triple-brotherhood chord, and metallic blade ring.
   */
  public playCrimsonThreeBrotherChain(): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.005;
      const dest = getSafeDestination(ctx);

      // 1. Deep crimson resonance sub-boom
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(145, now);
      subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.65);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.42, now + 0.018);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      subOsc.connect(subGain);
      subGain.connect(dest);
      subOsc.start(now);
      subOsc.stop(now + 0.74);

      // 2. Sweeping crimson power surge (sawtooth through resonant lowpass)
      const surgeOsc = ctx.createOscillator();
      const surgeFilter = ctx.createBiquadFilter();
      const surgeGain = ctx.createGain();
      surgeOsc.type = 'sawtooth';
      surgeOsc.frequency.setValueAtTime(110, now);
      surgeOsc.frequency.exponentialRampToValueAtTime(220, now + 0.28);
      surgeOsc.frequency.exponentialRampToValueAtTime(73.4, now + 0.68);
      surgeFilter.type = 'lowpass';
      surgeFilter.frequency.setValueAtTime(260, now);
      surgeFilter.frequency.exponentialRampToValueAtTime(1850, now + 0.22);
      surgeFilter.frequency.exponentialRampToValueAtTime(240, now + 0.68);
      surgeFilter.Q.setValueAtTime(3.2, now);
      surgeGain.gain.setValueAtTime(0.0001, now);
      surgeGain.gain.linearRampToValueAtTime(0.24, now + 0.06);
      surgeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      surgeOsc.connect(surgeFilter);
      surgeFilter.connect(surgeGain);
      surgeGain.connect(dest);
      surgeOsc.start(now);
      surgeOsc.stop(now + 0.72);

      // 3. Staggered triple-brotherhood harmonic chord (D4 -> A4 -> D5 -> F#5)
      const chordFreqs = [293.66, 440.0, 587.33, 739.99];
      chordFreqs.forEach((freq, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq * 0.985, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, t);
        filter.frequency.exponentialRampToValueAtTime(620, t + 0.62);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(idx === 3 ? 0.14 : 0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.68);
      });

      // 4. Scarlet blade clash noise + metallic ring
      const noiseLen = Math.max(1, Math.floor(ctx.sampleRate * 0.18));
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        const env = 1 - i / noiseLen;
        data[i] = (Math.random() * 2 - 1) * Math.pow(env, 1.5);
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(2200, now);
      noiseFilter.Q.setValueAtTime(1.1, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.24, now + 0.012);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.19);

      [1760, 2640].forEach((ringFreq, i) => {
        const ringOsc = ctx.createOscillator();
        const ringGain = ctx.createGain();
        ringOsc.type = 'sine';
        ringOsc.frequency.setValueAtTime(ringFreq, now + 0.02);
        ringGain.gain.setValueAtTime(0.0001, now + 0.02);
        ringGain.gain.linearRampToValueAtTime(i === 0 ? 0.09 : 0.055, now + 0.03);
        ringGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
        ringOsc.connect(ringGain);
        ringGain.connect(dest);
        ringOsc.start(now + 0.02);
        ringOsc.stop(now + 0.5);
      });
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  /**
   * Crisp tactile melee impact SFX for Orion's Tavern Brawl (punch snap or heavy knockdown kick).
   */
  public playBrawlImpact(kind: 'punch' | 'kick'): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.002;
      const dest = getSafeDestination(ctx);
      const isKick = kind === 'kick';

      // 1. Low meaty body thump
      const thumpOsc = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thumpOsc.type = 'sine';
      thumpOsc.frequency.setValueAtTime(isKick ? 145 : 190, now);
      thumpOsc.frequency.exponentialRampToValueAtTime(isKick ? 38 : 56, now + (isKick ? 0.14 : 0.095));
      thumpGain.gain.setValueAtTime(0.0001, now);
      thumpGain.gain.linearRampToValueAtTime(isKick ? 0.42 : 0.32, now + 0.006);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + (isKick ? 0.16 : 0.11));
      thumpOsc.connect(thumpGain);
      thumpGain.connect(dest);
      thumpOsc.start(now);
      thumpOsc.stop(now + (isKick ? 0.17 : 0.12));

      // 2. Crisp leather/knuckle impact slap (band-passed transient noise)
      const dur = isKick ? 0.095 : 0.068;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, isKick ? 1.8 : 2.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isKick ? 920 : 1380, now);
      bp.Q.setValueAtTime(isKick ? 0.9 : 1.15, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(isKick ? 0.34 : 0.28, now + 0.003);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      src.start(now);
      src.stop(now + dur + 0.01);
    } catch {
      // Ignore WebAudio scheduling errors
    }
  }

  public playHarborVoice(
    key:
      | 'sailor'
      | 'woman'
      | 'pirate_captain'
      | 'pirate_mate'
      | 'pirate_lady'
      | 'pirate_garrick'
      | 'pirate_garrick_brawl'
      | 'pirate_garrick_caught'
      | 'brawl_pirate_oof'
      | 'brawl_pirate_groan'
      | 'brawl_orion_hurt'
      | 'trainer_callum'
  ): void {
    this.init();
    if (!this.unlocked || this.muted) return;
    const files: Record<
      | 'sailor'
      | 'woman'
      | 'pirate_captain'
      | 'pirate_mate'
      | 'pirate_lady'
      | 'pirate_garrick'
      | 'pirate_garrick_brawl'
      | 'pirate_garrick_caught'
      | 'brawl_pirate_oof'
      | 'brawl_pirate_groan'
      | 'brawl_orion_hurt'
      | 'trainer_callum',
      string
    > = {
      sailor: 'assets/audio/vo_harbor_sailor.ogg',
      woman: 'assets/audio/vo_harbor_woman.ogg',
      pirate_captain: 'assets/audio/vo_harbor_pirate_captain.ogg',
      pirate_mate: 'assets/audio/vo_harbor_pirate_mate.ogg',
      pirate_lady: 'assets/audio/vo_harbor_pirate_lady.ogg',
      pirate_garrick: 'assets/audio/vo_pirate_garrick.ogg',
      pirate_garrick_brawl: 'assets/audio/vo_pirate_garrick_brawl.ogg',
      pirate_garrick_caught: 'assets/audio/vo_pirate_garrick_caught.ogg',
      brawl_pirate_oof: 'assets/audio/vo_brawl_pirate_oof.ogg',
      brawl_pirate_groan: 'assets/audio/vo_brawl_pirate_groan.ogg',
      brawl_orion_hurt: 'assets/audio/vo_brawl_orion_hurt.ogg',
      trainer_callum: 'assets/audio/vo_trainer_callum.ogg',
    };
    const cacheKey = `harbor_${key}`;
    let h = this.hunterVoiceCache.get(cacheKey);
    const vol =
      key === 'brawl_pirate_oof' || key === 'brawl_pirate_groan' || key === 'brawl_orion_hurt'
        ? 0.78
        : 0.72;
    if (!h) {
      h = new Howl({ src: [files[key]], volume: vol, preload: true });
      this.hunterVoiceCache.set(cacheKey, h);
    }
    try {
      h.stop();
      h.volume(vol);
      h.play();
    } catch {
      // ignore audio unlock race
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    if (this.muted) {
      this.stopActiveRealmJingles(0.04);
    } else if (this.unlocked && this.currentTrack !== 'none') {
      this.playBgm(this.currentTrack, true);
    }
    this.syncAmbience();
    return this.muted;
  }
}

export const audioManager = new AudioManager();
