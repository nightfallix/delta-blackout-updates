/*
 * Closing Time: sound. Everything here is synthesised with WebAudio; no files are loaded.
 *
 * Signal path
 *   one-shot voice -> pan -> effectsBus -> compressor -> trim -+
 *                      \---> echo (short car park reverb) --^  |
 *   rain, hum, tension drone -------------------------------> mixBus -> soft clip -> master (mute) -> speakers
 *
 * Every one-shot is a Voice: it owns its nodes, and disconnects them all when its last source ends.
 */
(function () {
  'use strict';

  const MAX_VOICES = 24;            // across all one-shot sounds
  const MAX_VOICES_SUSPENDED = 3;   // so sounds don't pile up while the browser holds audio back
  const SILENCE = 0.0001;           // exponential ramps can't reach zero

  let ctx = null;
  let graph = null;                 // shared nodes and buffers, built once by init()
  let muted = false;
  let resuming = false;
  let ambienceBed = null;
  let loudness = 1;
  let tensionBed = null;
  let tensionLevel = 0;
  const voices = [];                // playing voices, oldest first
  const lastPlayed = {};            // sound name -> context time

  // ---------------------------------------------------------------- helpers

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const finiteOr = (value, fallback) => (Number.isFinite(value) ? value : fallback);

  function makeGain(value) {
    const node = ctx.createGain();
    node.gain.value = value;
    return node;
  }

  function makeFilter(type, freq, q) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = freq;
    node.Q.value = q === undefined ? 0.7 : q;
    return node;
  }

  /** Buffer whose samples come from fill(data, sampleRate, channel). */
  function makeBuffer(seconds, channels, fill) {
    const buffer = ctx.createBuffer(channels, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < channels; c++) fill(buffer.getChannelData(c), ctx.sampleRate, c);
    return buffer;
  }

  function fillNoise(data) {
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Impulse response: a few hard slaps off nearby walls, then a dark diffuse decay. */
  function fillEcho(data, rate) {
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const darkness = clamp(0.5 - t * 0.6, 0.06, 0.5);
      smooth += (Math.random() * 2 - 1 - smooth) * darkness;
      data[i] = smooth * Math.exp(-t * 6) * Math.min(1, t / 0.01);
    }
    for (let slap = 0; slap < 5; slap++) {
      const start = Math.floor(rand(0.03, 0.18) * rate);
      for (let i = 0; i < 60; i++) data[start + i] += rand(-0.5, 0.5) * (1 - i / 60);
    }
  }

  /** Individual raindrops, wrapped around the end so the loop has no seam. */
  function fillDrops(data, rate) {
    const dropCount = Math.floor(data.length / rate * 45);
    for (let d = 0; d < dropCount; d++) {
      const start = Math.floor(Math.random() * data.length);
      const pitch = rand(1200, 5200);
      const loudness = rand(0.08, 1) ** 2;
      const length = Math.floor(rand(0.006, 0.022) * rate);
      for (let i = 0; i < length; i++) {
        const fade = (1 - i / length) ** 2;
        data[(start + i) % data.length] += Math.sin(2 * Math.PI * pitch * i / rate) * fade * loudness * 0.5;
      }
    }
  }

  function makeCurve(shape) {
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = shape(i / 1024 - 1);
    return curve;
  }

  /** Untouched up to 0.6, then bends smoothly and never passes 0.95. */
  function softClip(x) {
    const size = Math.abs(x * 2);   // mixBus feeds the shaper at half level
    const bent = size <= 0.6 ? size : 0.6 + 0.35 * Math.tanh((size - 0.6) / 0.35);
    return Math.sign(x) * bent;
  }

  function buildGraph() {
    const g = {
      noise: makeBuffer(2, 1, fillNoise),
      driveCurve: makeCurve((x) => Math.tanh(x * 2.2)),
      effectsBus: makeGain(1),
      echo: ctx.createConvolver(),
      mixBus: makeGain(0.5),
      master: makeGain(muted ? 0 : loudness),
    };

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 10;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.16;
    const trim = makeGain(0.75);    // takes back the compressor's built-in make-up gain
    const clipper = ctx.createWaveShaper();
    clipper.curve = makeCurve(softClip);

    g.echo.buffer = makeBuffer(0.9, 2, fillEcho);
    g.echo.connect(g.effectsBus);
    g.effectsBus.connect(compressor).connect(trim).connect(g.mixBus);
    g.mixBus.connect(clipper).connect(g.master).connect(ctx.destination);
    return g;
  }

  function resume() {
    if (resuming || ctx.state === 'running' || ctx.state === 'closed') return;
    resuming = true;
    const done = () => { resuming = false; };
    Promise.resolve(ctx.resume()).then(done, done);
  }

  // ---------------------------------------------------------------- voices

  /**
   * One playing sound. Its methods add layers; all times are seconds from the voice's start.
   * Shared layer options: at, dur, gain, attack, dirty (send through the distortion).
   */
  class Voice {
    constructor(name, spec, pan, vol) {
      this.name = name;
      this.priority = spec.priority;
      this.start = ctx.currentTime + 0.003;
      this.pitch = 1 + rand(-1, 1) * spec.vary;
      this.nodes = [];
      this.sources = [];
      this.live = 0;
      this.ended = false;
      this.drive = null;

      this.out = this.own(makeGain(spec.level * vol));
      let last = this.out;
      if (ctx.createStereoPanner) {
        last = this.own(ctx.createStereoPanner());
        last.pan.value = pan;
        this.out.connect(last);
      }
      last.connect(graph.effectsBus);
      if (spec.echo) {
        const send = this.own(makeGain(spec.echo));
        last.connect(send).connect(graph.echo);
      }
    }

    own(node) {
      this.nodes.push(node);
      return node;
    }

    run(source, at, dur, offset) {
      this.own(source);
      this.sources.push(source);
      this.live++;
      source.onended = () => {
        this.live--;
        if (this.live === 0) this.dispose();
      };
      if (offset === undefined) source.start(this.start + at);
      else source.start(this.start + at, offset);
      source.stop(this.start + at + dur + 0.02);
      return source;
    }

    destination(dirty) {
      if (!dirty) return this.out;
      if (!this.drive) {
        this.drive = this.own(ctx.createWaveShaper());
        this.drive.curve = graph.driveCurve;
        this.drive.connect(this.out);
      }
      return this.drive;
    }

    /** Gain node shaped as a quick rise, optional hold and exponential fall. */
    envelope({ at = 0, dur, gain, attack = 0.001, hold = 0, dirty = false }) {
      const node = this.own(makeGain(0));
      const t = this.start + at;
      node.gain.setValueAtTime(0, t);
      node.gain.linearRampToValueAtTime(gain, t + attack);
      if (hold) node.gain.setValueAtTime(gain, t + attack + hold);
      node.gain.exponentialRampToValueAtTime(SILENCE, t + dur);
      node.connect(this.destination(dirty));
      return node;
    }

    /** Filtered noise. freq glides to `to` over the layer. */
    noise(options) {
      const { at = 0, dur, type = 'bandpass', freq, to = freq, q } = options;
      const source = ctx.createBufferSource();
      source.buffer = graph.noise;
      source.loop = true;
      const filter = this.own(makeFilter(type, freq * this.pitch, q));
      filter.frequency.setValueAtTime(freq * this.pitch, this.start + at);
      filter.frequency.exponentialRampToValueAtTime(to * this.pitch, this.start + at + dur);
      source.connect(filter).connect(this.envelope(options));
      this.run(source, at, dur, rand(0, 1.9));
    }

    /** Oscillator. freq glides to `to` over `glide` seconds. */
    tone(options) {
      const { at = 0, dur, wave = 'sine', freq, to = freq, glide = dur, lowpass } = options;
      const source = ctx.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(freq * this.pitch, this.start + at);
      source.frequency.exponentialRampToValueAtTime(to * this.pitch, this.start + at + glide);
      let last = source;
      if (lowpass) last = source.connect(this.own(makeFilter('lowpass', lowpass)));
      last.connect(this.envelope(options));
      this.run(source, at, dur);
    }

    /**
     * Throat sound: detuned saws and breath noise through three vowel formants.
     * `pitches` is a list of frequencies spread evenly over the layer; `vowels` is [from, to].
     */
    throat(options) {
      const { at = 0, dur, pitches, vowels, breath = 0.25, wobble = 0.03 } = options;
      const t = this.start + at;
      const envelope = this.envelope(options);
      const throatIn = this.own(makeGain(1));

      vowels[0].forEach((freq, i) => {
        const formant = this.own(makeFilter('bandpass', freq, 5 + i * 2));
        formant.frequency.setValueAtTime(freq * this.pitch, t);
        formant.frequency.linearRampToValueAtTime(vowels[1][i] * this.pitch, t + dur);
        const level = this.own(makeGain([1, 0.6, 0.3][i]));
        throatIn.connect(formant).connect(level).connect(envelope);
      });

      // Drift: random steps around the given contour, so no two throats sound alike.
      const steps = Math.max(4, Math.round(dur * 9));
      const contour = [];
      for (let i = 0; i <= steps; i++) {
        const position = i / steps * (pitches.length - 1);
        const index = Math.min(pitches.length - 2, Math.floor(position));
        const base = pitches[index] + (pitches[index + 1] - pitches[index]) * (position - index);
        contour.push(base * this.pitch * (1 + rand(-wobble, wobble)));
      }
      for (const detune of [-19, 4, 23]) {
        const saw = ctx.createOscillator();
        saw.type = 'sawtooth';
        saw.detune.value = detune + rand(-6, 6);
        saw.frequency.setValueAtTime(contour[0], t);
        contour.forEach((freq, i) => {
          if (i > 0) saw.frequency.linearRampToValueAtTime(freq, t + dur * i / steps);
        });
        saw.connect(throatIn);
        this.run(saw, at, dur);
      }

      const air = ctx.createBufferSource();
      air.buffer = graph.noise;
      air.loop = true;
      air.connect(this.own(makeGain(breath))).connect(throatIn);
      this.run(air, at, dur, rand(0, 1.9));
    }

    /** Struck metal: a stack of decaying sine partials [ratio, gain, decay seconds]. */
    metal(at, freq, gain, partials) {
      for (const [ratio, level, decay] of partials) {
        this.tone({ at, dur: decay, freq: freq * ratio, gain: gain * level, attack: 0.002 });
      }
    }

    /** Short mechanical click with a little body. */
    clack(at, freq, gain) {
      this.noise({ at, dur: 0.03, freq, q: 2.5, gain });
      this.tone({ at, dur: 0.035, wave: 'triangle', freq: freq * 0.3, to: freq * 0.18, gain: gain * 0.4 });
    }

    /** Fade out fast to make room for a more important voice. */
    steal() {
      const now = ctx.currentTime;
      forget(this);
      this.out.gain.setTargetAtTime(0, now, 0.008);
      for (const source of this.sources) source.stop(now + 0.05);
    }

    dispose() {
      if (this.ended) return;
      this.ended = true;
      forget(this);
      for (const source of this.sources) source.onended = null;
      for (const node of this.nodes) node.disconnect();
      this.nodes.length = this.sources.length = 0;
      this.drive = null;
    }
  }

  function forget(voice) {
    const index = voices.indexOf(voice);
    if (index >= 0) voices.splice(index, 1);
  }

  /** Makes room for a new voice. Returns false if the new sound should be dropped instead. */
  function claimSlot(name, spec) {
    const now = ctx.currentTime;
    if (now - finiteOr(lastPlayed[name], -Infinity) < spec.gap) return false;

    const same = voices.filter((voice) => voice.name === name);
    if (same.length >= spec.max) {
      if (spec.priority < 2) return false;
      same[0].steal();
    }
    const limit = ctx.state === 'running' ? MAX_VOICES : MAX_VOICES_SUSPENDED;
    if (voices.length >= limit) {
      const victim = voices.reduce((a, b) => (b.priority < a.priority ? b : a));
      if (victim.priority > spec.priority) return false;
      victim.steal();
    }
    lastPlayed[name] = now;
    return true;
  }

  // ---------------------------------------------------------------- sounds

  const VOWEL = {
    ah: [700, 1150, 2500],
    oh: [430, 820, 2400],
    oo: [310, 720, 2200],
    eh: [560, 1650, 2500],
  };
  const BELL = [
    [0.5, 0.5, 3.6], [1, 1, 3.0], [1.19, 0.55, 2.3], [1.5, 0.3, 1.8],
    [2, 0.6, 1.6], [2.52, 0.25, 0.9], [3.01, 0.2, 0.6], [4.17, 0.15, 0.3],
  ];
  const TILL_BELL = [[1, 1, 0.55], [2.76, 0.4, 0.3], [5.4, 0.2, 0.12]];
  const COIN = [[1, 1, 0.16], [1.51, 0.6, 0.11], [2.63, 0.3, 0.06]];

  /** Soft note with a quiet octave above, for the win and lose themes. */
  function note(v, at, freq, dur, gain, lowpass) {
    v.tone({ at, dur, wave: 'triangle', freq, gain, attack: 0.03, lowpass });
    v.tone({ at, dur: dur * 0.7, freq: freq * 2.003, gain: gain * 0.35, attack: 0.04 });
  }

  /**
   * level: volume, vary: random pitch spread, echo: reverb send, max: simultaneous copies,
   * gap: shortest time between two copies, priority: 3 is never dropped for lesser sounds.
   */
  const SOUNDS = {
    pistol: {
      level: 0.62, vary: 0.05, echo: 0.3, max: 4, gap: 0.03, priority: 2,
      build(v) {
        v.noise({ dur: 0.045, type: 'highpass', freq: 1700, gain: 1, dirty: true });
        v.noise({ dur: 0.13, freq: 1000, to: 320, gain: 1.1, dirty: true });
        v.tone({ dur: 0.14, freq: 185, to: 48, gain: 1, dirty: true });
        v.noise({ at: 0.02, dur: 0.32, type: 'lowpass', freq: 1500, to: 260, gain: 0.16 });
      },
    },
    shotgun: {
      level: 0.74, vary: 0.05, echo: 0.45, max: 3, gap: 0.05, priority: 2,
      build(v) {
        v.noise({ dur: 0.07, type: 'highpass', freq: 1100, gain: 1.2, dirty: true });
        v.noise({ dur: 0.26, type: 'lowpass', freq: 2600, to: 240, gain: 1.8, dirty: true });
        v.tone({ dur: 0.27, freq: 135, to: 34, gain: 1.4, dirty: true });
        v.noise({ at: 0.03, dur: 0.6, type: 'lowpass', freq: 1100, to: 140, gain: 0.3 });
      },
    },
    smg: {
      level: 0.46, vary: 0.07, echo: 0.16, max: 5, gap: 0.03, priority: 2,
      build(v) {
        v.noise({ dur: 0.03, type: 'highpass', freq: 2200, gain: 0.9, dirty: true });
        v.noise({ dur: 0.085, freq: 1300, to: 480, gain: 1.1, dirty: true });
        v.tone({ dur: 0.085, freq: 210, to: 70, gain: 0.8, dirty: true });
        v.noise({ at: 0.015, dur: 0.14, type: 'lowpass', freq: 1700, to: 400, gain: 0.12 });
      },
    },
    rifle: {
      level: 0.74, vary: 0.04, echo: 0.42, max: 4, gap: 0.03, priority: 2,
      build(v) {
        v.noise({ dur: 0.03, type: 'highpass', freq: 3000, gain: 1.6, dirty: true });
        v.noise({ dur: 0.17, freq: 1500, to: 280, gain: 1.4, dirty: true });
        v.tone({ dur: 0.18, freq: 165, to: 40, gain: 1.2, dirty: true });
        v.noise({ at: 0.03, dur: 0.55, type: 'lowpass', freq: 2100, to: 220, gain: 0.2 });
      },
    },
    empty: {
      level: 0.95, vary: 0.04, max: 2, gap: 0.05, priority: 2,
      build(v) {
        v.clack(0, 2600, 0.8);
        v.clack(0.045, 1700, 0.45);
      },
    },
    magout: { // the catch, and the magazine sliding out
      level: 0.8, vary: 0.05, max: 2, gap: 0.05, priority: 2,
      build(v) { v.clack(0, 2100, 0.75); v.noise({ at: 0.025, dur: 0.13, freq: 2600, to: 1200, q: 1.4, gain: 0.24, attack: 0.02 }); v.clack(0.15, 900, 0.35); },
    },
    magin: { // pushed home with the palm
      level: 0.9, vary: 0.05, max: 2, gap: 0.05, priority: 2,
      build(v) { v.noise({ dur: 0.09, freq: 1300, to: 2300, q: 1.3, gain: 0.25, attack: 0.03 }); v.clack(0.085, 1250, 1); v.clack(0.1, 2700, 0.5); v.tone({ at: 0.085, dur: 0.08, freq: 180, to: 80, gain: 0.7 }); },
    },
    rack: { // a slide running forward
      level: 0.9, vary: 0.04, max: 2, gap: 0.05, priority: 2,
      build(v) { v.noise({ dur: 0.05, freq: 2000, to: 3400, q: 1.6, gain: 0.35, attack: 0.02 }); v.clack(0.05, 2500, 1.1); v.clack(0.066, 1300, 0.6); v.tone({ at: 0.05, dur: 0.05, freq: 260, to: 120, gain: 0.4 }); },
    },
    bolt: { // the bolt catch of a rifle, heavier
      level: 1, vary: 0.04, max: 2, gap: 0.05, priority: 2,
      build(v) { v.clack(0, 1500, 0.6); v.noise({ at: 0.02, dur: 0.05, freq: 1700, to: 2900, q: 1.4, gain: 0.35, attack: 0.02 }); v.clack(0.07, 1900, 1.2); v.tone({ at: 0.07, dur: 0.09, freq: 210, to: 85, gain: 0.7 }); },
    },
    cloth: { level: 0.5, vary: 0.15, max: 2, gap: 0.1, priority: 0, build(v) { v.noise({ dur: 0.16, freq: 900, to: 500, q: 0.7, gain: 0.35, attack: 0.05 }); } },
    case: { // brass on a floor
      level: 0.4, vary: 0.2, max: 4, gap: 0.03, priority: 0,
      build(v) { v.tone({ dur: 0.05, wave: 'triangle', freq: 5200, to: 4700, gain: 0.5 }); v.tone({ at: 0.045, dur: 0.04, wave: 'triangle', freq: 6100, to: 5600, gain: 0.28 }); v.noise({ dur: 0.02, freq: 5200, q: 2, gain: 0.25 }); },
    },
    hitmark: { level: 0.6, vary: 0.05, max: 3, gap: 0.03, priority: 1, build(v) { v.noise({ dur: 0.022, freq: 3300, q: 3, gain: 0.9 }); v.tone({ dur: 0.03, wave: 'triangle', freq: 1450, to: 900, gain: 0.45 }); } },
    hithead: { level: 0.7, vary: 0.04, max: 3, gap: 0.03, priority: 1, build(v) { v.noise({ dur: 0.02, freq: 4600, q: 4, gain: 0.8 }); v.tone({ dur: 0.07, wave: 'triangle', freq: 2350, to: 2100, gain: 0.5 }); } },
    hitkill: { level: 0.8, vary: 0.03, max: 2, gap: 0.03, priority: 1, build(v) { v.noise({ dur: 0.025, freq: 2600, q: 2.5, gain: 0.9 }); v.tone({ dur: 0.09, freq: 190, to: 95, gain: 0.8 }); v.noise({ at: 0.05, dur: 0.025, freq: 3600, q: 3, gain: 0.5 }); } },
    reload: {
      level: 0.75, vary: 0.04, max: 2, gap: 0.05, priority: 2,
      build(v) {
        v.clack(0, 1900, 0.7);                                               // magazine released
        v.noise({ at: 0.03, dur: 0.12, freq: 2400, to: 1300, q: 1.5, gain: 0.2, attack: 0.03 });
        v.clack(0.24, 1100, 1);                                              // new one seated
        v.tone({ at: 0.24, dur: 0.07, freq: 190, to: 90, gain: 0.6 });
        v.noise({ at: 0.4, dur: 0.07, freq: 1800, to: 3200, q: 1.5, gain: 0.35, attack: 0.03 });
        v.clack(0.48, 2300, 1);                                              // slide forward
      },
    },
    hit: {
      level: 0.5, vary: 0.13, max: 5, gap: 0.025, priority: 1,
      build(v) {
        v.noise({ dur: 0.08, type: 'lowpass', freq: 1500, to: 260, gain: 1.1 });
        v.tone({ dur: 0.09, freq: 165, to: 62, gain: 0.8 });
        v.noise({ at: 0.02, dur: 0.09, freq: 620, to: 1500, q: 5, gain: 0.8, attack: 0.02 });
      },
    },
    kill: {
      level: 0.55, vary: 0.12, max: 4, gap: 0.04, priority: 1,
      build(v) {
        v.noise({ dur: 0.12, type: 'lowpass', freq: 1900, to: 200, gain: 1.1 });
        v.tone({ dur: 0.15, freq: 150, to: 45, gain: 1 });
        v.throat({ at: 0.03, dur: 0.42, pitches: [130, 105, 58], vowels: [VOWEL.ah, VOWEL.oo], gain: 0.8, attack: 0.02, wobble: 0.1 });
        v.noise({ at: 0.27, dur: 0.12, type: 'lowpass', freq: 520, to: 130, gain: 0.8 });   // body lands
        v.tone({ at: 0.27, dur: 0.12, freq: 88, to: 42, gain: 0.7 });
      },
    },
    hurt: {
      level: 0.72, vary: 0.05, max: 2, gap: 0.1, priority: 3,
      build(v) {
        v.tone({ dur: 0.17, freq: 125, to: 42, gain: 1 });
        v.noise({ dur: 0.07, type: 'lowpass', freq: 1200, to: 250, gain: 0.8 });
        v.throat({ at: 0.015, dur: 0.27, pitches: [175, 205, 130], vowels: [VOWEL.ah, VOWEL.oh], gain: 1.1, attack: 0.02, breath: 0.35 });
      },
    },
    door: { // the latch, then a hinge
      level: 0.4, vary: 0.05, echo: 0.25, max: 3, gap: 0.05, priority: 1,
      build(v) {
        v.noise({ dur: 0.03, freq: 2300, q: 3, gain: 0.8 });
        v.noise({ at: 0.07, dur: 0.05, freq: 900, q: 2, gain: 0.7 });
        for (let i = 0; i < 9; i++) v.tone({ at: 0.16 + i * 0.05 + rand(0, 0.02), dur: 0.05, freq: rand(300, 430) + i * 14, to: 280, gain: rand(0.03, 0.09) });
      },
    },
    nvon: { // the goggles swing down, lock, and the tubes whine up
      level: 0.5, vary: 0.02, max: 1, gap: 0.05, priority: 3,
      build(v) {
        v.noise({ dur: 0.05, freq: 1500, q: 2, gain: 0.4 });
        v.clack(0.24, 1700, 0.8);
        v.clack(0.3, 2600, 0.45);
        v.tone({ at: 0.32, dur: 0.75, freq: 2600, to: 9200, gain: 0.07 });
        v.noise({ at: 0.34, dur: 0.4, type: 'highpass', freq: 5200, gain: 0.05, attack: 0.1 });
      },
    },
    nvoff: {
      level: 0.45, vary: 0.02, max: 1, gap: 0.05, priority: 3,
      build(v) {
        v.tone({ dur: 0.2, freq: 7600, to: 2200, gain: 0.05 });
        v.clack(0.06, 1900, 0.7);
        v.noise({ at: 0.2, dur: 0.05, freq: 1200, q: 2, gain: 0.4 });
      },
    },
    kick: { // a boot against a door, and the frame giving way
      level: 0.95, vary: 0.05, echo: 0.6, max: 3, gap: 0.05, priority: 2,
      build(v) {
        v.tone({ dur: 0.22, freq: 120, to: 42, gain: 1.5, dirty: true });
        v.noise({ dur: 0.12, type: 'lowpass', freq: 1500, to: 240, gain: 1.8, dirty: true });
        for (let i = 0; i < 6; i++) v.noise({ at: rand(0.02, 0.2), dur: 0.03, freq: rand(1300, 3600), q: 4, gain: rand(0.2, 0.5) });
        v.noise({ at: 0.26, dur: 0.12, type: 'lowpass', freq: 700, to: 150, gain: 0.7 });
      },
    },
    explode: {
      level: 1, vary: 0.06, echo: 0.6, max: 3, gap: 0.05, priority: 3,
      build(v) {
        v.noise({ dur: 0.08, type: 'highpass', freq: 900, gain: 1.4, dirty: true });
        v.noise({ dur: 1.0, type: 'lowpass', freq: 3200, to: 75, gain: 2.4, dirty: true });
        v.tone({ dur: 0.85, freq: 105, to: 26, glide: 0.5, gain: 1.8, dirty: true });
        v.noise({ at: 0.08, dur: 1.5, type: 'lowpass', freq: 420, to: 60, gain: 0.7, attack: 0.08 });
        for (let i = 0; i < 7; i++) {                                        // debris
          v.noise({ at: rand(0.25, 1.1), dur: 0.05, freq: rand(1400, 4200), q: 5, gain: rand(0.1, 0.3) });
        }
      },
    },
    cash: {
      level: 0.34, vary: 0.03, max: 4, gap: 0.04, priority: 1,
      build(v) {
        v.metal(0, 2093, 0.6, COIN);
        v.metal(0.055, 2794, 0.75, COIN);
        v.noise({ dur: 0.03, type: 'highpass', freq: 5000, gain: 0.3 });
      },
    },
    med: {
      level: 0.45, vary: 0.02, max: 2, gap: 0.05, priority: 1,
      build(v) {
        v.noise({ dur: 0.05, freq: 1300, to: 600, q: 2, gain: 0.7 });        // cap pops
        note(v, 0.05, 392, 0.24, 0.55, 2400);
        note(v, 0.15, 587.3, 0.42, 0.6, 2400);
      },
    },
    ding: { // a bullet on a steel plate
      level: 0.6, vary: 0.05, max: 4, gap: 0.03, priority: 1,
      build(v) {
        v.metal(0, 1450, 0.8, COIN);
        v.metal(0.004, 2310, 0.4, COIN);
      },
    },
    ammo: {
      level: 0.7, vary: 0.06, max: 3, gap: 0.05, priority: 1,
      build(v) {
        v.clack(0, 1300, 0.9);
        for (let i = 0; i < 4; i++) {                                        // loose rounds
          v.metal(0.035 + i * 0.038 + rand(0, 0.012), rand(1500, 2300), 0.24, COIN);
        }
        v.clack(0.2, 950, 0.7);
      },
    },
    step: { // a boot on wet ground, used by the 3D mission
      level: 0.34, vary: 0.14, max: 4, gap: 0.05, priority: 0,
      build(v) {
        v.noise({ dur: 0.07, type: 'lowpass', freq: 520, to: 180, gain: 1.1, attack: 0.004 });
        v.noise({ at: 0.03, dur: 0.06, freq: 2400, q: 0.9, gain: 0.22, attack: 0.01 });
      },
    },
    dash: {
      level: 0.75, vary: 0.08, max: 2, gap: 0.08, priority: 1,
      build(v) {
        v.noise({ dur: 0.15, freq: 420, to: 1900, q: 1.1, gain: 1.1, attack: 0.06 });
        v.noise({ at: 0.09, dur: 0.2, freq: 1900, to: 380, q: 1.1, gain: 0.9, attack: 0.04 });
        v.tone({ dur: 0.09, freq: 105, to: 55, gain: 0.45 });
      },
    },
    buy: {
      level: 0.48, vary: 0.01, max: 2, gap: 0.05, priority: 3,
      build(v) {
        v.clack(0, 1500, 0.8);
        v.tone({ dur: 0.08, freq: 170, to: 80, gain: 0.6 });                 // drawer thud
        v.metal(0.08, 1568, 0.45, TILL_BELL);
        v.metal(0.17, 2349, 0.45, TILL_BELL);
      },
    },
    deny: {
      level: 0.22, vary: 0.01, max: 1, gap: 0.08, priority: 3,
      build(v) {
        v.tone({ dur: 0.11, wave: 'square', freq: 155, gain: 0.6, hold: 0.06, lowpass: 900 });
        v.tone({ at: 0.13, dur: 0.2, wave: 'square', freq: 116, gain: 0.7, hold: 0.1, lowpass: 800 });
      },
    },
    hour: {
      level: 0.42, vary: 0.004, echo: 0.35, max: 2, gap: 0.2, priority: 3,
      build(v) {
        v.noise({ dur: 0.04, freq: 1400, q: 1, gain: 0.35 });                // hammer
        v.metal(0, 294, 0.42, BELL);
      },
    },
    bosswarn: {
      level: 0.6, vary: 0.02, echo: 0.4, max: 1, gap: 0.5, priority: 3,
      build(v) {
        v.tone({ dur: 0.5, freq: 80, to: 30, gain: 1, dirty: true });
        v.throat({
          dur: 2.1, pitches: [48, 70, 62, 34], vowels: [VOWEL.oo, VOWEL.ah],
          gain: 1.4, attack: 0.35, hold: 0.7, wobble: 0.08, breath: 0.5, dirty: true,
        });
        // Two low horns a semitone apart grind against each other underneath.
        v.tone({ dur: 2.2, wave: 'sawtooth', freq: 65.4, gain: 0.4, attack: 0.2, hold: 0.9, lowpass: 420 });
        v.tone({ dur: 2.2, wave: 'sawtooth', freq: 69.3, gain: 0.4, attack: 0.5, hold: 0.6, lowpass: 420 });
      },
    },
    win: {
      level: 0.5, vary: 0, echo: 0.3, max: 1, gap: 0.5, priority: 3,
      build(v) {
        // Slow climb to an open major chord: sunrise.
        [196, 246.9, 293.7, 392, 493.9].forEach((freq, i) => note(v, i * 0.17, freq, 1.1, 0.34, 2600));
        [196, 293.7, 370, 493.9, 587.3].forEach((freq) => note(v, 0.95, freq, 2.4, 0.24, 2200));
        v.tone({ at: 0.95, dur: 2.4, freq: 98, gain: 0.4, attack: 0.05 });
      },
    },
    lose: {
      level: 0.48, vary: 0, echo: 0.35, max: 1, gap: 0.5, priority: 3,
      build(v) {
        // Sinks by steps, then everything sags out of tune.
        [220, 207.7, 174.6].forEach((freq, i) => note(v, i * 0.34, freq, 0.7, 0.45, 1300));
        for (const freq of [146.8, 174.6, 73.4]) {
          v.tone({ at: 1.02, dur: 2.1, wave: 'sawtooth', freq, to: freq * 0.86, gain: 0.32, attack: 0.06, lowpass: 650 });
        }
        v.tone({ at: 1.02, dur: 0.7, freq: 78, to: 30, gain: 0.8 });
      },
    },
    radio: { // the handset opens: a click and a breath of static
      level: 0.4, vary: 0.03, max: 1, gap: 0.2, priority: 3,
      build(v) {
        v.clack(0, 2100, 0.5);
        v.noise({ at: 0.02, dur: 0.16, freq: 2300, q: 0.8, gain: 0.5, attack: 0.01 });
        v.tone({ at: 0.18, dur: 0.05, freq: 1240, gain: 0.3 });
      },
    },
    engine: { // the van: a low diesel that slows down and stops
      level: 0.7, vary: 0.02, max: 1, gap: 1, priority: 3,
      build(v) {
        for (let i = 0; i < 76; i++) {
          const k = i < 44 ? 1 : Math.max(0.25, 1 - (i - 44) / 26);
          v.tone({ at: i * 0.1, dur: 0.12, freq: 46 + 26 * k, to: 44 + 24 * k, gain: 0.4 * (0.5 + k * 0.5) });
          v.noise({ at: i * 0.1, dur: 0.12, type: 'lowpass', freq: 260 + 240 * k, to: 220, gain: 0.32 * k, attack: 0.02 });
        }
        v.clack(7.5, 700, 0.9);
      },
    },
    rotor: { // a helicopter coming in and settling
      level: 0.8, vary: 0.02, echo: 0.2, max: 1, gap: 1, priority: 3,
      build(v) {
        for (let i = 0; i < 90; i++) {
          const k = Math.min(1, 0.12 + i / 60);
          v.noise({ at: i * 0.115, dur: 0.09, type: 'lowpass', freq: 420, to: 120, gain: 0.7 * k, attack: 0.012 });
          if (i % 2) v.tone({ at: i * 0.115, dur: 0.08, freq: 74, to: 46, gain: 0.6 * k });
        }
      },
    },
    click: {
      level: 0.6, vary: 0.03, max: 2, gap: 0.02, priority: 3,
      build(v) {
        v.noise({ dur: 0.018, freq: 3000, q: 1.5, gain: 0.7 });
        v.tone({ dur: 0.035, freq: 950, to: 520, gain: 0.5 });
      },
    },
  };

  // ---------------------------------------------------------------- continuous beds

  /** Starts sources feeding `out`; the returned stop() fades, then releases every node. */
  function makeBed(build) {
    const nodes = [];
    const sources = [];
    const own = (node) => { nodes.push(node); return node; };
    const start = (source) => { sources.push(own(source)); source.start(); return source; };
    const loop = (buffer) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      return start(source);
    };
    const oscillator = (wave, freq) => {
      const source = ctx.createOscillator();
      source.type = wave;
      source.frequency.value = freq;
      return start(source);
    };
    const out = own(makeGain(0));
    out.connect(graph.mixBus);
    const controls = build({ own, loop, oscillator, out });

    return {
      out,
      controls,
      stop(fade) {
        const now = ctx.currentTime;
        out.gain.setTargetAtTime(0, now, fade / 5);
        sources[0].onended = () => nodes.forEach((node) => node.disconnect());
        for (const source of sources) source.stop(now + fade);
      },
    };
  }

  function buildRain({ own, loop, oscillator, out }) {
    if (!graph.rain) {
      graph.rain = makeBuffer(5, 2, fillNoise);
      graph.drops = makeBuffer(7, 2, fillDrops);
    }
    // Hiss of rain on asphalt, swelling slowly with the wind.
    const hiss = own(makeGain(0.075));
    loop(graph.rain)
      .connect(own(makeFilter('highpass', 500)))
      .connect(own(makeFilter('lowpass', 5200, 0.3)))
      .connect(hiss).connect(out);
    oscillator('sine', 0.07).connect(own(makeGain(0.018))).connect(hiss.gain);

    // Low wash of the wider downpour.
    loop(graph.noise)
      .connect(own(makeFilter('lowpass', 260)))
      .connect(own(makeGain(0.12))).connect(out);

    // Close drops on cars and the awning.
    loop(graph.drops).connect(own(makeGain(0.09))).connect(out);

    // Shop sign transformer and faraway road.
    const hum = own(makeGain(0.03));
    hum.connect(out);
    oscillator('sine', 100).connect(hum);
    oscillator('sine', 200.6).connect(own(makeGain(0.35))).connect(hum);
    oscillator('sawtooth', 50.2).connect(own(makeFilter('lowpass', 180))).connect(own(makeGain(0.5))).connect(hum);
  }

  function buildTension({ own, oscillator, out }) {
    // Drone: beating low saws behind a filter that opens with danger.
    const filter = own(makeFilter('lowpass', 90, 1));
    const drone = own(makeGain(0.06));
    filter.connect(drone).connect(out);
    for (const freq of [55, 55.7, 82.1]) oscillator('sawtooth', freq).connect(filter);

    // Pulse: a slow sine squeezed into short bumps opens and closes a low thump.
    const rate = oscillator('sine', 0.9);
    const bumps = own(ctx.createWaveShaper());
    bumps.curve = makeCurve((x) => Math.max(0, x) ** 5);
    const pulse = own(makeGain(0));
    rate.connect(bumps).connect(own(makeGain(0.17))).connect(pulse.gain);
    oscillator('sine', 52).connect(pulse);
    oscillator('sine', 104).connect(own(makeGain(0.4))).connect(pulse);
    pulse.connect(out);
    return { filter, rate };
  }

  // ---------------------------------------------------------------- public API

  /** Audio must never break the game, so every entry point swallows its errors. */
  function guarded(action) {
    return function (...args) {
      try {
        action(...args);
      } catch (error) {
        // Sound is optional: carry on without it.
      }
    };
  }

  const Sfx = {
    init: guarded(() => {
      if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ctx = new Context({ latencyHint: 'interactive' });
        try {
          graph = buildGraph();
        } catch (error) {
          if (ctx.close) ctx.close();
          ctx = graph = null;
          return;
        }
      }
      resume();
    }),

    play: guarded((name, options) => {
      if (!graph || muted || !Object.prototype.hasOwnProperty.call(SOUNDS, name)) return;
      const { pan, vol } = options || {};
      const volume = clamp(finiteOr(vol, 1), 0, 1);
      if (volume === 0) return;
      resume();
      const spec = SOUNDS[name];
      if (!claimSlot(name, spec)) return;

      const voice = new Voice(name, spec, clamp(finiteOr(pan, 0), -1, 1), volume);
      voices.push(voice);
      try {
        spec.build(voice);
      } catch (error) {
        voice.dispose();
      }
    }),

    ambience: guarded((on) => {
      if (!graph) return;
      if (on && !ambienceBed) {
        ambienceBed = makeBed(buildRain);
        ambienceBed.out.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      } else if (!on && ambienceBed) {
        ambienceBed.stop(1.5);
        ambienceBed = null;
      }
    }),

    /** Cheap to call every frame: changes too small to hear are skipped. */
    tension: guarded((amount) => {
      if (!graph) return;
      const level = clamp(finiteOr(amount, 0), 0, 1);
      const settled = level === tensionLevel;
      const tiny = Math.abs(level - tensionLevel) < 0.01 && level !== 0 && level !== 1;
      if (settled || tiny) return;
      tensionLevel = level;

      if (!tensionBed) tensionBed = makeBed(buildTension);
      const now = ctx.currentTime;
      const { filter, rate } = tensionBed.controls;
      tensionBed.out.gain.setTargetAtTime(level ** 1.3, now, 0.5);
      filter.frequency.setTargetAtTime(90 + 330 * level, now, 0.6);
      rate.frequency.setTargetAtTime(0.9 + 1.3 * level, now, 0.8);
    }),

    mute: guarded((on) => {
      muted = Boolean(on);
      if (graph) graph.master.gain.setTargetAtTime(muted ? 0 : loudness, ctx.currentTime, 0.02);
    }),

    // How loud everything is, 0 to 1
    volume: guarded((v) => {
      loudness = clamp(finiteOr(v, 1), 0, 1);
      if (graph) graph.master.gain.setTargetAtTime(muted ? 0 : loudness, ctx.currentTime, 0.02);
    }),

    get muted() {
      return muted;
    },
  };

  window.Sfx = Sfx;
})();

const Sfx = window.Sfx;
