// Synthesised WebAudio sounds for Thornbanner — no audio files, no
// network. A soft lute-ish pluck for selection, bow twang, steel hit,
// ember crackle, lantern chime for healing, and a banner horn at the end.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, { type = "sine", dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  if (ac.state === "suspended") ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.12, gain = 0.1, delay = 0, freq = 1800 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  if (ac.state === "suspended") ac.resume();
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: "triangle", dur: 0.1, gain: 0.07 }); },
  move() { noise({ dur: 0.08, gain: 0.04, freq: 700 }); },
  bow() { tone(320, { type: "sawtooth", dur: 0.14, gain: 0.05, slide: -180 }); noise({ dur: 0.1, gain: 0.05, freq: 2600 }); },
  steel() { noise({ dur: 0.14, gain: 0.13, freq: 3200 }); tone(1180, { type: "square", dur: 0.09, gain: 0.04 }); },
  ember() { noise({ dur: 0.3, gain: 0.11, freq: 900 }); tone(190, { type: "sawtooth", dur: 0.25, gain: 0.05, slide: 160 }); },
  miss() { noise({ dur: 0.16, gain: 0.06, freq: 1400 }); },
  heal() { tone(880, { type: "sine", dur: 0.3, gain: 0.08 }); tone(1320, { type: "sine", dur: 0.4, gain: 0.06, delay: 0.09 }); },
  death() { tone(220, { type: "triangle", dur: 0.45, gain: 0.1, slide: -120 }); },
  turn() { tone(523, { type: "triangle", dur: 0.14, gain: 0.07 }); tone(784, { type: "triangle", dur: 0.18, gain: 0.07, delay: 0.1 }); },
  horn(win) {
    const notes = win ? [392, 523, 659, 784] : [392, 370, 330, 262];
    notes.forEach((n, i) => tone(n, { type: "sawtooth", dur: 0.42, gain: 0.06, delay: i * 0.16 }));
  },
};
