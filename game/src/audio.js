// All sound is synthesised with WebAudio: no audio files, nothing fetched. The context is
// created lazily and only unlocked by a user gesture (the first start press), as browsers
// require. A tiny lookahead scheduler plays an original plucked tune under the run; the
// effects are one-shot voices built from oscillators and one shared noise buffer.

const MELODY = [
  // An original 32-step folk-ish line (MIDI notes, 0 = rest), two bars of trotting eighths.
  69, 0, 72, 0, 76, 0, 72, 0, 74, 0, 71, 0, 69, 0, 0, 0,
  69, 0, 72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0,
];
const BASS = [45, 0, 0, 0, 52, 0, 0, 0, 50, 0, 0, 0, 52, 0, 0, 0];
const STEP_SECONDS = 60 / 132 / 2; // 132 BPM, eighth notes

const midiHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let musicTimer = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let muted = false;

  function ensure() {
    if (ctx !== null) return true;
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (AC === undefined) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return true;
  }

  function tone({ freq, freqEnd, type = 'square', at = 0, dur = 0.15, vol = 0.2, wobble = 0, wobbleRate = 30 }) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    if (wobble > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = wobbleRate;
      lfoGain.gain.value = wobble;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ at = 0, dur = 0.2, vol = 0.25, from = 400, to = 1200 }) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function scheduleMusic() {
    if (ctx === null) return;
    while (nextStepTime < ctx.currentTime + 0.18) {
      const at = Math.max(0, nextStepTime - ctx.currentTime);
      const melody = MELODY[stepIndex % MELODY.length];
      const bass = BASS[stepIndex % BASS.length];
      if (melody !== 0) tone({ freq: midiHz(melody), type: 'triangle', at, dur: STEP_SECONDS * 0.95, vol: 0.11 });
      if (bass !== 0) tone({ freq: midiHz(bass), type: 'sine', at, dur: STEP_SECONDS * 1.8, vol: 0.13 });
      nextStepTime += STEP_SECONDS;
      stepIndex += 1;
    }
  }

  return {
    /** Call from a user gesture: creates and resumes the context. Safe to call often. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') void ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (master !== null && ctx !== null) master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02);
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      nextStepTime = ctx.currentTime + 0.06;
      stepIndex = 0;
      musicTimer = window.setInterval(scheduleMusic, 46);
    },
    stopMusic() {
      if (musicTimer !== null) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    gobble() {
      tone({ freq: 620, freqEnd: 880, type: 'sawtooth', dur: 0.34, vol: 0.16, wobble: 190, wobbleRate: 34 });
    },
    jump() {
      tone({ freq: 300, freqEnd: 640, type: 'square', dur: 0.14, vol: 0.1 });
    },
    land() {
      noise({ dur: 0.08, vol: 0.1, from: 500, to: 180 });
    },
    corn() {
      tone({ freq: 880, freqEnd: 1320, type: 'triangle', dur: 0.09, vol: 0.14 });
    },
    hit() {
      noise({ dur: 0.22, vol: 0.3, from: 900, to: 200 });
      tone({ freq: 740, freqEnd: 320, type: 'sawtooth', dur: 0.28, vol: 0.18, wobble: 120, wobbleRate: 40 });
    },
    spotted() {
      tone({ freq: 520, freqEnd: 980, type: 'square', dur: 0.13, vol: 0.13 });
      tone({ freq: 520, freqEnd: 980, type: 'square', at: 0.16, dur: 0.13, vol: 0.13 });
    },
    grab() {
      tone({ freq: 392, type: 'triangle', dur: 0.16, vol: 0.2 });
      tone({ freq: 311, type: 'triangle', at: 0.15, dur: 0.16, vol: 0.2 });
      tone({ freq: 233, type: 'triangle', at: 0.3, dur: 0.34, vol: 0.22 });
    },
    flame() {
      noise({ dur: 0.5, vol: 0.12, from: 300, to: 2400 });
    },
    escape() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((freq, i) => tone({ freq, type: 'triangle', at: i * 0.11, dur: 0.22, vol: 0.16 }));
    },
  };
}
