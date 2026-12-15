// Sound and vibration, synthesised in the browser with no audio files (FEEL-4), after Sevens' synth:
// soft bells in a large space. Sound and vibration are switched on their own (SET-1).

// A major pentatonic run, so right placements in a row climb.
const STEPS = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
// Along the plant: a low note for the past, a high one for now.
const PLUCKS = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
const DECAY = 1.1;

interface Tone { at?: number; dur?: number; gain?: number; slide?: number }

export interface Moments {
  /** A new card arrives in the hand. */
  deal: undefined;
  /** A step along the plant; 0 is its oldest flower, 1 its newest. */
  pluck: number;
  /** The bud is held, gathering, for this many milliseconds. */
  charge: number;
  /** It was let go early. */
  release: undefined;
  /** The card is committed. */
  lock: undefined;
  /** Right, with how many in a row. */
  right: number;
  wrong: undefined;
  /** A life is gone, and one is left. */
  lastLife: undefined;
  /** A missed card arrives where it belongs. */
  land: undefined;
  /** The run ends; true for a new best or a finished deck. */
  over: boolean;
  /** From Home into a run. */
  enter: undefined;
}

export function createSound() {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let humming: GainNode | null = null;
  const on = { sound: false, vibration: true };
  let touched = false;

  /** The audio, once sound is on and the player has touched the page; before that a browser refuses it. */
  function ready(): AudioContext | null {
    if (!on.sound || !touched) return null;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 5200;
      master.connect(lowpass).connect(ctx.destination);
      // A large room: two and a half seconds of noise dying away, used as its echo.
      const n = Math.floor(ctx.sampleRate * 2.6);
      const room = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
      const echo = ctx.createConvolver();
      echo.buffer = room;
      const wet = ctx.createGain();
      wet.gain.value = 0.5;
      lowpass.connect(echo).connect(wet).connect(ctx.destination);
      startAir(ctx);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  // A chord so quiet it is felt more than heard, each voice swelling at its own pace.
  function startAir(ctx: AudioContext) {
    [98, 146.83, 196, 293.66].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = f;
      osc.detune.value = i % 2 ? 4 : -4;
      const g = ctx.createGain();
      g.gain.value = 0.02 / (1 + i * 0.4);
      const swell = ctx.createOscillator();
      swell.frequency.value = 0.05 + i * 0.017;
      const depth = ctx.createGain();
      depth.gain.value = 0.014 / (1 + i * 0.4);
      swell.connect(depth).connect(g.gain);
      osc.connect(g).connect(master);
      osc.start();
      swell.start();
    });
  }

  function tone(freq: number, { at = 0, dur = DECAY, gain = 0.5, slide = 0 }: Tone = {}) {
    const ctx = ready();
    if (!ctx) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  /** A bell: the tone and one quiet upper partial. */
  function bell(freq: number, opts: Tone = {}) {
    tone(freq, opts);
    tone(freq * 3, { ...opts, gain: (opts.gain ?? 0.5) * 0.22, dur: (opts.dur ?? DECAY) * 0.6 });
  }
  function breath(dur: number, gain: number, freq: number) {
    const ctx = ready();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    source.connect(band).connect(g).connect(master);
    source.start();
  }
  const buzz = (pattern: number | number[]) => { if (on.vibration && touched) navigator.vibrate?.(pattern); };

  function hum(dur: number) {
    const ctx = ready();
    if (!ctx) return;
    quiet();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(146.83, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(293.66, ctx.currentTime + dur);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + dur);
    osc.connect(g).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.25);
    humming = g;
  }
  function quiet() {
    if (!humming || !ctx) return;
    humming.gain.cancelScheduledValues(ctx.currentTime);
    humming.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
    humming = null;
  }

  const moments: { [K in keyof Moments]: (arg: Moments[K]) => void } = {
    deal() { breath(0.08, 0.14, 1300); },
    pluck(at) { bell(PLUCKS[Math.round(Math.min(1, Math.max(0, at)) * (PLUCKS.length - 1))], { gain: 0.16, dur: 0.5 }); buzz(5); },
    charge(ms) { hum(ms / 1000); buzz([8, 90, 10, 80, 12, 70, 14, 60, 16]); },
    release() { quiet(); buzz(0); },
    lock() { tone(185, { dur: 0.13, slide: -60 }); breath(0.04, 0.2, 900); buzz(14); },
    right(row) {
      const f = STEPS[Math.min(STEPS.length - 1, Math.max(0, row - 1))];
      bell(f);
      bell(f * 1.5, { at: 0.07, gain: 0.38, dur: DECAY * 1.4 });
      buzz([12, 40, 24]);
    },
    wrong() { tone(164.8, { dur: 0.28, gain: 0.42, slide: -50 }); breath(0.06, 0.12, 500); buzz([40, 30, 40]); },
    lastLife() { tone(110, { at: 0.35, dur: 0.5, gain: 0.34 }); tone(110, { at: 0.75, dur: 0.6, gain: 0.26 }); },
    land() { tone(220, { dur: 0.1, gain: 0.3, slide: -40 }); breath(0.03, 0.14, 1000); buzz(10); },
    over(great) {
      if (great) { [2, 4, 5, 7, 9].forEach((s, i) => bell(STEPS[s], { at: i * 0.09, gain: 0.45, dur: 0.34 })); buzz([20, 40, 20, 40, 70]); return; }
      bell(STEPS[3], { gain: 0.34, dur: 0.26 });
      bell(STEPS[1], { at: 0.16, gain: 0.34, dur: 0.42 });
    },
    enter() { [0, 2, 4].forEach((s, i) => bell(STEPS[s], { at: i * 0.08, gain: 0.2, dur: 0.6 })); },
  };

  // A finger counts as a go-ahead for sound when it lifts, a mouse when it presses.
  const touch = () => { touched = true; ready(); };
  for (const type of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(type, touch, { capture: true });
  // Nothing plays on while the game is out of sight.
  document.addEventListener("visibilitychange", () => { if (document.hidden) void ctx?.suspend(); else ready(); });

  return {
    set(sound: boolean, vibration: boolean) {
      on.sound = sound;
      on.vibration = vibration;
      if (sound) ready(); else void ctx?.suspend();
    },
    play<K extends keyof Moments>(moment: K, ...arg: Moments[K] extends undefined ? [] : [Moments[K]]) { moments[moment](arg[0] as Moments[K]); },
  };
}
export type Sound = ReturnType<typeof createSound>;
