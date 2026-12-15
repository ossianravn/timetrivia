// PROTOTYPE. Sound and vibration, synthesised in the browser with no audio files, after Sevens'
// feel.ts. Each direction brings a voice: { wave, body, cutoff, decay, partial, space, air }; `space`
// is how much the sound rings in a large room, `air` a quiet chord that is always there. A run's moments
// (deal, preview, lock, right, wrong, over) are played from one place in switcher.js, so sound and
// movement start from the same event; a direction plays its own extra moments (step, pick, land).

// A major pentatonic run, so right placements in a row climb.
const STEPS = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export function createSound(voice = {}) {
  const v = { wave: 'sine', body: 'sine', cutoff: 5200, decay: 0.3, partial: 0, ...voice };
  let ctx = null;
  let master = null;
  let on = false;
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

  function ready() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = v.cutoff;
      master.connect(lowpass).connect(ctx.destination);
      if (v.space) {
        // A large room: two and a half seconds of noise dying away, used as its echo.
        const n = Math.floor(ctx.sampleRate * 2.6);
        const room = ctx.createBuffer(2, n, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
        const echo = ctx.createConvolver();
        echo.buffer = room;
        const wet = ctx.createGain();
        wet.gain.value = v.space;
        lowpass.connect(echo).connect(wet).connect(ctx.destination);
      }
      if (v.air) startAir();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  // A chord so quiet it is felt more than heard, each voice swelling at its own pace.
  function startAir() {
    [98, 146.83, 196, 293.66].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (i % 2 ? 4 : -4);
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

  function tone(freq, { at = 0, dur = v.decay, gain = 0.5, wave = v.wave, slide = 0 } = {}) {
    if (!ready()) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  // A note in the direction's voice: the tone and, for a bell-like voice, one quiet upper partial.
  function note(freq, opts = {}) {
    tone(freq, opts);
    if (v.partial) tone(freq * v.partial, { ...opts, gain: (opts.gain ?? 0.5) * 0.22, dur: (opts.dur ?? v.decay) * 0.6 });
  }
  function noise({ at = 0, dur = 0.05, gain = 0.25, freq = 1800 } = {}) {
    if (!ready()) return;
    const t0 = ctx.currentTime + at;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    source.connect(bandpass).connect(g).connect(master);
    source.start(t0);
  }
  const buzz = (pattern) => { if (on && canVibrate) navigator.vibrate(pattern); };

  let humming = null;
  function hum(dur) {
    if (!ready()) return;
    quiet();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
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
    if (!humming) return;
    humming.gain.cancelScheduledValues(ctx.currentTime);
    humming.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
    humming = null;
  }

  const moments = {
    // A new card arrives in the hand.
    deal() { noise({ dur: 0.08, gain: 0.14, freq: 1300 }); },
    // The hand card is shown in a gap.
    preview() { noise({ dur: 0.03, gain: 0.16, freq: 2400 }); tone(330, { dur: 0.06, gain: 0.12 }); buzz(6); },
    // One step along the timeline; `arg` is the direction, -1 earlier or 1 later.
    step(arg = 1) { noise({ dur: 0.018, gain: 0.13, freq: arg < 0 ? 2100 : 2900 }); buzz(4); },
    // A step along a living timeline: a low note for the past, a high one for now. `arg` is 0 to 1.
    pluck(arg = 0.5) {
      const scale = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
      note(scale[Math.round(Math.min(1, Math.max(0, arg)) * (scale.length - 1))], { gain: 0.16, dur: 0.5 });
      buzz(5);
    },
    // The card is held down, gathering; `arg` is how long that takes, in ms.
    charge(arg = 600) { hum(arg / 1000); buzz([8, 90, 10, 80, 12, 70, 14, 60, 16]); },
    release() { quiet(); if (on && canVibrate) navigator.vibrate(0); },
    // The card is picked up.
    pick() { noise({ dur: 0.04, gain: 0.12, freq: 1700 }); buzz(8); },
    // The card is committed.
    lock() { tone(185, { dur: 0.13, gain: 0.5, wave: v.body, slide: -60 }); noise({ dur: 0.04, gain: 0.2, freq: 900 }); buzz(14); },
    // Right: one step higher for each right placement in a row.
    right(row = 1) {
      const f = STEPS[Math.min(STEPS.length - 1, Math.max(0, row - 1))];
      note(f, { gain: 0.5 });
      note(f * 1.5, { at: 0.07, gain: 0.38, dur: v.decay * 1.4 });
      buzz([12, 40, 24]);
    },
    wrong() { tone(164.8, { dur: 0.28, gain: 0.42, wave: v.body, slide: -50 }); noise({ dur: 0.06, gain: 0.12, freq: 500 }); buzz([40, 30, 40]); },
    // A missed card arrives where it belongs.
    land() { tone(220, { dur: 0.1, gain: 0.3, wave: v.body, slide: -40 }); noise({ dur: 0.03, gain: 0.14, freq: 1000 }); buzz(10); },
    // The run ends. `arg` is { newBest, perfect }.
    over(arg = {}) {
      if (arg.newBest || arg.perfect) {
        [2, 4, 5, 7, 9].forEach((s, i) => note(STEPS[s], { at: i * 0.09, gain: 0.45, dur: 0.34 }));
        buzz([20, 40, 20, 40, 70]);
      } else {
        note(STEPS[3], { gain: 0.34, dur: 0.26 });
        note(STEPS[1], { at: 0.16, gain: 0.34, dur: 0.42 });
      }
    },
  };

  return {
    get on() { return on; },
    set on(value) { on = Boolean(value); if (on) ready(); },
    /** Called on a tap, so a sound that comes later is allowed to play. */
    unlock() { ready(); },
    play(type, arg) { moments[type]?.(arg); },
    get state() { return ctx?.state ?? 'none'; },
  };
}
